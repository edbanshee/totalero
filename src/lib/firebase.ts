// Firebase layer: Google sign-in + automatic cloud sync of the backup JSON at backups/{uid}.
// Reads only VITE_FIREBASE_* public config; the app keeps working in guest mode when it is
// missing. The SDK is loaded lazily in the browser.
import { useSyncExternalStore } from "react";
import { decideSync } from "@/lib/engine";
import { applyCloudData, dataJson, getState, isEmptyData, normalizeData, setState, subscribeStore } from "@/lib/store";

// Public web config (protected by Firestore rules); VITE_FIREBASE_* overrides it per deployment.
const defaults: Record<string, string> = {
  VITE_FIREBASE_API_KEY: "AIzaSyAWYxT6HK3H_mC_bsKS6FUvbd1B0ipORjk",
  VITE_FIREBASE_AUTH_DOMAIN: "totalero-finance.firebaseapp.com",
  VITE_FIREBASE_PROJECT_ID: "totalero-finance",
  VITE_FIREBASE_APP_ID: "1:1065099817414:web:48511437075f3a7eb682c7",
};
const env: Record<string, string> = { ...defaults };
for (const n of Object.keys(defaults)) { const v = import.meta.env[n]; if (v) env[n] = v; }
export const firebaseConfigured = !!(env["VITE_FIREBASE_API_KEY"] && env["VITE_FIREBASE_PROJECT_ID"]);

async function sdk() {
  const [{ initializeApp, getApps }, auth, fs] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
    import("firebase/firestore"),
  ]);
  const app = getApps()[0] ?? initializeApp({
    apiKey: env["VITE_FIREBASE_API_KEY"] ?? "",
    authDomain: env["VITE_FIREBASE_AUTH_DOMAIN"] ?? "",
    projectId: env["VITE_FIREBASE_PROJECT_ID"] ?? "",
    appId: env["VITE_FIREBASE_APP_ID"] ?? "",
  });
  return { auth, fs, a: auth.getAuth(app), db: fs.getFirestore(app) };
}

export async function signInWithGoogle() {
  const { auth, a } = await sdk();
  const { user } = await auth.signInWithPopup(a, new auth.GoogleAuthProvider());
  setState(() => ({ session: "google", userName: user.displayName ?? user.email ?? "Google" }));
  return user;
}

export async function signOutGoogle() {
  // Last chance to save pending changes before the account goes away.
  if (running && getState().dirty && info.status !== "conflict") await syncNow();
  const { auth, a } = await sdk();
  await auth.signOut(a);
  stopCloudSync();
  setState(() => ({ session: null, userName: null }));
}

async function currentUser() {
  const { a } = await sdk();
  await a.authStateReady();
  if (!a.currentUser) throw new Error("notSignedIn");
  return a.currentUser;
}

/* ---------- Cloud document ---------- */
// The data is stored gzipped (`gz`) so years of movements stay far below Firestore's 1 MiB
// document limit; `data` (plain text) is still read for copies saved by older versions.
async function pipe(bytes: BlobPart, t: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(t)).arrayBuffer());
}
async function encode(text: string, fs: typeof import("firebase/firestore")): Promise<Record<string, unknown>> {
  try {
    if (typeof CompressionStream !== "undefined") return { gz: fs.Bytes.fromUint8Array(await pipe(text, new CompressionStream("gzip"))) };
  } catch { /* fall through to plain text */ }
  return { data: text };
}
async function readCloud(uid: string): Promise<{ at: number | null; text: string | null }> {
  const { fs, db } = await sdk();
  const snap = await fs.getDoc(fs.doc(db, "backups", uid));
  if (!snap.exists()) return { at: null, text: null };
  const d = snap.data();
  const gz = d["gz"] as { toUint8Array(): Uint8Array } | undefined;
  const text = gz ? new TextDecoder().decode(await pipe(gz.toUint8Array() as BlobPart, new DecompressionStream("gzip"))) : String(d["data"]);
  return { at: Number(d["at"]) || 0, text };
}
class Conflict extends Error {}
/** Writes the cloud copy. With `expected`, only if the cloud still holds that stamp (else throws Conflict). */
async function writeCloud(uid: string, text: string, expected?: number | null): Promise<number> {
  const { fs, db } = await sdk();
  const ref = fs.doc(db, "backups", uid);
  const at = Date.now();
  const payload = { ...(await encode(text, fs)), at };
  if (expected === undefined) { await fs.setDoc(ref, payload); return at; }
  await fs.runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.exists() ? Number(snap.data()["at"]) || 0 : null;
    if (cur !== expected) throw new Conflict();
    tx.set(ref, payload);
  });
  return at;
}
const countTxs = (text: string) => { try { return ((JSON.parse(text) as { txs?: unknown[] }).txs ?? []).length; } catch { return 0; } };

