// 엔진 없이 화면을 보이는 예시 자료다. EngineApi.md 2절의 예시를 바탕으로 했다. 파일을 쓰지 않는다.
// @doc: knowledge/semantic/design/Desktop.md#44-예시-자료

import type { AccountReachReport, AccountsResult, LiveToday, TradingAccount } from "./accounts.js";
import type {
  AutoTradingChange,
  AutoTradingResponse,
  AutoTradingResult,
  AutoTradingSource,
  AuthResult,
  AuthSessionResult,
  AuthSource,
  KeyChangeResult,
  KeyReach,
  KeyRow,
  KeySource,
  KeysResult,
  ModelSource,
  ModelCandidatesSource,
  LauncherSource,
  AccountResponse,
  MarketSnapshot,
  DashboardData,
  DashboardResult,
  DashboardSource,
  DockerCleanupSource,
  AgentSource,
  AgentScoreboardSource,
  FillCompareSource,
  HistoryDay,
  HistoryResponse,
  OrdersResponse,
  SafetyResponse,
  StopResult,
  TargetsResponse,
} from "./contract.js";
import { sampleAgents } from "./sampleAgents.js";
import { sampleScoreboard } from "./sampleScoreboard.js";
import { sampleDockerCleanup } from "./sampleCleanup.js";
import { sampleFillCompare } from "./sampleFillCompare.js";
import { sampleLauncher } from "./sampleLauncher.js";
import { sampleModels } from "./sampleModels.js";
import { sampleCandidates } from "./sampleCandidates.js";

const AS_OF = "2026-12-28T00:05:12+00:00";
const US_HOLDINGS_AS_OF = "2026-12-28T04:00:02+00:00";

// 예시의 종목 이름. 엔진이 name을 주기 전의 모양도 보이려고 하나(069500)는 이름을 비운다.
const NAMES: Record<string, string> = {
  "005930": "삼성전자",
  "000660": "SK하이닉스",
  "035420": "NAVER",
  "051910": "LG화학",
};

const POSITIONS: Array<[string, number, number, number]> = [
  // 종목, 수량, 평균가, 현재가
  ["005930", 10, 70000, 71000],
  ["000660", 4, 180000, 176500],
  ["035420", 3, 210000, 214000],
  ["051910", 1, 395000, 401000],
  ["069500", 12, 36500, 36800],
];
const CASH = 6998950;
const HOLIDAYS = new Set(["2026-12-25"]);
const BASELINE = 10000000;

function account(): AccountResponse {
  const positions = POSITIONS.map(([symbol, quantity, average, price]) => {
    const profit = (price - average) * quantity;
    return {
      symbol,
      name: NAMES[symbol] ?? null,
      asset_class: symbol === "069500" ? "etf" : "stock",
      quantity: String(quantity),
      average_price: String(average),
      price: String(price),
      value: String(price * quantity),
      profit: String(profit),
      profit_rate: (profit / (average * quantity)).toFixed(7).replace(/0+$/, "").replace(/\.$/, ""),
    };
  });
  const holdings = positions.reduce((sum, row) => sum + Number(row.value), 0);
  return {
    status: "ok",
    as_of: AS_OF,
    problem: null,
    mode: "paper",
    equity: String(CASH + holdings),
    cash: String(CASH),
    available_cash: String(CASH),
    holdings_value: String(holdings),
    // 12월 25일은 휴장, 26·27일은 주말이라 마지막 거래일은 24일이다.
    prices_as_of: "2026-12-24",
    positions,
  };
}

function sampleMarketSnapshot(domestic: AccountResponse): MarketSnapshot {
  const positions: MarketSnapshot["positions"] = domestic.positions.map((row) => ({
    market: "KR",
    exchange: "KRX",
    currency: "KRW",
    symbol: row.symbol,
    name: row.name ?? null,
    quantity: row.quantity,
    value: row.value,
  }));
  return {
    us_status: "ok",
    us_as_of: US_HOLDINGS_AS_OF,
    usd_krw_rate: "1350.25",
    balances: [
      { currency: "KRW", cash: domestic.cash, holdings_value: domestic.holdings_value },
      { currency: "USD", cash: "1500.25", holdings_value: "1363.15" },
    ],
    positions: [
      ...positions,
      { market: "US", exchange: "NASDAQ", currency: "USD", name: "애플", symbol: "AAPL", quantity: "5.5", value: "1234.75" },
      { market: "US", exchange: "NYSE", currency: "USD", name: "코카콜라", symbol: "KO", quantity: "2", value: "128.40" },
    ],
  };
}

