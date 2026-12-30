// 주 프로세스와 화면이 함께 쓰는 자료의 모양이다. Electron을 가져오지 않는다.
// 엔진 응답의 타입은 EngineApi.md 2절의 응답 예시 그대로다.
// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양

import type { AccountAutoOutcome, AccountOutcomes, AccountReachReport, AccountsResult, AccountStopOutcome, LiveToday, TradingAccount } from "./accounts.js";
import type { AgentScoreboard } from "./agentScoreboard.js";
import type { ModelCandidates } from "./modelCandidates.js";

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export type DataStatus = "ok" | "empty" | "broken";

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface DataResponse {
  status: DataStatus;
  as_of: string | null;
  problem: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface PositionRow {
  symbol: string;
  // 종목 이름. 엔진이 아직 주지 않으면 없다(화면은 코드만 보인다).
  name?: string | null;
  asset_class: string;
  quantity: string;
  average_price: string;
  price: string | null;
  value: string | null;
  profit: string | null;
  profit_rate: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#91-국내미국-보유와-잔고-예시
export type AccountCurrency = "KRW" | "USD";

// @doc: knowledge/semantic/design/Desktop.md#91-국내미국-보유와-잔고-예시
export interface MarketSnapshot {
  us_status?: "ok" | "broken";
  us_as_of?: string | null;
  usd_krw_rate: string | null;
  balances: Array<{ currency: AccountCurrency; cash: string | null; holdings_value: string | null }>;
  positions: Array<{
    market: "KR" | "US";
    name?: string | null;
    symbol: string;
    exchange: string | null;
    quantity: string;
    currency: AccountCurrency;
    value: string | null;
  }>;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface AccountResponse extends DataResponse {
  mode: "paper" | "live" | null;
  equity: string | null;
  cash: string | null;
  available_cash: string | null;
  holdings_value: string | null;
  prices_as_of: string | null;
  positions: PositionRow[];
  market_snapshot?: MarketSnapshot;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface TargetWeight {
  symbol: string;
  name?: string | null;
  asset_class: string;
  weight: string;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface TargetsResponse extends DataResponse {
  day: string | null;
  close_day: string | null;
  attempt: number | null;
  weights: TargetWeight[];
  cash: string | null;
  portfolios: Array<{ name: string; weight: string }>;
  portfolio_cash: string | null;
  allocation_trial: number | null;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface OrderRow {
  client_order_id: string;
  run_id: string;
  day: string;
  symbol: string;
  name?: string | null;
  side: "buy" | "sell";
  quantity: string;
  order_type: string;
  limit_price: string | null;
  order_value: string | null;
  result: "placed" | "place_failed" | "unknown" | "rejected";
  broker_status: string | null;
  submitted_at: string | null;
  reasons: string[];
  filled_quantity: string;
  average_price: string | null;
  filled_as_of: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface OrdersResponse extends DataResponse {
  from?: string;
  to?: string;
  orders: OrderRow[];
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface HistoryDay {
  day: string;
  equity: string;
  cash: string;
  holdings_value: string;
  taken_at: string;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface Transfer {
  day: string;
  amount: string;
  note: string;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface HistoryResponse extends DataResponse {
  from?: string;
  to?: string;
  baseline_equity: string | null;
  days: HistoryDay[];
  transfers: Transfer[];
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface HaltInfo {
  halted_at: string | null;
  reason: string | null;
  note?: string;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface SafetyResponse extends DataResponse {
  // 참: 정지됨, 거짓: 정지 안 됨, null: 모름(API가 매매 쪽의 위험 관리 설정을 모를 때, EngineApi 2.6).
  halted: boolean | null;
  halt: HaltInfo | null;
  settings_ok: boolean;
  today: string | null;
  limits: Record<string, string | number> | null;
  used: {
    ordered_value_today: string;
    order_count_today: number;
    day_start_equity: string | null;
    baseline_equity: string | null;
  } | null;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface StopResponse {
  status: string;
  stopped: boolean;
  already_halted: boolean;
  halt: HaltInfo | null;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface DashboardData {
  account: AccountResponse;
  targets: TargetsResponse;
  orders: OrdersResponse;
  history: HistoryResponse;
  safety: SafetyResponse;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export type LoadFailureKind =
  | "not_configured"
  | "unreachable"
  | "timeout"
  | "unauthorized"
  | "bad_response";

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface LoadFailure {
  kind: LoadFailureKind;
  message: string;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface DashboardResult {
  source: "engine" | "sample";
  fetchedAt: string;
  data: DashboardData | null;
  failure: LoadFailure | null;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface StopResult {
  // stopped: 엔진이 정지를 켰다고 답함. not_stopped: 정지되지 않은 것이 확실함.
  // maybe: 요청이 닿았는지, 엔진이 무엇을 했는지 모름(정지되지 않았을 수 있다).
  outcome: "stopped" | "not_stopped" | "maybe";
  stopped: boolean;
  alreadyHalted: boolean;
  haltedAt: string | null;
  message: string | null;
  // 설치 앱의 응답에만 넣는 폴더 확인 기준 시각(Unix 마이크로초)과 요청에 쓴 접속 정보 번호다.
  folderCheckNotBefore?: number | null;
  credentialsId?: number | null;
  accounts?: AccountOutcomes<AccountStopOutcome>;
}

// @doc: knowledge/semantic/design/Desktop.md#42-자료의-모양
export interface DashboardSource {
  loadDashboard(account?: TradingAccount): Promise<DashboardResult>;
  loadAccounts?(): Promise<AccountsResult>;
  loadLiveToday?(): Promise<LiveToday | null>;
  loadAccountReach?(notBefore?: number | null): Promise<AccountReachReport>;
  stopTrading(reason: string): Promise<StopResult>;
  // 주 프로세스 안에서만 쓴다. 안전 상태를 읽기 시작할 때마다 begin()을 부르고, 돌려받은 함수에 읽은 `정지됨`을 준다.
  // 다른 읽기가 실패해 loadDashboard의 data가 null이어도 안전 상태를 듣기 위해서다(4.1).
  watchSafety?(begin: () => (halted: boolean | null) => void): void;
}

// preload(preload.cts)는 이 파일을 가져올 수 없어 같은 글을 적는다. 테스트가 둘이 같은지 본다.
// @doc: knowledge/semantic/design/Desktop.md#3-주-프로세스와-화면의-나눔
export const CHANNELS = {
  load: "dashboard:load",
  accounts: "accounts:list",
  today: "accounts:today",
  reach: "accounts:reach",
  stop: "safety:stop",
} as const;

// 정지 까닭의 최대 길이(EngineApi.md 2.7).
// @doc: knowledge/semantic/design/Desktop.md#45-ipc와-그림-남기기
export const MAX_REASON_LENGTH = 200;

// 회원 계정(M4-T2). 엔진 API 2.8~2.12의 모양이다. 비밀번호는 요청에만 있고 어디에도 담지 않는다.

// @doc: knowledge/semantic/design/Desktop.md#46-회원-계정
export type AuthStatus = "signed_in" | "signed_out" | "not_configured" | "broken";

// @doc: knowledge/semantic/design/Desktop.md#46-회원-계정
export interface AuthSessionResponse {
  status: AuthStatus;
  problem: string | null;
  // 가린 이메일(`a***@example.com`). 사용자 ID와 토큰은 오지 않는다.
  email: string | null;
  email_confirmed: boolean | null;
  owner_bound: boolean | null;
  owner_matches: boolean | null;
  uploads: "on" | "off" | null;
}

// @doc: knowledge/semantic/design/Desktop.md#46-회원-계정
export interface AuthSessionResult {
  session: AuthSessionResponse | null;
  failure: LoadFailure | null;
}

// @doc: knowledge/semantic/design/Desktop.md#46-회원-계정
export interface AuthResult {
  ok: boolean;
  // 실패의 까닭: 엔진 API 2.12의 `code`이거나 연결 실패의 `LoadFailureKind`. 성공이면 null.
  code: string | null;
  signedIn: boolean;
  needsConfirmation: boolean;
  email: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#46-회원-계정
export interface AuthSource {
  loadSession(): Promise<AuthSessionResult>;
  signIn(email: string, password: string): Promise<AuthResult>;
  signUp(email: string, password: string): Promise<AuthResult>;
  signOut(): Promise<AuthResult>;
}

export const AUTH_CHANNELS = {
  session: "auth:session",
  signIn: "auth:sign-in",
  signUp: "auth:sign-up",
  signOut: "auth:sign-out",
} as const;

// 엔진 API 2.12의 bad_request 기준과 같다.
export const MAX_CREDENTIAL_LENGTH = 1000;

// 키 관리(M4-T3). 엔진 API 2.13~2.16의 모양이다. 키 값은 넣기·바꾸기 요청에만 있고 어떤 응답에도 없다.

// @doc: knowledge/semantic/design/Desktop.md#47-키-관리
export type KeyGroup = "broker" | "data" | "llm" | "notify" | "account";

// @doc: knowledge/semantic/design/Desktop.md#47-키-관리
export interface KeyRow {
  name: string;
  group: KeyGroup;
  purpose: string;
  // live: 실전 계좌의 키(늘 시세에만 씀). paper: 모의투자. null: 계좌와 상관없음.
  mode: "live" | "paper" | null;
  use: "market_data_only" | "paper_orders" | "data" | "llm" | "notify" | "account";
  // 보관소에 있는지. 보관소가 깨졌으면 null(모름).
  stored: boolean | null;
  updated_at: string | null;
  services: string[];
}

// @doc: knowledge/semantic/design/Desktop.md#47-키-관리
export interface KeysResponse {
  status: "ok" | "broken";
  problem: string | null;
  store_exists: boolean;
  live_keys: "market_data_only";
  keys: KeyRow[];
}

// @doc: knowledge/semantic/design/Desktop.md#47-키-관리
export interface KeysResult {
  keys: KeysResponse | null;
  failure: LoadFailure | null;
}

// @doc: knowledge/semantic/design/Desktop.md#47-키-관리
export interface KeyReach {
  service: string;
  key_file: string;
  when: string;
  command: string;
}

// @doc: knowledge/semantic/design/Desktop.md#47-키-관리
export interface KeyChangeResult {
  ok: boolean;
  // 실패의 까닭: 엔진 API 2.16의 `code`이거나 연결 실패의 `LoadFailureKind`. 성공이면 null.
  code: string | null;
  name: string;
  // 넣기면 새로 만들었는지, 지우기면 있었는지. 모르면 null.
  created: boolean | null;
  existed: boolean | null;
  updatedAt: string | null;
  reaches: KeyReach[];
}

const UNSURE_KEY_CODES = new Set(["timeout", "dropped", "bad_response", "internal"]);

// 넣기·지우기가 실패했는데 바뀌었는지 모르는 것인가: 시간 초과, 보낸 뒤 끊김, 읽을 수 없는 답, 엔진 안의 오류,
// 3.2 모양이 아닌 HTTP 오류, 코드가 없음.
// @doc: knowledge/semantic/design/Desktop.md#55-키-관리-화면
// @doc: knowledge/semantic/design/Desktop.md#41-창과-앱-수명
export function keyChangeUnsure(change: KeyChangeResult): boolean {
  return !change.ok && (change.code === null || UNSURE_KEY_CODES.has(change.code) || change.code.startsWith("http_"));
}

// @doc: knowledge/semantic/design/Desktop.md#47-키-관리
export interface KeySource {
  loadKeys(): Promise<KeysResult>;
  setKey(name: string, value: string): Promise<KeyChangeResult>;
  deleteKey(name: string): Promise<KeyChangeResult>;
}

export const KEY_CHANNELS = {
  list: "keys:list",
  set: "keys:set",
  delete: "keys:delete",
} as const;

// 엔진 API 2.13의 표의 이름과 차례. 주 프로세스는 이 밖의 이름을 엔진에 보내지 않는다.
export const KEY_NAMES = [
  "KIS_APP_KEY",
  "KIS_APP_SECRET",
  "KIS_PAPER_APP_KEY",
  "KIS_PAPER_APP_SECRET",
  "KIS_PAPER_ACCOUNT_NO",
  "DATA_GO_KR_API_KEY",
  "DART_API_KEY",
  "GEMINI_API_KEY",
  "GEMINI_FREE_API_KEY",
  "TELEGRAM_BOT_TOKEN",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_EMAIL",
  "SUPABASE_PASSWORD",
] as const;

// 엔진 API 2.14의 값 길이 한도.
export const MAX_KEY_VALUE_LENGTH = 4096;

// 모델 관리(M4-T4). JSON은 실험 목록(Experiments.md 5.7, `catalog list|show|current`)의 모양 그대로다.
// 화면은 읽기만 하고 모델이나 매매 설정을 바꾸는 길은 없다. 숫자는 글이거나 수일 수 있다.

// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export type ModelKind = "prediction" | "allocation";

// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export type Num = number | string | null;

// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export interface ReturnFigure {
  value?: Num;
  // 운용 시도의 수익률은 value 대신 mean과 error, deflated를 쓴다.
  mean?: Num;
  error?: Num;
  deflated?: Num;
  start?: string | null;
  end?: string | null;
  after_costs?: boolean | null;
  // 운용 시도의 net_return: unit "return", per "day", benchmark는 {name: "risk_free", already_subtracted: true}.
  unit?: string;
  per?: string;
  benchmark?: { name?: string | null; value?: Num; why?: string | null; already_subtracted?: boolean } | null;
}

// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export interface UtilityFigure {
  // 운용 시도의 reward(효용). 수익률이 아니다. unit "utility", per "day".
  mean?: Num;
  error?: Num;
  deflated?: Num;
  unit?: string;
  per?: string;
  start?: string | null;
  end?: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export interface AttemptItem {
  number: number;
  status: "succeeded" | "failed" | "unfinished" | "broken" | string;
  kind?: "experiment" | "combination" | "strategy" | "allocation" | string;
  model?: Record<string, unknown> | null;
  created_at?: string | null;
  finished_at?: string | null;
  reason?: string | null;
  proposed_by?: string | null;
  quarter?: string | null;
  settings_id?: string | null;
  error?: string | null;
  validation?: Record<string, unknown> | null;
  holdout_seen?: boolean | null;
  // 2020년 앞의 자료를 쓴 표시(I65). 옛 엔진은 주지 않는다. 모양은 화면이 검사한다(earlyDataLines).
  early_data?: EarlyData | null;
}

// 시도 항목의 early_data. 날짜는 ISO 날짜 글자, delisted_count는 0 이상의 정수.
// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export interface EarlyData {
  start: string;
  backfill_first_day: string;
  survivors_only: boolean;
  accepted_survivors_only: boolean;
  delisted_count: number;
}

// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export interface AttemptList {
  kind: ModelKind;
  attempt_count: number;
  broken_count: number;
  attempts: AttemptItem[];
}

// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export interface HoldoutInfo {
  seen?: boolean | null;
  evaluated?: Array<{
    quarter?: string;
    started_at?: string;
    passed?: boolean;
    start?: string | null;
    end?: string | null;
    after_costs?: boolean | null;
    benchmark?: { name?: string | null; value?: Num; why?: string | null } | null;
    metrics?: Record<string, unknown>;
  }>;
  incomplete_count?: number;
  ledger_broken_count?: number;
}

// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export interface AttemptDetail extends AttemptItem {
  experiment?: Record<string, unknown> | null;
  parent?: string | null;
  seconds?: Num;
  whole?: Record<string, unknown> | null;
  folds?: Array<Record<string, unknown>> | null;
  references?: unknown;
  multiple_testing?: Record<string, unknown> | null;
  holdout?: HoldoutInfo | null;
}

// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export interface CurrentModels {
  targets_day?: string | null;
  close_day?: string | null;
  created_at?: string | null;
  reason?: string | null;
  prediction?: {
    number?: number | null;
    experiment_id?: string | null;
    chosen_by?: string | null;
    ranking_quarter?: string | null;
    why?: string | null;
    attempt?: AttemptItem | null;
  } | null;
  allocation?: (Record<string, unknown> & {
    why?: string | null;
    attempt?: AttemptItem | null;
    source?: string | null;
    deployed?: { month?: string | null; training_end?: string | null; changed_at?: string | null } | null;
  }) | null;
  configured_allocation?: Num;
  allocation_mismatch?: boolean | null;
}

// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export interface ModelResult<T> {
  data: T | null;
  // 실패의 까닭: 엔진의 `code`(not_configured, not_found 등)이거나 연결 실패의 `LoadFailureKind`.
  failure: { code: string; message: string } | null;
}

// @doc: knowledge/semantic/design/Desktop.md#48-모델-관리
export interface ModelSource extends Partial<ModelCandidatesSource> {
  loadCurrentModels(): Promise<ModelResult<CurrentModels>>;
  listAttempts(kind: ModelKind): Promise<ModelResult<AttemptList>>;
  showAttempt(kind: ModelKind, number: number): Promise<ModelResult<AttemptDetail>>;
}

// @doc: knowledge/semantic/design/Desktop.md#481-모델-후보-읽기
export interface ModelCandidatesSource {
  loadModelCandidates(): Promise<ModelResult<ModelCandidates>>;
}

export const MODEL_CHANNELS = {
  current: "models:current",
  candidates: "models:candidates",
  list: "models:list",
  show: "models:show",
} as const;

// 엔진 띄우기와 시작 화면(M4-T7). 앱이 돌리는 명령은 정해진 셋뿐이고 화면은 인자를 보내지 않는다.

// @doc: knowledge/semantic/design/Desktop.md#49-엔진-띄우기
export type EnginePhase = "external" | "starting" | "ready" | "attached" | "failed" | "exited";

// @doc: knowledge/semantic/design/Desktop.md#49-엔진-띄우기
export interface EngineCheck {
  // Deploy.md 17.3의 JSON 첫 줄. 키의 값은 없다.
  state?: string | null;
  port?: number | null;
  token_file?: string | null;
  settings?: Record<string, string | null> | null;
  container?: string | null;
  problems?: string[];
  warnings?: string[];
}

// @doc: knowledge/semantic/design/Desktop.md#49-엔진-띄우기
export interface EngineStatus {
  phase: EnginePhase;
  exitCode: number | null;
  reason: "spawn_failed" | "no_token" | "bad_output" | null;
  startedByApp: boolean;
  check: EngineCheck | null;
  // 띄운 뒤 다시 부른 `engine-api check`의 마지막 결과(5분마다, 긴급 정지 뒤). 아직 없으면 null.
  recheck: EngineRecheck | null;
}

// @doc: knowledge/semantic/design/Desktop.md#49-엔진-띄우기
export interface EngineRecheck {
  // check의 종료 코드. null이면 돌리지 못함(reason).
  exitCode: number | null;
  check: EngineCheck | null;
  at: string;
  // not_running: 엔진이 떠 있지 않아 확인하지 않음. error: 앱 안의 예외.
  reason: "spawn_failed" | "timeout" | "not_running" | "error" | null;
}

// @doc: knowledge/semantic/design/Desktop.md#49-엔진-띄우기
export interface SetupCheckItem {
  id: string;
  status: string;
  title?: string;
  detail?: string;
  action?: string;
}

// @doc: knowledge/semantic/design/Desktop.md#49-엔진-띄우기
export interface SetupStep {
  id: string;
  title?: string;
  warning?: string;
  commands: string[];
  needs_admin?: boolean;
}

// @doc: knowledge/semantic/design/Desktop.md#49-엔진-띄우기
export interface SetupFillLine {
  name: string;
  value?: string;
  line: string;
  now?: string;
  make_dir?: boolean;
}

// @doc: knowledge/semantic/design/Desktop.md#49-엔진-띄우기
export interface SetupReport {
  version?: number;
  platform?: string;
  ready: boolean;
  restart?: "none" | "login" | "reboot" | string;
  checks: SetupCheckItem[];
  steps: SetupStep[];
  manual_steps: SetupStep[];
  fill?: { env_file?: string; create_file?: boolean; lines: SetupFillLine[] } | null;
}

// @doc: knowledge/semantic/design/Desktop.md#49-엔진-띄우기
export interface SetupResult {
  report: SetupReport | null;
  failure: { code: string; message: string } | null;
}

// @doc: knowledge/semantic/design/Desktop.md#49-엔진-띄우기
export interface LauncherSource {
  engineStatus(): Promise<EngineStatus>;
  startEngine(): Promise<EngineStatus>;
  checkSetup(): Promise<SetupResult>;
  // `engine-api check`를 다시 불러 폴더가 매매 컨테이너와 같은지 본다. 긴급 정지를 보낸 뒤 화면이 부른다.
  recheckEngine(): Promise<EngineStatus>;
}

export const LAUNCH_CHANNELS = {
  status: "engine:status",
  start: "engine:start",
  setup: "setup:check",
  recheck: "engine:recheck",
} as const;

// 자동 투자 켜기·끄기(M4-T6). 계약은 EngineApi.md 2.19(리드가 정함)이다. 긴급 정지와는 다른 것이다.

// @doc: knowledge/semantic/design/Desktop.md#410-자동-투자
export interface AutoTradingResponse {
  enabled: boolean | null;
  changed_at: string | null;
  // "app" | "telegram" | "command" | null. 모르는 값도 그대로 둔다.
  changed_by: string | null;
  reason: string | null;
  // 파일이 망가졌으면 그 까닭(그때 enabled는 거짓).
  problem: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#410-자동-투자
export interface AutoTradingResult {
  state: AutoTradingResponse | null;
  failure: { code: string; message: string } | null;
}

// @doc: knowledge/semantic/design/Desktop.md#410-자동-투자
export interface AutoTradingChange {
  // changed: 엔진이 바뀐 상태를 줌. refused: 바뀌지 않은 것이 확실함. unknown: 보낸 뒤 답을 받지 못했거나 엔진 안의 오류라 모름.
  outcome: "changed" | "refused" | "unknown";
  state: AutoTradingResponse | null;
  code: string | null;
  message: string | null;
  accounts?: AccountOutcomes<AccountAutoOutcome>;
}

// @doc: knowledge/semantic/design/Desktop.md#410-자동-투자
export interface AutoTradingSource {
  loadAutoTrading(account?: TradingAccount): Promise<AutoTradingResult>;
  setAutoTrading(enabled: boolean, reason: string): Promise<AutoTradingChange>;
}

// @doc: knowledge/semantic/design/Desktop.md#410-자동-투자
export const AUTO_TRADING_CHANNELS = {
  load: "auto-trading:load",
  set: "auto-trading:set",
} as const;

// Docker 정리(M4-T8). 계약은 EngineApi.md 2.21~2.25다. 앱은 docker를 부르지 않고 엔진 API만 부른다.

// @doc: knowledge/semantic/design/Desktop.md#411-docker-정리
export interface DockerCleanupSettings {
  enabled: boolean;
  // "daily" | "weekly". 모르는 값도 그대로 둔다.
  schedule: string;
  // "mon"~"sun".
  weekday: string;
  // "HH:MM".
  time: string;
  build_cache: { enabled: boolean; older_than_days: number };
}

// 정리 한 번의 기록(엔진이 도구의 기록 파일 마지막 줄을 그대로 준다). 화면이 쓰는 칸만 이름 짓는다.
// @doc: knowledge/semantic/design/Desktop.md#411-docker-정리
export interface DockerCleanupLast {
  at?: string | null;
  // "done", 기록 파일을 읽지 못했으면 "unreadable", 그 밖의 값도 그대로 둔다.
  status?: string | null;
  images?: Array<{ id?: string; size?: number }> | null;
  image_bytes?: number | null;
  build_cache?: { enabled?: boolean; older_than_days?: number; reclaimed?: string | number | null } | null;
  failures?: unknown[] | null;
  error?: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#411-docker-정리
export interface DockerCleanupStatus {
  // 설정 파일이 깨졌으면 null이고 settings_error에 까닭이 있다.
  settings: DockerCleanupSettings | null;
  settings_error: string | null;
  schedule: { kind?: string; installed: boolean; unit?: string } | null;
  last: DockerCleanupLast | null;
  running: boolean;
  run_started_at: string | null;
  last_request: { action?: string; at?: string; error?: string } | null;
  settings_file: string | null;
  log_file: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#411-docker-정리
export interface DockerCleanupPreview {
  enabled: boolean;
  images: Array<{ id?: string; size?: number }>;
  image_bytes: number;
  skipped_in_use: number;
  build_cache: { enabled?: boolean; older_than_days?: number; total?: string | null; reclaimable?: string | null } | null;
}

// 설정 바꾸기의 본문. 바꿀 키만 담는다.
// @doc: knowledge/semantic/design/Desktop.md#411-docker-정리
export interface DockerCleanupPatch {
  enabled?: boolean;
  schedule?: string;
  weekday?: string;
  time?: string;
  build_cache?: { enabled?: boolean; older_than_days?: number };
}

// 설정 바꾸기가 실패했을 때 엔진이 붙이는 바꾼 뒤의 상태(2.23). 화면은 enabled로 켜짐·꺼짐을 정한다.
// @doc: knowledge/semantic/design/Desktop.md#411-docker-정리
export interface DockerCleanupState {
  // "restored" | "turned_off" | "stayed_off" | "left_on" | "unknown". 모르는 값도 그대로 둔다.
  outcome: string | null;
  // null이면 켜져 있는지 확인하지 못함.
  enabled: boolean | null;
  schedule_installed: boolean | null;
}

// @doc: knowledge/semantic/design/Desktop.md#411-docker-정리
export interface DockerCleanupResult<T> {
  data: T | null;
  failure: { code: string; message: string } | null;
}

// @doc: knowledge/semantic/design/Desktop.md#411-docker-정리
export interface DockerCleanupChange {
  // changed: 엔진이 새 상태를 줌. refused: 엔진이 오류로 답했거나 보내기 전에 실패함(state가 있으면 바꾼 뒤의 상태).
  // unknown: 보낸 뒤 답을 받지 못함.
  outcome: "changed" | "refused" | "unknown";
  status: DockerCleanupStatus | null;
  state: DockerCleanupState | null;
  code: string | null;
  message: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#411-docker-정리
export interface DockerCleanupRun {
  outcome: "started" | "refused" | "unknown";
  startedAt: string | null;
  code: string | null;
  message: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#411-docker-정리
export interface DockerCleanupSource {
  loadDockerCleanup(): Promise<DockerCleanupResult<DockerCleanupStatus>>;
  previewDockerCleanup(): Promise<DockerCleanupResult<DockerCleanupPreview>>;
  setDockerCleanup(patch: DockerCleanupPatch): Promise<DockerCleanupChange>;
  runDockerCleanup(): Promise<DockerCleanupRun>;
}

// @doc: knowledge/semantic/design/Desktop.md#411-docker-정리
export const DOCKER_CLEANUP_CHANNELS = {
  load: "docker-cleanup:load",
  preview: "docker-cleanup:preview",
  set: "docker-cleanup:set",
  run: "docker-cleanup:run",
} as const;

// 에이전트의 전략 카드와 멈춤(M5-T3). 계약은 EngineApi.md 2.26·2.27이다. 앱은 에이전트 폴더를 직접 읽거나 쓰지 않는다.

// 엔진이 아는 카드의 상태(EngineAgents.md 3.2). 목록을 거를 때 이 가운데 하나만 보낸다.
// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export const AGENT_STATUSES = [
  "ready",
  "approved",
  "held",
  "rejected_by_human",
  "needs_data",
  "needs_operator",
  "not_daily",
  "over_window",
  "duplicate",
  "variant",
  "taken",
  "converted",
  "screened",
  "in_experiment",
  "failed",
  "given_up",
  "expired",
] as const;

// 결정의 메모 길이 한도(EngineApi.md 2.26).
// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export const MAX_AGENT_NOTE_LENGTH = 400;

// 카드의 링크를 바깥 브라우저로 열어도 되는 곳.
// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export const ALLOWED_LINK_HOSTS: readonly string[] = ["arxiv.org", "www.arxiv.org", "export.arxiv.org", "doi.org", "github.com"];

// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export type AgentChoice = "approve" | "hold" | "reject";

// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export interface AgentCardSourceRef {
  kind?: string | null;
  id?: string | null;
  url?: string | null;
  title?: string | null;
  [key: string]: unknown;
}

// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export interface AgentCardItem {
  card_id: string;
  status?: string | null;
  stored_status?: string | null;
  title?: string | null;
  category?: string | null;
  source?: AgentCardSourceRef | null;
  since?: string | null;
  created_at?: string | null;
  feasibility?: string | null;
  overlap?: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export interface AgentCardList {
  count: number;
  cards: AgentCardItem[];
  broken: string[];
  broken_decisions: string[];
  // 모양이 틀려 앱이 뺀 줄의 수.
  dropped: number;
}

// 카드의 일지(EngineApi.md 2.26). 엔진의 칸을 그대로 두고 화면이 쓰는 것만 이름 짓는다.
// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export interface AgentJournal {
  card_id: string;
  status?: string | null;
  stored_status?: string | null;
  title?: string | null;
  idea?: string | null;
  category?: string | null;
  source?: AgentCardSourceRef | null;
  calculation?: { kind?: string; formula?: string | null; written?: string | null; notes?: string | null; [key: string]: unknown } | null;
  horizon_days?: number | null;
  evidence?: string | null;
  feasibility?: unknown;
  overlap?: unknown;
  created_by?: unknown;
  history?: Array<{ at?: string; status?: string; by?: string; reason?: string | null }> | null;
  decision?: { choice?: string; at?: string; note?: string | null } | null;
  decision_broken?: boolean;
  decision_log?: Array<{ at?: string; choice?: string; note?: string | null; by?: string; applied?: boolean; broken?: boolean }> | null;
  proposals?: Array<{ agent?: string; number?: number; kind?: string; submitted_at?: string; mark?: { state?: string; reason?: string | null; at?: string | null } | null }> | null;
  runs?: unknown[] | null;
  cost?: { cost_krw?: string | null; shared?: boolean } | null;
  raw?: { kind?: string | null; id?: string | null; text_sha256?: string | null; file?: string | null } | null;
  [key: string]: unknown;
}

// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export interface AgentStatus {
  stopped: boolean;
  now?: string | null;
  last_runs?: Record<
    string,
    {
      run?: number;
      started_at?: string | null;
      reason?: string | null;
      finished_at?: string | null;
      // 실행이 끝난 때의 오늘·이번 달 원화({day_krw, month_krw, free_shadow_day_krw}). 옛 실행은 없을 수 있다.
      spent?: unknown;
      broken?: boolean;
      limit?: string | null;
      // 처리 상태마다의 수, 걸린 초, 답을 받은 호출의 무료·유료 수. 옛 실행이나 옛 엔진은 없거나 null이다.
      counts?: unknown;
      seconds?: unknown;
      calls?: unknown;
    } | null
  > | null;
  cards?: { count?: number; waiting?: number; waiting_code?: number; broken?: number; stop_at?: number; resume_at?: number } | null;
  // 이번 주(KST 월~일)에 쓴 몫과 상한: {new_candidates, runs, allocations, per_source, caps}. 화면은 모양을 하나씩 본다.
  week?: unknown;
  // 실행기마다 다시 고르지 않는 할 일과 실패 수: {<실행기>: {<할 일 ID>: <실패 수>}}.
  given_up?: unknown;
  // 살린 기록이 깨진 실행기 이름들.
  revived_broken?: unknown;
  // 더한 칸(옛 엔진에는 없다): 운용 시도 제안의 수와 강화학습이 닫힌 까닭, 지난 7일 계산을 열지 못한 날.
  // 화면은 모양을 하나씩 본다.
  trade?: unknown;
  closed?: unknown;
  // 없거나 null이면 화면은 "모름"으로 보인다.
  spent?: { today_krw?: string | null; month_krw?: string | null; free_shadow_today_krw?: string | null; error?: string } | null;
}

// from: engine은 엔진이 3.2 모양의 오류로 답함(code는 2.27의 것), app은 앱 쪽의 실패(code는 LoadFailureKind 등).
// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export interface AgentFailure {
  code: string;
  message: string;
  from: "engine" | "app";
}

// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export interface AgentResult<T> {
  data: T | null;
  failure: AgentFailure | null;
}

// done: 엔진이 200으로 답함. refused: 바뀌지 않음이 확실함. unknown: 보낸 뒤 답을 받지 못해 모름.
// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export interface AgentChange {
  outcome: "done" | "refused" | "unknown";
  data: Record<string, unknown> | null;
  failure: AgentFailure | null;
}

// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export interface AgentSource extends Partial<AgentScoreboardSource> {
  loadAgentStatus(): Promise<AgentResult<AgentStatus>>;
  listAgentCards(status: string | null): Promise<AgentResult<AgentCardList>>;
  showAgentCard(cardId: string): Promise<AgentResult<AgentJournal>>;
  decideAgentCard(cardId: string, choice: AgentChoice, note: string): Promise<AgentChange>;
  stopAgents(): Promise<AgentChange>;
  resumeAgents(): Promise<AgentChange>;
}

// @doc: knowledge/semantic/design/Desktop.md#4121-성적표-읽기
export interface AgentScoreboardSource {
  loadAgentScoreboard(): Promise<AgentResult<AgentScoreboard>>;
}

// 카드의 링크를 바깥 브라우저로 여는 함수. 주 프로세스만 가진다(정해진 곳이 아니면 거짓).
// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export interface AgentLinkOpener {
  openAgentLink(url: string): Promise<boolean>;
}

// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export const AGENT_CHANNELS = {
  status: "agents:status",
  scoreboard: "agents:scoreboard",
  cards: "agents:cards",
  card: "agents:card",
  decide: "agents:decide",
  stop: "agents:stop",
  resume: "agents:resume",
  openLink: "agents:open-link",
} as const;

// 카드의 주소를 바깥 브라우저로 열어도 되는지. http·https이고 사용자·비밀번호·포트가 없고 정해진 이름일 때만 참이다.
// @doc: knowledge/semantic/design/Desktop.md#412-에이전트
export function isAllowedLink(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) {
    return false;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return false;
  }
  if (url.username !== "" || url.password !== "" || url.port !== "") {
    return false;
  }
  return ALLOWED_LINK_HOSTS.includes(url.hostname.toLowerCase());
}

// 모의 체결과 백테스트의 견줌(M4-T5, EngineTrading.md 9.11). 읽기만 한다. 엔진의 경로는 제안이고 아직 없다.

// 하루 문서의 줄 하나. 9.11의 CompareRow 칸 그대로이고, 종목 이름 `name`은 엔진에 더해 달라고 제안한 칸이다.
// 가격과 비용은 글, 비율은 수(소수 여덟 자리), 모르면 null이다.
// @doc: knowledge/semantic/design/Desktop.md#414-체결-견줌
export interface FillCompareRow {
  day?: string | null;
  client_order_id?: string | null;
  symbol: string;
  name?: string | null;
  side?: string | null;
  ordered_quantity?: number | null;
  status?: string | null;
  reason?: string | null;
  filled_quantity?: number | null;
  average_price?: string | null;
  open?: string | null;
  high?: string | null;
  low?: string | null;
  slippage?: number | null;
  model_slippage?: number | null;
  range_position?: number | null;
  quantile?: number | null;
  backtest_fills?: boolean | null;
  backtest_cost?: string | null;
  estimated_cost?: string | null;
  fee?: string | null;
  tax?: string | null;
  seconds_to_fill?: number | null;
  missing?: string | null;
}

// 하루 문서 `roboframework.fill-compare`. 견줄 수 없는 날은 `missing`(no_run 회차 없음, no_orders 낸 주문 없음, no_bars 일봉 없음,
// no_fills 체결 기록 없음. 엔진이 까닭을 더할 수 있어 글로 받는다)이 있고 줄이 비었다.
// `skipped`는 앱이 더하는 칸이다: 모양이 틀려 뺀 줄의 수.
// @doc: knowledge/semantic/design/Desktop.md#414-체결-견줌
export interface FillCompareDay {
  format?: string;
  format_version?: number;
  day: string;
  missing?: string | null;
  rows: FillCompareRow[];
  skipped?: number;
}

// 한 달 요약의 값 하나: 날로 묶은 평균과 오차(날이 하나면 null), 주문 수, 날 수.
// @doc: knowledge/semantic/design/Desktop.md#414-체결-견줌
export interface FillEstimate {
  mean?: number | null;
  error?: number | null;
  orders?: number | null;
  days?: number | null;
}

// 한 달 요약 `roboframework.fill-calibration`.
// @doc: knowledge/semantic/design/Desktop.md#414-체결-견줌
export interface FillCompareSummary {
  format?: string;
  format_version?: number;
  first_day?: string | null;
  last_day?: string | null;
  slippage?: FillEstimate | null;
  excess_over_triangular?: FillEstimate | null;
  quantile?: FillEstimate | null;
  shortfall?: FillEstimate | null;
  quantile_spread?: number | null;
  statuses?: Record<string, number> | null;
  no_fills_days?: number | null;
  verdict?: string | null;
  recommend?: string[] | null;
  reasons?: string[] | null;
  missing_days?: Record<string, string> | null;
}

// 한 달의 문서: 회차가 있는 날마다의 하루 문서와 요약. 그달에 회차가 없으면 summary가 null이고 missing이 no_run이다.
// @doc: knowledge/semantic/design/Desktop.md#414-체결-견줌
export interface FillCompareMonth {
  month: string;
  days: FillCompareDay[];
  summary: FillCompareSummary | null;
  missing?: string | null;
}

// @doc: knowledge/semantic/design/Desktop.md#414-체결-견줌
export interface FillCompareResult<T> {
  // 답을 준 쪽. "app"은 엔진을 부르기 전에 앱(IPC, 화면)이 낸 실패다.
  source: "engine" | "sample" | "app";
  data: T | null;
  // 엔진의 `code`, 연결 실패의 LoadFailureKind, 3.2 모양이 아닌 HTTP 오류는 http_<상태>, 모양이 틀리면 bad_response.
  failure: { code: string; message: string } | null;
}

// @doc: knowledge/semantic/design/Desktop.md#414-체결-견줌
export interface FillCompareSource {
  // day: YYYY-MM-DD이거나 null(엔진이 회차가 있는 가장 늦은 날을 고름).
  loadFillDay(day: string | null, account?: TradingAccount): Promise<FillCompareResult<FillCompareDay>>;
  // month: YYYY-MM이거나 null(한국 시각의 이번 달).
  loadFillMonth(month: string | null, account?: TradingAccount): Promise<FillCompareResult<FillCompareMonth>>;
}

// @doc: knowledge/semantic/design/Desktop.md#414-체결-견줌
export const FILL_COMPARE_CHANNELS = {
  day: "fill-compare:day",
  month: "fill-compare:month",
} as const;
