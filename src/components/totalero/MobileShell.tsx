import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowUp,
  ArrowUpRight,
  BadgeDollarSign,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  CloudAlert,
  CloudCheck,
  CloudUpload,
  CreditCard,
  Eye,
  EyeOff,
  HandCoins,
  History,
  Home,
  Info,
  Landmark,
  Languages,
  LayoutList,
  LogOut,
  Menu,
  Moon,
  MoreVertical,
  Plus,
  RefreshCw,
  Sun,
  Table2,
  Tag as TagIcon,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Logo } from "@/components/totalero/common";
import { Num } from "@/components/totalero/Num";
import {
  daysInMonth,
  FIRST_YEAR,
  formatMoney,
  formatNum,
  LAST_YEAR,
  monthKey,
  parseDate,
  type CreditMonth,
  type Half,
  type MonthResult,
  type Row,
  type Tag,
  type Tx,
} from "@/lib/engine";
import { useT } from "@/lib/i18n";
import { duplicateTx, moveInDay, moveNextMonth, moveOtherHalf, setState, updateTx, useApp } from "@/lib/store";
import type { SyncStatus } from "@/lib/firebase";

export type MobileTab = "overview" | "movements" | "cards" | "credits";
export type ViewMode = "list" | "table";

export function MobileViewToggle({
  mode,
  onChange,
}: {
  mode: ViewMode;
  onChange: (m: ViewMode) => void;
}) {
  const t = useT();
  return (
    <div className="inline-flex items-center rounded-lg bg-muted p-0.5 md:hidden" role="group">
      <button
        type="button"
        onClick={() => onChange("list")}
        className={`flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
          mode === "list" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
        }`}
      >
        <LayoutList className="h-3.5 w-3.5" />
        {t.viewList}
      </button>
      <button
        type="button"
        onClick={() => onChange("table")}
        className={`flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
          mode === "table" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
        }`}
      >
        <Table2 className="h-3.5 w-3.5" />
        {t.viewTable}
      </button>
    </div>
  );
}