function targets(): TargetsResponse {
  return {
    status: "ok",
    as_of: "2026-12-27T22:31:04+00:00",
    problem: null,
    day: "2026-12-28",
    close_day: "2026-12-24",
    attempt: 33,
    weights: [
      { symbol: "000660", name: NAMES["000660"] ?? null, asset_class: "stock", weight: "0.08" },
      { symbol: "005930", name: NAMES["005930"] ?? null, asset_class: "stock", weight: "0.07" },
      { symbol: "035420", name: NAMES["035420"] ?? null, asset_class: "stock", weight: "0.06" },
      { symbol: "051910", name: NAMES["051910"] ?? null, asset_class: "stock", weight: "0.05" },
      { symbol: "069500", name: NAMES["069500"] ?? null, asset_class: "etf", weight: "0.04" },
    ],
    cash: "0.7",
    portfolios: [
      { name: "momentum", weight: "0.17" },
      { name: "value", weight: "0.13" },
    ],
    portfolio_cash: "0.7",
    allocation_trial: 3,
  };
}

function orders(): OrdersResponse {
  const base = {
    run_id: "2026-12-28-daily",
    day: "2026-12-28",
    order_type: "market",
    limit_price: null,
  };
  return {
    status: "ok",
    as_of: "2026-12-28T06:40:00+00:00",
    problem: null,
    from: "2026-11-28",
    to: "2026-12-28",
    orders: [
      {
        ...base,
        client_order_id: "20261228-daily-004",
        symbol: "051910",
        name: NAMES["051910"] ?? null,
        side: "buy",
        quantity: "1",
        order_value: "401000",
        result: "unknown",
        broker_status: null,
        submitted_at: "2026-12-28T00:01:09+00:00",
        reasons: [],
        filled_quantity: "0",
        average_price: null,
        filled_as_of: null,
      },
      {
        ...base,
        client_order_id: "20261228-daily-003",
        symbol: "000660",
        name: NAMES["000660"] ?? null,
        side: "buy",
        quantity: "30",
        order_value: "5295000",
        result: "rejected",
        broker_status: null,
        submitted_at: null,
        reasons: ["order_value"],
        filled_quantity: "0",
        average_price: null,
        filled_as_of: null,
      },
      {
        ...base,
        client_order_id: "20261228-daily-002",
        symbol: "035420",
        name: NAMES["035420"] ?? null,
        side: "buy",
        quantity: "5",
        order_value: "1070000",
        result: "placed",
        broker_status: "pending",
        submitted_at: "2026-12-28T00:01:07+00:00",
        reasons: [],
        filled_quantity: "3",
        average_price: "210000",
        filled_as_of: "2026-12-28T06:40:00+00:00",
      },
      {
        ...base,
        client_order_id: "20261228-daily-001",
        symbol: "005930",
        name: NAMES["005930"] ?? null,
        side: "buy",
        quantity: "10",
        order_value: "710000",
        result: "placed",
        broker_status: "pending",
        submitted_at: "2026-12-28T00:01:05+00:00",
        reasons: [],
        filled_quantity: "10",
        average_price: "70000",
        filled_as_of: "2026-12-28T06:40:00+00:00",
      },
    ],
  };
}

function history(equity: number): HistoryResponse {
  const days: HistoryDay[] = [];
  const start = Date.UTC(2026, 10, 16);
  let value = BASELINE;
  let index = 0;
  for (let time = start; days.length < 29; time += 86400000) {
    const date = new Date(time);
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6 || HOLIDAYS.has(date.toISOString().slice(0, 10))) {
      continue;
    }
    // 정해진 흔들림이라 그림이 늘 같다.
    value = Math.round(value * (1 + Math.sin(index * 1.7) * 0.004 + 0.0004));
    index += 1;
    const day = date.toISOString().slice(0, 10);
    const cash = Math.round(value * 0.7);
    days.push({
      day,
      equity: String(value),
      cash: String(cash),
      holdings_value: String(value - cash),
      taken_at: `${day}T00:05:00+00:00`,
    });
  }
  const cash = CASH;
  days.push({
    day: "2026-12-28",
    equity: String(equity),
    cash: String(cash),
    holdings_value: String(equity - cash),
    taken_at: AS_OF,
  });
  return {
    status: "ok",
    as_of: AS_OF,
    problem: null,
    from: "2026-09-29",
    to: "2026-12-28",
    baseline_equity: String(BASELINE),
    days,
    transfers: [],
  };
}

