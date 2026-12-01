import { beforeEach, describe, expect, it, vi } from "vitest";
import { decideSync, type Tx } from "./engine";
import { dataJson, getState, normalizeData, setState } from "./store";
import { startCloudSync, stopCloudSync, syncNow } from "./firebase";

// In-memory stand-in for the backups/{uid} document.
const cloud = vi.hoisted(() => ({ doc: null as Record<string, unknown> | null, writes: 0 }));
const snap = () => ({ exists: () => cloud.doc !== null, data: () => cloud.doc ?? {} });
vi.mock("firebase/app", () => ({ initializeApp: vi.fn(), getApps: () => [{}] }));
vi.mock("firebase/auth", () => ({ getAuth: () => ({ authStateReady: async () => {}, currentUser: { uid: "u1" } }), signOut: vi.fn() }));
vi.mock("firebase/firestore", () => ({
  getFirestore: () => ({}),
  doc: () => ({}),
  getDoc: async () => snap(),
  setDoc: async (_r: unknown, d: Record<string, unknown>) => { cloud.doc = d; cloud.writes++; },
  runTransaction: async (_db: unknown, fn: (tx: unknown) => Promise<void>) =>
    fn({ get: async () => snap(), set: (_r: unknown, d: Record<string, unknown>) => { cloud.doc = d; cloud.writes++; } }),
  Bytes: { fromUint8Array: (u: Uint8Array) => ({ toUint8Array: () => u }) },
}));

const tx = (id: string, projected: number): Tx => ({ id, date: "2026-12-01", concept: "Sueldo", tagId: "t-nomina", type: "income", projected, real: null, debt: 0, done: false, enabled: true, kind: "simple", seriesId: null, loanId: null, lineId: null, capital: null });
const empty = { txs: [], loans: [], lines: [], cards: [], initialBalance: 0, syncUid: null, syncAt: null, dirty: false };
const stored = (txs: Tx[], at: number) => ({ data: dataJson({ ...getState(), ...empty, txs }), at });

describe("decideSync", () => {
  const base = { localEmpty: false, dirty: false, syncedAt: null, cloudAt: 10, same: false };
  it("uploads when the account has no copy yet and keeps quiet when both are empty", () => {
    expect(decideSync({ ...base, cloudAt: null })).toBe("push");
    expect(decideSync({ ...base, cloudAt: null, localEmpty: true })).toBe("none");
  });
  it("loads the cloud copy on a device with no data", () => {
    expect(decideSync({ ...base, localEmpty: true })).toBe("pull");
  });
  it("saves local changes only while the cloud is still the copy this device last saw", () => {
    expect(decideSync({ ...base, syncedAt: 10, dirty: true })).toBe("push");
    expect(decideSync({ ...base, syncedAt: 10 })).toBe("none");
  });
  it("loads changes saved by another device when this one has nothing pending", () => {
    expect(decideSync({ ...base, syncedAt: 5 })).toBe("pull");
  });
  it("never replaces differing data silently", () => {
    expect(decideSync({ ...base, syncedAt: 5, dirty: true })).toBe("conflict");
    expect(decideSync({ ...base, syncedAt: null })).toBe("conflict");
    expect(decideSync({ ...base, syncedAt: null, same: true })).toBe("mark");
  });
});

describe("Automatic cloud sync", () => {
  beforeEach(() => {
    stopCloudSync();
    cloud.doc = null;
    cloud.writes = 0;
    setState(() => ({ ...empty, session: "google", userName: "Jesús" }));
    startCloudSync();
  });

  it("marks data changes as pending, but not language or theme changes", () => {
    setState(() => ({ theme: "dark" }));
    expect(getState().dirty).toBe(false);
    setState((s) => ({ txs: [...s.txs, tx("a", 100)] }));
    expect(getState().dirty).toBe(true);
  });

  it("loads the account's data on a device that has none", async () => {
    cloud.doc = stored([tx("a", 929210), tx("b", 931725)], 50);
    await syncNow();
    expect(getState().txs.map((t) => t.id)).toEqual(["a", "b"]);
    expect(getState()).toMatchObject({ syncUid: "u1", syncAt: 50, dirty: false });
    expect(cloud.writes).toBe(0);
  });

  it("saves a change to the cloud and can read it back", async () => {
    await syncNow();
    setState((s) => ({ txs: [...s.txs, tx("a", 929210)] }));
    await syncNow();
    expect(cloud.writes).toBe(1);
    expect(getState().dirty).toBe(false);
    expect(getState().syncAt).toBe(cloud.doc?.["at"]);
    const saved = dataJson();
    setState(() => ({ ...empty }));
    await syncNow();
    expect(normalizeData(dataJson())).toBe(saved);
  });

  it("does not overwrite either side when a never-synced device holds different data", async () => {
    cloud.doc = stored([tx("cloud", 500)], 50);
    setState(() => ({ txs: [tx("local", 700)] }));
    await syncNow();
    expect(cloud.writes).toBe(0);
    expect(getState().txs.map((t) => t.id)).toEqual(["local"]);
    expect((cloud.doc?.["data"] as string).includes("cloud")).toBe(true);
  });
});
