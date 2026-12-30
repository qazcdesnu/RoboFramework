// 계좌 화면의 판단과 셈이다. 표시만 App.vue에 두고 값은 여기서 만든다.
// 금액은 받은 글을 그대로 끊어 쓰고, 비율 셈에만 Number를 쓴다.
// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙

import type {
  AccountCurrency,
  AccountResponse,
  DashboardData,
  DashboardResult,
  HistoryResponse,
  LoadFailure,
  OrderRow,
  SafetyResponse,
  StopResult,
  TargetsResponse,
} from "../main/contract";

const UNKNOWN = "—";
const UNAVAILABLE = "조회 불가";
const DECIMAL = /^([+-]?)(\d+)(?:\.(\d+))?$/;

function toNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function groupDigits(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function formatWon(value: string | null | undefined, signed = false): string {
  return formatMoney(value, "원", signed, false);
}

function formatMoney(value: string | null | undefined, suffix: string, signed: boolean, fixed: boolean): string {
  const match = typeof value === "string" ? DECIMAL.exec(value.trim()) : null;
  if (match === null) {
    return UNKNOWN;
  }
  const [, sign, whole, fraction] = match;
  const digits = (fraction ?? "").slice(0, 2);
  const cut = fixed ? digits.padEnd(2, "0") : digits.replace(/0+$/, "");
  const zero = /^0+$/.test(whole) && /^0*$/.test(cut);
  const mark = sign === "-" && !zero ? "−" : signed && !zero ? "+" : "";
  const body = groupDigits(whole.replace(/^0+(?=\d)/, ""));
  return `${mark}${body}${cut === "" ? "" : `.${cut}`}${suffix}`;
}

// @doc: knowledge/semantic/design/Desktop.md#91-국내미국-보유와-잔고-예시
export function formatAccountMoney(value: string | null, currency: AccountCurrency): string {
  const text = currency === "USD" ? formatMoney(value, " USD", false, true) : formatWon(value);
  return text === UNKNOWN ? UNAVAILABLE : text;
}

function decimalParts(value: string | null): { units: bigint; scale: number } | null {
  const match = typeof value === "string" ? DECIMAL.exec(value.trim()) : null;
  if (match === null) return null;
  const [, sign, whole, fraction = ""] = match;
  return { units: BigInt(`${sign}${whole}${fraction}`), scale: fraction.length };
}

// @doc: knowledge/semantic/design/Desktop.md#91-국내미국-보유와-잔고-예시
export function formatKrwEquivalent(usd: string | null, rate: string | null): string {
  const amount = decimalParts(usd);
  const fx = decimalParts(rate);
  if (amount === null || fx === null || fx.units <= 0n) return UNAVAILABLE;

  const units = amount.units * fx.units;
  const negative = units < 0n;
  const scale = amount.scale + fx.scale;
  const digits = String(negative ? -units : units).padStart(scale + 1, "0");
  const decimal = scale === 0 ? digits : `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
  return formatWon(negative ? `-${decimal}` : decimal);
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function formatPercent(
  ratio: string | number | null | undefined,
  digits = 1,
  signed = false,
): string {
  const number = toNumber(ratio);
  if (number === null) {
    return UNKNOWN;
  }
  const text = (Math.abs(number) * 100).toFixed(digits);
  const zero = Number(text) === 0;
  const mark = number < 0 && !zero ? "−" : signed && !zero ? "+" : "";
  return `${mark}${text}%`;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function formatKst(iso: string | null | undefined): string {
  if (iso === null || iso === undefined || iso === "") {
    return UNKNOWN;
  }
  const time = Date.parse(iso);
  if (Number.isNaN(time)) {
    return UNKNOWN;
  }
  const kst = new Date(time + 9 * 3600000);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일 ${pad(kst.getUTCHours())}:${pad(kst.getUTCMinutes())}`;
}

function kstDay(iso: string | null): string | null {
  if (iso === null) {
    return null;
  }
  const time = Date.parse(iso);
  return Number.isNaN(time) ? null : new Date(time + 9 * 3600000).toISOString().slice(0, 10);
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export interface Banner {
  label: string;
  tone: "paper" | "live" | "unknown";
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function modeBanner(mode: string | null | undefined): Banner {
  if (mode === "paper") {
    return { label: "모의매매", tone: "paper" };
  }
  if (mode === "live") {
    return { label: "실제 매매 · 실제 돈", tone: "live" };
  }
  return { label: "계좌 종류 모름", tone: "unknown" };
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function stockLabel(symbol: string, name?: string | null): string {
  const trimmed = name?.trim();
  return trimmed ? `${trimmed} ${symbol}` : symbol;
}

// 위험 관리의 거부 까닭(RejectReason)을 쉬운 글로. 모르는 이름은 그대로 보인다.
const REASONS: Record<string, string> = {
  order_value: "주문 한 번의 한도를 넘음",
  daily_order_value: "하루 주문 금액 한도를 넘음",
  daily_order_count: "하루 주문 수 한도를 넘음",
  position_weight: "한 종목 비중 한도를 넘음",
  price_deviation: "기준가와 너무 다른 가격",
  daily_loss: "하루 손실 한도에 닿음",
  total_loss: "누적 손실 한도에 닿음",
  halted: "긴급 정지 중",
  bad_settings: "위험 관리 설정을 읽지 못함",
  currency: "계좌와 다른 통화",
  no_price: "기준 가격이 없음",
  insufficient_cash: "주문할 현금이 모자람",
  oversell: "가진 것보다 많이 팔려 함",
};

// 화면이 쉬운 글을 아는 거부 까닭 이름(위험 관리의 RejectReason 13개).
// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export const KNOWN_REASONS: readonly string[] = Object.keys(REASONS);

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function reasonLabel(code: string): string {
  return REASONS[code] ?? code;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function targetsLabel(targets: TargetsResponse | null): string {
  if (targets === null || targets.status !== "ok") {
    return UNKNOWN;
  }
  const parts = [`${targets.day ?? UNKNOWN} 목표`];
  if (targets.attempt !== null) {
    parts.push(`예측 모델 ${targets.attempt}번`);
  }
  if (targets.allocation_trial !== null) {
    parts.push(`강화학습 운용 ${targets.allocation_trial}번`);
  }
  return parts.join(" · ");
}

// 그래프 눈금용 짧은 금액: 990만원, 1억 2,000만원.
// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function formatCompactWon(value: number): string {
  if (!Number.isFinite(value)) {
    return UNKNOWN;
  }
  const sign = value < 0 ? "−" : "";
  const abs = Math.abs(value);
  const eok = Math.floor(abs / 1e8);
  const man = (abs - eok * 1e8) / 1e4;
  const manText = Number.isInteger(Math.round(man * 10) / 10) ? groupDigits(String(Math.round(man))) : (Math.round(man * 10) / 10).toFixed(1);
  if (eok > 0) {
    return man === 0 ? `${sign}${groupDigits(String(eok))}억원` : `${sign}${groupDigits(String(eok))}억 ${manText}만원`;
  }
  return `${sign}${manText}만원`;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function changeTitle(change: Change | null): string {
  if (change === null || change.isToday) {
    return "오늘 바뀐 금액";
  }
  return `${shortDay(change.day)} 계좌 조회의 바뀐 금액`;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function cashWeight(account: AccountResponse | null): number | null {
  if (account === null || account.status !== "ok") {
    return null;
  }
  const equity = toNumber(account.equity);
  const cash = toNumber(account.cash);
  if (equity === null || cash === null || equity <= 0) {
    return null;
  }
  return cash / equity;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export interface Change {
  amount: string;
  rate: number | null;
  since: string;
  transfers: number;
  // 계좌 조회의 한국 날짜와, 그 날이 오늘인지. 오늘이 아니면 화면은 "오늘 바뀐 금액"이라 하지 않는다.
  day: string;
  isToday: boolean;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function todayChange(
  account: AccountResponse | null,
  history: HistoryResponse | null,
  now: Date = new Date(),
): Change | null {
  if (account === null || history === null || account.status !== "ok" || history.status !== "ok") {
    return null;
  }
  const equity = toNumber(account.equity);
  const today = kstDay(account.as_of);
  if (equity === null || today === null) {
    return null;
  }
  const before = history.days.filter((day) => day.day < today && toNumber(day.equity) !== null);
  const last = before[before.length - 1];
  if (last === undefined) {
    return null;
  }
  const moved = history.transfers
    .filter((transfer) => transfer.day > last.day && transfer.day <= today)
    .reduce((sum, transfer) => sum + (toNumber(transfer.amount) ?? 0), 0);
  const previous = Number(last.equity);
  const amount = equity - previous - moved;
  return {
    amount: String(Math.round(amount)),
    rate: previous > 0 ? amount / previous : null,
    since: last.day,
    transfers: moved,
    day: today,
    isToday: today === kstDay(now.toISOString()),
  };
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export interface WeightGap {
  symbol: string;
  label: string;
  target: number | null;
  actual: number | null;
  gap: number | null;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function weightGaps(targets: TargetsResponse | null, account: AccountResponse | null): WeightGap[] {
  const equity = account?.status === "ok" ? toNumber(account.equity) : null;
  const usable = equity !== null && equity > 0;
  const rows = new Map<string, WeightGap>();
  const haveTargets = targets !== null && targets.status === "ok";
  if (haveTargets) {
    for (const row of targets.weights) {
      rows.set(row.symbol, {
        symbol: row.symbol,
        label: stockLabel(row.symbol, row.name),
        target: toNumber(row.weight),
        actual: usable ? 0 : null,
        gap: null,
      });
    }
  }
  if (account !== null && account.status === "ok") {
    for (const position of account.positions) {
      const value = toNumber(position.value);
      const actual = usable && value !== null ? value / (equity as number) : null;
      const existing = rows.get(position.symbol);
      rows.set(position.symbol, {
        symbol: position.symbol,
        label: position.name?.trim() ? stockLabel(position.symbol, position.name) : (existing?.label ?? position.symbol),
        target: existing?.target ?? (haveTargets ? 0 : null),
        actual,
        gap: null,
      });
    }
  }
  const list = [...rows.values()];
  const cash = cashWeight(account);
  if (haveTargets || cash !== null) {
    list.push({ symbol: "현금", label: "현금", target: haveTargets ? toNumber(targets.cash) : null, actual: cash, gap: null });
  }
  for (const row of list) {
    row.gap = row.target !== null && row.actual !== null ? row.actual - row.target : null;
  }
  return list.sort((a, b) => Math.abs(b.gap ?? 0) - Math.abs(a.gap ?? 0));
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export interface Chart {
  path: string;
  baselineY: number | null;
  points: Array<{ x: number; y: number; day: string; value: number; transfer: boolean }>;
  min: number;
  max: number;
  yTicks: Array<{ y: number; label: string }>;
  xLabels: Array<{ x: number; label: string }>;
  zeroBased: boolean;
  left: number;
}

function niceStep(rough: number): number {
  const power = 10 ** Math.floor(Math.log10(rough));
  const unit = rough / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 2.5 ? 2.5 : unit <= 5 ? 5 : 10;
  return nice * power;
}

function shortDay(day: string): string {
  const [, month, date] = day.split("-");
  return `${Number(month)}월 ${Number(date)}일`;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function equityChart(history: HistoryResponse | null, width: number, height: number): Chart | null {
  if (history === null || history.status !== "ok") {
    return null;
  }
  const days = history.days
    .map((day) => ({ day: day.day, value: toNumber(day.equity) }))
    .filter((day): day is { day: string; value: number } => day.value !== null);
  if (days.length < 2) {
    return null;
  }
  const baseline = toNumber(history.baseline_equity);
  const values = days.map((day) => day.value).concat(baseline === null ? [] : [baseline]);
  let low = Math.min(...values);
  let high = Math.max(...values);
  if (low === high) {
    low -= 1;
    high += 1;
  }
  // 눈금이 딱 떨어지게 세로 범위를 넓힌다. 0에서 시작하지 않는다(zeroBased).
  const step = niceStep((high - low) / 4);
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  const left = 72;
  const pad = 8;
  const bottom = 22;
  const plotHeight = height - pad - bottom;
  const y = (value: number): number => Number((pad + plotHeight * (1 - (value - min) / (max - min))).toFixed(2));
  const x = (i: number): number => Number((left + ((width - left - pad) * i) / (days.length - 1)).toFixed(2));
  const transfers = new Set(history.transfers.map((transfer) => transfer.day));
  const points = days.map((day, i) => ({
    x: x(i),
    y: y(day.value),
    day: day.day,
    value: day.value,
    transfer: transfers.has(day.day),
  }));
  const yTicks: Chart["yTicks"] = [];
  for (let value = min; value <= max + step / 2; value += step) {
    yTicks.push({ y: y(value), label: formatCompactWon(value) });
  }
  const picks = [...new Set([0, Math.round((days.length - 1) / 3), Math.round(((days.length - 1) * 2) / 3), days.length - 1])];
  return {
    path: points.map((point, i) => `${i === 0 ? "M" : "L"}${point.x} ${point.y}`).join(" "),
    baselineY: baseline === null ? null : y(baseline),
    points,
    min,
    max,
    yTicks,
    xLabels: picks.map((i) => ({ x: x(i), label: shortDay(days[i].day) })),
    zeroBased: min === 0,
    left,
  };
}

const RESULTS: Record<string, string> = {
  placed: "접수",
  place_failed: "실패",
  unknown: "결과 모름",
  rejected: "위험 관리가 막음",
};

// 증권사가 받았지만 거부하거나 취소한 주문은 "접수"로 보이지 않는다.
const BROKER_CLOSED: Record<string, string> = {
  rejected: "증권사가 거부",
  cancelled: "취소됨",
};

function orderResult(order: OrderRow): string {
  if (order.result === "placed") {
    const closed = BROKER_CLOSED[order.broker_status ?? ""];
    if (closed !== undefined) {
      return closed;
    }
  }
  return RESULTS[order.result] ?? order.result;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export interface OrderLine {
  id: string;
  day: string;
  symbol: string;
  side: string;
  quantity: string;
  result: string;
  warn: boolean;
  filled: string;
  averagePrice: string;
  reasons: string;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function orderRows(orders: OrderRow[]): OrderLine[] {
  return orders.map((order) => ({
    id: order.client_order_id,
    day: order.day,
    symbol: stockLabel(order.symbol, order.name),
    side: order.side === "buy" ? "매수" : order.side === "sell" ? "매도" : UNKNOWN,
    quantity: order.quantity,
    result: orderResult(order),
    warn: order.result !== "placed" || BROKER_CLOSED[order.broker_status ?? ""] !== undefined,
    filled: `${order.filled_quantity}/${order.quantity}`,
    averagePrice: formatWon(order.average_price),
    reasons: order.reasons.map(reasonLabel).join(", "),
  }));
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export interface SafetyView {
  // running: 정지가 꺼져 있다고 엔진이 답함. halted: 긴급 정지가 켜져 있음.
  // settings_broken: 위험 관리 설정을 읽지 못함(긴급 정지와 다르다). unknown: 정지 여부를 모름.
  state: "running" | "halted" | "settings_broken" | "unknown";
  headline: string;
  detail: string;
  usage: number | null;
  usageLine: string | null;
  // 긴급 정지가 켜져 있다고 확인됐는지. 참일 때만 정지 단추 대신 해제 명령을 보인다.
  emergencyHalted: boolean;
}

const RISK_UNKNOWN =
  "엔진이 위험 관리 설정을 몰라 긴급 정지가 켜져 있는지 알 수 없다. 이대로는 이 앱의 긴급 정지도 걸리지 않는다. 시작 화면에서 엔진을 다시 띄우거나 엔진에 ROBOFRAMEWORK_RISK_SETTINGS를 정한다.";

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function safetySummary(safety: SafetyResponse | null, live = false): SafetyView | null {
  if (safety === null || safety.status === "empty") {
    return null;
  }
  if (safety.settings_ok === false && typeof safety.halted !== "boolean") {
    // EngineApi 2.6: API가 매매 쪽의 설정을 모르면 halted가 null이다. 주문이 막혀 있다고 하지 않는다.
    return {
      state: "unknown",
      headline: "정지 여부 모름",
      detail: `${RISK_UNKNOWN}${safety.problem ? ` (엔진의 글: ${safety.problem})` : ""}`,
      usage: null,
      usageLine: null,
      emergencyHalted: false,
    };
  }
  if (safety.settings_ok === false && !live) {
    // EngineApi 2.6: 설정을 읽지 못하면 엔진이 모든 주문을 거부한다고 답한다. 긴급 정지 파일과는 다르다.
    return {
      state: "settings_broken",
      headline: "위험 관리 설정 오류",
      detail: `위험 관리 설정을 읽지 못했다. 엔진은 이때 모든 주문을 거부한다고 답했다. ${safety.problem ?? ""}`.trim(),
      usage: null,
      usageLine: null,
      emergencyHalted: false,
    };
  }
  const limit = toNumber(safety.limits?.max_daily_order_value ?? null);
  const used = toNumber(safety.used?.ordered_value_today ?? null);
  const usage = limit !== null && used !== null && limit > 0 ? used / limit : null;
  const usageLine =
    used === null || limit === null
      ? null
      : `오늘 주문 ${formatWon(safety.used?.ordered_value_today ?? null)} / 하루 한도 ${formatWon(String(safety.limits?.max_daily_order_value))} (${formatPercent(usage, 1)})`;
  // 주문 기록만 깨졌으면(broken인데 설정은 읽힘) 정지 여부는 그대로 보이고 까닭을 덧붙인다.
  const recordNote = safety.status === "broken" ? ` · ${live ? "안전 자료 일부를 읽을 수 없음" : "주문 기록을 읽을 수 없음"}: ${safety.problem ?? "까닭 모름"}` : "";
  if (safety.halted === true) {
    const reason = safety.halt?.reason ?? safety.halt?.note ?? "까닭 없음";
    return {
      state: "halted",
      headline: "긴급 정지 켜짐",
      detail: `${reason} · ${formatKst(safety.halt?.halted_at ?? null)}${recordNote}`,
      usage,
      usageLine,
      emergencyHalted: true,
    };
  }
  if (safety.halted === false) {
    return {
      state: "running",
      headline: live ? "긴급 정지 꺼짐" : "정상",
      detail: safety.status === "broken" ? `정지 꺼짐${recordNote}` : live && safety.used?.order_count_today == null ? "오늘 주문 수 모름" : `오늘 주문 ${safety.used?.order_count_today ?? 0}건`,
      usage,
      usageLine,
      emergencyHalted: false,
    };
  }
  return {
    state: "unknown",
    headline: "정지 여부 모름",
    detail: `엔진이 정지 여부를 알려 주지 않았다.${recordNote}`,
    usage,
    usageLine,
    emergencyHalted: false,
  };
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function stopOutcomeLine(result: StopResult): string {
  if (result.outcome === "stopped") {
    const head = result.alreadyHalted ? "이미 정지돼 있다." : "정지했다.";
    return result.message ? `${head} ${result.message}` : head;
  }
  if (result.outcome === "not_stopped") {
    return result.message ?? "정지되지 않았다. 주문이 계속 나갈 수 있다.";
  }
  return result.message ?? "정지되지 않았을 수 있다. 증권사 앱과 엔진 상태를 확인한다.";
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export interface ViewState {
  loading: boolean;
  source: DashboardResult["source"] | null;
  data: DashboardData | null;
  dataFetchedAt: string | null;
  lastAttemptAt: string | null;
  failure: LoadFailure | null;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export const SAME_FAILURE = "위와 같은 까닭으로 읽지 못했다.";

// 같은 오류 글을 두 번 보이지 않는다. 이미 보이는 글과 같으면 짧은 글로 바꾼다.
// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function repeatedFailure(text: string | null, shown: ReadonlyArray<string | null | undefined>): string | null {
  if (text === null || text === "") {
    return text;
  }
  return shown.some((item) => item === text) ? SAME_FAILURE : text;
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function initialState(): ViewState {
  return { loading: true, source: null, data: null, dataFetchedAt: null, lastAttemptAt: null, failure: null };
}

// @doc: knowledge/semantic/design/Desktop.md#52-표시-규칙
export function applyResult(state: ViewState, result: DashboardResult): ViewState {
  if (result.failure === null && result.data !== null) {
    return {
      loading: false,
      source: result.source,
      data: result.data,
      dataFetchedAt: result.fetchedAt,
      lastAttemptAt: result.fetchedAt,
      failure: null,
    };
  }
  // 닿지 못해도 마지막 자료는 그대로 두고, 그 자료가 언제 것인지 함께 보인다.
  return {
    ...state,
    loading: false,
    source: result.source,
    lastAttemptAt: result.fetchedAt,
    failure: result.failure ?? { kind: "bad_response", message: "엔진의 답을 읽을 수 없다." },
  };
}