function safety(halt: { halted_at: string; reason: string } | null): SafetyResponse {
  return {
    status: "ok",
    as_of: "2026-12-28T00:10:00+00:00",
    problem: null,
    halted: halt !== null,
    halt,
    settings_ok: true,
    today: "2026-12-28",
    limits: {
      max_daily_loss: "0.03",
      max_total_loss: "0.15",
      // 실제 모의 계좌의 설정과 같다: 주문 한 번 200만 원, 하루 1,000만 원.
      max_order_value: "2000000",
      max_daily_order_value: "10000000",
      max_position_weight: "0.2",
      max_daily_order_count: 100,
      max_price_deviation: "0.05",
    },
    used: {
      ordered_value_today: "2181000",
      order_count_today: 3,
      day_start_equity: "9978000",
      baseline_equity: String(BASELINE),
    },
  };
}

// @doc: knowledge/semantic/design/Desktop.md#44-예시-자료
export function sampleDashboard(halt: { halted_at: string; reason: string } | null = null, mixedHoldings = false): DashboardData {
  const current = account();
  if (mixedHoldings) current.market_snapshot = sampleMarketSnapshot(current);
  return {
    account: current,
    targets: targets(),
    orders: orders(),
    history: history(Number(current.equity)),
    safety: safety(halt),
  };
}