export function MobileHeader({
  year,
  month,
  view,
  mobileTab,
  all,
  cloudOn,
  syncStatus,
  syncLabel,
  onOpenDrawer,
  onGoMonth,
  onPickYear,
  onPickMonth,
  onChangeTab,
  onChangeView,
  onOpenBackup,
}: {
  year: number;
  month: number;
  view: "monthly" | "annual";
  mobileTab: MobileTab;
  all: Map<string, MonthResult>;
  cloudOn: boolean;
  syncStatus: SyncStatus;
  syncLabel: string;
  onOpenDrawer: () => void;
  onGoMonth: (delta: number) => void;
  onPickYear: (y: number) => void;
  onPickMonth: (m: number) => void;
  onChangeTab: (tab: MobileTab) => void;
  onChangeView: (v: "monthly" | "annual") => void;
  onOpenBackup: () => void;
}) {
  const t = useT();
  const [pickerOpen, setPickerOpen] = useState(false);
  const SyncIcon = !cloudOn
    ? CloudUpload
    : syncStatus === "synced"
      ? CloudCheck
      : syncStatus === "syncing"
        ? RefreshCw
        : CloudAlert;

  const monthName = t.months[month] ?? "";
  const shortMonth = t.monthsShort[month] ?? monthName.slice(0, 3);
  const periodLabel =
    view === "annual"
      ? `${t.annual} · ${year}`
      : `${shortMonth.charAt(0).toUpperCase()}${shortMonth.slice(1)} ${year}`;

  const tabs: readonly { id: MobileTab; label: string }[] = [
    { id: "overview", label: t.navOverview },
    { id: "movements", label: t.navMovements },
    { id: "cards", label: t.navCards },
    { id: "credits", label: t.navCredits },
  ];

  const stepPeriod = (delta: number) => {
    if (view === "annual") {
      const next = year + delta;
      if (next >= FIRST_YEAR && next <= LAST_YEAR) onPickYear(next);
    } else {
      onGoMonth(delta);
    }
  };

  return (
    <>
      <div className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur-md md:hidden">
        {/* Row 1: Compact App Bar (52px) */}
        <div className="flex h-[52px] items-center justify-between gap-1 px-2">
          <button
            type="button"
            aria-label={t.menu}
            onClick={onOpenDrawer}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-foreground transition-colors active:bg-muted"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex min-w-0 items-center gap-0.5">
            <button
              type="button"
              aria-label="prev"
              onClick={() => stepPeriod(-1)}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors active:bg-muted active:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex h-9 min-w-0 items-center gap-1 rounded-lg px-2.5 text-sm font-semibold tracking-tight text-foreground transition-colors active:bg-muted"
            >
              <span className="truncate whitespace-nowrap">
                <Num>{periodLabel}</Num>
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </button>
            <button
              type="button"
              aria-label="next"
              onClick={() => stepPeriod(1)}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors active:bg-muted active:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            aria-label={cloudOn ? syncLabel : t.backup}
            title={cloudOn ? syncLabel : t.backup}
            onClick={onOpenBackup}
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-colors active:bg-muted ${
              cloudOn && (syncStatus === "error" || syncStatus === "conflict")
                ? "text-destructive"
                : "text-primary"
            }`}
          >
            <SyncIcon
              className={`h-5 w-5 ${cloudOn && syncStatus === "syncing" ? "animate-spin" : ""}`}
              strokeWidth={2.25}
            />
          </button>
        </div>

        {/* Row 2: Underline Sub-Tabs (40px) */}
        {view === "monthly" ? (
          <nav className="grid h-10 grid-cols-4 border-t border-border/60" aria-label={t.navigation}>
            {tabs.map((tab) => {
              const active = mobileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTab(tab.id)}
                  className={`relative flex items-center justify-center px-1 text-xs whitespace-nowrap transition-colors ${
                    active ? "font-semibold text-foreground" : "font-medium text-muted-foreground"
                  }`}
                >
                  <span className="truncate">{tab.label}</span>
                  {active && (
                    <span className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-full bg-primary" />
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <div className="flex h-10 items-center justify-between border-t border-border/60 px-3">
            <span className="text-xs font-semibold text-foreground">
              <Num>{`${t.annual} ${year}`}</Num>
            </span>
            <button
              type="button"
              onClick={() => onChangeView("monthly")}
              className="flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-primary whitespace-nowrap active:bg-accent"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              {t.monthly}
            </button>
          </div>
        )}
      </div>

      {/* Period Picker Dialog */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl p-5">
          <DialogHeader>
            <DialogTitle className="text-base">{t.pickPeriod}</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-between rounded-xl border bg-muted/40 px-2 py-1.5">
            <button
              type="button"
              disabled={year <= FIRST_YEAR}
              onClick={() => onPickYear(Math.max(FIRST_YEAR, year - 1))}
              className="grid h-10 w-10 place-items-center rounded-lg text-foreground disabled:opacity-30 active:bg-muted"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-num text-base font-semibold tabular-nums">{year}</span>
            <button
              type="button"
              disabled={year >= LAST_YEAR}
              onClick={() => onPickYear(Math.min(LAST_YEAR, year + 1))}
              className="grid h-10 w-10 place-items-center rounded-lg text-foreground disabled:opacity-30 active:bg-muted"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {t.months.map((name, i) => {
              const has = (all.get(monthKey(year, i))?.count ?? 0) > 0;
              const active = view === "monthly" && i === month;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    onPickMonth(i);
                    onChangeView("monthly");
                    setPickerOpen(false);
                  }}
                  className={`relative flex h-11 items-center justify-center rounded-xl border text-sm transition-colors ${
                    active
                      ? "border-primary bg-accent font-semibold text-accent-foreground"
                      : "bg-card text-foreground hover:bg-muted/60"
                  }`}
                >
                  <span className="truncate px-2">{name.slice(0, 3)}</span>
                  {has && (
                    <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-positive" />
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              onChangeView("annual");
              setPickerOpen(false);
            }}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border bg-muted/50 text-sm font-medium text-foreground active:bg-muted"
          >
            <BarChart3 className="h-4 w-4 text-primary" />
            <Num>{`${t.annual} ${year}`}</Num>
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function MobileDrawer({
  open,
  onOpenChange,
  profileName,
  session,
  cloudOn,
  syncLabel,
  view,
  mobileTab,
  onSelectTab,
  onSelectAnnual,
  onOpenTags,
  onOpenBackup,
  onOpenHistory,
  onSignOut,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  profileName: string;
  session: "google" | "guest" | null;
  cloudOn: boolean;
  syncLabel: string;
  view: "monthly" | "annual";
  mobileTab: MobileTab;
  onSelectTab: (tab: MobileTab) => void;
  onSelectAnnual: () => void;
  onOpenTags: () => void;
  onOpenBackup: () => void;
  onOpenHistory: () => void;
  onSignOut: () => void;
}) {
  const { lang, theme } = useApp();
  const t = useT();

  const closeAnd = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

  const navItems = [
    {
      id: "overview",
      label: t.navOverview,
      icon: Home,
      active: view === "monthly" && mobileTab === "overview",
      onClick: () => closeAnd(() => onSelectTab("overview")),
    },
    {
      id: "movements",
      label: t.navMovements,
      icon: LayoutList,
      active: view === "monthly" && mobileTab === "movements",
      onClick: () => closeAnd(() => onSelectTab("movements")),
    },
    {
      id: "cards",
      label: t.cardsTitle,
      icon: CreditCard,
      active: view === "monthly" && mobileTab === "cards",
      onClick: () => closeAnd(() => onSelectTab("cards")),
    },
    {
      id: "credits",
      label: t.credits,
      icon: Landmark,
      active: view === "monthly" && mobileTab === "credits",
      onClick: () => closeAnd(() => onSelectTab("credits")),
    },
    {
      id: "annual",
      label: t.annual,
      icon: BarChart3,
      active: view === "annual",
      onClick: () => closeAnd(onSelectAnnual),
    },
  ];

  const toolItems = [
    { id: "tags", label: t.tags, icon: TagIcon, onClick: () => closeAnd(onOpenTags) },
    { id: "backup", label: t.backup, icon: CloudUpload, onClick: () => closeAnd(onOpenBackup) },
    { id: "history", label: t.history, icon: History, onClick: () => closeAnd(onOpenHistory) },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="flex w-[84vw] max-w-[310px] flex-col gap-0 border-r bg-card p-0 md:hidden"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>Totalero</SheetTitle>
          <SheetDescription>{t.navigation}</SheetDescription>
        </SheetHeader>

        {/* User Profile Header (Wallet-inspired) */}
        <div className="flex items-center gap-3 border-b px-5 pb-4 pt-6 pr-12">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-base font-semibold text-accent-foreground">
            {profileName[0]}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-foreground">{profileName}</div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Logo className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                Totalero · {session === "google" ? (cloudOn ? syncLabel : t.cloudUser) : t.local}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation & Tools */}
        <div className="flex-1 overflow-y-auto px-3 py-3">
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={`flex min-h-[44px] w-full items-center gap-3.5 rounded-full px-4 text-sm transition-colors ${
                    item.active
                      ? "bg-accent font-semibold text-accent-foreground"
                      : "font-medium text-foreground hover:bg-muted/70"
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      item.active ? "text-primary" : "text-muted-foreground"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="my-3 border-t" />

          <div className="space-y-1">
            {toolItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="flex min-h-[44px] w-full items-center gap-3.5 rounded-full px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted/70"
                >
                  <Icon className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Preferences & Sign Out */}
        <div className="border-t bg-muted/25 px-3 py-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setState(() => ({ lang: lang === "es" ? "en" : "es" }))}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border bg-card px-2.5 text-xs font-medium text-foreground active:bg-muted"
            >
              <Languages className="h-4 w-4 text-primary" />
              <span>{lang === "es" ? "Español" : "English"}</span>
            </button>
            <button
              type="button"
              onClick={() => setState(() => ({ theme: theme === "dark" ? "light" : "dark" }))}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border bg-card px-2.5 text-xs font-medium text-foreground active:bg-muted"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-primary" />
              ) : (
                <Moon className="h-4 w-4 text-primary" />
              )}
              <span>{theme === "dark" ? t.lightMode : t.darkMode}</span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                toast(t.info);
              }}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-3 text-xs font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            >
              <Info className="h-4 w-4" />
              <span className="truncate">{t.about}</span>
            </button>
            <button
              type="button"
              onClick={() => closeAnd(onSignOut)}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3 text-xs font-medium text-destructive hover:bg-destructive/10"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.logout}</span>
            </button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function MobileTxRow({
  row,
  sameDayCount,
  sameDayPos,
  tag,
  loanBal,
  onEdit,
  onDelete,
}: {
  row: Row;
  sameDayCount: number;
  sameDayPos: number;
  tag: Tag | null;
  loanBal: { debt: number; left: number } | undefined;
  onEdit: (tx: Tx) => void;
  onDelete: (tx: Tx) => void;
}) {
  const t = useT();
  const { tx, balance, remaining } = row;
  const fm = (c: number) => formatMoney(c, t.lang);
  const fn = (c: number) => formatNum(c, t.lang);
  const sign = tx.type === "income" ? 1 : -1;
  const shownAmount = tx.done && tx.real !== null ? tx.real : tx.projected;
  const pd = parseDate(tx.date);
  const dateLabel = `${String(pd.d).padStart(2, "0")} ${t.monthsShort[pd.m] ?? ""}`;

  const metaParts: string[] = [dateLabel];
  if (tag) metaParts.push(tag.name);
  if (!tx.enabled) metaParts.push(t.disabledShort);
  else if (loanBal) metaParts.push(`${t.remaining} ${fn(loanBal.left)}`);
  else if (tx.real !== null && remaining !== 0) metaParts.push(`${t.remaining} ${fn(remaining)}`);

  const badgeStyle = tag
    ? {
        color: tag.color,
        backgroundColor: `color-mix(in oklab, ${tag.color} 15%, transparent)`,
      }
    : undefined;

  return (
    <div
      className={`flex min-h-[64px] items-center gap-2 border-b px-3 py-2.5 last:border-b-0 transition-opacity ${
        !tx.enabled ? "opacity-40" : tx.done ? "bg-muted/30" : ""
      }`}
    >
      {/* Left 44x44 touch zone: Circular icon + checkmark toggle */}
      <button
        type="button"
        aria-label={t.done}
        onClick={() =>
          updateTx(
            tx.id,
            !tx.done && tx.real === null ? { done: true, real: tx.projected } : { done: !tx.done },
          )
        }
        className="-ml-1 grid h-11 w-11 shrink-0 place-items-center rounded-full active:scale-95 transition-transform"
      >
        <div
          className={`relative grid h-9 w-9 place-items-center rounded-full ${
            !tag
              ? tx.type === "income"
                ? "bg-positive/15 text-positive"
                : "bg-muted text-muted-foreground"
              : ""
          }`}
          style={badgeStyle}
        >
          {tx.type === "income" ? (
            <ArrowDownLeft className="h-4 w-4" strokeWidth={2.25} />
          ) : (
            <ArrowUpRight className="h-4 w-4" strokeWidth={2.25} />
          )}
          {tx.done && (
            <span className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full border-2 border-card bg-positive text-white">
              <Check className="h-2.5 w-2.5" strokeWidth={3.25} />
            </span>
          )}
        </div>
      </button>

      {/* Center: Concept + clean unboxed metadata (tap to edit) */}
      <button
        type="button"
        onClick={() => onEdit(tx)}
        className="min-w-0 flex-1 py-0.5 text-left"
      >
        <div
          className={`truncate text-sm font-medium text-foreground ${
            !tx.enabled ? "line-through" : tx.done ? "text-muted-foreground" : ""
          }`}
        >
          <Num>{tx.concept}</Num>
        </div>
        <div className="mt-0.5 truncate text-xs text-muted-foreground">
          <Num>{metaParts.join(" · ")}</Num>
        </div>
      </button>

      {/* Right: Colored tabular amount + running balance */}
      <button
        type="button"
        onClick={() => onEdit(tx)}
        className="shrink-0 text-right font-num tabular-nums"
      >
        <div
          className={`text-sm font-semibold ${
            sign > 0 ? "text-positive" : tx.done ? "text-muted-foreground" : "text-destructive"
          }`}
        >
          {sign > 0 ? `+${fm(shownAmount)}` : `-${fm(shownAmount)}`}
        </div>
        <div
          className={`mt-0.5 text-[11px] ${
            balance < 0 ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {fn(balance)}
        </div>
      </button>

      {/* Row overflow menu */}
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t.actions}
          className="-mr-1.5 grid h-11 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground active:bg-muted"
        >
          <MoreVertical className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[180px]">
          <DropdownMenuItem onClick={() => onEdit(tx)}>{t.edit}</DropdownMenuItem>
          <DropdownMenuItem onClick={() => updateTx(tx.id, { enabled: !tx.enabled })}>
            {tx.enabled ? (
              <>
                <EyeOff className="mr-2 h-4 w-4" />
                {t.disable}
              </>
            ) : (
              <>
                <Eye className="mr-2 h-4 w-4" />
                {t.enable}
              </>
            )}
          </DropdownMenuItem>
          {sameDayCount > 1 && (
            <>
              <DropdownMenuItem
                disabled={sameDayPos === 0}
                onClick={() => moveInDay(tx.id, -1)}
              >
                <ArrowUp className="mr-2 h-4 w-4" />
                {t.moveUp}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={sameDayPos === sameDayCount - 1}
                onClick={() => moveInDay(tx.id, 1)}
              >
                <ArrowDown className="mr-2 h-4 w-4" />
                {t.moveDown}
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuItem onClick={() => duplicateTx(tx.id)}>{t.duplicate}</DropdownMenuItem>
          <DropdownMenuItem onClick={() => moveOtherHalf(tx.id)}>{t.otherHalf}</DropdownMenuItem>
          <DropdownMenuItem onClick={() => moveNextMonth(tx.id)}>{t.nextMonth}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive" onClick={() => onDelete(tx)}>
            {t.del}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function MobileOverview({
  year,
  month,
  mr,
  cm,
  tagMap,
  loanBal,
  onEditTx,
  onDeleteTx,
  onGoMovements,
  onGoAnnual,
}: {
  year: number;
  month: number;
  mr: MonthResult;
  cm: CreditMonth;
  tagMap: Map<string, Tag>;
  loanBal: Map<string, { debt: number; left: number }>;
  onEditTx: (tx: Tx) => void;
  onDeleteTx: (tx: Tx) => void;
  onGoMovements: (onlyPending: boolean) => void;
  onGoAnnual: () => void;
}) {
  const t = useT();
  const fm = (c: number) => formatMoney(c, t.lang);
  const fn = (c: number) => formatNum(c, t.lang);
  const lastDay = daysInMonth(year, month);
  const ms = t.monthsShort[month] ?? "";
  const lineAvail = cm.lineAvailable;
  const totalDebt = mr.debt + cm.loanDebt + cm.lineUsed;

  // Daily balance points for the clean area chart (inspired by Wallet's "Tendencia del saldo")
  const trend = useMemo(() => {
    const byDay = new Map<number, number>();
    for (const r of mr.rows) {
      if (!r.tx.enabled) continue;
      const { d } = parseDate(r.tx.date);
      byDay.set(d, r.balance);
    }
    const pts: { day: number; val: number }[] = [];
    let cur = mr.opening;
    for (let d = 1; d <= lastDay; d++) {
      const next = byDay.get(d);
      if (next !== undefined) cur = next;
      pts.push({ day: d, val: cur });
    }
    const vals = pts.map((p) => p.val);
    const min = Math.min(0, ...vals);
    const max = Math.max(1, ...vals);
    const span = max - min || 1;
    const coords = pts.map((p, i) => {
      const x = pts.length > 1 ? (i / (pts.length - 1)) * 100 : 0;
      const y = 92 - ((p.val - min) / span) * 80;
      return { x, y };
    });
    const linePath = coords.map((c) => `${c.x.toFixed(2)},${c.y.toFixed(2)}`).join(" ");
    const areaPath = `0,96 ${linePath} 100,96`;
    const zeroY = min < 0 ? 92 - ((0 - min) / span) * 80 : null;
    const delta = mr.closing - mr.opening;
    return { linePath, areaPath, zeroY, delta };
  }, [mr.opening, mr.closing, mr.rows, lastDay]);

  const pendingRows = mr.rows.filter((r) => !r.tx.done && r.tx.enabled);
  const previewPending = pendingRows.length > 0;
  const previewRows = previewPending ? pendingRows.slice(0, 5) : mr.rows.slice(-5).reverse();

  return (
    <div className="space-y-3.5">
      {/* Compact 2-Column Minimalist Neutral KPI Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        <CompactKpi
          icon={<Wallet className="h-4 w-4 text-primary" />}
          label={t.kCurrent}
          value={fm(mr.closingReal)}
          sub={t.kCurrentSub}
          tone={mr.closingReal < 0 ? "neg" : "pos"}
        />
        <CompactKpi
          icon={<CalendarDays className="h-4 w-4 text-primary" />}
          label={t.kEnd}
          value={fm(mr.closing)}
          sub={t.kEndSub}
          tone={mr.closing < 0 ? "neg" : "pos"}
        />
        <CompactKpi
          icon={<CircleDollarSign className="h-4 w-4 text-positive" />}
          label={t.kPlus}
          value={fm(mr.closingReal + lineAvail)}
          sub={t.kPlusSub}
        />
        <CompactKpi
          icon={<HandCoins className="h-4 w-4 text-positive" />}
          label={t.kLine}
          value={fm(lineAvail)}
          sub={t.kLineSub}
        />
      </div>

      {/* Active Debt Compact Neutral Strip */}
      <div className="flex items-center justify-between gap-3 rounded-xl border bg-card px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <BadgeDollarSign className="h-4 w-4 shrink-0 text-destructive" />
          <span className="truncate text-xs font-medium text-muted-foreground">{t.kDebt}</span>
        </div>
        <span className="font-num text-base font-semibold tabular-nums text-destructive">
          {fm(totalDebt)}
        </span>
      </div>

      {/* Balance Trend Area Card (Wallet-inspired) */}
      <section className="rounded-xl border bg-card">
        <div className="px-4 pt-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">{t.monthBalanceTrend}</h3>
            <span className="text-[11px] text-muted-foreground">{t.vsOpening}</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span
              className={`font-num text-xl font-semibold tabular-nums ${
                mr.closing < 0 ? "text-destructive" : "text-foreground"
              }`}
            >
              {fm(mr.closing)}
            </span>
            <span
              className={`font-num text-xs font-medium tabular-nums ${
                trend.delta >= 0 ? "text-positive" : "text-destructive"
              }`}
            >
              {trend.delta >= 0 ? `+${fm(trend.delta)}` : fm(trend.delta)}
            </span>
          </div>
          <div className="mt-2.5">
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="h-28 w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="tot-trend-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.01" />
                </linearGradient>
              </defs>
              {trend.zeroY !== null && (
                <line
                  x1="0"
                  x2="100"
                  y1={trend.zeroY}
                  y2={trend.zeroY}
                  className="stroke-border"
                  strokeWidth="0.8"
                  strokeDasharray="2 2"
                />
              )}
              <polygon points={trend.areaPath} fill="url(#tot-trend-fill)" />
              <polyline
                points={trend.linePath}
                fill="none"
                className="stroke-primary"
                strokeWidth="2"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <div className="mt-1 flex justify-between font-num text-[10px] text-muted-foreground tabular-nums">
              <span>{`01 ${ms}`}</span>
              <span>{`15 ${ms}`}</span>
              <span>{`${lastDay} ${ms}`}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoAnnual}
          className="mt-2.5 flex h-11 w-full items-center justify-between border-t px-4 text-xs font-medium text-primary active:bg-muted/50"
        >
          <span>{t.seeAnnual}</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </section>

      {/* Compact Bi-Weekly Summaries */}
      <div className="grid grid-cols-1 gap-2.5">
        <CompactHalfCard title={`${t.half1} · 01–15 ${ms}`} h={mr.q1} fn={fn} />
        <CompactHalfCard title={`${t.half2} · 16–${lastDay} ${ms}`} h={mr.q2} fn={fn} />
      </div>

      {/* Upcoming Pending / Recent Movements Preview */}
      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-sm font-semibold text-foreground">
            {previewPending ? t.upcomingPending : t.recentMovements}
          </h3>
          <span className="text-xs text-muted-foreground">
            <Num>
              {previewPending
                ? `${pendingRows.length} ${t.pending}`
                : `${mr.rows.length} ${t.movements}`}
            </Num>
          </span>
        </div>
        {previewRows.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-muted-foreground">
            {mr.rows.length === 0 ? t.empty : t.noPending}
          </p>
        ) : (
          <div>
            {previewRows.map((r) => {
              const sameDay = mr.rows.filter((x) => x.tx.date === r.tx.date);
              const pos = sameDay.findIndex((x) => x.tx.id === r.tx.id);
              const tag = r.tx.tagId ? (tagMap.get(r.tx.tagId) ?? null) : null;
              return (
                <MobileTxRow
                  key={r.tx.id}
                  row={r}
                  sameDayCount={sameDay.length}
                  sameDayPos={pos}
                  tag={tag}
                  loanBal={loanBal.get(r.tx.id)}
                  onEdit={onEditTx}
                  onDelete={onDeleteTx}
                />
              );
            })}
          </div>
        )}
        <button
          type="button"
          onClick={() => onGoMovements(previewPending)}
          className="flex h-11 w-full items-center justify-between border-t px-4 text-xs font-medium text-primary active:bg-muted/50"
        >
          <span>{t.showMore}</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}

function CompactKpi({
  icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone?: "pos" | "neg";
}) {
  return (
    <div className="min-w-0 rounded-xl border bg-card p-3.5">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <span className="shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div
        className={`mt-2 truncate font-num text-lg font-semibold tabular-nums ${
          tone === "pos" ? "text-positive" : tone === "neg" ? "text-destructive" : "text-foreground"
        }`}
      >
        {value}
      </div>
      {sub && <div className="mt-1 truncate text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

function CompactHalfCard({
  title,
  h,
  fn,
}: {
  title: string;
  h: Half;
  fn: (c: number) => string;
}) {
  const t = useT();
  const ok = h.closing >= 0 && h.margin >= 0;
  return (
    <div className="rounded-xl border bg-card p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="truncate text-xs font-semibold text-foreground">
          <Num>{title}</Num>
        </h4>
        <span
          className={`shrink-0 text-[11px] font-medium ${
            ok ? "text-positive" : "text-destructive"
          }`}
        >
          {ok ? t.solvent : t.deficit}
        </span>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-2.5">
        {(
          [
            [t.income, h.income, "text-positive"],
            [t.expense, h.expense, "text-foreground"],
            [t.margin, h.margin, h.margin < 0 ? "text-destructive" : "text-positive"],
            [t.closing, h.closing, h.closing < 0 ? "text-destructive" : "text-foreground"],
          ] as const
        ).map(([l, v, c]) => (
          <div key={l} className="min-w-0">
            <div className="truncate text-[11px] text-muted-foreground">{l}</div>
            <div className={`font-num text-sm font-medium tabular-nums ${c}`}>
              {(l === t.margin && v > 0 ? "+" : "") + fn(v)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MobileFab({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="fixed bottom-5 right-5 z-30 grid h-14 w-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25 transition-transform active:scale-95 md:hidden"
    >
      <Plus className="h-6 w-6" strokeWidth={2.5} />
    </button>
  );
}