/* ---------- Automatic sync ---------- */
export type SyncStatus = "off" | "syncing" | "synced" | "error" | "conflict";
export interface SyncInfo { status: SyncStatus; conflict: { cloudAt: number; cloudTxs: number; localTxs: number } | null }
const off: SyncInfo = { status: "off", conflict: null };
let info: SyncInfo = off;
const syncListeners = new Set<() => void>();
function setInfo(next: SyncInfo) { info = next; syncListeners.forEach((l) => l()); }
const subSync = (l: () => void) => { syncListeners.add(l); return () => syncListeners.delete(l); };
export function useSync(): SyncInfo { return useSyncExternalStore(subSync, () => info, () => off); }

let running = false, again = false;
let inflight: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let unsub: (() => void) | null = null;

function schedule(ms = 2000) {
  if (!running || info.status === "conflict") return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = null; void syncNow(); }, ms);
}
// Leaving the tab saves at once; coming back picks up what another device saved meanwhile.
const onHide = () => {
  if (document.visibilityState === "visible") schedule(0);
  else if (timer) { clearTimeout(timer); timer = null; void syncNow(); }
};
const onOnline = () => schedule(0);

/**
 * Compares this device with the cloud and saves, loads or reports a conflict. Never throws.
 * A call made while one is running waits for it and for one more pass that sees the newer state.
 */
export function syncNow(): Promise<void> {
  if (!running) return Promise.resolve();
  if (inflight) { again = true; return inflight; }
  inflight = (async () => {
    let passes = 0;
    do { again = false; await syncOnce(); } while (again && running && info.status !== "conflict" && ++passes < 3);
  })().finally(() => { inflight = null; });
  return inflight;
}
async function syncOnce(): Promise<void> {
  setInfo({ status: "syncing", conflict: null });
  try {
    const u = await currentUser();
    const s = getState();
    const local = dataJson();
    const cloud = await readCloud(u.uid);
    const action = decideSync({
      localEmpty: isEmptyData(s), dirty: s.dirty, syncedAt: s.syncUid === u.uid ? s.syncAt : null,
      cloudAt: cloud.at, same: cloud.text !== null && normalizeData(cloud.text) === local,
    });
    if (action === "conflict") {
      setInfo({ status: "conflict", conflict: { cloudAt: cloud.at ?? 0, cloudTxs: countTxs(cloud.text ?? ""), localTxs: s.txs.length } });
      return;
    }
    if (action === "push") {
      const at = await writeCloud(u.uid, local, cloud.at);
      setState(() => ({ syncUid: u.uid, syncAt: at, dirty: dataJson() !== local }));
    } else if (action === "pull") {
      const err = applyCloudData(cloud.text ?? "", u.uid, cloud.at ?? 0);
      if (err) throw new Error(err);
    } else if (action === "mark") {
      setState(() => ({ syncUid: u.uid, syncAt: cloud.at, dirty: false }));
    }
    setInfo({ status: "synced", conflict: null });
  } catch (e) {
    if (e instanceof Conflict) again = true; // another device saved meanwhile: compare again
    else setInfo({ status: "error", conflict: null });
  }
}

/** Starts keeping this device and the signed-in account in sync. Safe to call repeatedly. */
export function startCloudSync() {
  if (running || !firebaseConfigured || typeof window === "undefined") return;
  running = true;
  unsub = subscribeStore(() => { if (getState().dirty) schedule(); });
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("online", onOnline);
  void syncNow();
}
export function stopCloudSync() {
  if (!running) return;
  running = false;
  if (timer) clearTimeout(timer);
  timer = null;
  unsub?.();
  unsub = null;
  document.removeEventListener("visibilitychange", onHide);
  window.removeEventListener("online", onOnline);
  setInfo(off);
}

/** Settles a conflict by keeping one side: the cloud copy replaces this device, or the reverse. */
export async function resolveConflict(keep: "cloud" | "local"): Promise<string | null> {
  const err = keep === "cloud" ? await cloudLoad() : (await cloudSave(), null);
  if (!err && running) setInfo({ status: "synced", conflict: null });
  return err;
}

/** Saves this device's data to the cloud, replacing whatever is there. */
export async function cloudSave() {
  const u = await currentUser();
  const local = dataJson();
  const at = await writeCloud(u.uid, local);
  setState(() => ({ syncUid: u.uid, syncAt: at, dirty: dataJson() !== local }));
  if (running) setInfo({ status: "synced", conflict: null });
}

/** Replaces this device's data with the cloud copy; returns an error key or null. */
export async function cloudLoad(): Promise<string | null> {
  const u = await currentUser();
  const cloud = await readCloud(u.uid);
  if (cloud.text === null) return "empty";
  const err = applyCloudData(cloud.text, u.uid, cloud.at ?? 0);
  if (!err && running) setInfo({ status: "synced", conflict: null });
  return err;
}