// @doc: knowledge/semantic/design/Desktop.md#44-예시-자료
export function createSampleSource(
  now: () => Date = () => new Date(),
  engineScene: string | null = null,
  autoScene: string | null = null,
  cleanupScene: string | null = null,
  agentScene: string | null = null,
  fillScene: string | null = null,
  keyScene: string | null = null,
  scoreboardScene: string | null = null,
  candidatesScene: string | null = null,
  accountScene: string | null = null,
): DashboardSource &
  AuthSource &
  KeySource &
  ModelSource &
  ModelCandidatesSource &
  LauncherSource &
  AutoTradingSource &
  DockerCleanupSource &
  AgentSource &
  AgentScoreboardSource &
  FillCompareSource {
  let halt: { halted_at: string; reason: string } | null = null;
  // 예시 회원 계정: 메모리에만 두고 비밀번호는 견주기만 하고 남기지 않는다.
  let signedInEmail: string | null = null;
  const auth = sampleAuth(
    () => signedInEmail,
    (email) => {
      signedInEmail = email;
    },
  );
  const keys = sampleKeys(now, keyScene);
  const mixedHoldings = accountScene === "mixed-holdings";
  const emptyHoldings = accountScene === "empty-holdings";
  const failedHoldings = accountScene === "failed-holdings";
  const dual = accountScene !== null && !mixedHoldings && !emptyHoldings && !failedHoldings;
  const liveSetup = accountScene === "not-given" ? "not_given" : accountScene === "partial" ? "partial" : "ready";
  let liveHalt: { halted_at: string; reason: string } | null = null;
  let liveEnabled: boolean | null = accountScene === "unknown" || liveSetup !== "ready" ? null : true;
  const auto = sampleAutoTrading(autoScene ?? (dual ? "off" : null), now);
  const together = liveSetup !== "not_given";
  const folderStatus = { status: "same", code: null } as const;
  return {
    ...auth,
    ...keys,
    ...sampleModels(),
    ...sampleCandidates(candidatesScene),
    ...sampleLauncher(engineScene, now),
    ...auto,
    ...sampleDockerCleanup(cleanupScene, now),
    ...sampleAgents(agentScene, now),
    ...sampleScoreboard(scoreboardScene),
    ...sampleFillCompare(fillScene),
    ...(dual ? {
      async loadAccounts(): Promise<AccountsResult> {
        return { kind: "supported", accounts: [
          { account: "paper", setup: "ready", missing: [] },
          { account: "live", setup: liveSetup, missing: liveSetup === "partial" ? ["ROBOFRAMEWORK_LIVE_TRADING_DIR"] : [] },
        ] };
      },
      async loadLiveToday(): Promise<LiveToday> {
        const asOf = now();
        const unknown = accountScene === "unknown" || liveSetup !== "ready";
        const locked = accountScene === "locked";
        return {
          account: "live", day: new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(asOf),
          as_of: asOf.toISOString(), status: unknown ? "broken" : "ok", problem: unknown ? "예시 계좌 자료를 읽을 수 없습니다." : null,
          question: { state: unknown ? null : "waiting", asked_at: asOf.toISOString(), expires_at: unknown ? null : new Date(asOf.getTime() + 15 * 60000).toISOString() },
          order: { state: unknown ? null : "not_yet", detail: null },
          lock: { state: unknown ? null : locked ? "locked" : accountScene === "running" ? "running" : "open", since: locked ? asOf.toISOString() : null, cause: locked ? "unreadable" : null, message: null },
          permit: { state: "valid", level: "ask", from: "2027-02-25", until: "2027-04-10", max_account_value: "3600000" },
        };
      },
      async loadAccountReach(): Promise<AccountReachReport> {
        const live = liveSetup === "ready" ? folderStatus : { status: "unknown" as const, code: null };
        return { status: live.status, accounts: { paper: { halt: folderStatus, auto_trading: folderStatus }, live: { halt: live, auto_trading: live } } };
      },
      async loadAutoTrading(account?: TradingAccount): Promise<AutoTradingResult> {
        return account === "live"
          ? { state: { enabled: liveEnabled, changed_at: null, changed_by: null, reason: null, problem: liveEnabled === null ? "예시 스위치를 읽을 수 없습니다." : null }, failure: null }
          : auto.loadAutoTrading();
      },
      async setAutoTrading(enabled: boolean, reason: string): Promise<AutoTradingChange> {
        const result = await auto.setAutoTrading(enabled, reason);
        if (result.outcome !== "changed" || !together) return result;
        if (!enabled && liveSetup === "ready") liveEnabled = false;
        return {
          ...result, outcome: !enabled && liveEnabled !== false ? "unknown" : "changed",
          accounts: {
            paper: { enabled: result.state?.enabled ?? null, code: null },
            live: { enabled: liveEnabled, code: liveEnabled === null ? "account_not_configured" : null },
          },
        };
      },
    } : {}),
    async loadDashboard(account?: TradingAccount): Promise<DashboardResult> {
      const data = sampleDashboard(account === "live" ? liveHalt : halt, mixedHoldings);
      if (emptyHoldings) {
        const current = data.account;
        data.account = {
          ...current, equity: current.cash, holdings_value: "0", positions: [],
          market_snapshot: {
            us_status: "ok",
            us_as_of: US_HOLDINGS_AS_OF,
            usd_krw_rate: "1350.25",
            positions: [],
            balances: [
              { currency: "KRW", cash: current.cash, holdings_value: "0" },
              { currency: "USD", cash: "0", holdings_value: "0" },
            ],
          },
        };
        data.history = history(Number(current.cash));
      } else if (failedHoldings) {
        data.account = {
          ...data.account, status: "broken", as_of: null, problem: "예시 계좌를 읽을 수 없습니다.",
          equity: null, cash: null, available_cash: null, holdings_value: null, prices_as_of: null, positions: [],
        };
      }
      if (account === "live") {
        data.account.mode = "live";
        if (accountScene === "unknown" || liveSetup !== "ready") {
          Object.assign(data.account, { status: "broken", equity: null, cash: null, available_cash: null, holdings_value: null, positions: [] });
          Object.assign(data.safety, { status: "broken", halted: null, halt: null, settings_ok: false, limits: null, used: null });
          Object.assign(data.targets, { status: "broken", weights: [], cash: null, portfolios: [] });
          Object.assign(data.history, { status: "broken", days: [], transfers: [], baseline_equity: null });
          Object.assign(data.orders, { status: "broken", orders: [] });
        }
      }
      return { source: "sample", fetchedAt: now().toISOString(), data, failure: null };
    },
    async stopTrading(reason: string): Promise<StopResult> {
      const already = halt !== null;
      if (halt === null) {
        const trimmed = reason.trim();
        halt = { halted_at: now().toISOString(), reason: trimmed === "" ? "desktop" : `desktop: ${trimmed}` };
      }
      const liveAlready = liveHalt !== null;
      if (dual && liveSetup === "ready" && liveHalt === null) liveHalt = halt;
      if (dual && together) {
        const stopped = liveHalt !== null;
        return {
          outcome: stopped ? "stopped" : "maybe", stopped, alreadyHalted: already && liveAlready,
          haltedAt: halt.halted_at, message: "예시 자료라 실제로 정지하지 않았다.",
          accounts: {
            paper: { stopped: true, already_halted: already, code: null },
            live: { stopped: stopped ? true : null, already_halted: stopped ? liveAlready : null, code: stopped ? null : "stop_live_unknown" },
          },
        };
      }
      return { outcome: "stopped", stopped: true, alreadyHalted: already, haltedAt: halt.halted_at, message: "예시 자료라 실제로 정지하지 않았다." };
    },
  };
}

// 예시 자동 투자의 장면(4.10). 주소의 `&auto=<장면>`으로 고른다. 없거나 모르는 값이면 on(바꾼 기록 없이 켜짐).
// @doc: knowledge/semantic/design/Desktop.md#410-자동-투자
export const SAMPLE_AUTO_SCENES = ["on", "off", "broken", "unreadable", "slow"] as const;

function sampleAutoTrading(scene: string | null, now: () => Date): AutoTradingSource {
  const chosen = (SAMPLE_AUTO_SCENES as readonly string[]).includes(scene ?? "") ? scene : "on";
  let state: AutoTradingResponse =
    chosen === "off"
      ? { enabled: false, changed_at: "2026-12-27T23:40:00+00:00", changed_by: "telegram", reason: "연휴 앞이라 쉰다", problem: null }
      : chosen === "broken"
        ? { enabled: false, changed_at: null, changed_by: null, reason: null, problem: "auto_trading.json을 JSON으로 읽지 못했다" }
        : { enabled: true, changed_at: null, changed_by: null, reason: null, problem: null };
  return {
    async loadAutoTrading(): Promise<AutoTradingResult> {
      if (chosen === "unreadable") {
        return { state: null, failure: { code: "unreachable", message: "엔진에 닿지 못했다. 엔진 API가 켜져 있는지 본다." } };
      }
      return { state: { ...state }, failure: null };
    },
    async setAutoTrading(enabled: boolean, reason: string): Promise<AutoTradingChange> {
      if (reason.length > 200) {
        return { outcome: "refused", state: null, code: "bad_request", message: "reason is longer than 200" };
      }
      if (state.enabled !== enabled || state.problem !== null) {
        const trimmed = reason.trim();
        state = { enabled, changed_at: now().toISOString(), changed_by: "app", reason: trimmed === "" ? null : trimmed, problem: null };
      }
      if (chosen === "slow") {
        // 상태는 바뀌었지만 답이 오지 않은 것처럼 군다.
        return { outcome: "unknown", state: null, code: "timeout", message: "엔진이 5초 안에 답하지 않았다." };
      }
      return { outcome: "changed", state: { ...state }, code: null, message: null };
    },
  };
}

// 예시 자료에서 이미 있는 것으로 치는 이메일과, 틀린 것으로 치는 비밀번호.
export const SAMPLE_TAKEN_EMAIL = "taken@example.com";
export const SAMPLE_WRONG_PASSWORD = "wrong-password";
// 예시 자료에서 회원 서버에 닿지 않는 것으로 치는 이메일.
export const SAMPLE_OFFLINE_EMAIL = "offline@example.com";

// @doc: knowledge/semantic/design/Desktop.md#44-예시-자료
export function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at < 1) {
    return "***";
  }
  return `${email[0]}***${email.slice(at)}`;
}

function sampleAuth(current: () => string | null, set: (email: string | null) => void): AuthSource {
  const ok = (signedIn: boolean, email: string | null): AuthResult => ({
    ok: true,
    code: null,
    signedIn,
    needsConfirmation: false,
    email: email === null ? null : maskEmail(email),
  });
  const fail = (code: string): AuthResult => ({ ok: false, code, signedIn: false, needsConfirmation: false, email: null });
  const check = (email: string, password: string): AuthResult | null => {
    if (!email.includes("@") || password === "") {
      return fail("bad_request");
    }
    if (email === SAMPLE_OFFLINE_EMAIL) {
      return fail("supabase_unreachable");
    }
    const owner = current();
    if (owner !== null && owner !== email) {
      return fail("other_user");
    }
    return null;
  };
  return {
    async loadSession(): Promise<AuthSessionResult> {
      const email = current();
      return {
        session: {
          status: email === null ? "signed_out" : "signed_in",
          problem: null,
          email: email === null ? null : maskEmail(email),
          email_confirmed: email === null ? null : true,
          owner_bound: email !== null,
          owner_matches: email === null ? null : true,
          uploads: email === null ? "off" : "on",
        },
        failure: null,
      };
    },
    async signIn(email: string, password: string): Promise<AuthResult> {
      const refused = check(email, password);
      if (refused !== null) {
        return refused;
      }
      if (password === SAMPLE_WRONG_PASSWORD) {
        return fail("invalid_credentials");
      }
      set(email);
      return ok(true, email);
    },
    async signUp(email: string, password: string): Promise<AuthResult> {
      const refused = check(email, password);
      if (refused !== null) {
        return refused;
      }
      if (email === SAMPLE_TAKEN_EMAIL) {
        return fail("user_exists");
      }
      set(email);
      return ok(true, email);
    },
    async signOut(): Promise<AuthResult> {
      set(null);
      return ok(false, null);
    },
  };
}

// 예시 키 목록의 뼈대. 엔진 API 2.13의 표 그대로다. 값은 어디에도 두지 않는다.
const SAMPLE_KEYS: Array<Omit<KeyRow, "stored" | "updated_at">> = [
  { name: "KIS_APP_KEY", group: "broker", purpose: "한국투자증권 실전 앱 키. 시세·호가를 받는 데만 쓴다. 주문에 쓰지 않는다.", mode: "live", use: "market_data_only", services: ["collection", "realtime"] },
  { name: "KIS_APP_SECRET", group: "broker", purpose: "한국투자증권 실전 앱 시크릿. 시세·호가를 받는 데만 쓴다. 주문에 쓰지 않는다.", mode: "live", use: "market_data_only", services: ["collection", "realtime"] },
  { name: "KIS_PAPER_APP_KEY", group: "broker", purpose: "한국투자증권 모의투자 앱 키", mode: "paper", use: "paper_orders", services: ["trading", "realtime"] },
  { name: "KIS_PAPER_APP_SECRET", group: "broker", purpose: "한국투자증권 모의투자 앱 시크릿", mode: "paper", use: "paper_orders", services: ["trading", "realtime"] },
  { name: "KIS_PAPER_ACCOUNT_NO", group: "broker", purpose: "한국투자증권 모의투자 계좌번호", mode: "paper", use: "paper_orders", services: ["trading"] },
  { name: "DATA_GO_KR_API_KEY", group: "data", purpose: "공공데이터포털 키(금융위원회 시세)", mode: null, use: "data", services: ["collection"] },
  { name: "DART_API_KEY", group: "data", purpose: "금융감독원 DART 공시 키", mode: null, use: "data", services: ["collection"] },
  { name: "GEMINI_API_KEY", group: "llm", purpose: "Gemini 유료 키. 에이전트(M5)가 LLM을 부를 때 쓴다. 아직 이 키를 쓰는 서비스(컨테이너)는 없다.", mode: null, use: "llm", services: [] },
  { name: "GEMINI_FREE_API_KEY", group: "llm", purpose: "Gemini 무료 등급 키. 연결 시험처럼 허락한 일만 쓴다. 보낸 내용이 구글의 제품 개선에 쓰일 수 있다.", mode: null, use: "llm", services: [] },
  { name: "TELEGRAM_BOT_TOKEN", group: "notify", purpose: "텔레그램 봇 토큰(알림과 승인)", mode: null, use: "notify", services: ["telegram"] },
  { name: "SUPABASE_PUBLISHABLE_KEY", group: "account", purpose: "Supabase 공개 키(회원 계정과 투자 이력)", mode: null, use: "account", services: ["trading"] },
  { name: "SUPABASE_EMAIL", group: "account", purpose: "회원 계정 이메일(세션이 풀리면 저절로 다시 로그인하는 데 쓴다)", mode: null, use: "account", services: ["trading"] },
  { name: "SUPABASE_PASSWORD", group: "account", purpose: "회원 계정 비밀번호(저절로 다시 로그인하는 데 쓴다)", mode: null, use: "account", services: ["trading"] },
];

// 예시 보관소에 처음부터 든 키와 바꾼 날.
const SAMPLE_STORED: Record<string, string | null> = {
  KIS_APP_KEY: "2026-12-20T03:00:00+00:00",
  KIS_APP_SECRET: "2026-12-20T03:00:00+00:00",
  KIS_PAPER_APP_KEY: "2026-12-21T01:30:00+00:00",
  KIS_PAPER_APP_SECRET: "2026-12-21T01:30:00+00:00",
  KIS_PAPER_ACCOUNT_NO: null,
  DATA_GO_KR_API_KEY: "2026-12-18T09:00:00+00:00",
  TELEGRAM_BOT_TOKEN: null,
  SUPABASE_PUBLISHABLE_KEY: "2026-12-22T05:00:00+00:00",
};

function sampleReaches(name: string): KeyReach[] {
  const row = SAMPLE_KEYS.find((key) => key.name === name);
  return (row?.services ?? []).map((service) => {
    const names = SAMPLE_KEYS.filter((key) => key.services.includes(service)).map((key) => key.name);
    const file = `secrets-${service}.json`;
    return {
      service,
      key_file: file,
      when: "after_split_and_restart",
      command: `uv run python -m roboframework.services split-secrets --to "$HOME/.local/share/roboframework/${file}" ${names.join(" ")}`,
    };
  });
}

// 예시 키 관리: 들어 있는지와 바꾼 날만 메모리에 두고 값은 견주기만 하고 버린다.
// 계좌를 받아들인 계좌 폴더로 친다: 모의 계좌번호를 바꾸거나 지우는 것, 모의 앱 키·시크릿을 지우는 것은 account_in_use다.
// scene이 "recheck"면 넣기·지우기가 timeout이고, 그 뒤의 목록 읽기는 끝나지 않는다(다시 읽는 중 표시를 보이려는 것).
function sampleKeys(now: () => Date, scene: string | null = null): KeySource {
  let lost = false;
  const stored = new Map<string, string | null>(Object.entries(SAMPLE_STORED));
  const fail = (name: string, code: string): KeyChangeResult => ({
    ok: false,
    code,
    name,
    created: null,
    existed: null,
    updatedAt: null,
    reaches: [],
  });
  const known = (name: string): boolean => SAMPLE_KEYS.some((key) => key.name === name);
  return {
    async loadKeys(): Promise<KeysResult> {
      if (lost) {
        return new Promise<KeysResult>(() => undefined);
      }
      return {
        keys: {
          status: "ok",
          problem: null,
          store_exists: true,
          live_keys: "market_data_only",
          keys: SAMPLE_KEYS.map((key) => ({
            ...key,
            services: [...key.services],
            stored: stored.has(key.name),
            updated_at: stored.get(key.name) ?? null,
          })),
        },
        failure: null,
      };
    },
    async setKey(name: string, value: string): Promise<KeyChangeResult> {
      if (scene === "recheck") {
        lost = true;
        return fail(name, "timeout");
      }
      if (!known(name)) {
        return fail(name, "unknown_key");
      }
      if (value === "" || value.length > 4096 || value.trim() !== value || /[\r\n]/.test(value)) {
        return fail(name, "bad_value");
      }
      if (name === "KIS_PAPER_ACCOUNT_NO") {
        if (!/^\d{8}-\d{2}$/.test(value)) {
          return fail(name, "bad_value");
        }
        if (stored.has(name)) {
          return fail(name, "account_in_use");
        }
      }
      const created = !stored.has(name);
      const updatedAt = now().toISOString();
      stored.set(name, updatedAt);
      return { ok: true, code: null, name, created, existed: null, updatedAt, reaches: sampleReaches(name) };
    },
    async deleteKey(name: string): Promise<KeyChangeResult> {
      if (!known(name)) {
        return fail(name, "unknown_key");
      }
      if (["KIS_PAPER_ACCOUNT_NO", "KIS_PAPER_APP_KEY", "KIS_PAPER_APP_SECRET"].includes(name) && stored.has(name)) {
        return fail(name, "account_in_use");
      }
      const existed = stored.delete(name);
      return { ok: true, code: null, name, created: null, existed, updatedAt: null, reaches: sampleReaches(name) };
    },
  };
}
