# 데스크톱 앱 설계

이 문서는 데스크톱 앱(화면)의 폴더 구조, Electron 주 프로세스와 화면의 나눔, 구현할 심볼과 동작, 빌드와 테스트 방법을 정한다. 화면과 엔진을 나누는 전체 구조는 [시스템 구조](../Architecture.md)에, 전체 문서 목록은 [문서 인덱스](../../index.md)에 있다.

## 1. 범위

- M1-T1이 뼈대를 만들었다. 창 하나에 Vue 화면을 보여 주고, 루트에서 빌드와 단위 테스트가 돈다.
- M4-T5(E1027)가 **계좌 화면**을 더한다. 계좌 상태와 투자 이력을 [엔진 API](EngineApi.md)에서 읽어 보여 주고 긴급 정지를 걸 수 있다. 엔진이 없어도 볼 수 있게 예시 자료로 켜는 방식이 있다([4.4](#44-예시-자료)).
- M4-T2가 **회원 계정 칸**을 더한다. 회원가입, 로그인, 로그아웃과 지금 로그인한 상태를 [엔진 API 2.8~2.12](EngineApi.md#28-get-v1authsession)로 다룬다([4.6](#46-회원-계정), [5.4](#54-회원-계정-화면)). 로그인은 투자 이력을 회원 계정에 올리는 데만 쓰고, 로그인하지 않아도 계좌 화면과 긴급 정지는 그대로 쓴다.
- M4-T3이 **키 관리 화면**과 **메뉴**를 더한다. 증권사, 데이터, LLM, 알림, 회원 계정의 키를 [엔진 API 2.13~2.16](EngineApi.md#213-get-v1keys)으로 넣고 바꾸고 지운다([4.7](#47-키-관리), [5.5](#55-키-관리-화면)). 화면이 길어져 계좌, 회원 계정, 키를 메뉴로 나눈다([5.6](#56-메뉴)).
- M4-T4가 **모델 관리 화면**을 더한다. 지금 매매에 쓰는 예측 모델과 운용 모델, 시도 목록과 자세히를 [엔진 API의 모델 읽기](EngineApi.md)(`GET /v1/models/...`, JSON은 [실험의 5.7](Experiments.md#57-모델-관리-화면이-읽을-자료) 그대로)로 **읽기만** 한다([4.8](#48-모델-관리), [5.7](#57-모델-관리-화면)). 모델을 바꾸는 단추는 없다.
- M4-T7이 **엔진 띄우기**와 **첫 실행 화면**을 더한다. 앱을 켜면 주 프로세스가 엔진 API를 [Deploy.md 17절](Deploy.md#17-엔진-api-띄우기)의 `engine-api run`으로 띄우고 끌 때 끈다([4.9](#49-엔진-띄우기)). 띄우지 못하면 까닭과 할 일을, 컴퓨터 준비는 [`setup.sh --json`](Deploy.md#93-json-출력)으로 확인해 보인다([5.8](#58-시작-화면)). 사람이 할 명령은 복사만 하게 하고 앱이 돌리지 않는다.
- M4-T6이 **자동 투자 켜기·끄기**를 더한다. 계좌 화면에서 자동 투자의 상태(켜짐, 꺼짐, 모름)와 바꾼 시각·곳·까닭을 보이고, 확인을 거쳐 끄고 켠다([엔진 API 2.19](EngineApi.md#219-get-v1auto-trading)·[2.20](EngineApi.md#220-put-v1auto-trading)의 `GET`·`PUT /v1/auto-trading`, [4.10](#410-자동-투자), [5.9](#59-자동-투자-칸)). 긴급 정지와는 다른 것이다. 끄면 다음 회차부터 새 주문만 쉬고, 실계좌에서는 켜지 않는다(엔진이 거부한다).
- M4-T8이 **Docker 정리 화면**을 더한다. 쓰지 않는 RoboFramework 이미지(와 켰을 때만 오래된 빌드 캐시)를 정리하는 도구의 상태를 보고, 켜고 끄고, 주기를 바꾸고, 미리 보고, 지금 정리한다([엔진 API 2.21~2.25](EngineApi.md#221-get-v1docker-cleanup), [4.11](#411-docker-정리), [5.10](#510-docker-정리-화면)). 앱은 docker를 부르지 않고 엔진 API만 부른다.
- M5-T3이 **전략 카드 화면**을 더한다. 에이전트가 모은 전략 카드의 목록과 카드마다의 일지, 에이전트의 상태와 쓴 돈을 보고, 카드를 거절·보류·허락하고, 에이전트를 모두 멈추고 다시 돌린다([엔진 API 2.26·2.27](EngineApi.md#226-에이전트), [4.12](#412-에이전트), [5.11](#511-전략-카드-화면)). 에이전트는 늘 자동으로 돌고, 사람은 언제든 기록을 보고 손댄다(S69).
- M4-T5가 **체결 견줌 화면**을 더한다. 모의 매매의 실제 체결이 백테스트의 체결 가정과 얼마나 다른지 하루와 한 달로 **읽기만** 한다([EngineTrading.md 9.11](EngineTrading.md#911-모의-체결과-백테스트의-견줌)의 문서 모양, 엔진 API의 경로 이름을 제안하고 engine이 그 이름으로 더하는 중, [4.14](#414-체결-견줌), [5.12](#512-체결-견줌-화면)).
- 화면은 보기, 긴급 정지, 자동 투자 켜기·끄기, Docker 정리, 회원 계정, 키 관리, 모델 보기, 준비 확인, 전략 카드의 결정과 에이전트 멈춤만 한다. 주문, 승인, 정지 해제는 하지 않는다(엔진 API에 그 길이 없다).

## 2. 폴더 구조

npm 설정(`package.json`, `package-lock.json`)은 저장소 루트에 두고, 앱의 코드와 빌드·테스트 설정은 `src/desktop/` 안에 둔다. 루트의 npm 스크립트가 `src/desktop/`의 설정 파일을 부른다. `node_modules/`는 루트에 생긴다. `src/` 아래에 생기면 검사기가 그 안의 파일까지 코드로 검사하기 때문이다.

| 경로 | 용도 |
| --- | --- |
| `src/desktop/main/` | Electron 주 프로세스 코드([4. 주 프로세스](#4-주-프로세스)) |
| `src/desktop/renderer/` | 화면 코드. Vite의 루트이며 `index.html`이 여기 있다([5. 화면](#5-화면)) |
| `src/desktop/vite.config.ts` | 화면 빌드 설정 |
| `src/desktop/vitest.config.ts` | 단위 테스트 설정 |
| `src/desktop/vitest.live.config.ts`, `src/desktop/vitest.e2e.config.ts` | 진짜 엔진 검사와 진짜 Electron의 끝에서 끝 시험의 설정([7](#7-테스트)) |
| `src/desktop/scripts/check-sandbox.mjs` | Electron을 띄우기 전의 샌드박스 확인([4.13](#413-샌드박스-확인)) |
| `src/desktop/tsconfig.json` | 타입 검사 설정. 화면, 주 프로세스, 테스트, 설정 파일 전부를 검사한다. 출력하지 않는다 |
| `src/desktop/tsconfig.main.json` | 주 프로세스 컴파일 설정. `out/desktop/main/`에 JavaScript를 낸다 |
| `tests/unit/desktop/` | 단위 테스트. 안은 `src/desktop/`의 구조(`main/`, `renderer/`)를 따른다. `live/`는 진짜 엔진 검사, `e2e/`는 진짜 Electron 시험이다 |
| `out/desktop/` | 빌드 결과(`main/`, `renderer/`). git에서 뺀다 |

- `package.json`은 `"type": "module"`이다. 주 프로세스도 ES 모듈로 컴파일해 Electron이 ES 모듈로 읽는다. `package.json`의 `main`은 `out/desktop/main/main.js`다.
- `.vue` 파일은 포인터 검사 대상이 아니므로 표시만 맡기고, 판단이나 계산이 필요한 로직은 `.ts`에 둔다.

## 3. 주 프로세스와 화면의 나눔

| 구분 | 실행 환경 | 맡는 일 |
| --- | --- | --- |
| 주 프로세스 | Node.js와 Electron API | 앱 수명(시작, 창이 모두 닫힘, 다시 활성화), 창 만들기, 화면 파일 읽어 들이기, **엔진 API 부르기와 토큰 읽기**, 예시 자료, 화면 그림 남기기 |
| preload | 화면이 뜨기 전에 도는 격리된 스크립트 | `contextBridge`로 계좌 화면의 함수 둘(`loadDashboard`, `stopTrading`)과 회원 계정의 함수 넷(`loadSession`, `signIn`, `signUp`, `signOut`), 키 관리의 함수 셋(`loadKeys`, `setKey`, `deleteKey`), 모델 관리의 함수 넷(`loadCurrentModels`, `loadModelCandidates`, `listAttempts`, `showAttempt`), 시작 화면의 함수 넷(`engineStatus`, `startEngine`, `recheckEngine`, `checkSetup`), 자동 투자의 함수 둘(`loadAutoTrading`, `setAutoTrading`), Docker 정리의 함수 넷(`loadDockerCleanup`, `previewDockerCleanup`, `setDockerCleanup`, `runDockerCleanup`), 에이전트의 함수 여덟(`loadAgentStatus`, `loadAgentScoreboard`, `listAgentCards`, `showAgentCard`, `decideAgentCard`, `stopAgents`, `resumeAgents`, `openAgentLink`)만 화면에 내놓는다 |
| 화면(renderer) | 창 안의 웹 페이지. Node.js API를 쓰지 못한다 | Vue로 그리는 사용자 화면. 값의 셈과 글 만들기 |

- **토큰은 주 프로세스만 안다.** 주 프로세스가 엔진의 토큰 파일을 읽어 요청 헤더에 넣고, 화면에는 응답의 자료만 넘긴다. 화면이 받는 값(4.2의 `DashboardResult`, `StopResult`)에는 토큰도 토큰 파일 경로도 없다. 화면은 엔진 주소를 모르고 HTTP를 직접 부르지 않는다(콘텐츠 보안 정책도 막는다).
- 화면과 주 프로세스는 IPC 채널로만 말한다: `dashboard:load`(인자 없음)와 `safety:stop`(정지 까닭 글 하나), 회원 계정의 `auth:session`, `auth:sign-in`·`auth:sign-up`(이메일과 비밀번호), `auth:sign-out`, 키 관리의 `keys:list`, `keys:set`(이름과 값), `keys:delete`(이름), 모델 관리의 `models:current`, `models:list`(종류), `models:show`(종류와 번호), 시작 화면의 `engine:status`, `engine:start`, `engine:recheck`, `setup:check`(넷 다 인자 없음). 채널 이름은 [contract.ts](../../../src/desktop/main/contract.ts)의 `CHANNELS`, `AUTH_CHANNELS`, `KEY_CHANNELS`, `MODEL_CHANNELS`, `LAUNCH_CHANNELS`에 있다.
- **비밀번호는 입력 칸과 그 요청에만 있다.** 화면은 보내기 전에 입력 칸을 비우고, 주 프로세스는 받은 비밀번호를 엔진 요청의 본문에 넣기만 한다. 로그, 오류 글, 결과, 화면 상태, 브라우저 저장소(`localStorage` 등)에 넣지 않는다(S79). 엔진이 돌려주는 이메일은 가린 것(`a***@example.com`)이다. **키 값도 같은 규칙이다.** 넣기·바꾸기의 입력 칸과 그 요청에만 있고, 엔진의 어떤 응답에도 값이 없다(일부, 가린 모양, 길이도 없다).

- 화면은 격리한다. 창의 `webPreferences`는 `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`다. 화면 코드가 Node.js와 파일 시스템에 직접 닿지 못하게 하기 위해서다.
- 화면은 빌드 결과 파일(`out/desktop/renderer/index.html`)을 `file://`로 읽는다. 그래서 화면 빌드의 `base`는 상대 경로 `./`다.
- 화면의 `index.html`은 콘텐츠 보안 정책 `default-src 'self'`를 둔다. 앱 자신의 파일만 읽는다.

## 4. 주 프로세스

주 프로세스 코드는 [app.ts](../../../src/desktop/main/app.ts)와 진입점 [main.ts](../../../src/desktop/main/main.ts)다. 동작은 `app.ts`, [engine.ts](../../../src/desktop/main/engine.ts), [sample.ts](../../../src/desktop/main/sample.ts), [ipc.ts](../../../src/desktop/main/ipc.ts)에 두고 `main.ts`는 부르기만 해서, 동작을 Electron 없이 단위 테스트한다.

### 4.1 창과 앱 수명

- [createMainWindow](../../../src/desktop/main/app.ts#createMainWindow)`(indexHtmlPath: string, preloadPath?: string): Promise<BrowserWindow>`: 주 창을 만들고 화면 파일을 읽어 들인다.
  - 창은 너비 1200, 높이 800, 제목 `RoboFramework`이고, `webPreferences`는 [3절](#3-주-프로세스와-화면의-나눔)의 격리 설정이다. `preloadPath`를 주면 `webPreferences.preload`로 둔다.
  - 읽기 전에 [guardNavigation](../../../src/desktop/main/app.ts#guardNavigation)`(window, appUrl)`으로 창을 앱의 화면에 묶는다: 새 창 열기는 늘 거절하고(`setWindowOpenHandler` → `deny`), 앱의 `index.html` 주소([isAppPage](../../../src/desktop/main/ipc.ts#isAppPage))가 아닌 곳으로 옮기기(`will-navigate`)와 돌려보내기(`will-redirect`)는 막는다. 다른 쪽이 앱 창 안에서 IPC를 부르지 못하게 하기 위해서다.
  - `indexHtmlPath`를 `loadFile`로 읽고, 다 읽으면 그 창으로 이행한다.
  - 읽기가 실패하면 그 오류로 거부한다.
- [startApp](../../../src/desktop/main/app.ts#startApp)`(indexHtmlPath: string, options?: StartOptions): void`: 앱 수명 이벤트를 등록한다. [StartOptions](../../../src/desktop/main/app.ts#StartOptions)는 `preloadPath`, `source`(자료를 주는 쪽, 4.2), `screenshotPath`(4.5)다.
  - 앱이 준비되면 `source`가 있으면 [registerDashboardHandlers](../../../src/desktop/main/ipc.ts#registerDashboardHandlers)로 IPC를 등록하고(앱 주소는 `indexHtmlPath`의 `file:` URL), `createMainWindow(indexHtmlPath, preloadPath)`로 주 창을 연다.
  - 창이 모두 닫히면 앱을 끝낸다(`app.quit()`). macOS(`process.platform === "darwin"`)에서는 관례대로 앱을 끝내지 않는다.
  - 앱 종료를 요청한 뒤 확인 중인 요청 때문에 창 닫기가 미뤄지면, 대기가 끝났을 때 창만 닫는 대신 앱 종료를 이어서 실행한다. macOS에서 창을 닫기만 한 경우에는 대기가 끝나도 앱이 남는다.
  - 앱이 다시 활성화되었는데(`activate`) 열린 창이 없으면 주 창을 다시 연다.
  - 주 창을 열지 못하면 오류를 표준 오류에 `주 창을 열지 못했다:`와 함께 출력하고 종료 코드 1로 앱을 끝낸다(`app.exit(1)`). 빈 앱이 창 없이 떠 있지 않게 하기 위해서다.
  - `screenshotPath`가 있으면 창을 연 뒤 [captureWindow](../../../src/desktop/main/app.ts#captureWindow)로 그림을 남기고 앱을 끝낸다(4.5).
  - **보내는 중 닫기**([pending.ts](../../../src/desktop/main/pending.ts)): 돈과 관계된 바꾸는 요청(긴급 정지 `stopTrading`, 자동 투자 `setAutoTrading`, 키 `setKey`·`deleteKey`)은 [createPendingTracker](../../../src/desktop/main/pending.ts#createPendingTracker)가 [PendingTracker](../../../src/desktop/main/pending.ts#PendingTracker)로 종류([PendingKind](../../../src/desktop/main/pending.ts#PendingKind): `stop`, `auto`, `key`)마다 센다([trackMoneySources](../../../src/desktop/main/pending.ts#trackMoneySources)가 자료를 주는 쪽을 감싼다. 결과는 바꾸지 않는다). 그런 요청이 답을 기다리는 동안 창을 닫으면 [holdClose](../../../src/desktop/main/pending.ts#holdClose)가 창([ClosableWindow](../../../src/desktop/main/pending.ts#ClosableWindow))의 `close`를 막아 닫기를 미루고 답이 올 때까지 기다린다. 한도는 [CLOSE_WAIT_MS](../../../src/desktop/main/pending.ts#CLOSE_WAIT_MS)(8초, 요청마다의 제한 시간 5초보다 길다)다. 한도 안에 모두 **성공**하면 조용히 닫는다. 한도가 지나도 답이 없거나, 닫기를 미루는 동안 끝난 요청의 결과가 **확실하지 않거나 확실히 실패했으면** [pendingCloseMessage](../../../src/desktop/main/pending.ts#pendingCloseMessage)의 글을 알린 뒤 닫는다. 답이 없거나 확실하지 않으면: 긴급 정지면 "긴급 정지의 답을 받기 전에 앱을 닫는다. 정지가 걸리지 않았을 수 있다. 증권사 앱에서 주문을 확인하거나 텔레그램에서 /halt를 보낸다.", 자동 투자면 "자동 투자를 바꾸는 요청의 답을 받기 전에 앱을 닫는다. 바뀌었는지 모른다. 앱을 다시 켜서 자동 투자 칸을 확인한다.", 키면 "키를 넣거나 지우는 요청의 답을 받기 전에 앱을 닫는다. 바뀌었는지 모른다. 앱을 다시 켜서 키 화면을 확인한다." 확실히 실패했으면: 긴급 정지면 "긴급 정지가 걸리지 않았다. 주문이 계속 나갈 수 있다. 증권사 앱에서 주문을 확인하고, 텔레그램에서 /halt를 보내거나 앱을 다시 켜서 긴급 정지를 다시 누른다.", 자동 투자면 "자동 투자가 바뀌지 않았다. 앱을 다시 켜서 자동 투자 칸을 확인한다.", 키면 "키를 넣거나 지우지 못했다. 키는 바뀌지 않았다. 앱을 다시 켜서 키 화면에서 다시 한다." 둘 이상의 종류면 종류마다 한 줄씩 모두 적고, 긴급 정지를 맨 앞에 둔다(다음은 자동 투자, 키). 기다리는 동안 다시 닫기를 눌러도 한 번만 기다린다.
    - **결과의 가름**([PendingOutcome](../../../src/desktop/main/pending.ts#PendingOutcome): `done`, `unsure`, `failed`): 엔진 요청은 5초에 끊기므로([4.3](#43-엔진-api-부르기)) 답이 늦으면 한도(8초)보다 먼저 요청이 `timeout`으로 "끝난다". 끝났다고 말없이 닫으면 정지가 걸렸는지 모르는 채 창이 사라지므로, 끝난 결과가 확실하지 않으면 한도가 지난 때와 같은 글을 알린다. 확실하지 않은 것(`unsure`)은 긴급 정지는 `outcome`이 `maybe`([stopOutcome](../../../src/desktop/main/pending.ts#stopOutcome)), 자동 투자는 `outcome`이 `unknown`([autoOutcome](../../../src/desktop/main/pending.ts#autoOutcome)), 키는 `code`가 `timeout`·`dropped`·`bad_response`·`internal`·`http_<상태>`이거나 없는 것([keyChangeUnsure](../../../src/desktop/main/contract.ts#keyChangeUnsure), [keyOutcome](../../../src/desktop/main/pending.ts#keyOutcome))이다(시간 초과, 보낸 뒤 끊김, 읽을 수 없는 답, 3.2 모양이 아닌 HTTP 오류가 모두 여기에 든다). 요청이 예외로 끝나도 확실하지 않은 것으로 센다. 확실히 실패한 것(`failed`)은 긴급 정지의 `not_stopped`, 자동 투자의 `refused`, 키의 그 밖의 실패다. 창이 닫히면 화면의 실패 글을 볼 수 없어 사용자가 정지되었거나 바뀐 줄로 알므로 알린다. 성공(`done`: 정지됨, 바뀜)만 알리지 않는다. 같은 종류의 요청이 여럿이면 종류마다 하나로 모은다. 긴급 정지는 보낸 요청 모두를 함께 본다. 앱은 정지를 풀지 못하므로 **성공이 하나라도 있으면**(아래의 잊기로 잊은 것은 뺀다) 정지가 걸린 것이라 조용히 닫고, 성공이 없고 **하나라도 모르면** `unsure`, **모두 실패면** `failed`다. 보낸 차례와 답이 온 차례는 상관없고, 닫기를 누르기 전에 온 답도 든다(느린 첫 요청이 남아 있는데 둘째가 이미 실패했거나 성공한 때를 바로 말하기 위해서다). 다만 닫기를 누른 때 기다리는 정지가 없고 미루는 동안 보낸 정지도 없으면 이미 끝난 정지는 알리지 않는다. **성공을 잊기**: 정지는 앱 밖(텔레그램 `/resume`, 명령줄)에서 풀릴 수 있다. 그래서 성공의 답이 온 **뒤에 보낸** 계좌 읽기(`loadDashboard`)의 안전 상태가 정지 안 됨(`settings_ok`가 참이고 `halted`가 거짓)이면 앞의 성공을 잊는다. 성공보다 먼저 보낸 읽기는 늦게 와도 정지 앞의 상태일 수 있어 잊지 않는다. 읽기가 실패했거나 모름(`halted`가 `null`, 설정이 깨짐)이어도 잊지 않는다. 그 읽기는 그보다 먼저 끝난 모름(`unsure`)도 함께 잊는다. 정지가 걸리지 않은 것을 보았으므로 뒤에 실패한 정지는 `failed`로 말한다. 안전 상태는 함께 부르는 다른 네 읽기를 기다리지 않고 오는 대로 듣는다(자료를 주는 쪽의 `watchSafety`). 네 읽기 가운데 하나가 실패해 계좌 화면이 비어도 안전 상태가 왔으면 잊는다. 자동 투자와 키는 하나라도 확실하지 않으면 확실하지 않은 것으로 적는다. 닫기를 누르기 전에 끝난 자동 투자와 키의 요청은 화면이 이미 결과를 보였으므로 세지 않는다. `PendingTracker.settled(한도)`가 알릴 것([PendingNotice](../../../src/desktop/main/pending.ts#PendingNotice): 종류와 `unsure`나 `failed`. 한도까지 답이 없는 것은 `unsure`)의 목록을 준다. 모두 성공했으면 빈 목록이다. 남은 요청이 있으면 모두 끝나거나 한도가 지날 때까지 기다린 뒤 한 번에 알린다. 남는 틈: 앱 밖에서 정지를 푼 뒤 안전 상태를 다시 읽기 전(30초마다 읽는다. 안전 상태의 읽기가 실패하면 더 길다)에 새로 누른 정지가 실패하는 중에 닫으면 알리지 못한다.
    - **알리는 방법**([warnBeforeClose](../../../src/desktop/main/app.ts#warnBeforeClose)): 글을 표준 오류에 적고, 알림 창(`dialog.showMessageBoxSync`, 경고)을 띄워 사용자가 확인을 누를 때까지 기다린 뒤 닫는다. 화면 없이 띄운 때(`--ozone-platform=headless`나 `--headless`, 시험)는 알림 창을 띄우면 Electron이 죽으므로(종료 코드 133, 앱이 띄운 엔진을 끄지 못함) 띄우지 않고 표준 오류에만 적는다. 알리다가 예외가 나도 창은 닫는다.
    - **끝내라는 신호**([QUIT_SIGNALS](../../../src/desktop/main/app.ts#QUIT_SIGNALS): `SIGTERM`, `SIGINT`, `SIGHUP`): `startApp`이 앱이 준비된 뒤 신호마다 `app.quit()`을 부르는 처리기를 한 번만 건다(준비되기 전에 걸면 Electron이 자기 처리기로 덮는다). Electron의 기본 처리는 첫 신호만 받고 처리기를 풀어, 닫기를 미루는 동안의 둘째 신호가 앱을 바로 죽인다(기다림도 알림도 없고, 앱이 띄운 엔진도 끄지 못한다). 처리기를 걸면 신호는 몇 번을 받아도 창 닫기와 같은 길(`app.quit()` → 창의 `close`)을 타서, 닫기 단추와 신호가 섞여 여러 번 와도 한 번만 기다리고 한 번만 알린다.
    - **타지 않는 길**: 화면의 스크립트가 부르는 `window.close()`는 창의 `close` 이벤트를 내지 않고 창을 바로 없애므로 미루기를 타지 않는다(Electron의 동작). 앱의 화면과 preload는 `window.close()`를 부르지 않고(단위 테스트가 소스에서 확인한다) 창은 앱의 화면만 보이므로([guardNavigation](../../../src/desktop/main/app.ts#guardNavigation)) 사용자가 이 길로 닫을 방법은 없다. e2e 시험만 앱을 끝내는 데 쓴다. `SIGKILL`과 전원 꺼짐도 타지 않는다.
- [main.ts](../../../src/desktop/main/main.ts): 진입점이다. 자기 파일 위치에서 `../renderer/index.html`(빌드 결과의 `out/desktop/renderer/index.html`)과 `preload.cjs`의 경로를 만들고, 명령 인자를 [parseLaunchOptions](../../../src/desktop/main/app.ts#parseLaunchOptions)로 읽어 자료를 주는 쪽(예시 자료나 엔진)을 고른 뒤 `startApp`을 부른다.
  - [parseLaunchOptions](../../../src/desktop/main/app.ts#parseLaunchOptions)`(argv, env)`: `--sample`이나 환경 변수 `ROBOFRAMEWORK_DESKTOP_SAMPLE=1`이면 예시 자료, `--screenshot=<경로>`면 그림을 남길 경로를 돌려준다.

### 4.2 자료의 모양

[contract.ts](../../../src/desktop/main/contract.ts)는 주 프로세스와 화면이 함께 쓰는 타입이다(Electron을 가져오지 않는다). 엔진 응답의 타입은 [엔진 API 2절](EngineApi.md#2-응답-예시)의 모양 그대로다: `AccountResponse`(2.2), `TargetsResponse`(2.3), `OrdersResponse`(2.4), `HistoryResponse`(2.5), `SafetyResponse`(2.6), `StopResponse`(2.7). 금액·비중은 글이다. 보유 종목, 목표 종목, 주문의 줄에는 종목 이름 `name`이 있을 수 있다(engine이 더하는 중. 없거나 `null`이면 화면은 코드만 보인다).

- [DashboardSource](../../../src/desktop/main/contract.ts#DashboardSource): `loadDashboard(): Promise<DashboardResult>`, `stopTrading(reason: string): Promise<StopResult>`. 엔진(4.3)과 예시 자료(4.4)가 이것을 채우고, preload가 화면에 내놓는 함수도 같은 모양이다. `watchSafety?(begin)`은 주 프로세스 안에서만 쓰고 화면에 내놓지 않는다: 안전 상태를 읽기 시작할 때마다 `begin()`을 부르고, 돌려받은 함수에 읽은 `정지됨`(설정이 깨졌으면 `null`)을 준다([4.1](#41-창과-앱-수명)의 잊기). 엔진만 채운다. 없는 쪽(예시 자료)은 `loadDashboard`의 결과에서 듣는다.
- [DashboardResult](../../../src/desktop/main/contract.ts#DashboardResult): `source`(`"engine"`이나 `"sample"`), `fetchedAt`(주 프로세스가 읽은 UTC 시각), `data`(다섯 응답을 묶은 `DashboardData`, 읽지 못하면 `null`), `failure`(`null`이나 `{kind, message}`).
  - `kind`는 [LoadFailureKind](../../../src/desktop/main/contract.ts#LoadFailureKind)다: `not_configured`(토큰 파일 설정이 없음, 엔진 주소가 이 컴퓨터가 아님), `unreachable`(엔진에 닿지 못함, 토큰 파일이 없음), `timeout`(5초 안에 답이 없음), `unauthorized`(HTTP 401, 엔진이 다시 켜져 토큰이 바뀐 때 등), `bad_response`(JSON이 아니거나 `status`가 없음, 그 밖의 HTTP 오류).
  - `message`는 사람이 읽을 한국어 한 줄이다. 토큰, 토큰 파일의 내용, 응답 본문을 넣지 않는다.
- [StopResult](../../../src/desktop/main/contract.ts#StopResult): `outcome`, `stopped`(엔진이 정지를 켰다고 답했는지), `alreadyHalted`, `haltedAt`, `message`(실패나 안내 글, 없으면 `null`).
  - `outcome`은 셋이다. `stopped`: 엔진이 정지를 켰다고 답함. `not_stopped`: 정지가 걸리지 않은 것이 확실함. `maybe`: 요청이 닿았는지, 엔진이 무엇을 했는지 모름. 실패를 "거절됐다"나 "주문이 막혀 있다"로 뭉뚱그리지 않는다. 엔진이 정지를 걸지 못했으면 주문이 계속 나갈 수 있기 때문이다.

### 4.3 엔진 API 부르기

[createEngineSource](../../../src/desktop/main/engine.ts#createEngineSource)`(env, deps?) -> DashboardSource`가 [엔진 API](EngineApi.md)를 부른다.

- 설정: `ROBOFRAMEWORK_ENGINE_URL`(기본 `http://127.0.0.1:8731`), `ROBOFRAMEWORK_ENGINE_TOKEN_FILE`(엔진의 토큰 파일, [엔진 API 3.1](EngineApi.md#31-인증)의 기본은 `<계좌 폴더>/api/token`). 토큰 파일 설정이 없거나 주소가 `127.0.0.1`, `::1`, `localhost`가 아니면 부르지 않고 `not_configured`로 답한다(엔진 API가 밖에 열리지 않는 것과 같은 까닭).
- `loadDashboard`: 부를 때마다 토큰 파일을 새로 읽는다(엔진을 다시 켜면 토큰이 바뀐다). `GET /v1/account`, `/v1/targets/latest`, `/v1/orders`, `/v1/history`, `/v1/safety`를 함께 부르고, 다섯이 모두 오면 `data`로 묶는다. 하나라도 실패하면 `data`는 `null`이고 첫 실패의 `kind`를 준다. 반쪽 자료를 섞어 보이지 않기 위해서다. 안전 상태만은 오는 대로 `watchSafety`로 들은 쪽에도 준다.
- 제한 시간: 각 요청은 5초 제한이고, 응답 머리가 온 뒤 본문(`response.json()`)을 다 읽을 때까지 같은 제한 안에 든다. 본문이 멈추면 `timeout`이다.
- 응답의 `status`가 `empty`나 `broken`인 것은 실패가 아니다. 그대로 넘기고 화면이 그 자리에 "자료 없음"이나 "자료를 읽을 수 없음"과 `problem`을 보인다.
- `stopTrading(reason)`: `POST /v1/safety/stop`에 `{"reason": reason}`을 보낸다(앞뒤 공백을 떼고, 비면 본문 없이). 실패해도 다시 보내지 않는다(사람이 다시 누른다. 정지는 두 번 눌러도 된다). 결과는 [엔진 API 2.7](EngineApi.md#27-post-v1safetystop)의 `code`대로 나눈다.
  - HTTP 200이고 `stopped`가 참: `outcome: "stopped"`.
  - `not_stopped`(글은 늘 "정지되지 않았다. 주문이 계속 나갈 수 있다."로 시작한다):
    - `stop_failed_settings_broken`: 덧붙여 "지금은 위험 관리 설정이 망가져 엔진이 주문을 거부하고 있지만 정지는 걸리지 않았다. 설정을 고치는 순간 주문이 다시 나갈 수 있다." 주문이 거부되고 있다는 말은 엔진이 이 코드로 답한 때만 쓴다.
    - `stop_not_applied`: 덧붙여 매매 서비스 쪽에서 `python -m roboframework.risk halt`나 `touch <정지 파일>`, 또는 증권사 앱으로 멈추라는 안내.
    - `bad_request`, `bad_host`, `not_found`, `method_not_allowed`, HTTP 401: 엔진이 요청을 받지 않았다.
    - 보내기 전의 실패(설정 없음, 토큰 파일 없음)와 연결이 맺어지지 않은 실패. 연결이 맺어지지 않았다는 것은 [connectionNotMade](../../../src/desktop/main/engine.ts#connectionNotMade)가 fetch 오류와 그 `cause`(여러 겹, `AggregateError`의 `errors` 포함)에서 `ECONNREFUSED`, `ENOTFOUND`, `EAI_AGAIN`, `EHOSTUNREACH`, `ENETUNREACH`, `EADDRNOTAVAIL`, `UND_ERR_CONNECT_TIMEOUT` 코드를 찾은 때뿐이다.
  - `maybe`(글은 "정지되지 않았을 수 있다."로 시작하고 증권사 앱과 엔진 상태를 보라고 한다): 위에 없는 `code`(예전 `stop_failed`, `internal` 포함), 200인데 `stopped`가 참이 아님, JSON이 아닌 답, 보낸 뒤의 시간 초과, 보낸 뒤 끊긴 연결(`ECONNRESET`, `UND_ERR_SOCKET`, `EPIPE` 등)과 코드가 없는 연결 실패. 엔진이 요청을 받아 정지를 켠 뒤 끊겼을 수 있기 때문이다. 이때 글은 "엔진과의 연결이 답을 받기 전에 끊겼다"다. 읽기(`loadDashboard`)에서는 둘 다 `unreachable`이다. 이때만 엔진의 글을 HTTP 상태, `code`와 함께 덧붙인다.
- `deps`는 `fetch`, `readFile`, `now`, `timeoutMs`를 바꿔 넣는 자리다(테스트용).

### 4.4 예시 자료

[createSampleSource](../../../src/desktop/main/sample.ts#createSampleSource)`(now?) -> DashboardSource`는 엔진 없이 화면을 보이는 자료다. [엔진 API 2절](EngineApi.md#2-응답-예시)의 예시를 바탕으로 모의 계좌, 보유 종목 다섯(넷은 이름이 있고 하나는 이름 없이 코드만, `name`을 주기 전의 엔진 모양), 30거래일의 평가액(주말과 12월 25일 휴장을 뺀 거래일, 가격 날짜는 마지막 거래일 12월 24일), 오늘 주문 넷(체결, 일부 체결, 위험 관리가 막음, 결과 모름)을 준다. 정지는 꺼져 있고, `stopTrading`을 부르면 그 실행 동안 정지가 켜진 것으로 바뀐다. 파일을 쓰지 않는다.

- `source`는 `"sample"`이고 화면은 맨 위에 "예시 자료"를 크게 보인다. 실제 계좌로 오해하지 않게 하기 위해서다.
- 예시 회원 계정: 로그아웃 상태로 시작하고 메모리에만 둔다. 아무 이메일로나 로그인·가입되고, 비밀번호는 견주기만 하고 남기지 않는다. 실패를 보려고 비밀번호 `wrong-password`는 `invalid_credentials`, 가입의 `taken@example.com`은 `user_exists`, `offline@example.com`은 `supabase_unreachable`, `@`가 없는 이메일이나 빈 비밀번호는 `bad_request`, 로그인한 동안 다른 이메일은 `other_user`로 답한다. 이메일은 [maskEmail](../../../src/desktop/main/sample.ts#maskEmail)로 가린다.
- 예시 키 관리: 엔진 API 2.13의 열세 개 키(회원 이메일과 비밀번호, Gemini 무료 등급 키 포함)를 주고, 처음에는 실전 앱 키·시크릿, 모의 앱 키·시크릿, 모의 계좌번호(바꾼 날 모름), 공공데이터포털 키, 텔레그램 봇 토큰(바꾼 날 모름), Supabase 공개 키가 들어 있다. 들어 있는지와 바꾼 날만 메모리에 두고 값은 견주기만 하고 버린다. `reaches`는 2.13의 표에서 서비스마다 만든다. 계좌를 받아들인 계좌 폴더로 쳐서 들어 있는 모의 계좌번호를 바꾸거나 지우는 것과 모의 앱 키·시크릿을 지우는 것은 `account_in_use`, 앞뒤 빈칸·줄바꿈이 있거나 모양이 틀린 계좌번호는 `bad_value`, 표에 없는 이름은 `unknown_key`로 답한다. `trading_running`은 흉내 내지 않는다.
- 예시 모델 관리([sampleModels](../../../src/desktop/main/sampleModels.ts#sampleModels)): 모양은 [Experiments.md 5.7](Experiments.md#57-모델-관리-화면이-읽을-자료) 그대로다(운용의 `net_return`·`reward`, 구간별 `rewards`와 `baselines`, 견줄 기준 셋의 기간·비용, 평가한 홀드아웃 하나(예측 31번)). `catalog`의 실제 출력처럼 실험 구간의 날짜는 `training_start` 등, 운용 구간은 `number`와 `training`·`validation`·`test`의 `start`·`end`, 견줄 기준의 지표는 `metrics` 안(최대 낙폭은 크기인 양수, `kospi`의 `excess_correlation`은 `null`), 빌려 온 예측은 수 `predictions`, 운용 `multiple_testing`의 `reward`·`net_return`은 수, 엔진의 `why`·홀드아웃 `benchmark.why`는 영어다. 지금 쓰는 모델은 예측 33번(`chosen_by` `ranking`, 2026Q4)과 운용 3번(설정과 같음). 예측 시도는 성공 둘, 실패 하나, 깨진 기록 하나, 끝나지 않은 합친 것 하나, 성공한 전략 시도 하나(36번, 비교 기간의 전략·지금 정책, 우연의 기준 없음)이고, 운용 시도는 성공 둘과 실패 하나다. 자세히는 구간 성적, 견줄 기준, 시도 횟수와 우연의 기준, 홀드아웃을 준다. 없는 번호는 `not_found`다.
- 화면을 브라우저에서 바로 열었을 때(preload가 없음) 주소에 `?sample=1`이 있으면 화면이 같은 예시 자료를 쓴다(그림 남기기와 화면 손보기용). 없으면 "주 프로세스와 연결되지 않았다"고 보인다.

### 4.5 IPC와 그림 남기기

- [registerDashboardHandlers](../../../src/desktop/main/ipc.ts#registerDashboardHandlers)`(ipcMain, source, appUrl, now?)`: `dashboard:load`와 `safety:stop`을 `ipcMain.handle`로 등록한다. 보낸 쪽 프레임의 주소가 앱의 화면 주소 `appUrl`이 아니면 거절한다.
  - [isAppPage](../../../src/desktop/main/ipc.ts#isAppPage)`(url, appUrl)`: 둘 다 `file:`이고, 쿼리와 `#` 뒤를 뗀 두 주소를 `fileURLToPath`로 파일 경로로 바꾸어 같을 때만 참이다. 주소 글 그대로 견주지 않는다. 설치 경로에 `~`, `[`, `]`, `^`, `|`, 빈칸, 한글이 있으면 `pathToFileURL`과 Chromium이 글자를 다르게 이스케이프해서, 글로 견주면 앱이 자기 화면의 IPC를 모두 거절하기 때문이다. `file:`로 시작한다고 받지 않는다. 같은 컴퓨터의 다른 HTML 파일이 정지를 부를 수 있기 때문이다. 프레임이 없으면 거절한다.
  - 정지 까닭은 글이 아니거나 200자를 넘으면 엔진을 부르지 않고 `not_stopped`로 답한다.
  - `source`가 예외를 내면 잡는다. 읽기는 `bad_response` 실패로, 정지는 `maybe`("정지되지 않았을 수 있다")로 바꾼다(화면에 예외 글이 그대로 가지 않게).
- [preload.cts](../../../src/desktop/main/preload.cts): `contextBridge.exposeInMainWorld("roboframework", {loadDashboard, stopTrading, loadSession, signIn, signUp, signOut, loadKeys, setKey, deleteKey, loadCurrentModels, listAttempts, showAttempt, engineStatus, startEngine, recheckEngine, checkSetup, loadAutoTrading, setAutoTrading, loadDockerCleanup, previewDockerCleanup, setDockerCleanup, runDockerCleanup, loadAgentStatus, listAgentCards, showAgentCard, decideAgentCard, stopAgents, resumeAgents, openAgentLink, loadFillDay, loadFillMonth})`. 함수들은 `ipcRenderer.invoke`로 위 채널, 회원 계정의 채널(4.6), 키 관리의 채널(4.7), 모델 관리의 채널(4.8), 시작 화면의 채널(4.9), 자동 투자의 채널(4.10), Docker 정리의 채널(4.11), 에이전트의 채널(4.12), 체결 견줌의 채널(4.14)만 부른다. 샌드박스 preload는 CommonJS여야 하므로 `.cts`로 써서 `out/desktop/main/preload.cjs`로 컴파일한다. 다른 파일을 가져올 수 없으므로 채널 이름을 글로 적고, 테스트가 `CHANNELS`와 같은지 본다.
- [captureWindow](../../../src/desktop/main/app.ts#captureWindow)`(window, path, delayMs=1500)`: 화면이 자료를 그릴 때까지 기다린 뒤 `webContents.capturePage()`로 PNG를 `path`에 쓴다. 쓰지 못하면 표준 오류에 까닭을 쓰고 종료 코드 1로 끝낸다.

### 4.6 회원 계정

[contract.ts](../../../src/desktop/main/contract.ts)의 타입과 [엔진 API 2.8~2.12](EngineApi.md#28-get-v1authsession)를 잇는 쪽이다. 계좌 화면(4.2~4.5)과 따로 두어 그 동작을 바꾸지 않는다.

- [AuthSource](../../../src/desktop/main/contract.ts#AuthSource): `loadSession(): Promise<AuthSessionResult>`, `signIn(email, password)`, `signUp(email, password)`, `signOut()`(셋 다 `Promise<AuthResult>`). 엔진(4.3의 `createEngineSource`)과 예시 자료(4.4의 `createSampleSource`)가 `DashboardSource`와 함께 이것도 채운다.
- [AuthSessionResponse](../../../src/desktop/main/contract.ts#AuthSessionResponse)는 엔진 API 2.8의 모양 그대로다(`status`: `signed_in`, `signed_out`, `not_configured`, `broken`, [AuthStatus](../../../src/desktop/main/contract.ts#AuthStatus)). [AuthSessionResult](../../../src/desktop/main/contract.ts#AuthSessionResult)는 `{session, failure}`이고 읽지 못하면 `session`이 `null`, `failure`는 4.2의 `LoadFailure`다.
- [AuthResult](../../../src/desktop/main/contract.ts#AuthResult): `ok`, `code`(실패의 까닭, 성공이면 `null`), `signedIn`, `needsConfirmation`, `email`(가린 이메일).
  - `code`는 엔진 API 2.12의 `code`이거나, 엔진에 닿지 못한 실패면 `LoadFailureKind`(`not_configured`, `unreachable`, `timeout`, `unauthorized`, `bad_response`)다. 요청을 보낸 뒤 연결이 끊긴 것(4.3의 `ECONNRESET` 등, 엔진이 받아 바꿨을 수 있음)은 `unreachable`이 아니라 `dropped`다. 3.2 모양이 아닌 HTTP 오류는 `http_<상태>`, JSON이 아닌 답은 `bad_response`다. 글은 화면이 정한다(5.4). 엔진의 글은 쓰지 않는다.
  - 로그인 성공(2.9)은 `signedIn: true`. 회원가입(2.10)과 로그아웃(2.11)은 응답의 `signed_in`과 `needs_confirmation`을 그대로 옮긴다.
- 엔진 쪽([createEngineSource](../../../src/desktop/main/engine.ts#createEngineSource)): `GET /v1/auth/session`, `POST /v1/auth/sign-in`·`/sign-up`(본문 `{"email", "password"}`), `POST /v1/auth/sign-out`(본문 없음)을 토큰과 함께 부른다. 엔진이 Supabase를 거치므로 로그인·가입·로그아웃의 제한 시간은 40초(`deps.authTimeoutMs`, 엔진이 로그인 때 Supabase를 최대 30초 기다리므로 그보다 길게 해 엔진의 답을 받는다)이고, 상태 읽기는 읽기와 같은 5초다. 실패해도 다시 보내지 않는다.
- IPC([registerAuthHandlers](../../../src/desktop/main/ipc.ts#registerAuthHandlers)`(ipcMain, source, appUrl)`): 네 채널을 등록한다. 4.5처럼 앱의 화면 주소에서 온 요청만 받는다. 이메일과 비밀번호가 빈 글이 아닌 1,000자 이하의 글이 아니면 엔진을 부르지 않고 `bad_request`로 답한다. `source`가 예외를 내면 잡아서 상태 읽기는 `bad_response` 실패로, 나머지는 `code: "bad_response"`로 바꾼다. 예외의 글은 넘기지 않는다(비밀번호가 섞일 수 있다).
- [startApp](../../../src/desktop/main/app.ts#startApp)은 [StartOptions](../../../src/desktop/main/app.ts#StartOptions)의 `auth`가 있으면 네 채널도 등록한다. `main.ts`는 계좌 화면과 같은 쪽(엔진이나 예시 자료)을 `auth`로 준다.

### 4.7 키 관리

[엔진 API 2.13~2.16](EngineApi.md#213-get-v1keys)을 잇는 쪽이다. 계좌 화면과 회원 계정(4.2~4.6)과 따로 두어 그 동작을 바꾸지 않는다.

- [KeySource](../../../src/desktop/main/contract.ts#KeySource): `loadKeys(): Promise<KeysResult>`, `setKey(name, value)`, `deleteKey(name)`(둘 다 `Promise<KeyChangeResult>`). 엔진과 예시 자료가 채운다. 예시 자료는 주소에 `&keys=recheck`를 주면 넣기가 `timeout`이고 그 뒤의 목록 읽기가 끝나지 않아, 5.5의 다시 읽는 중 표시를 볼 수 있다.
- [KeysResponse](../../../src/desktop/main/contract.ts#KeysResponse)와 [KeyRow](../../../src/desktop/main/contract.ts#KeyRow)(`group`은 [KeyGroup](../../../src/desktop/main/contract.ts#KeyGroup))는 엔진 API 2.13의 모양 그대로다. [KeysResult](../../../src/desktop/main/contract.ts#KeysResult)는 `{keys, failure}`다. 정한 이름과 차례는 `KEY_NAMES`(2.13의 표)다.
- [KeyChangeResult](../../../src/desktop/main/contract.ts#KeyChangeResult): `ok`, `code`(엔진 API 2.16의 `code`나 `LoadFailureKind`, 보낸 뒤 연결이 끊겼으면 `dropped`, 3.2 모양이 아닌 HTTP 오류는 `http_<상태>`), `name`, `created`(넣기), `existed`(지우기), `updatedAt`, `reaches`([KeyReach](../../../src/desktop/main/contract.ts#KeyReach)의 목록, 2.14). 값은 없다.
- 엔진 쪽([createEngineSource](../../../src/desktop/main/engine.ts#createEngineSource)): `GET /v1/keys`, `PUT /v1/keys/{name}`(본문 `{"value"}`), `DELETE /v1/keys/{name}`(본문 없음)을 토큰과 함께 부른다. 이름은 URL 인코딩한다. 제한 시간은 읽기와 같은 5초이고 다시 보내지 않는다. `reaches`의 줄 가운데 모양이 틀린 것은 버린다.
- IPC([registerKeyHandlers](../../../src/desktop/main/ipc.ts#registerKeyHandlers)`(ipcMain, source, appUrl)`): 세 채널을 등록한다. 앱의 화면 주소에서 온 요청만 받는다. 이름이 `KEY_NAMES`에 없으면 엔진을 부르지 않고 `unknown_key`, 값이 빈 글이 아닌 4,096자 이하의 글이 아니면 `bad_value`로 답한다(모양의 나머지 검사는 엔진이 한다). 예외는 잡아서 목록은 `bad_response` 실패로, 나머지는 `code: "bad_response"`로 바꾼다. 예외의 글은 넘기지 않는다(값이 섞일 수 있다).
- [startApp](../../../src/desktop/main/app.ts#startApp)은 `StartOptions.keys`가 있으면 세 채널도 등록한다. `main.ts`는 계좌 화면과 같은 쪽을 준다.
- 실전 주문을 켜는 함수, 채널, 단추는 없다(엔진 API에도 없다, S79).

### 4.8 모델 관리

엔진 API의 모델 읽기 경로(`M4-T4 → engine`)를 잇는 쪽이다. 응답 JSON은 실험 목록([Experiments.md 5.7](Experiments.md#57-모델-관리-화면이-읽을-자료)의 `list_attempts`, `show_attempt`, `current_models`, 명령 `catalog list|show|current`의 출력)의 모양 그대로이고, 주 프로세스는 고치지 않고 넘긴다. 다른 화면(4.2~4.7)과 따로 두어 그 동작을 바꾸지 않는다.

- [ModelSource](../../../src/desktop/main/contract.ts#ModelSource): `loadCurrentModels()`, `listAttempts(kind)`, `showAttempt(kind, number)`와 4.8.1의 후보 읽기. `kind`는 [ModelKind](../../../src/desktop/main/contract.ts#ModelKind)(`prediction`, `allocation`). 모두 [ModelResult](../../../src/desktop/main/contract.ts#ModelResult)`{data, failure}`를 돌려준다. `failure`는 `{code, message}`이고 `code`는 엔진의 `code`([EngineApi.md 2.18](EngineApi.md#218-모델-관리-오류)의 `bad_request`, `attempt_not_found`, `models_unreadable`, `models_failed`, `not_configured`, `models_timeout`)이거나 연결 실패의 `LoadFailureKind`, 3.2 모양이 아닌 HTTP 오류는 `http_<상태>`다.
- 자료의 타입: [CurrentModels](../../../src/desktop/main/contract.ts#CurrentModels), [AttemptList](../../../src/desktop/main/contract.ts#AttemptList), [AttemptItem](../../../src/desktop/main/contract.ts#AttemptItem), [AttemptDetail](../../../src/desktop/main/contract.ts#AttemptDetail), [HoldoutInfo](../../../src/desktop/main/contract.ts#HoldoutInfo), [ReturnFigure](../../../src/desktop/main/contract.ts#ReturnFigure)(수익률 모양 `{value, start, end, after_costs, benchmark}`, 운용 시도의 `net_return`은 `{mean, error, deflated, unit: "return", per: "day", start, end, after_costs, benchmark: {name: "risk_free", already_subtracted: true}}`), [UtilityFigure](../../../src/desktop/main/contract.ts#UtilityFigure)(운용 시도의 `reward`, 효용 `{mean, error, deflated, unit: "utility", per: "day", start, end}`), [Num](../../../src/desktop/main/contract.ts#Num)(숫자는 수나 글), [EarlyData](../../../src/desktop/main/contract.ts#EarlyData)(시도 항목의 `early_data`, 아래). 5.7의 모든 칸을 정하지 않고 화면이 쓰는 칸만 이름 짓는다.
- 2020년 앞의 자료를 쓴 표시 `early_data`(I65): 시도 항목(목록과 자세히의 항목, 지금 쓰는 모델의 `prediction.attempt`와 `allocation.attempt`는 모두 같은 항목이다)마다 있고, 값은 `null`이거나 객체 `{"start": "2016-01-04", "backfill_first_day": "2016-01-04", "survivors_only": true, "accepted_survivors_only": true, "delisted_count": 0}`이다. 날짜 둘은 ISO 날짜 글자(`YYYY-MM-DD`), `survivors_only`와 `accepted_survivors_only`는 참·거짓, `delisted_count`는 0 이상의 정수다. 옛 엔진은 키를 주지 않으므로 없으면 `null`로 본다. 화면의 글은 5.7의 "옛 자료 경고"다.
- 엔진 쪽([createEngineSource](../../../src/desktop/main/engine.ts#createEngineSource)): `GET /v1/models/current`, `GET /v1/models/attempts?kind=<종류>`, `GET /v1/models/attempts/<종류>/<번호>`를 토큰과 함께 부른다. 기록이 많으면 오래 걸린다. 엔진은 60초가 넘으면 504 `models_timeout`으로 답하므로 앱의 제한 시간은 그보다 긴 75초(`deps.modelTimeoutMs`)다. 엔진의 답이 먼저 오게 하기 위해서다. 엔진은 이 읽기를 따로 돌려 계좌와 긴급 정지를 막지 않는다. 다시 보내지 않는다.
- IPC([registerModelHandlers](../../../src/desktop/main/ipc.ts#registerModelHandlers)`(ipcMain, source, appUrl)`): 네 채널을 등록하고 앱의 화면 주소에서 온 요청만 받는다. 종류가 `prediction`·`allocation`이 아니거나 번호가 1 이상의 정수가 아니면 엔진을 부르지 않고 `bad_request`로 답한다. 예외는 잡아서 `bad_response`로 바꾼다.
- [startApp](../../../src/desktop/main/app.ts#startApp)은 `StartOptions.models`가 있으면 네 채널도 등록한다. `main.ts`는 계좌 화면과 같은 쪽을 준다.
- 모델이나 매매 설정을 바꾸는 함수, 채널, 단추는 없다(엔진 API에도 없다).

#### 4.8.1 모델 후보 읽기

[엔진 API 2.17.1](EngineApi.md#2171-실전-후보의-한눈-보기)의 `GET /v1/models/candidates`를 기존 모델 읽기와 같은 토큰과 제한 시간으로 부른다. [ModelCandidatesSource](../../../src/desktop/main/contract.ts#ModelCandidatesSource)의 `loadModelCandidates`는 인자가 없고 앱의 `models:candidates` IPC만 받는다. [ModelCandidates](../../../src/desktop/main/modelCandidates.ts#ModelCandidates)의 응답을 [parseModelCandidates](../../../src/desktop/main/modelCandidates.ts#parseModelCandidates)로 검사하되 `unreadable`이 있는 200도 남은 자료를 보인다. 모르는 상태·까닭의 글을 보존한다. [현재 묶음](../../../src/desktop/main/modelCandidates.ts#CandidateBundle)과 [후보 줄](../../../src/desktop/main/modelCandidates.ts#CandidateRow)은 다른 자료다. 옛 엔진의 404는 후보 화면에만 알린다.

[sampleCandidates](../../../src/desktop/main/sampleCandidates.ts#sampleCandidates)로 API 문서의 네 장면을 `empty`, `confirmed`(기본), `broken`, `in-use`로 보인다. `disconnect`는 성적표와 같이 두 번째 조회에서 끊기고 다음 연결에서 갱신된 자료를 읽는다. 브라우저 주소는 `?sample=1&candidates=<장면>#candidates`다. Electron 예시 앱은 `ROBOFRAMEWORK_DESKTOP_SAMPLE_CANDIDATES=<장면> npm run start:sample`로 고른다.

### 4.9 엔진 띄우기

[launcher.ts](../../../src/desktop/main/launcher.ts)의 [createLauncher](../../../src/desktop/main/launcher.ts#createLauncher)`(options, deps?) -> LauncherSource & {tokenFile, stop}`가 엔진 API를 띄우고 끄며, 컴퓨터 준비를 확인한다. [Deploy.md 17절](Deploy.md#17-엔진-api-띄우기)대로 **앱이 띄우고 앱이 끈다.**

이 절의 실행기는 저장소에서 실행하는 개발용 앱에 적용한다. 설치 앱은 [8.4](#84-설치한-앱과-엔진-api의-연결)의 별도 API에 붙는다.

**정해진 명령만 돌린다.** 앱이 실행하는 명령은 아래 셋뿐이고, 저장소 루트(`options.repoRoot`, 빌드한 주 프로세스 `out/desktop/main/`의 세 단계 위)에서 셸 없이(`shell: false`) 인자 목록으로 띄운다. 화면이 보낸 글은 명령에 넣지 않는다. 시작 화면의 채널은 인자를 받지 않고, 보내도 버린다.

| 이름 | 명령 |
| --- | --- |
| [ENGINE_COMMAND](../../../src/desktop/main/launcher.ts#ENGINE_COMMAND) | `uv run --extra api python -m roboframework.services engine-api run --json` |
| [CHECK_COMMAND](../../../src/desktop/main/launcher.ts#CHECK_COMMAND) | `uv run --extra api python -m roboframework.services engine-api check --json` |
| [setupCommand](../../../src/desktop/main/launcher.ts#setupCommand) | `bash <저장소>/deploy/setup.sh --json` |

- 환경은 앱이 받은 환경 그대로다(`.env`는 `engine-api run`이 저장소 루트의 것을 읽는다). 앱은 `.env`를 읽지도 쓰지도 않는다.
- **이미 엔진에 붙을 곳을 정했으면 띄우지 않는다.** `ROBOFRAMEWORK_ENGINE_TOKEN_FILE`이 있으면 사람이 엔진을 따로 띄운 것으로 보고(`external`) 그 토큰 파일을 쓴다(4.3). 예시 자료(`--sample`)도 띄우지 않는다.

**엔진의 상태**([EngineStatus](../../../src/desktop/main/contract.ts#EngineStatus)의 `phase`, [EnginePhase](../../../src/desktop/main/contract.ts#EnginePhase)):

| `phase` | 언제 | 화면이 쓰는 토큰 파일 |
| --- | --- | --- |
| `external` | 토큰 파일 설정이 있어 띄우지 않음 | 설정의 것 |
| `starting` | `engine-api run`을 띄웠고 토큰 파일이 아직 없음 | 없음 |
| `ready` | 앱이 띄운 엔진의 JSON 첫 줄(17.3의 `state: "ready"`)이 준 `token_file`이 **새로 쓰임**(파일의 수정 시각이 띄운 시각 1초 전 이후. 띄우기 전부터 있던 옛 토큰 파일로는 `ready`가 되지 않는다) | 그것 |
| `attached` | `run`이 종료 코드 `3`(이미 떠 있음)으로 끝남. 그 JSON의 `token_file`에 붙는다. 앱이 띄운 것이 아니므로 끄지 않는다 | 그것 |
| `failed` | 띄우기 전에 끝남(종료 코드 `2`, `4`, `5`, 그 밖), 명령을 찾지 못함(`reason: "spawn_failed"`), 60초 안에 토큰 파일이 생기지 않음(`no_token`, 띄운 것을 끈다), JSON이 없어 붙을 곳을 모름(`bad_output`) | 없음 |
| `exited` | `ready` 뒤에 엔진이 앱이 끄지 않았는데 끝남(도중에 죽음). 또는 `attached`인데 다시 확인이 종료 코드 0과 `state: "ready"`(띄울 수 있음, 곧 떠 있는 엔진이 없음)를 냄(붙은 엔진이 죽음) | 없음 |

- `EngineStatus`는 `phase`, `exitCode`, `reason`, `startedByApp`, `check`(17.3 JSON 첫 줄의 [EngineCheck](../../../src/desktop/main/contract.ts#EngineCheck): `state`, `port`, `token_file`, `container`, `problems`, `warnings`, `settings`)다. 표준 출력은 첫 줄만 읽고(64KB까지), 표준 오류는 읽지 않는다. 키의 값은 출력에 없다(17.3).
- **붙은 엔진이 죽었는지 바로 본다**: [watchDashboard](../../../src/desktop/main/launcher.ts#watchDashboard)`(source, launcher)`가 계좌 읽기를 감싸, 엔진에 닿지 않으면(`unreachable`) `attached`일 때 기다리지 않고 다시 확인한다. 5분을 기다리지 않고 `exited`로 바꿔 다시 띄울 수 있게 하기 위해서다. `main.ts`가 엔진 쪽에 씌운다.
- **앱이 갑자기 죽으면 엔진이 남는다**(리드 결정). 저절로 끄지 않는다. 다음 실행의 `run`이 종료 코드 3을 내면 그 엔진에 붙어 쓴다(`attached`). 시작 화면은 붙은 엔진을 끄는 방법([STOP_ATTACHED_COMMAND](../../../src/desktop/renderer/setup.ts#STOP_ATTACHED_COMMAND)의 두 줄: [STOP_ATTACHED_FIND](../../../src/desktop/renderer/setup.ts#STOP_ATTACHED_FIND) `pgrep -af 'roboframework.api --host 127.0.0.1'`로 번호를 찾아 눈으로 본 뒤 `kill -TERM <번호>`)을 보이고 첫 줄만 복사하게 한다. 이름으로 한꺼번에 끄지 않는다. 앱이 돌리지 않는다.
- `startEngine()`은 `starting`, `ready`, `attached`, `external`이면 아무것도 하지 않고 지금 상태를 준다. `failed`나 `exited`면 같은 명령으로 다시 띄운다(사람이 까닭을 고친 뒤 "다시 띄우기").
- **끄기**(`stop()`): 앱이 띄웠고 아직 돌고 있는 자식에만 `SIGTERM`을 보낸다. 엔진 API는 자기 토큰 파일을 지우고 끝난다(Deploy.md 17.1). `attached`와 `external`은 끄지 않는다. [startApp](../../../src/desktop/main/app.ts#startApp)은 `StartOptions.launcher`가 있으면 준비되었을 때 `startEngine()`을 부르고, `will-quit`에서 `stop()`을 부른다.
- **다시 확인**(`recheckEngine()`, [EngineRecheck](../../../src/desktop/main/contract.ts#EngineRecheck)): 폴더가 매매 컨테이너와 같은지는 띄울 때만 확인되므로(Deploy.md 17.2), 엔진이 떠 있는 동안(`ready`, `attached`, `external`) `CHECK_COMMAND`를 **5분마다**, 그리고 **긴급 정지를 보낸 뒤에**(화면이 정지를 먼저 보내고 답을 받은 뒤 부른다. 정지는 확인을 기다리지 않는다) 다시 부른다. 결과(종료 코드, JSON 첫 줄, 시각, 돌리지 못한 까닭 `spawn_failed`·`timeout`, 엔진이 떠 있지 않아 돌리지 않았으면 `not_running`)를 `EngineStatus.recheck`에 둔다. `phase`는 위의 붙은 엔진이 죽은 때만 바꾼다. 제한 시간은 60초이고 도는 중이면 함께 기다린다. 종료 코드 `5`면 폴더가 다르다. 종료 코드 `0`이어도 JSON의 `state`가 `ready`면 떠 있는 엔진이 없다는 뜻이라 "확인하지 못했다(엔진 API가 떠 있지 않다)"이고 긴급 정지 뒤라면 텔레그램 `/halt`를 함께 보인다. **같다**고 보는 것은 종료 코드 `0`이나 `3`이고 `state`가 `ready`가 아니며 `container`가 `running`이나 `stopped`(실제로 견줌)이며 `settings.risk_settings`가 있을 때뿐이다([recheckVerdict](../../../src/desktop/renderer/setup.ts#recheckVerdict)). 그 밖(시간 초과, 띄우지 못함, 다른 코드, 예외, 떠 있지 않음, 견줄 매매 컨테이너가 없음, 위험 관리 폴더 없음)은 **확인하지 못함**이다. 17.2의 차례가 매매 컨테이너와 견주기(2)를 이미 떠 있는지 보기(3)보다 먼저 하므로, 떠 있는 동안의 `check`도 폴더를 견준 결과이고, `run`의 `3`도 폴더가 같을 때만 나온다. 타이머는 `stop()`에서 멈춘다.
- **준비 확인**(`checkSetup()`): `setupCommand`를 돌려 표준 출력 전체(1MB까지)를 [SetupReport](../../../src/desktop/main/contract.ts#SetupReport)(9.3의 모양)로 읽는다. 종료 코드 `0`, `1`, `3`은 모두 JSON을 준다. 제한 시간은 180초이고 넘으면 끈다. 이미 도는 중이면 새로 띄우지 않고 그 결과를 함께 기다린다. 결과는 [SetupResult](../../../src/desktop/main/contract.ts#SetupResult)`{report, failure}`이고 실패의 `code`는 `spawn_failed`, `timeout`, `bad_output`, `exit_<코드>`다.
- IPC([registerLaunchHandlers](../../../src/desktop/main/ipc.ts#registerLaunchHandlers)`(ipcMain, source, appUrl)`): 네 채널(`engine:status`, `engine:start`, `engine:recheck`, `setup:check`)을 등록하고 앱의 화면 주소에서 온 요청만 받는다. 인자는 넘기지 않는다. 예외는 잡아 `failed`나 `bad_response`로 바꾼다.
- 예시 자료([sampleLauncher](../../../src/desktop/main/sampleLauncher.ts#sampleLauncher)`(scene)`): 명령을 돌리지 않는다. 기본은 `ready`(엔진의 경고는 비었고 `settings.risk_settings`가 `null`이라 앱의 빈 설정 글([settingNotes](../../../src/desktop/renderer/setup.ts#settingNotes))만 한 번 보인다. 실제 설정의 엔진도 이때 경고를 비웠다)와 준비됨·할 일·경고·건너뜀이 섞인 확인 결과, Electron 격리의 `manual_steps`, 데이터 폴더의 `fill` 한 줄이다. 브라우저의 `?sample=1&engine=<장면>`으로 `attached`, `mismatch`(종료 코드 5), `bad_settings`(2), `port_in_use`(4), `exited`, `starting`, `spawn_failed`, `recheck_mismatch`(떠 있는데 다시 확인이 5)를 고른다(그림 남기기용, [SAMPLE_ENGINE_SCENES](../../../src/desktop/main/sampleLauncher.ts#SAMPLE_ENGINE_SCENES), 장면의 형 [SampleEngineScene](../../../src/desktop/main/sampleLauncher.ts#SampleEngineScene)).

### 4.10 자동 투자

엔진 API의 자동 투자 두 경로([EngineApi.md 2.19](EngineApi.md#219-get-v1auto-trading) `GET`, [2.20](EngineApi.md#220-put-v1auto-trading) `PUT /v1/auto-trading`)를 잇는 쪽이다. 응답에 `status`·`as_of`가 없다(2.19). 다른 화면(4.2~4.9)과 따로 두어 그 동작을 바꾸지 않는다.

- 계약: `GET /v1/auto-trading` → 200 `{"enabled", "changed_at", "changed_by", "reason", "problem"}`. 파일이 없으면 `enabled: true`이고 나머지는 `null`이다. 파일이 망가졌으면 `enabled: false`와 `problem`이다. `PUT /v1/auto-trading` 본문 `{"enabled": bool, "reason": "<200자 이하>"}`(까닭이 비었으면 `reason`을 넣지 않는다) → 바뀐 상태를 같은 모양으로 준다. 이미 그 상태여도 200이고 `changed_at`은 그대로다. 오류(2.20의 표): 400 `bad_request`(본문이 틀림, 모르는 필드, 까닭에 제어 문자), 401 `unauthorized`, 409 `live_account`(실계좌에서 켜기. 끄기는 늘 받음), 500 `auto_trading_unwritable`(파일을 쓰지 못함, 또는 실계좌인지 보려고 읽은 주문 기록이 깨짐), 503 `not_configured`(계좌 폴더 없음, GET도 같음). 그 밖에 엔진 공통의 400 `bad_host`, 500 `internal`이 올 수 있다(`bad_host`는 모르는 code의 글, `internal`은 `unknown`). 앱은 `enabled`와 `reason`만 보낸다.
- 타입: [AutoTradingResponse](../../../src/desktop/main/contract.ts#AutoTradingResponse)(위의 모양), [AutoTradingResult](../../../src/desktop/main/contract.ts#AutoTradingResult)`{state, failure}`(`failure`는 `{code, message}`이고 `code`는 엔진의 `code`나 연결 실패의 `LoadFailureKind`, 3.2 모양이 아닌 HTTP 오류는 `http_<상태>`), [AutoTradingChange](../../../src/desktop/main/contract.ts#AutoTradingChange)`{outcome, state, code, message}`, [AutoTradingSource](../../../src/desktop/main/contract.ts#AutoTradingSource)(`loadAutoTrading()`, `setAutoTrading(enabled, reason)`), 채널 [AUTO_TRADING_CHANNELS](../../../src/desktop/main/contract.ts#AUTO_TRADING_CHANNELS)(`auto-trading:load`, `auto-trading:set`).
- `AutoTradingChange.outcome`: `changed`는 엔진이 200으로 바뀐 상태를 줌. `refused`는 엔진이 오류 `code`로 거부했거나 요청을 보내기 전에 실패함(토큰 없음, 연결이 맺어지지 않음)이라 상태가 바뀌지 않은 것이 확실함. `unknown`은 보낸 뒤 답을 받지 못함(시간 초과, 보낸 뒤 끊김, 읽을 수 없는 답, 3.2 모양이 아닌 HTTP 오류)이거나 엔진 공통의 500 `internal`(바꾸는 도중에 났을 수 있음)이라 바뀌었는지 모름. 화면은 `unknown`이면 다시 읽어 확인한다.
- 엔진 쪽([createEngineSource](../../../src/desktop/main/engine.ts#createEngineSource)): 두 경로를 토큰과 함께 부른다. 제한 시간은 계좌 읽기와 같은 5초다. 200인데 `enabled`가 참·거짓이 아니면 읽기는 `bad_response`, 바꾸기는 `unknown`이다. 다시 보내지 않는다.
- IPC([registerAutoTradingHandlers](../../../src/desktop/main/ipc.ts#registerAutoTradingHandlers)`(ipcMain, source, appUrl)`): 두 채널을 등록하고 앱의 화면 주소에서 온 요청만 받는다. `enabled`가 참·거짓이 아니거나 까닭이 글이 아니거나 200자를 넘으면 엔진을 부르지 않고 `refused`·`bad_request`로 답한다. 예외는 잡아 읽기는 `bad_response`, 바꾸기는 `unknown`으로 바꾼다.
- [startApp](../../../src/desktop/main/app.ts#startApp)은 `StartOptions.autoTrading`이 있으면 두 채널도 등록한다. `main.ts`는 계좌 화면과 같은 쪽을 준다. preload는 `loadAutoTrading`, `setAutoTrading`을 더 내놓는다.
- 예시 자료: 계좌의 위험 한도는 실제 모의 계좌의 설정과 같다(주문 한 번 200만 원, 하루 1,000만 원). 자동 투자는 처음에는 켜짐(바꾼 기록 없음)이고 메모리에만 둔다. 주소의 `&auto=<장면>`으로 `off`(텔레그램으로 끈 기록과 까닭), `broken`(파일이 망가져 꺼짐과 `problem`), `unreadable`(읽기가 `unreachable`로 실패), `slow`(바꾸기의 답이 오지 않아 `unknown`, 상태는 바뀜)를 고른다(그림 남기기와 화면 손보기용, [SAMPLE_AUTO_SCENES](../../../src/desktop/main/sample.ts#SAMPLE_AUTO_SCENES)). 예시 계좌는 모의라 켜기가 거부되지 않는다.

### 4.11 Docker 정리

엔진 API의 Docker 정리 네 경로([EngineApi.md 2.21](EngineApi.md#221-get-v1docker-cleanup)~[2.25](EngineApi.md#225-docker-정리-오류))를 잇는 쪽이다. 앱은 docker와 systemctl을 부르지 않는다. 지울 것을 고르고 지우는 것은 엔진이 부르는 정리 도구다. 다른 화면(4.2~4.10)과 따로 두어 그 동작을 바꾸지 않는다.

- 계약: `GET /v1/docker-cleanup` → 200 상태(`settings`(`enabled`, `schedule`, `weekday`, `time`, `build_cache`의 `enabled`·`older_than_days`)나 `null`, `settings_error`, `schedule`의 `installed`, `last`(마지막 정리 기록)나 `null`, `running`, `run_started_at`, `last_request`, `settings_file`, `log_file`). 설정이 깨졌어도 200이다(`settings: null`과 `settings_error`). `GET /v1/docker-cleanup/preview` → 200 `{enabled, images, image_bytes, skipped_in_use, build_cache: {enabled, older_than_days, total, reclaimable}}`(엔진이 도구를 최대 120초 기다림). `PUT /v1/docker-cleanup/settings` 본문은 바꿀 키만 담은 객체 → 200 상태. `POST /v1/docker-cleanup/run` 본문 없음 → 202 `{started: true, started_at}`(기다리지 않음, 끝난 결과는 상태의 `last`나 `last_request`).
- 설정 바꾸기의 실패에는 오류 본문에 `state`가 붙을 수 있다(2.23): `{"error": {"code", "message", "state": {"outcome", "enabled", "schedule_installed"}}}`. `outcome`은 `restored`(앞 설정으로 켜져 있음), `turned_off`(켜져 있던 정리가 꺼짐), `stayed_off`(꺼진 채), `left_on`(실패했지만 켜져 있음), `unknown`(설정을 읽지 못함)이고, `enabled`는 참·거짓이거나 `null`(확인하지 못함)이다. **화면은 글(`message`)이나 `outcome`의 이름이 아니라 `enabled`로 지금 켜짐·꺼짐을 정한다.** 모르는 `outcome`이 와도 `enabled`로 보인다.
- 오류(2.25의 표): 400 `bad_request`, 401 `unauthorized`, 409 `cleanup_busy`·`cleanup_disabled`·`cleanup_settings_broken`, 500 `cleanup_settings_unwritable`·`cleanup_failed`, 502 `schedule_failed`, 503 `docker_unavailable`, 504 `cleanup_timeout`. 엔진 공통의 400 `bad_host`, 500 `internal`도 올 수 있다(모르는 code의 글).
- 타입: [DockerCleanupSettings](../../../src/desktop/main/contract.ts#DockerCleanupSettings), [DockerCleanupLast](../../../src/desktop/main/contract.ts#DockerCleanupLast), [DockerCleanupStatus](../../../src/desktop/main/contract.ts#DockerCleanupStatus), [DockerCleanupPreview](../../../src/desktop/main/contract.ts#DockerCleanupPreview), [DockerCleanupPatch](../../../src/desktop/main/contract.ts#DockerCleanupPatch)(바꿀 키만), [DockerCleanupState](../../../src/desktop/main/contract.ts#DockerCleanupState)(실패의 `state`), [DockerCleanupResult](../../../src/desktop/main/contract.ts#DockerCleanupResult)`{data, failure}`(읽기와 미리 보기), [DockerCleanupChange](../../../src/desktop/main/contract.ts#DockerCleanupChange)`{outcome, status, state, code, message}`(설정 바꾸기), [DockerCleanupRun](../../../src/desktop/main/contract.ts#DockerCleanupRun)`{outcome, startedAt, code, message}`(지금 정리), [DockerCleanupSource](../../../src/desktop/main/contract.ts#DockerCleanupSource)(`loadDockerCleanup()`, `previewDockerCleanup()`, `setDockerCleanup(patch)`, `runDockerCleanup()`), 채널 [DOCKER_CLEANUP_CHANNELS](../../../src/desktop/main/contract.ts#DOCKER_CLEANUP_CHANNELS)(`docker-cleanup:load`, `docker-cleanup:preview`, `docker-cleanup:set`, `docker-cleanup:run`).
- `DockerCleanupChange.outcome`: `changed`는 엔진이 200으로 새 상태를 줌. `refused`는 엔진이 3.2 모양의 오류로 답했거나 보내기 전에 실패함. 이때 `state`가 있으면 그것이 바꾼 뒤의 상태다(`state`가 없으면 아무것도 바꾸지 않았다. 단, 엔진 공통의 500 `internal`은 바꾸는 도중에 났을 수 있어 화면은 상태를 모른다고 보고 다시 읽는다). `unknown`은 보낸 뒤 답을 받지 못함(시간 초과, 끊김, 읽을 수 없는 답, 3.2 모양이 아닌 HTTP 오류)이다. 화면은 무엇이든 상태를 다시 읽는다.
- `DockerCleanupRun.outcome`: `started`(202), `refused`(오류 code, 정리를 시작하지 않음), `unknown`(보낸 뒤 답을 받지 못함). 화면은 무엇이든 상태를 다시 읽는다.
- 엔진 쪽([createEngineSource](../../../src/desktop/main/engine.ts#createEngineSource)): 네 경로를 토큰과 함께 부른다. 제한 시간: 상태 읽기와 지금 정리는 계좌 읽기와 같은 5초, 미리 보기는 엔진의 120초보다 긴 130초(`deps.cleanupPreviewTimeoutMs`), 설정 바꾸기는 **6분 40초**(`deps.cleanupSettingsTimeoutMs`, 400초)다. 설정 바꾸기는 엔진이 도구 명령(`enable`, 실패하면 되돌리는 `enable`, 치우는 `disable`, 각각 최대 120초)을 차례로 부를 수 있어 6분까지 걸리기 때문이다. Node의 `fetch`(undici)는 응답 머리를 300초까지만 기다려 302초에 끊으므로(Electron 45.7, Node 22에서 확인), 설정 바꾸기는 `fetch`가 아니라 [localHttpFetch](../../../src/desktop/main/engine.ts#localHttpFetch)(`node:http`로 이 컴퓨터의 엔진만 부르는 작은 fetch, 제한 시간은 앱의 것만 따름)로 부른다(`deps.longFetch`로 바꿀 수 있고, 테스트가 `deps.fetch`만 주면 그것을 쓴다). 200인데 모양이 틀리면(`settings`가 객체도 `null`도 아님, `running`이 참·거짓이 아님 등) 읽기는 `bad_response`, 바꾸기는 `unknown`이다. 오류 본문의 `state`는 `enabled`가 참·거짓·`null` 중 하나일 때만 읽고, 아니면 `state`를 `null`로 둔다(그때 화면은 켜짐·꺼짐을 모른다고 보인다). 다시 보내지 않는다.
- IPC([registerDockerCleanupHandlers](../../../src/desktop/main/ipc.ts#registerDockerCleanupHandlers)`(ipcMain, source, appUrl)`): 네 채널을 등록하고 앱의 화면 주소에서 온 요청만 받는다. 설정 바꾸기의 인자([isCleanupPatch](../../../src/desktop/main/ipc.ts#isCleanupPatch))가 객체가 아니거나, 모르는 키가 있거나, `enabled`·`build_cache.enabled`가 참·거짓이 아니거나, `schedule`·`weekday`·`time`이 20자 이하의 글이 아니거나, `older_than_days`가 0~3650의 정수가 아니면 엔진을 부르지 않고 `refused`·`bad_request`로 답한다. 값의 뜻(주기 이름, 요일, 시각의 모양)은 엔진이 도구의 검사로 본다. 나머지 세 채널은 인자를 받지 않는다. 예외는 잡아 읽기는 `bad_response`, 바꾸기와 정리는 `unknown`으로 바꾼다.
- [startApp](../../../src/desktop/main/app.ts#startApp)은 `StartOptions.dockerCleanup`이 있으면 네 채널도 등록한다. `main.ts`는 계좌 화면과 같은 쪽을 준다.
- 예시 자료([sampleDockerCleanup](../../../src/desktop/main/sampleCleanup.ts#sampleDockerCleanup)): 메모리에만 두고 docker를 부르지 않는다. 처음은 매주 일요일 04:30에 켜짐, 빌드 캐시 꺼짐(14일), 예약 있음, 마지막 정리는 이미지 둘(6.2GB)을 지우고 끝남이다. 지금 정리하면 1.5초 동안 `running`이고 그 뒤 기록이 하나 쌓인다. 주소의 `&cleanup=<장면>`으로 고른다([SAMPLE_CLEANUP_SCENES](../../../src/desktop/main/sampleCleanup.ts#SAMPLE_CLEANUP_SCENES)): `off`(꺼짐, 정리한 적 없음), `never`(켜짐, 정리한 적 없음), `broken`(설정이 깨짐), `nodocker`(미리 보기가 `docker_unavailable`), `running`(정리가 도는 중, 지금 정리는 `cleanup_busy`), `failed`(마지막 정리가 일부 실패 `partial`이고 앞 요청이 기록 없이 끝남), `lock`(마지막 기록이 다른 정리와 겹쳐 하지 않음), `disabled`(꺼진 뒤 남은 예약이 돌아 "꺼져 있어 하지 않음"을 남김), `turnoff`(설정 바꾸기가 `schedule_failed`와 `state.outcome: turned_off`), `unknownstate`(설정 바꾸기가 `cleanup_failed`와 `state.enabled: null`), `slow`(설정 바꾸기의 답이 오지 않음, 상태는 바뀜), `down`(엔진에 닿지 못함).

### 4.12 에이전트

엔진 API의 에이전트 경로([EngineApi.md 2.26](EngineApi.md#226-에이전트)·[2.27](EngineApi.md#227-에이전트-오류))를 잇는 쪽이다. 앱은 에이전트 폴더를 직접 읽거나 쓰지 않고 이 경로만 부른다. 다른 화면(4.2~4.11)과 따로 두어 그 동작을 바꾸지 않는다.

- 계약: `GET /v1/agents/status`, `GET /v1/agents/scoreboard`(4.12.1), `GET /v1/agents/cards`(거를 상태가 있으면 `?status=<상태>`), `GET /v1/agents/cards/{card_id}`, `POST /v1/agents/cards/{card_id}/decision`(본문 `{"choice", "note"}`), `POST /v1/agents/stop`, `POST /v1/agents/resume`(본문 없음). 응답의 모양은 2.26 그대로다. `trade`와 `closed`는 더한 칸이라 옛 엔진에는 없다. 비용 칸(`status`의 `spent`의 `today_krw`, `month_krw`)은 없거나 `null`일 수 있다.
- 타입: [AgentStatus](../../../src/desktop/main/contract.ts#AgentStatus), [AgentCardItem](../../../src/desktop/main/contract.ts#AgentCardItem), [AgentCardList](../../../src/desktop/main/contract.ts#AgentCardList), [AgentJournal](../../../src/desktop/main/contract.ts#AgentJournal), [AgentChoice](../../../src/desktop/main/contract.ts#AgentChoice)(`approve`, `hold`, `reject`), [AgentFailure](../../../src/desktop/main/contract.ts#AgentFailure)`{code, message, from}`, [AgentResult](../../../src/desktop/main/contract.ts#AgentResult)`{data, failure}`(읽기), [AgentChange](../../../src/desktop/main/contract.ts#AgentChange)`{outcome, data, failure}`(결정, 멈춤, 다시 돎), [AgentSource](../../../src/desktop/main/contract.ts#AgentSource), 채널 [AGENT_CHANNELS](../../../src/desktop/main/contract.ts#AGENT_CHANNELS)(`agents:status`, `agents:scoreboard`, `agents:cards`, `agents:card`, `agents:decide`, `agents:stop`, `agents:resume`, `agents:open-link`).
- `AgentFailure.from`은 `engine`(엔진이 3.2 모양의 오류로 답함, `code`는 2.27의 것)이나 `app`(엔진에 닿지 못함, 시간 초과, 토큰 거절, 읽을 수 없는 답, 보내기 전의 실패, `code`는 [LoadFailureKind](../../../src/desktop/main/contract.ts#LoadFailureKind))이다. 엔진의 503 `not_configured`(에이전트를 켜지 않음)와 앱의 `not_configured`(엔진의 토큰 설정이 없음)는 이름이 같아 `from`으로 가린다.
- `AgentChange.outcome`: `done`(엔진이 200으로 답함, `data`는 그 본문), `refused`(확실히 바뀌지 않은 때만: 보내기 전에 실패함, 토큰 거절, 엔진의 `bad_request`·`card_not_found`·`not_configured`·`agents_refused`. 엔진이 일을 시작하기 전에 거절하는 코드다), `unknown`(그 밖의 모두: 보낸 뒤 답을 받지 못함, 3.2 모양이 아닌 HTTP 오류, 엔진의 `agents_failed`·`agents_timeout`·`agents_unreadable`·`shutting_down`·`internal`과 모르는 코드. 자식 프로세스가 도중에 썼을 수 있어 바뀌었는지 모른다). 멈춤은 답의 `stopped`가 참일 때만, 다시 돎은 거짓일 때만 `done`이고, 아니면 `unknown`이다. 화면은 무엇이든 상태와 목록을 다시 읽는다. 다시 보내지 않는다.
- 엔진 쪽([createEngineSource](../../../src/desktop/main/engine.ts#createEngineSource)): 일곱 경로를 토큰과 함께 부른다. 제한 시간은 엔진의 30초보다 긴 40초다(`deps.agentTimeoutMs`). 200인데 모양이 틀리면(상태의 `stopped`가 참·거짓이 아님, 목록의 `cards`가 배열이 아님, 일지의 `card_id`가 글이 아니거나 `history`·`decision_log`·`proposals`·`runs`가 있는데 배열이 아니거나 `source`·`calculation`·`cost`·`decision`·`raw`가 있는데 객체가 아님, 멈춤의 `stopped`가 참이 아님, 다시 돎의 `stopped`가 거짓이 아님) 읽기는 `bad_response`, 바꾸기는 `unknown`이다. 목록의 줄 가운데 객체가 아니거나 `card_id`가 글이 아닌 줄은 빼고 그 수를 `dropped`로 센다(화면이 "읽을 수 없는 줄"로 알린다).
- IPC([registerAgentHandlers](../../../src/desktop/main/ipc.ts#registerAgentHandlers)`(ipcMain, source, appUrl, openExternal)`): 여덟 채널을 등록하고 앱의 화면 주소에서 온 요청만 받는다. 엔진을 부르기 전에 인자를 본다: 거를 상태는 `null`이거나 [AGENT_STATUSES](../../../src/desktop/main/contract.ts#AGENT_STATUSES)의 하나, 카드 ID는 `c-`와 16진수 16자([isAgentCardId](../../../src/desktop/main/ipc.ts#isAgentCardId)), 결정은 셋 가운데 하나, 메모는 400자 이하의 글([MAX_AGENT_NOTE_LENGTH](../../../src/desktop/main/contract.ts#MAX_AGENT_NOTE_LENGTH)). 틀리면 엔진을 부르지 않고 `from: "app"`, `code: "bad_request"`로 답한다. 예외는 잡아 읽기는 `bad_response`, 바꾸기는 `unknown`으로 바꾼다.
- **링크 열기**(`agents:open-link`): 카드의 주소는 밖(논문, 목록)에서 온 것이다. [isAllowedLink](../../../src/desktop/main/contract.ts#isAllowedLink)가 참인 주소만 `shell.openExternal`로 바깥 브라우저에서 연다: `http:`나 `https:`이고, 사용자 이름·비밀번호·포트가 없고, 이름이 [ALLOWED_LINK_HOSTS](../../../src/desktop/main/contract.ts#ALLOWED_LINK_HOSTS)(`arxiv.org`, `www.arxiv.org`, `export.arxiv.org`, `doi.org`, `github.com`) 가운데 하나다. 아니면 열지 않고 거짓을 돌려준다. 앱 창 안에서는 열지 않는다(창은 앱의 화면에 묶여 있다, 4.1).
- [startApp](../../../src/desktop/main/app.ts#startApp)은 `StartOptions.agents`가 있으면 여덟 채널도 등록한다(링크는 Electron의 `shell.openExternal`). `main.ts`는 계좌 화면과 같은 쪽을 준다.
- 예시 자료([sampleAgents](../../../src/desktop/main/sampleAgents.ts#sampleAgents)): 메모리에만 둔다. 카드 여섯(arXiv의 바로 쓸 수 있는 카드, 보류한 공개 목록 카드, 거절한 카드, 자료가 없어 못 쓰는 카드, 3주 넘게 기다린 카드, 아주 긴 제목과 글의 카드)과 읽을 수 없는 카드 파일 하나, 결정 파일이 깨진 카드 하나, 실행기 둘의 마지막 실행, 오늘·이번 달에 쓴 돈을 준다. 결정과 멈춤은 메모리에서 바뀐다. 주소의 `&agents=<장면>`으로 고른다([SAMPLE_AGENT_SCENES](../../../src/desktop/main/sampleAgents.ts#SAMPLE_AGENT_SCENES)): `off`(503 `not_configured`), `refused`(500 `agents_refused`), `empty`(카드 없음), `stopped`(멈춘 채), `nocost`(쓴 돈 칸 없음), `givenup`(그만둔 일 둘과 깨진 살린 기록, 상한에 닿은 이번 주 몫), `trade`(운용 에이전트가 켜져 있고 사람이 볼 운용 시도와 잠금 파일이 없어 계산을 열지 못한 날이 있음), `old`(옛 엔진: `week`, `given_up`, `trade`, `closed`, 실행의 `counts`·`seconds`·`calls`, 무료 셈이 없음), `down`(엔진에 닿지 못함). 기본 장면의 상태에는 이번 주 몫, 실행기 셋의 마지막 실행(처리 수, 걸린 시간, 부른 횟수), 무료 호출의 셈, 꺼진 운용 에이전트(제안 없음, 강화학습은 닫힘)와 숙제에 자리를 내준 하루가 있다.

#### 4.12.1 성적표 읽기

`GET /v1/agents/scoreboard` 한 경로를 [엔진 API 2.26.1](EngineApi.md#2261-성적표)대로 읽는다. [AgentScoreboard](../../../src/desktop/main/agentScoreboard.ts#AgentScoreboard)와 검증 함수 [parseAgentScoreboard](../../../src/desktop/main/agentScoreboard.ts#parseAgentScoreboard)는 `main/agentScoreboard.ts`에 둔다. 엔진의 에이전트 읽기와 같은 토큰과 제한 시간을 쓰며, 필수 칸이나 읽을 수 있는 자료의 모양이 틀리면 `bad_response`다. 200에서 일부 칸만 읽지 못했다면 `unreadable`에 맞춰 그 칸만 가린다. 앱의 화면 주소에서 온 `agents:scoreboard` IPC만 `loadAgentScoreboard()`에 잇는다. 인자나 변경 명령은 없다. 별도의 [판마다의 비용](../../../src/desktop/main/agentScoreboard.ts#ScoreboardCost)은 옛 엔진에는 없는 선택 칸이다.

[겨룸 기록](../../../src/desktop/main/agentScoreboard.ts#ScoreboardContest)은 [판정 결과](../../../src/desktop/main/agentScoreboard.ts#ContestAnswer)와 [판정하지 못한 까닭](../../../src/desktop/main/agentScoreboard.ts#ContestReason)을 따로 담는다. [주마다의 차이](../../../src/desktop/main/agentScoreboard.ts#ScoreboardWeekDifference)에는 그 주의 두 쪽에서 값을 잰 실험 수가 함께 든다.

[sampleScoreboard](../../../src/desktop/main/sampleScoreboard.ts#sampleScoreboard)는 문서의 예 넷을 `off`, `open`(기본), `judged`, `broken`으로 보인다. `disconnect`는 처음 읽기에 진행 중인 겨룸을 주고, 두 번째 읽기에 연결을 잃은 뒤, 다음 연결에서 판정한 겨룸을 준다. 브라우저는 `?sample=1&scoreboard=<장면>#agents`, Electron 예시 앱은 `ROBOFRAMEWORK_DESKTOP_SAMPLE_SCOREBOARD=<장면> npm run start:sample`로 고른다. 연결 복구 장면은 성적표의 다시 읽기 뒤 상단 새로 고침으로 확인한다. `cost-broken`에서는 비용 기록만 깨진 판을 본다.

### 4.13 샌드박스 확인

리눅스에서 Electron은 화면의 프로세스를 샌드박스에 가둔다. 사용자 이름공간을 쓸 수 없는 컴퓨터(예: AppArmor가 막는 Ubuntu)에서는 `node_modules/electron/dist/chrome-sandbox`를 쓰는데, 이 파일이 root의 것이고 권한이 `4755`가 아니면 Electron이 앱의 코드를 돌리기 전에 바로 끝난다("The SUID sandbox helper binary was found, but is not configured correctly", 코어 덤프). 그래서 앱 안에서는 까닭을 말할 수 없다.

- **띄우기 전 확인**([check-sandbox.mjs](../../../src/desktop/scripts/check-sandbox.mjs)): `npm start`, `npm run start:sample`, `npm run screenshot:sample`은 Electron 앞에 이 확인을 돌린다. 화면 없이(`DISPLAY`와 `WAYLAND_DISPLAY`를 지우고) `electron --version`을 20초 안에 돌려 본다. 0으로 끝나면 그대로 띄운다. 샌드박스 도우미의 글과 함께 실패하면 아래 글을 내고 종료 코드 1로 앱을 띄우지 않는다. 리눅스가 아니면 확인하지 않는다. 그 밖의 실패(Electron 실행 파일이 없음 등)는 그 사실만 알리고 띄우기를 막지 않는다(Electron이 스스로 까닭을 말한다).
- **사용자에게 보이는 글**(쉬운 말, 저장소 루트에서 한 번만):

  ```text
  앱을 띄울 수 없다: Electron의 샌드박스 도우미(chrome-sandbox)에 필요한 권한이 없다.
  이 컴퓨터는 화면을 가두는 기능을 이 도우미로 쓰는데, 도우미가 관리자(root)의 것이 아니다.
  저장소 폴더에서 아래 두 명령을 한 번 돌린 뒤 다시 띄운다(관리자 비밀번호를 묻는다):
    sudo chown root:root node_modules/electron/dist/chrome-sandbox
    sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
  npm install로 Electron을 다시 설치하면 이 두 명령을 다시 돌려야 한다.
  ```

- **사용자가 쓰는 길에서는 샌드박스를 끄지 않는다.** `--no-sandbox`는 진짜 Electron 시험([7](#7-테스트)의 끝에서 끝 시험)에만 쓴다. 앱의 띄우는 명령과 `package.json`의 `start` 스크립트에는 넣지 않는다.

### 4.14 체결 견줌

모의 계좌의 실제 체결과 백테스트의 체결 가정을 견준 값([EngineTrading.md 9.11](EngineTrading.md#911-모의-체결과-백테스트의-견줌))을 읽는 쪽이다(M4-T5). 읽기만 한다. 다른 화면(4.2~4.12)과 따로 두어 그 동작을 바꾸지 않는다.

- **엔진 API의 경로**: [EngineApi.md 2.28](EngineApi.md#228-체결-견줌)·[2.29](EngineApi.md#229-체결-견줌-오류)(engine이 더하는 중. 이름은 이 절이 제안한 그대로다). 그 경로가 없는 옛 엔진은 404 `not_found`로 답하므로 화면은 "아직 없는 기능"이라고 보인다. 엔진이 갖출 때까지 화면은 예시 자료로 본다.
  - `GET /v1/fill-compare/day?date=YYYY-MM-DD`: 그날의 하루 문서. `date`가 없으면 엔진이 회차가 있는 가장 늦은 날을 고른다(회차가 하나도 없으면 오늘의 `no_run` 문서).
  - `GET /v1/fill-compare/month?month=YYYY-MM`: 그달의 문서. `month`가 없으면 한국 시각의 이번 달이다.
  - 답은 명령 `compare --date`·`compare --month`의 출력 그대로다. 하루는 `{"format": "roboframework.fill-compare", "format_version": 1, "day", "missing", "rows"}`이고, 한 달은 `{"month", "days": [하루 문서…], "summary"}`(그달에 회차가 없으면 `"summary": null, "missing": "no_run"`)이다. `summary`는 `{"format": "roboframework.fill-calibration", "format_version", "first_day", "last_day", "slippage", "excess_over_triangular", "quantile", "shortfall", "quantile_spread", "statuses", "no_fills_days", "verdict", "recommend", "reasons", "missing_days"}`이고 값 넷은 `{mean, error, orders, days}`다.
  - 줄마다 종목 이름 `name`(4.2의 다른 줄과 같이, 모르면 `null`). 없으면 화면은 코드만 적는다.
  - 오류의 `code`(2.29): `bad_request`(틀린 날짜·달), `fill_compare_unreadable`(주문 기록이 깨짐), `daily_bars_unreadable`(저장된 일봉을 읽지 못함), `fill_compare_failed`(견주는 자식 프로세스가 결과 없이 끝남), `not_configured`(데이터 폴더의 설정이 없음), `shutting_down`(엔진이 꺼지는 중), `fill_compare_timeout`(30초가 넘음).
- 타입([contract.ts](../../../src/desktop/main/contract.ts)): [FillCompareRow](../../../src/desktop/main/contract.ts#FillCompareRow)(9.11의 `CompareRow` 칸 그대로와 `name`. 가격과 비용은 글, `slippage`·`model_slippage`·`range_position`·`quantile`은 수, 모르면 `null`), [FillCompareDay](../../../src/desktop/main/contract.ts#FillCompareDay), [FillEstimate](../../../src/desktop/main/contract.ts#FillEstimate), [FillCompareSummary](../../../src/desktop/main/contract.ts#FillCompareSummary), [FillCompareMonth](../../../src/desktop/main/contract.ts#FillCompareMonth), [FillCompareResult](../../../src/desktop/main/contract.ts#FillCompareResult)`{source, data, failure}`. `source`는 `"engine"`, `"sample"`, `"app"`(엔진을 부르기 전에 IPC나 화면이 낸 실패)이고, `failure`는 `{code, message}`(`code`는 엔진의 `code`, 연결 실패의 [LoadFailureKind](../../../src/desktop/main/contract.ts#LoadFailureKind), 3.2 모양이 아닌 HTTP 오류는 `http_<상태>`, 200인데 모양이 틀리면 `bad_response`)다.
- [FillCompareSource](../../../src/desktop/main/contract.ts#FillCompareSource): `loadFillDay(day: string | null)`, `loadFillMonth(month: string | null)`. 채널은 [FILL_COMPARE_CHANNELS](../../../src/desktop/main/contract.ts#FILL_COMPARE_CHANNELS)(`fill-compare:day`, `fill-compare:month`)다.
- 엔진 쪽([createEngineSource](../../../src/desktop/main/engine.ts#createEngineSource)): 두 경로를 토큰과 함께 부른다. 제한 시간은 엔진의 30초보다 긴 40초다(`deps.fillCompareTimeoutMs`). 200이면 모양을 본다([fillCompareDay](../../../src/desktop/main/engine.ts#fillCompareDay), [fillCompareMonth](../../../src/desktop/main/engine.ts#fillCompareMonth), [fillSummaryShape](../../../src/desktop/main/engine.ts#fillSummaryShape)): 하루는 `format`이 `roboframework.fill-compare`이고 `day`가 글, `rows`가 배열, `missing`이 글이나 `null`이어야 한다. 줄 가운데 `symbol`이 글이 아닌 것은 빼고 뺀 수를 `skipped`에 담는다. 남은 줄의 글 칸(`day`, `client_order_id`, `name`, `side`, `status`, `reason`, 가격과 비용의 글, `missing`)이 글이나 `null`이 아니면 화면이 틀린 글을 보이지 않게 답 전체를 읽지 않는다. 한 달은 `month`가 글, `days`가 배열(모두 하루 문서), `missing`이 글이나 `null`, `summary`가 `null`이거나 모양이 맞는 객체여야 한다(`reasons`·`recommend`는 글의 배열, `verdict`·`first_day`·`last_day`는 글, `missing_days`는 글의 사전, `statuses`는 수의 사전, 값 넷은 객체. 없거나 `null`은 됨). 틀리면 `bad_response`다. 모르는 `format_version`은 읽되 화면이 알린다(5.12). 다시 보내지 않는다.
- IPC([registerFillCompareHandlers](../../../src/desktop/main/ipc.ts#registerFillCompareHandlers)`(ipcMain, source, appUrl)`): 두 채널을 등록하고 앱의 화면 주소에서 온 요청만 받는다. 날짜는 `null`이거나 있는 날의 `YYYY-MM-DD`([isFillDay](../../../src/desktop/main/ipc.ts#isFillDay)), 달은 `null`이거나 `YYYY-MM`(01~12, [isFillMonth](../../../src/desktop/main/ipc.ts#isFillMonth))이어야 하고, 아니면 엔진을 부르지 않고 `bad_request`로 답한다. 예외는 잡아 `bad_response`로 바꾼다.
- [startApp](../../../src/desktop/main/app.ts#startApp)은 `StartOptions.fillCompare`가 있으면 두 채널도 등록한다. `main.ts`는 계좌 화면과 같은 쪽을 준다. preload는 `loadFillDay`, `loadFillMonth`를 내놓는다.
- 예시 자료([sampleFillCompare](../../../src/desktop/main/sampleFillCompare.ts#sampleFillCompare)`(scene)`): 주소의 `&fills=<장면>`으로 고른다([SAMPLE_FILL_SCENES](../../../src/desktop/main/sampleFillCompare.ts#SAMPLE_FILL_SCENES)). 없거나 모르는 값이면 `mixed`다. 고른 날과 달을 그대로 문서의 날과 달로 쓰고, 날을 주지 않으면 2026-12-28, 달을 주지 않으면 2026-12다.
  - `mixed`: 하루는 줄 아홉([sampleFillRows](../../../src/desktop/main/sampleFillCompare.ts#sampleFillRows), 체결 매수, 시가보다 싸게 판 매도, 시가와 같은 값의 일부 체결, 상한가로 잠긴 매수, 체결 기록 없음, 위험 관리가 막음, 앞 주문의 실패로 내지 않음, 주문 실패, 그날 일봉이 없는 종목. 둘은 이름 없이 코드만). 한 달은 7일, 체결된 주문 23개라 아직 판단하기에 모자라고, 회차가 없거나 일봉이 없거나 체결 기록이 없거나 낸 주문이 없는(25일) 날이 섞였다.
  - `enough`: 한 달이 18일, 체결된 주문 260개이고 실제가 백테스트보다 나빠 바꾸기를 권한다.
  - `norun`, `nobars`, `nofills`, `noorders`: 하루가 그 까닭(`no_run`, `no_bars`, `no_fills`, `no_orders`)으로 비었다(`norun`은 한 달도 `missing: no_run`).
  - `newreason`: 하루와 한 달이 이 앱이 모르는 까닭(`future_reason`)으로만 비었다. 달의 결론이 "이 앱이 모르는 까닭으로 비운 날이 있어 견줄 수 없다…"로 보인다.
  - `empty`: 회차는 있었지만 주문이 없던 날(줄 0개)과, 체결된 주문이 없어 값이 모두 `null`인 달.
  - `pending`: 저녁 일봉 수집 전(12-28 저녁): 하루는 `no_bars`, 한 달은 그날이 `no_bars`라 값이 모두 `null`인 달.
  - `absent`: 진짜 엔진이 경로를 모르는 때(`not_found`).
  - `down`: 엔진에 닿지 못함(`unreachable`).

### 4.15 엔진과 맞춰 본 표(M4-T4)

앱을 실제로 쓰라고 알리기 전에 [EngineApi.md](EngineApi.md)의 경로와 화면이 부르는 경로, 답의 모양, 오류 코드를 견줬다(2026-12-26). 화면이 받는 답은 진짜 엔진에 붙여 본 검사(7의 [screens.live.ts](../../../tests/unit/desktop/live/screens.live.ts), [engineApi.live.ts](../../../tests/unit/desktop/live/engineApi.live.ts))로 화면의 셈까지 돌려 확인했다.

| 엔진 경로(EngineApi) | 화면 | 부르는 곳 | 답의 모양 | 오류 코드 |
| --- | --- | --- | --- | --- |
| `GET /v1/health`(2.1) | 없음 | 부르지 않는다 | — | — |
| `GET /v1/account`, `/targets/latest`, `/orders`, `/history`, `/safety`(2.2~2.6) | 계좌 | `loadDashboard` | 다섯 칸의 `status`를 본다. 맞음(있음, 비었음, 깨짐) | 4.3의 연결 실패. 읽기는 오류 코드 없이 `status`로 가린다 |
| `POST /v1/safety/stop`(2.7) | 계좌의 긴급 정지 | `stopTrading` | 맞음(`stopped`, `already_halted`, `halt`) | `stop_not_applied`, `stop_failed_settings_broken`, 그 밖은 `maybe`(4.3) |
| `/v1/auth/*`(2.8~2.12) | 회원 계정 | `loadSession`, `signIn`, `signUp`, `signOut` | 맞음 | 2.12의 13개 모두 글이 있다(5.4) |
| `/v1/keys*`(2.13~2.16) | 키 관리 | `loadKeys`, `setKey`, `deleteKey` | 맞음(이름과 차례가 `KEY_NAMES`와 같음) | 2.16의 8개 모두 글이 있다(5.5) |
| `/v1/models/*`(2.17~2.18) | 모델 관리 | `loadCurrentModels`, `listAttempts`, `showAttempt` | 맞음 | 2.18의 7개 모두 글이 있다 |
| `/v1/auto-trading`(2.19~2.20) | 계좌의 자동 투자 칸 | `loadAutoTrading`, `setAutoTrading` | 맞음 | `bad_request`, `not_configured`, `live_account`, `auto_trading_unwritable` 모두 글이 있다 |
| `/v1/docker-cleanup*`(2.21~2.25) | Docker 정리 | `loadDockerCleanup`, `previewDockerCleanup`, `setDockerCleanup`, `runDockerCleanup` | 맞음 | 2.25의 10개 모두 글이 있다 |
| `/v1/agents/*`(2.26~2.27) | 전략 카드 | `loadAgentStatus`, `listAgentCards`, `showAgentCard`, `decideAgentCard`, `stopAgents`, `resumeAgents` | 맞음 | 2.27의 8개 모두 글이 있다 |
| `/v1/fill-compare/*`(2.28~2.29) | 체결 견줌 | `loadFillDay`, `loadFillMonth` | 맞음(`missing`의 네 까닭 `no_run`, `no_orders`, `no_bars`, `no_fills`) | 2.29의 7개 모두 글이 있다 |

- **화면에 없는 경로**: `GET /v1/health` 하나다. 엔진이 떴는지는 시작 화면(4.9)의 엔진 띄우기와 계좌 읽기가 본다. 화면에 따로 둘 까닭이 없어 남긴다.
- **엔진에 없는 칸**(화면이 바라는데 엔진이 주지 않음): 없다. 화면은 모르는 칸을 읽지 않고, 없는 칸은 "모름"이나 "—"로 보인다.
- **엔진에 있는데 화면이 보이지 않는 칸**: 이 점검 때는 에이전트 상태(2.26)의 `spent.free_shadow_today_krw`, `week`, `arxiv`, `given_up`, `revived_broken`, 실행마다의 `counts`, `seconds`, `calls`였다. M5-T2가 `arxiv` 밖의 것을 모두 5.11의 "에이전트가 한 일"로 보인다. 남은 것은 `arxiv`(분류마다 읽은 자리와 사람이 볼 것)다.
- **이 점검에서 고친 것**: (1) 키 넣기·지우기와 로그인·가입·로그아웃의 요청을 보낸 뒤 연결이 끊기면 "닿지 못했다"가 아니라 `dropped`("바뀌었을 수 있으니 다시 읽어 확인한다")로 알리고, 화면은 늘 목록과 상태를 다시 읽는다(4.6, 4.7, 5.4, 5.5). (2) 긴급 정지의 확인을 두 번 눌러도 한 번만 보내고, 답을 기다리는 동안 취소를 끈다(5.1의 8). (3) 회원 서버의 공개 키가 없을 때 엔진의 영어 글만 보이지 않고 키 관리 화면에서 넣으라고 먼저 쓴다(5.4). (4) 엔진이 위험 관리 설정을 모를 때 이대로는 긴급 정지도 걸리지 않음을 미리 알린다(5.2). (5) 전략 카드 화면이 실행기 다섯(`model`, `trade`, `execute` 포함)의 이름을 모두 안다(5.11). (6) 체결 견줌의 `no_orders`와 모르는 까닭(5.12).
- **남은 것(사용자가 할 일)**: 진짜 Supabase 프로젝트의 주소(`SUPABASE_URL`)와 공개 키를 넣고 앱에서 한 번 로그인해 본다(진짜 회원 서버로는 아직 돌리지 않았다). 앱으로 엔진을 띄운 뒤 계좌 화면의 안전 칸이 "정지 여부 모름"이 아닌지 본다(모름이면 이 앱의 긴급 정지가 걸리지 않는다). Docker 정리의 미리 보기로 이 컴퓨터의 Docker가 보이는지 본다.
- **남은 것(엔진이 할 일)**: 없음. 모델 관리의 시도 목록이 자료가 있을 때의 모습은 진짜 엔진으로는 아직 돌리지 않았다. 시도 기록을 지어내려면 실험 쪽 형식을 따라야 해서, 예시 자료(4.4)와 단위 검사로만 본다.

## 5. 화면

- `src/desktop/renderer/index.html`: 화면의 HTML. `#app` 요소와 진입 스크립트 `main.ts`를 둔다.
- [renderer/main.ts](../../../src/desktop/renderer/main.ts): 화면 진입점이다. 최상위 컴포넌트 `App.vue`로 Vue 앱을 만들어 `#app`에 붙인다.
- [SetupPanel.vue](../../../src/desktop/renderer/SetupPanel.vue)와 [EngineBanner.vue](../../../src/desktop/renderer/EngineBanner.vue): 시작 화면과 엔진 알림([5.8](#58-시작-화면)). 글은 [setup.ts](../../../src/desktop/renderer/setup.ts)가 정한다.
- [DockerCleanupPanel.vue](../../../src/desktop/renderer/DockerCleanupPanel.vue): Docker 정리 화면([5.10](#510-docker-정리-화면)). 글은 [dockerCleanup.ts](../../../src/desktop/renderer/dockerCleanup.ts)가 정한다.
- [AutoTradingPanel.vue](../../../src/desktop/renderer/AutoTradingPanel.vue): 계좌 화면의 자동 투자 칸([5.9](#59-자동-투자-칸)). 글은 [autoTrading.ts](../../../src/desktop/renderer/autoTrading.ts)가 정한다.
- [FillComparePanel.vue](../../../src/desktop/renderer/FillComparePanel.vue): 체결 견줌 화면([5.12](#512-체결-견줌-화면)). 글과 셈은 [fillCompare.ts](../../../src/desktop/renderer/fillCompare.ts)가 정한다.
- [ModelsPanel.vue](../../../src/desktop/renderer/ModelsPanel.vue): 모델 관리 화면([5.7](#57-모델-관리-화면)). 글과 셈은 [models.ts](../../../src/desktop/renderer/models.ts)가 정한다.
- [KeysPanel.vue](../../../src/desktop/renderer/KeysPanel.vue): 키 관리 화면([5.5](#55-키-관리-화면)). 묶음과 글은 [keys.ts](../../../src/desktop/renderer/keys.ts)가 정한다.
- [AuthPanel.vue](../../../src/desktop/renderer/AuthPanel.vue): 회원 계정 칸([5.4](#54-회원-계정-화면)). 글은 [auth.ts](../../../src/desktop/renderer/auth.ts)가 정한다.
- [App.vue](../../../src/desktop/renderer/App.vue): 최상위 컴포넌트다. [bridge.ts](../../../src/desktop/renderer/bridge.ts)의 [pickBridge](../../../src/desktop/renderer/bridge.ts#pickBridge)로 자료를 주는 쪽(preload의 `window.roboframework`, 브라우저의 `?sample=1`이면 예시 자료, 둘 다 없으면 `null`)을 고르고 계좌 화면을 그린다. 판단과 셈은 [dashboard.ts](../../../src/desktop/renderer/dashboard.ts)에 있다.

### 5.1 화면 구성

메뉴의 `계좌` 화면이다. 1의 계좌 띠와 8의 긴급 정지 확인 칸은 메뉴([5.6](#56-메뉴)) 위의 붙은 칸에 있어 회원 계정과 키 화면에서도 보인다. 위에서 아래로:

1. **계좌 띠**(맨 위, 화면 너비 전체, 내려도 위에 붙어 늘 보인다): 계좌 종류를 크게 보인다. 모의 계좌는 파란 띠에 `모의매매`, 실계좌는 붉은 띠에 `실제 매매 · 실제 돈`, 모르면 회색 띠에 `계좌 종류 모름`. 예시 자료면 띠 옆에 `예시 자료`를 붙인다. 띠에는 마지막으로 읽은 시각(`fetchedAt`), 새로 고침 단추, **긴급 정지 단추**(8)가 있다.
2. **연결 알림**(실패했을 때만): 노란 줄에 실패 글과 "마지막 자료: <시각>"을 보인다. 마지막 자료가 있으면 아래는 그 자료를 그대로 보이고, 없으면 "아직 받은 자료가 없다"만 보인다.
3. **요약 칸 넷**(안전 상태 칸에 자동 투자의 한 줄, 그 아래 자동 투자 칸 [5.9](#59-자동-투자-칸)): 총액(`equity`), 오늘 바뀐 금액과 비율(계좌 조회가 오늘의 것이 아니면 제목을 "12월 24일 계좌 조회의 바뀐 금액"처럼 그 날로 쓴다), 현금 비중(`cash ÷ equity`), 안전 상태(정상, 긴급 정지 켜짐, 위험 관리 설정 오류, 정지 여부 모름 중 하나와 오늘 주문 수, "오늘 주문 2,181,000원 / 하루 한도 10,000,000원 (21.8%)"처럼 사용액과 한도와 비율을 함께).
4. **총액 그래프**: 날마다의 평가액(`/v1/history`의 `days`) 꺾은선. 왼쪽에 금액 눈금(`990만원`처럼 짧게)과 가로 격자, 아래에 날짜 넷(처음, 1/3, 2/3, 끝)을 둔다. 세로축은 값의 범위에 맞춰 0에서 시작하지 않으므로 그래프 아래에 "세로축은 0이 아니라 <첫 눈금>에서 시작한다"를 적는다. 점을 가리키면 그날 날짜와 금액을 그래프 아래와 풍선 도움말로 보인다. 기준 평가액을 점선으로 긋고, 입출금이 있던 날을 표시한다. 이틀이 안 되면 그래프 대신 "그래프를 그릴 날이 부족하다".
5. **보유 종목 표**: 종목(`삼성전자 005930`처럼 이름과 코드. 응답에 `name`이 없으면 코드만), 수량, 평균가, 현재가, 평가 금액, 손익(원과 %), 비중. 평가 금액 큰 순. 숫자 칸은 제목과 값 모두 오른쪽에 맞춘다(아래 표들도 같다).
6. **목표와 실제 비중**: 최근 목표 파일의 종목·현금 비중과 지금 비중, 차이(실제 − 목표, %p). 차이가 큰 순. 제목 옆에 "2026-12-28 목표 · 예측 모델 33번 · 강화학습 운용 3번"처럼 목표의 날짜와 출처를 보인다(운용 번호는 있을 때만).
7. **주문과 체결**: 최근 주문(날짜, 종목 이름과 코드, 매수·매도, 수량, 결과, 체결 수량·평균가, 막힌 까닭을 쉬운 글로).
8. **긴급 정지**: 계좌 띠의 붉은 단추 `긴급 정지`. 누르면 바로 정지하지 않고 띠 바로 아래에 확인 칸("정말 정지할까요?", 까닭 입력, `정말 정지한다`, `취소`)이 열린다. 확인을 눌러야 `stopTrading`을 부른다. 답을 기다리는 동안 `정말 정지한다`와 `취소`는 꺼진다. 단추가 꺼지기 전에 두 번 눌러도 정지는 한 번만 보낸다. 보낸 정지는 거둘 수 없어서 요청 중에는 취소가 없다. 결과를 그 칸에 [stopOutcomeLine](../../../src/desktop/renderer/dashboard.ts#stopOutcomeLine)의 글로 보인다: "정지했다.", "이미 정지돼 있다.", 실패면 `not_stopped`의 "정지되지 않았다. 주문이 계속 나갈 수 있다. …"나 `maybe`의 "정지되지 않았을 수 있다. …"를 붉고 굵게. `stopTrading`이 예외를 내도(IPC 끊김 등) `maybe`로 보인다. 정지 뒤 다시 읽은 새 자료에서 정지가 켜져 있지 않으면(`halted`가 참이 아님) "정지했다."를 지운다. 정지되지 않았는데 멈춘 것처럼 보이지 않게 하기 위해서다. 거꾸로 실패 글을 보인 뒤 새 자료에서 긴급 정지가 켜졌으면(정지 파일, 다른 창 등 다른 길) 실패 글을 지운다. 긴급 정지가 켜져 있다고 확인됐을 때(`halted`가 참이고 설정은 읽힘)만 단추 대신 "긴급 정지 중 — 해제는 `python -m roboframework.risk resume`"을 보인다. 위험 관리 설정 오류는 긴급 정지가 아니므로 단추를 남기고 해제 명령을 붙이지 않는다.

각 칸에는 그 자료의 시각(`as_of`, 한국 시각 `12월 28일 09:05`)을 작게 붙인다. 칸의 응답이 `empty`면 "자료 없음", `broken`이면 "자료를 읽을 수 없음: <problem>"을 그 칸에 보인다.

### 5.2 표시 규칙

[dashboard.ts](../../../src/desktop/renderer/dashboard.ts)의 함수들이다. 값을 모르면(빈 글, `null`, 숫자가 아님) 모두 `—`를 돌려준다. 금액은 글을 그대로 끊어 쓰고 부동소수로 바꾸지 않는다. 비율 셈에만 `Number`를 쓴다.

| 함수 | 하는 일 |
| --- | --- |
| [formatWon](../../../src/desktop/renderer/dashboard.ts#formatWon) | `"10012000"` → `10,012,000원`, 소수는 둘째 자리까지 `70,950.5원`. `signed`면 `+`·`−`를 붙인다 |
| [formatPercent](../../../src/desktop/renderer/dashboard.ts#formatPercent) | 비율 `0.0142857` → `1.43%`(자리 수를 받음), `signed`면 `+1.43%` |
| [formatKst](../../../src/desktop/renderer/dashboard.ts#formatKst) | UTC ISO 시각 → 한국 시각 `12월 28일 09:05` |
| [formatCompactWon](../../../src/desktop/renderer/dashboard.ts#formatCompactWon) | 그래프 눈금의 짧은 금액: `9900000` → `990만원`, `9925000` → `992.5만원`, `120000000` → `1억 2,000만원` |
| [stockLabel](../../../src/desktop/renderer/dashboard.ts#stockLabel) | 종목 코드와 이름 → `삼성전자 005930`. 이름이 없거나 비면 코드만 |
| [reasonLabel](../../../src/desktop/renderer/dashboard.ts#reasonLabel) | 위험 관리의 거부 까닭 → 쉬운 글: `order_value` 주문 한 번의 한도를 넘음, `daily_order_value` 하루 주문 금액 한도를 넘음, `daily_order_count` 하루 주문 수 한도를 넘음, `position_weight` 한 종목 비중 한도를 넘음, `price_deviation` 기준가와 너무 다른 가격, `daily_loss` 하루 손실 한도에 닿음, `total_loss` 누적 손실 한도에 닿음, `halted` 긴급 정지 중, `bad_settings` 위험 관리 설정을 읽지 못함, `currency` 계좌와 다른 통화, `no_price` 기준 가격이 없음, `insufficient_cash` 주문할 현금이 모자람, `oversell` 가진 것보다 많이 팔려 함(위험 관리의 `RejectReason` 13개 전부. 아는 이름의 목록은 `KNOWN_REASONS`). 모르는 이름은 그대로 |
| [targetsLabel](../../../src/desktop/renderer/dashboard.ts#targetsLabel) | 목표의 날짜, 예측 모델 번호(`attempt`), 강화학습 운용 번호(`allocation_trial`, 있을 때만) |
| [modeBanner](../../../src/desktop/renderer/dashboard.ts#modeBanner) | `mode` → 띠의 글과 색(`paper` 파랑 `모의매매`, `live` 빨강 `실제 매매 · 실제 돈`, 그 밖 회색 `계좌 종류 모름`) |
| [cashWeight](../../../src/desktop/renderer/dashboard.ts#cashWeight) | `cash ÷ equity`. 총액이 0 이하거나 모르면 `null` |
| [todayChange](../../../src/desktop/renderer/dashboard.ts#todayChange) | `(account, history, now)`: 지금 총액과, 계좌 조회 날(한국 날짜)보다 앞선 마지막 날의 평가액의 차이. 그 사이의 입출금은 뺀다. 계좌 조회 날 `day`와 그 날이 `now`의 한국 날짜와 같은지 `isToday`를 함께 준다. 견줄 날이 없으면 `null` |
| [changeTitle](../../../src/desktop/renderer/dashboard.ts#changeTitle) | 바뀐 금액 칸의 제목. `isToday`면 `오늘 바뀐 금액`, 아니면 `12월 24일 계좌 조회의 바뀐 금액` |
| [weightGaps](../../../src/desktop/renderer/dashboard.ts#weightGaps) | 목표와 보유의 종목을 합쳐 목표 비중, 지금 비중(`value ÷ equity`), 차이를 만든다. 현금 줄을 끝에 더한다. 차이의 크기 순 |
| [equityChart](../../../src/desktop/renderer/dashboard.ts#equityChart) | `days`를 너비·높이 안의 SVG 꺾은선 경로, 기준선 높이, 금액 눈금(1·2·2.5·5·10 × 10ⁿ 간격 넷쯤, 범위를 눈금에 맞춰 넓힘), 날짜 이름표, 점마다의 금액, 0에서 시작하는지로 바꾼다. 이틀이 안 되면 `null` |
| [orderRows](../../../src/desktop/renderer/dashboard.ts#orderRows) | 주문을 표의 줄로: 종목 이름과 코드, `buy` 매수·`sell` 매도, 결과(`placed` 접수, `place_failed` 실패, `unknown` 결과 모름, `rejected` 위험 관리가 막음), 체결 `10/10`, 막힌 까닭(`reasonLabel`). `placed`라도 `broker_status`가 `rejected`면 `증권사가 거부`, `cancelled`면 `취소됨`으로 보이고 경고색을 칠한다("접수"로 보이지 않는다) |
| [safetySummary](../../../src/desktop/renderer/dashboard.ts#safetySummary) | 안전 칸의 상태 `state`, 제목, 설명, 오늘 주문 금액과 하루 주문 금액 한도(`max_daily_order_value`)와 그 비율, 긴급 정지가 켜졌다고 확인됐는지 `emergencyHalted`. 아래 차례로 고른다 |
| [stopOutcomeLine](../../../src/desktop/renderer/dashboard.ts#stopOutcomeLine) | `StopResult`를 확인 칸의 한 줄로(5.1의 8) |

[safetySummary](../../../src/desktop/renderer/dashboard.ts#safetySummary)의 상태:

1. `settings_ok`가 거짓이고 `halted`가 `null`(API에 `ROBOFRAMEWORK_RISK_SETTINGS`가 없어 매매 쪽 설정을 모름, [엔진 API 2.6](EngineApi.md#26-get-v1safety)): `unknown`, `정지 여부 모름`과 "엔진이 위험 관리 설정을 몰라 긴급 정지가 켜져 있는지 알 수 없다. 이대로는 이 앱의 긴급 정지도 걸리지 않는다. 시작 화면에서 엔진을 다시 띄우거나 엔진에 ROBOFRAMEWORK_RISK_SETTINGS를 정한다." 뒤에 "(엔진의 글: <problem>)". 진짜 엔진에서 이때 정지를 보내면 `not_stopped`이므로(7의 live 검사) 그것을 미리 알린다. 주문이 막혀 있다고 하지 않고 정지 단추를 남긴다.
2. `settings_ok`가 거짓(그 밖): `settings_broken`, 제목 `위험 관리 설정 오류`, "위험 관리 설정을 읽지 못했다. 엔진은 이때 모든 주문을 거부한다고 답했다"와 `problem`([엔진 API 2.6](EngineApi.md#26-get-v1safety)). 엔진이 `halted`를 참으로 주어도 긴급 정지로 보이지 않는다(`emergencyHalted` 거짓). 정지 파일이 없으니 설정을 고치면 주문이 다시 나가므로, 정지 단추를 남긴다.
3. `halted`가 참: `halted`, `긴급 정지 켜짐`, 까닭과 시각.
4. `halted`가 거짓: `running`, `정상`, 오늘 주문 수.
5. `halted`가 없거나 `null`이거나 그 밖의 값: `unknown`, `정지 여부 모름`. 없으면 정상이라 하지 않는다.

설정은 읽히는데 응답이 `broken`이면(주문 기록만 깨짐) 위 3~5의 정지 여부를 그대로 보이고 설명에 "주문 기록을 읽을 수 없음: <problem>"을 덧붙인다. 사용액은 모르므로 비운다.
| [applyResult](../../../src/desktop/renderer/dashboard.ts#applyResult) | 화면 상태에 새 `DashboardResult`를 넣는다. 성공이면 자료를 바꾸고, 실패면 마지막 자료를 두고 실패와 그 자료의 시각을 둔다 |
| [repeatedFailure](../../../src/desktop/renderer/dashboard.ts#repeatedFailure) | 같은 오류 글을 두 번 보이지 않는다(M5-T7). 화면 칸의 실패 글이 이미 보이는 글(위의 연결 실패 알림, 같은 화면의 윗칸) 가운데 하나와 같으면 "위와 같은 까닭으로 읽지 못했다."로 바꾸고, 다르면 그대로 둔다. 모델, 전략 카드, Docker 정리 화면이 쓴다 |

### 5.3 상태마다의 모습

계좌 화면(메뉴의 `계좌`)의 상태다.

| 상태 | 모습 |
| --- | --- |
| 처음 읽는 중 | 계좌 띠(회색 `계좌 종류 모름`)와 "자료를 읽는 중" |
| 정상 | 5.1 전체 |
| 계좌 자료 없음(`empty`) | 요약 칸·보유 표에 "자료 없음 — 계좌를 받아들인 적이 없다". 목표, 주문, 안전은 각자의 상태대로 |
| 자료 깨짐(`broken`) | 그 칸에 "자료를 읽을 수 없음: <problem>". 다른 칸은 그대로 |
| 엔진에 닿지 못함, 마지막 자료 있음 | 노란 연결 알림과 "마지막 자료: <시각>". 계좌 자료는 남기고 안전 칸과 상단에는 현재의 "정지 여부 모름"을 보인다 |
| 엔진에 닿지 못함, 자료 없음 | 노란 연결 알림과 "아직 받은 자료가 없다", 상단에 "정지 여부 모름" |
| 주 프로세스와 연결 없음(브라우저, `?sample` 없음) | "주 프로세스와 연결되지 않았다" |
| 정지 확인 중 | 확인 칸이 열리고 다른 칸은 그대로 |
| 정지됨 | 안전 칸이 붉게 `긴급 정지 켜짐`과 까닭·시각, 띠에 해제 명령 |
| 위험 관리 설정 오류 | 안전 칸이 붉게 `위험 관리 설정 오류`와 까닭. 띠에 긴급 정지 단추가 그대로 있다 |
| 정지 여부 모름 | 안전 칸이 노랗게 `정지 여부 모름` |
| 정지 실패 | 확인 칸에 붉고 굵게 "정지되지 않았다. 주문이 계속 나갈 수 있다. …"나 "정지되지 않았을 수 있다. …" |

- 화면은 30초마다, 그리고 새로 고침 단추와 정지 뒤에 다시 읽는다. 새로 고침은 엔진이 떠 있는지도 다시 본다. 앱이 다시 띄운 엔진이 준비되면 다음 주기를 기다리지 않고 계좌와 안전 상태를 읽는다. 읽기마다 번호를 매겨, 더 새 읽기를 시작한 뒤에 도착한 옛 응답은 버린다. 늦게 온 옛 응답이 정지 켜짐을 정지 꺼짐으로 덮지 않게 하기 위해서다.
- 엔진이 종료됐거나 아직 준비되지 않았다고 확인하면 계좌 읽기의 응답을 기다리지 않고 정지 여부를 즉시 모름으로 바꾼다. 엔진이 다시 준비되면 새로 보낸 계좌 읽기가 성공할 때까지 모름으로 둔다. 먼저 보낸 재확인 응답이 뒤늦게 와도 새 엔진 상태를 덮지 않는다.
- 계좌 읽기가 실패하면 마지막 자료의 안전 상태는 현재 상태에 쓰지 않는다. 안전 칸의 시각과 주문 한도도 숨기고 자동 투자 칸에는 정지 여부를 모름으로 넘긴다. 다시 읽어 확인한 상태만 보인다. 성공한 정지 요청 뒤 아직 안전 상태를 읽지 못했다면 요청 결과는 이전 응답으로 표시한다. 새 읽기에서 정지가 풀렸다고 확인하면 이전 정지 결과와 도달 확인 글을 지운다.

### 5.4 회원 계정 화면

메뉴의 **회원 계정** 화면이다([5.6](#56-메뉴)). 자료를 주는 쪽이 계정 함수 넷을 모두 가질 때만 메뉴에 둔다([pickAuth](../../../src/desktop/renderer/bridge.ts#pickAuth)). 계좌 자료를 읽지 못해도 이 칸은 따로 돈다. 위의 계좌 띠와 긴급 정지는 로그인과 상관없이 늘 쓸 수 있다.

- 배치(위에서 아래로): 제목, 상태 줄(굵은 제목과 그 아래 띄운 설명), "로그인은 투자 이력을 회원 계정에 올리는 데만 쓴다. 로그인하지 않아도 계좌 화면과 긴급 정지는 그대로 쓸 수 있다.", 양식 상자(맨 위에 `로그인`·`회원가입` 탭, 그 아래 이름표 붙은 이메일 칸과 비밀번호 칸을 차례로 쌓고, 맨 아래 상자 너비의 파란 보내기 단추 하나), 결과 줄. 탭과 보내는 단추를 한 줄에 섞지 않는다.
- 상태 줄([sessionView](../../../src/desktop/renderer/auth.ts#sessionView)): 칸이 뜰 때와 요청마다 `loadSession`을 다시 부른다.

| 상태 | 제목 | 설명 | 아래 |
| --- | --- | --- | --- |
| 읽는 중 | 로그인 상태를 읽는 중 | — | 없음 |
| `signed_in` | 로그인됨: `a***@example.com` | 투자 이력을 올린다/올리지 않는다(`uploads`), 다른 회원이면(`owner_matches` 거짓) 그 말, 이메일 미확인이면 그 말, `problem`이 있으면 "문제: <problem>". `uploads`가 `on`이 아니거나 `problem`이 있으면 경고색 | 로그아웃 단추와 "로그아웃하면 매매 서비스가 투자 이력을 올리지 않는다. 주문과 계좌 화면은 그대로다." |
| `signed_out` | 로그인하지 않았다 | 투자 이력을 올리지 않는다. | 로그인·회원가입 양식 |
| `not_configured` | 회원 서버 설정이 없다 | 할 일을 먼저 쓰고 엔진의 글을 덧붙인다([notConfiguredDetail](../../../src/desktop/renderer/auth.ts#notConfiguredDetail)). `problem`에 `SUPABASE_PUBLISHABLE_KEY`가 들면 "키 관리 화면에서 SUPABASE_PUBLISHABLE_KEY(회원 서버의 공개 키)를 넣는다.", `SUPABASE_URL`이 들면 "저장소 맨 위의 설정 파일 .env에 SUPABASE_URL(회원 서버 주소)을 적고 앱을 다시 켠다.", 그 밖은 "저장소 맨 위의 설정 파일 .env에 SUPABASE_URL(회원 서버 주소)을 적고 앱을 다시 켠 뒤, 키 관리 화면에서 SUPABASE_PUBLISHABLE_KEY(회원 서버의 공개 키)를 넣는다." 뒤에 "(엔진의 글: <problem>)". 엔진의 영어 글만 보이지 않는다 | 양식 |
| `broken` | 로그인 정보를 읽지 못했다 | `problem` | 양식 |
| 읽지 못함 | 로그인 상태를 알 수 없다 | 연결 실패 글 | 양식 |

- 양식: `로그인`과 `회원가입` 탭(요청 중에는 탭도 막는다), 이메일 칸(`type=email`), 비밀번호 칸(`type=password`, 가입이면 `autocomplete=new-password`), `로그인한다`/`가입한다` 단추. 둘 다 1,000자까지이고 비면 단추를 누를 수 없다.
- 보낼 때: 비밀번호를 지역 변수로 옮기고 입력 칸을 바로 비운 뒤(화면에 비운 값이 그려진 다음) 요청을 보낸다. 결과가 실패여도 비밀번호를 되살리지 않는다. 이메일은 남긴다. 요청이 예외를 내면 `bad_response`로 본다.
- 메뉴를 옮기면 화면은 숨기만 하고(5.6), 그때 비밀번호 칸을 비운다.
- 결과 줄은 자기가 말하는 로그인 상태를 함께 갖는다(로그인·가입해 로그인됨은 로그인, 로그아웃 성공은 로그아웃, 실패와 확인 메일을 기다리는 가입은 말하지 않음). 나중에 읽은 로그인 상태(다시 보일 때 등)가 그와 다르면 결과 줄을 지운다. 상태를 읽지 못했으면 지우지 않는다.
- 로그인 상태 읽기마다 차례 번호를 두어, 늦게 온 옛 답이 더 새 상태(로그아웃 뒤 등)를 덮지 않게 버린다.
- 결과 줄([authResultLine](../../../src/desktop/renderer/auth.ts#authResultLine)): "로그인했다.", "가입하고 로그인했다.", "가입했다. 확인 메일의 링크를 누른 뒤 로그인한다."(`needsConfirmation`), "로그아웃했다.", 실패면 [authMessage](../../../src/desktop/renderer/auth.ts#authMessage)의 글을 붉고 굵게.
- [authMessage](../../../src/desktop/renderer/auth.ts#authMessage)의 글(아는 이름의 목록은 `KNOWN_AUTH_CODES`):

| `code` | 글 |
| --- | --- |
| `invalid_credentials` | 이메일이나 비밀번호가 틀렸다. |
| `user_exists` | 이미 가입한 이메일이다. 로그인을 누른다. |
| `other_user` | 이 계좌 폴더는 다른 회원의 것이다. 처음 로그인한 회원으로 로그인한다. |
| `weak_password` | 비밀번호가 너무 약하다. 더 길게 만든다. |
| `invalid_input` | 회원 서버가 이 이메일을 받지 않았다. |
| `email_not_confirmed` | 확인 메일의 링크를 누른 뒤 로그인한다. |
| `signup_disabled` | 지금은 회원가입을 받지 않는다. |
| `rate_limited` | 시도가 너무 많다. 잠시 뒤 다시 한다. |
| `session_storage` | 로그인 정보를 파일에 쓰지 못했다. 계좌 폴더의 권한을 본다. |
| `supabase_error` | 회원 서버의 답을 알 수 없다. 잠시 뒤 다시 한다. |
| `supabase_unreachable` | 회원 서버에 닿지 못했다. 인터넷 연결을 본다. |
| `not_configured` | 회원 서버 설정이 없다. 저장소 맨 위의 설정 파일 .env에 SUPABASE_URL을 적고 앱을 다시 켠 뒤, 키 관리 화면에서 SUPABASE_PUBLISHABLE_KEY를 넣는다. |
| `bad_request` | 이메일 모양이 틀렸거나 비밀번호가 비었다. |
| `unreachable` | 엔진에 닿지 못했다. 엔진 API가 켜져 있는지 본다. |
| `timeout` | 답이 오지 않았다. 로그인됐는지 모르니 로그인 상태를 다시 읽었다. 위의 상태를 본다. (요청이 끝나면 늘 `loadSession`을 다시 부르므로 시간 초과 뒤에도 상태 줄이 지금 상태다) |
| `dropped` | 답을 받기 전에 엔진과의 연결이 끊겼다. 바뀌었을 수 있으니 로그인 상태를 다시 읽었다. 위의 상태를 본다. |
| `unauthorized` | 엔진이 토큰을 받지 않았다. 엔진을 다시 켰다면 잠시 뒤 다시 한다. |
| `bad_response` | 엔진의 답을 읽을 수 없다. |
| 그 밖 | 계정 요청이 실패했다(`<code>`). |

### 5.5 키 관리 화면

- [연결 복구 시험](../../../tests/unit/desktop/renderer/SettingsReconnect.test.ts)에서 새로 읽은 상태와 늦게 도착한 이전 응답을 확인한다.

- 연결이 끊기면 키 목록을 숨기고 입력 값을 비운다. 넣기나 지우기의 답이 끊기면 다시 읽은 목록에 키가 있는지만 알려 준다. 이미 있던 키의 값이 바뀌었는지는 목록으로 확인할 수 없다.

메뉴의 **키** 화면이다. 자료를 주는 쪽이 키 함수 셋을 모두 가질 때만 메뉴에 둔다([pickKeys](../../../src/desktop/renderer/bridge.ts#pickKeys)). 화면이 뜰 때와 넣기·지우기 뒤에 `loadKeys`를 다시 부른다.

- 맨 위에 "키 값은 화면에 보이지 않는다. 넣은 값은 엔진의 암호화 보관소에만 있다"를 적는다. 목록의 상태([keysStateLine](../../../src/desktop/renderer/keys.ts#keysStateLine)): 읽는 중, 읽지 못함(연결 실패 글), 보관소가 깨짐("키 보관소를 읽지 못했다: <problem>", 들어 있는지는 `모름`), 보관소가 없음("첫 키를 넣으면 만든다").
- 묶음([keySections](../../../src/desktop/renderer/keys.ts#keySections)): 차례대로 **모의투자 키**(파란 왼쪽 띠와 `모의` 표, "모의 계좌로 주문하는 데 쓴다"), **실전 키 · 시세에만 씀**(붉은 왼쪽 띠와 `실전` 표, "실전 계좌의 키는 시세·호가를 받는 데만 쓰고 주문에 쓰지 않는다. 실전 주문을 켜는 길은 앱에도 엔진에도 없다"), 데이터 키, LLM 키, 알림 키, 회원 계정 키. 실전 주문을 켜는 단추는 만들지 않는다.
- 줄마다: 이름, 쓰임(`purpose`. [keyRowNote](../../../src/desktop/renderer/keys.ts#keyRowNote)가 글을 주는 키는 그 아래에 노랗게 덧붙인다. 지금은 `GEMINI_FREE_API_KEY`의 "무료 등급: 보낸 내용이 구글의 제품 개선에 쓰일 수 있음. 연결 시험처럼 허락한 일만 쓰고, 계좌·주문·사용자가 쓴 글은 보내지 않는다." 하나다. 엔진의 `purpose` 글이 바뀌어도 화면이 이 경고를 늘 보이게 하기 위해서다), 들어 있음([storedLabel](../../../src/desktop/renderer/keys.ts#storedLabel): 들어 있음, 없음, 모름), 바꾼 날([updatedLabel](../../../src/desktop/renderer/keys.ts#updatedLabel): 한국 시각, 들어 있는데 `updated_at`이 없으면 "모름(명령줄로 바꿈)", 없으면 `—`), 쓰는 서비스([servicesLabel](../../../src/desktop/renderer/keys.ts#servicesLabel), [serviceLabel](../../../src/desktop/renderer/keys.ts#serviceLabel): `collection` 수집, `realtime` 실시간 시세, `trading` 매매, `telegram` 텔레그램 봇, Supabase 공개 키는 "앱의 로그인(바로)"을 더함, 없으면 "아직 쓰는 서비스가 없다"), 단추 `넣기`(없을 때)나 `바꾸기`와, 들어 있거나 모를 때 `지우기`. 값은 어느 칸에도 없다.
- 넣기·바꾸기: 매매에 닿는 키(`services`에 `trading`)는 먼저 [changeImpact](../../../src/desktop/renderer/keys.ts#changeImpact)의 글(무엇을 바꾸는지, 쓰는 서비스, 나눈 파일을 다시 만들고 다시 띄우면 새 키로 돎, 틀린 값이면 다음 매매 회차가 실패함, 회차가 도는 중이면 엔진이 거절함)을 노란 상자에 보이고 `이해했다. 값을 넣는다`를 눌러야 입력 칸이 열린다. 그 밖의 키는 바로 입력 칸이 열린다. 모의투자 앱 키·시크릿(`mode`가 `paper`이고 계좌번호가 아닌 것)은 확인 글의 맨 앞과 입력 칸의 이름표 아래에 [keyInputNote](../../../src/desktop/renderer/keys.ts#keyInputNote)의 "모의투자 앱 키만 넣는다. 실전 키를 넣으면 다음 회차가 증권사 오류로 멈춘다."를 붉게 보인다. `GEMINI_FREE_API_KEY`의 입력 칸에는 같은 자리에 "결제를 잇지 않은(무료 등급) 프로젝트의 키만 넣는다. 유료 키는 GEMINI_API_KEY에 넣는다."를 보인다. 입력 칸은 이름표 "<이름>의 새 값", `type=password`, `autocomplete=off`이고, 보내기 단추(`넣는다`/`바꾼다`)는 하나다. 보낼 때 값을 지역 변수로 옮기고 입력 칸을 비운 뒤(화면에 그려진 다음) 보낸다. 취소하면 칸을 비운다. 값은 한 번만 받는다(결과가 실패여도 되살리지 않는다).
- 지우기: 늘 [changeImpact](../../../src/desktop/renderer/keys.ts#changeImpact)의 글(되돌릴 수 없음, 쓰는 서비스, 매매에 쓰는 키면 다음 회차가 닿지 못할 수 있음)을 보이고 `정말 지운다`를 눌러야 부른다. `취소`하면 부르지 않는다.
- 결과([changeResultLine](../../../src/desktop/renderer/keys.ts#changeResultLine)): "<이름>를 넣었다/바꿨다/지웠다", "원래 없던 키다", 실패면 [keyMessage](../../../src/desktop/renderer/keys.ts#keyMessage)의 글을 붉고 굵게. 성공이면 `reaches`마다 [reachLine](../../../src/desktop/renderer/keys.ts#reachLine)("매매: secrets-trading.json를 다시 만들고 컨테이너를 다시 띄운 뒤에 닿는다. 그 전에는 옛 키를 쓴다.")과 그 `command`를 글 상자로 보인다. 화면은 명령을 돌리지 않는다(엔진 API 2.14의 정한 길: 사람이 돌린다). 요청이 예외를 내면 `bad_response`로 본다.
- **다시 읽는 중 표시**: 넣기·지우기의 결과가 바뀌었는지 모르는 것([keyChangeUnsure](../../../src/desktop/main/contract.ts#keyChangeUnsure): `timeout`, `dropped`, `bad_response`, 엔진 안의 오류 `internal`, 3.2 모양이 아닌 HTTP 오류 `http_<상태>`)이면 목록을 다시 읽는 동안 옛 목록을 흐리게 두고 그 위에 "목록을 다시 읽는 중이다. 아래는 바꾸기 전의 목록일 수 있다."([RECHECKING_NOTE](../../../src/desktop/renderer/keys.ts#RECHECKING_NOTE))를 보인다([needsRecheck](../../../src/desktop/renderer/keys.ts#needsRecheck)). 다시 읽으면 지운다. 다시 읽지도 못하면 목록 대신 읽지 못했다는 글이 보인다(옛 목록을 맞다고 하지 않는다).
- [keyMessage](../../../src/desktop/renderer/keys.ts#keyMessage)의 글(아는 이름의 목록은 `KNOWN_KEY_CODES`):

| `code` | 글 |
| --- | --- |
| `bad_value` | 값의 모양이 틀렸다. 앞뒤 빈칸과 줄바꿈 없이 넣는다. 모의 계좌번호는 50123456-01 모양이다. |
| `unknown_key` | 엔진이 모르는 키 이름이다. |
| `trading_running` | 매매 회차가 도는 중이라 모의 키를 바꾸거나 지우지 않았다. 회차가 끝난 뒤 다시 한다. |
| `trading_interrupted` | 매매 회차가 도중에 끊긴 채 남아 모의 키를 바꾸거나 지우지 않았다. 기다려도 풀리지 않는다. 증권사 앱에서 계좌와 미체결 주문을 확인한 뒤 매매 서비스 쪽에서 `python -m roboframework.trading adopt`로 계좌를 다시 받아들이고, 그 뒤 키를 다시 바꾼다. 옛 키가 만료되어 받아들이기가 증권사에 닿지 못하면, 먼저 명령줄에서 `python -m roboframework.secrets set KIS_PAPER_APP_KEY`(와 `KIS_PAPER_APP_SECRET`)로 키를 바꾼 뒤 받아들인다. (`trading_running`은 기다리면 되는 것이라 글이 다르다) |
| `account_in_use` | 이 계좌 폴더는 이미 계좌를 받아들여서 계좌번호를 바꾸거나 모의 앱 키를 지울 수 없다. 다른 계좌는 새 계좌 폴더에서 받아들인다. |
| `store_broken` | 키 보관소 파일을 읽지 못했다. 바꾸지 않았다. |
| `key_file_problem` | 열쇠 파일이 없거나 권한이 넓거나 보관소와 맞지 않는다. 바꾸지 않았다. |
| `journal_broken` | 매매 중인지 보려고 읽은 주문 기록이 깨져 바꾸지 않았다. |
| `not_configured` | 엔진 연결 설정이 없다. |
| `unreachable` | 엔진에 닿지 못했다. 엔진 API가 켜져 있는지 본다. |
| `timeout` | 답이 오지 않았다. 바뀌었는지 모르니 목록을 다시 읽어 확인한다. |
| `dropped` | 답을 받기 전에 엔진과의 연결이 끊겼다. 바뀌었을 수 있으니 목록을 다시 읽어 확인한다. 목록을 읽지 못하면 엔진을 다시 켠 뒤 확인한다. |
| `unauthorized` | 엔진이 토큰을 받지 않았다. 엔진을 다시 켰다면 잠시 뒤 다시 한다. |
| `bad_response` | 엔진의 답을 읽을 수 없다. 바뀌었는지 목록을 다시 읽어 확인한다. |
| `internal`, `http_<상태>` | 엔진 안에서 오류가 났다(`<code>`). 바뀌었는지 모르니 목록을 다시 읽어 확인한다. |
| 그 밖 | 키 요청이 실패했다(`<code>`). |

### 5.6 메뉴

[App.vue](../../../src/desktop/renderer/App.vue)의 위에 붙은 칸(계좌 띠와 긴급 정지 확인 칸) 바로 아래에 메뉴 `계좌`, `회원 계정`, `키`, `모델`, `체결 견줌`, `전략 카드`, `Docker 정리`, `시작`을 탭 모양으로 둔다. 회원 계정, 키, 모델, 체결 견줌, 전략 카드, Docker 정리, 시작은 자료를 주는 쪽이 그 함수를 가질 때만 있고([pickModels](../../../src/desktop/renderer/bridge.ts#pickModels) 등), 메뉴가 하나뿐이면 메뉴를 그리지 않는다. 처음은 `계좌`이고, 엔진이 `failed`나 `exited`로 처음 읽히면 한 번만 `시작`으로 옮긴다. 주소에 `#auth`, `#keys`, `#models`, `#fills`, `#agents`, `#cleanup`, `#setup`이 있으면 그 화면으로 시작한다(그림 남기기용, 예: `index.html?sample=1#keys`).

- **초점이 붙은 칸 밑에 숨지 않게**: 화면이 붙은 칸의 높이에 8px을 더한 값을 문서의 `scroll-padding-top`으로 둔다. 키보드로 초점을 옮기면 브라우저가 그만큼 아래까지 굴린다. 높이는 엔진 알림, 확인 칸, 창 너비에 따라 바뀌므로 `ResizeObserver`로 따라간다.
- 계좌 띠(모의·실전 표시), 읽은 시각, 새로 고침, **긴급 정지 단추와 확인 칸, 정지 결과**는 메뉴 위의 붙은 칸에 있어 어느 화면에서나 보이고 쓸 수 있다. 연결 실패 알림도 화면과 상관없이 보인다.
- 같은 오류 글은 한 번만 보인다(M5-T7, [repeatedFailure](../../../src/desktop/renderer/dashboard.ts#repeatedFailure)). 엔진에 닿지 못하면 위의 연결 실패 알림과 모델·전략 카드·Docker 정리 화면의 칸이 모두 같은 글을 내던 것을, 알림만 그 글을 쓰고 칸들은 "위와 같은 까닭으로 읽지 못했다."로 쓴다. 한 화면 안의 두 칸(모델 화면의 지금 모델과 시도 목록, 전략 카드 화면의 상태와 카드 목록)도 같다.
- 계좌 자료는 어느 화면에 있든 30초마다 읽는다. 긴급 정지 표시가 늘 지금 상태이게 하기 위해서다.
- 모델 화면은 메뉴로 열 때마다 새로 그리고 상태를 다시 읽는다(바꾸는 단추가 없어 잃을 결과가 없다). 체결 견줌 화면(5.12)도 같다.
- 계좌 화면의 자동 투자 칸(5.9)은 한 번 그린 뒤로 메뉴를 옮겨도 지우지 않고 숨기기만 한다. 켜기·끄기 요청 중에 다른 화면으로 옮겨도 결과 줄이 남게 하기 위해서다. 숨겨진 동안에는 계좌 자료를 새로 읽어도 자동 투자를 다시 읽지 않고(쓸데없는 주기 읽기를 하지 않는다), 다시 보일 때 한 번 읽는다(요청 중이면 끝난 뒤에 읽는다). 나머지 계좌 화면(요약 칸, 그래프, 표)은 예전처럼 보일 때만 그린다.
- 회원 계정 화면(5.4)도 한 번 연 뒤로 지우지 않고 숨기기만 한다. 로그인·가입·로그아웃 요청 중에 옮겨도 결과 줄이 남게 하기 위해서다. 다시 보일 때 로그인 상태를 다시 읽는다(요청 중이면 끝난 뒤에 읽는다). **화면을 떠나면 비밀번호 칸을 비운다.** 숨은 화면에 비밀번호가 남지 않게 하기 위해서다(보낼 때는 이미 비웠다). 이메일과 결과 줄은 남긴다. 이 화면은 주기로 읽지 않는다.
- Docker 정리 화면은 키 화면처럼 한 번 연 뒤로 메뉴를 옮겨도 지우지 않고 숨기기만 한다. 설정 바꾸기가 6분까지 걸려, 그 사이 다른 화면으로 옮겼다 와도 결과 줄과 붉은 띠가 남게 하기 위해서다. 다시 보일 때 상태를 다시 읽는다(요청 중이면 끝난 뒤에 읽는다). 숨겨진 동안에도 도는 정리의 다시 읽기는 계속된다.
- 전략 카드 화면은 한 번 연 뒤로 메뉴를 옮겨도 지우지 않고 숨기기만 한다. 거절·멈춤 요청 중에 옮겨도 결과 줄이 남게 하기 위해서다. 다시 보일 때 상태와 목록을 다시 읽는다(요청 중이면 끝난 뒤에 읽는다). 보이는 동안 30초마다 에이전트의 상태를 다시 읽고, 숨겨진 동안에는 읽지 않는다.
- 키 화면은 한 번 연 뒤로 메뉴를 옮겨도 지우지 않고 숨기기만 한다. 넣기·지우기 요청 중에 다른 화면으로 옮겨도 돌아오면 결과 줄과 돌릴 명령이 남아 있게 하기 위해서다. 다시 보일 때 목록을 새로 읽는다(요청 중이면 끝난 뒤에 읽는다). 화면을 떠나면 보내지 않은 키 값과 입력 단계(확인·입력·지우기 확인)는 지우고, 결과 줄과 돌릴 명령만 남긴다. 값이 다른 화면에 있는 동안 남지 않게 하기 위해서다(요청 중이면 값은 이미 비었고, 끝나면 단계가 닫힌다).

### 5.7 모델 관리 화면

- [연결 복구 시험](../../../tests/unit/desktop/renderer/ReadViewsReconnect.test.ts)에서 새로 읽은 상태와 늦게 도착한 이전 응답을 확인한다.

- 연결이 끊기면 현재 모델, 시도 목록과 자세히 보기를 비운다. 다시 연결되면 선택한 종류와 시도 번호를 유지해 모두 다시 읽고 이전 응답은 버린다.

[ModelsPanel.vue](../../../src/desktop/renderer/ModelsPanel.vue)가 그리고 [models.ts](../../../src/desktop/renderer/models.ts)가 글을 정한다. **읽기만** 한다. 좋아 보이는 숫자 하나만 보이지 않는다(S42).

**(1) 지금 매매에 쓰는 모델**(맨 위, [currentView](../../../src/desktop/renderer/models.ts#currentView), [CurrentView](../../../src/desktop/renderer/models.ts#CurrentView)). 예측 모델(`예측 <번호>번 · <모델>`)과 고른 까닭, 운용 모델(`운용 <번호>번 · <규칙>`)과 까닭, 그 목표 파일의 날. 엔진의 `why`, `reason`, `benchmark.why`는 영어라 그대로 보이지 않는다.

- 고른 까닭([chosenWhy](../../../src/desktop/renderer/models.ts#chosenWhy))은 `chosen_by`와 `ranking_quarter`로 만든다: `ranking`이면 "2026Q4 분기 순위 1위", `user`면 "사용자가 고름", `policy`면 "다시 배운 정책에 맞춰 고정된 예측 모델"을 보인다.
- 처음 보는 엔진의 영어 글(목표 파일의 까닭, 홀드아웃의 `benchmark.why`)은 그대로 두되 앞에 "엔진의 글:"을 붙인다([engineText](../../../src/desktop/renderer/models.ts#engineText)). `benchmark.why`가 글이 아니면 "까닭 모름"이다.
- 목표 파일의 까닭([targetsReason](../../../src/desktop/renderer/models.ts#targetsReason)): "the targets folder is not known" → "목표 폴더를 모른다(엔진에 목표 폴더 설정이 없다).", "no targets file in <폴더>" → "목표 파일이 아직 없다(<폴더>).", "cannot read <파일>: <오류>" → "목표 파일을 읽지 못했다(<파일>): <오류>"(경로에 빈칸이 있어도 `.json`까지를 파일로 본다). 모르는 글은 그대로 둔다.
- 운용 모델의 상태([AllocationState](../../../src/desktop/renderer/models.ts#AllocationState)) 넷:

| 상태 | 조건 | 글 |
| --- | --- | --- |
| `unknown` | 목표 파일이 없음(`targets_day`와 `prediction`이 없다) | "모름(목표 파일이 없다)" |
| `used` | 목표 파일에 `allocation`이 있다 | "운용 N번 · <규칙>", 까닭 "매매 서비스 설정의 운용 시도". 설정한 번호(`configured_allocation`)가 `null`이면 그 아래 "매매 서비스에 설정한 운용 시도 번호를 모른다(엔진에 ROBOFRAMEWORK_ALLOCATION_TRIAL이 없다). 설정과 목표 파일이 같은지 견주지 못했다." |
| `configured_only` | 목표 파일에 `allocation`이 없고 설정한 번호가 있다 | "설정에만 있음(…)", 주황 띠 "매매 서비스 설정의 운용 시도(N번)가 목표 파일에 없다. 설정을 바꾼 뒤 새 목표 파일이 아직 없거나, 엔진이 운용 시도 기록 폴더를 몰라 읽지 못했다. 다음 매매는 목표 파일의 것을 쓴다." |
| `unused` | 목표 파일에 `allocation`이 없고 설정한 번호도 없다 | "쓰지 않음(목표 파일에 운용이 없다. …)" |

- [다시 배운 정책](Experiments.md#564-가리키는-파일의-1층과-정책)은 `allocation.source`가 `deployed`인 경우다. 운용 모델의 까닭을 “다시 배운 정책”으로 보이고, `allocation.deployed`의 `month`(배운 달), `training_end`(배운 자료의 끝), `changed_at`(바꾼 때, 한국 시각)을 함께 표시한다. 각 값이 없으면 “모름”이다. `fold`가 `null`이어도 정상이다.
- 이 경우 `allocation_mismatch`가 참이면 “다시 배운 정책과 운용 시도 번호가 함께 설정됨”을 보인다. 번호를 함께 설정하지 않은 경우 별도 설정 없음 경고를 표시하지 않는다. `source`가 없는 운용 시도는 기존 글을 쓴다.

- 둘 다 있는데 번호가 다르고 `allocation_mismatch`가 참이면 주황 띠로 "매매 서비스 설정의 운용 시도(N번)와 목표 파일의 운용 시도(M번)가 다르다. 설정을 바꾼 뒤 새 목표 파일이 아직 없다. 다음 매매는 목표 파일의 것을 쓴다."를 보인다. 예측이 없으면 "모름", 기록이 깨졌으면 "기록이 깨짐"이다.

 그 아래 접힌 칸 "모델을 바꾸는 방법"에 [HOW_TO_CHANGE](../../../src/desktop/renderer/models.ts#HOW_TO_CHANGE)의 글(예측은 순위나 실험 명령줄, 운용은 `ROBOFRAMEWORK_ALLOCATION_TRIAL`을 바꾸고 매매 서비스를 다시 띄움)을 적는다. **바꾸는 단추는 없다.**

**(2) 시도 목록.** 탭 `예측 시도`(`kind=prediction`)와 `운용 시도`(`allocation`). 탭을 바꾸면 자세히를 닫고 목록을 다시 읽으며, 늦게 온 옛 목록은 버린다. 목록 위에 [SELECTION_WARNING](../../../src/desktop/renderer/models.ts#SELECTION_WARNING) "여러 번 시도한 뒤 고른 성적이라 실제보다 좋게 나올 수 있다."와 `시도 N번 · 깨진 기록 K개(보기만 하고 건너뜀)`를 둔다. 표의 칸:

| 칸 | 내용 |
| --- | --- |
| 번호, 종류 | `number`, [kindLabel](../../../src/desktop/renderer/models.ts#kindLabel)(실험, 합친 것, 전략 시도, 운용 시도) |
| 모델 | [modelLabel](../../../src/desktop/renderer/models.ts#modelLabel): 실험은 `구조 → 목표, 특성 N개, 보정함`, 합친 것은 구성원, 전략은 `전략 · 예측 N번`(전략 이름은 [strategyLabel](../../../src/desktop/renderer/models.ts#strategyLabel)이 `market_wide` 시장 전체, `low_volatility` 낮은 변동성, `cost_aware_top_equal` 비용을 따진 상위 같은 비중, `forecast_size` 예측 크기 비중으로. 모르는 이름은 그대로), 운용은 `규칙 판 N · 예측 N번`(`rules_version`이 없거나 `null`이면 "판"을 쓰지 않는다). 빌려 온 예측 번호는 `model.predictions`(수, 배열이어도 읽음). 규칙 이름은 [ruleLabel](../../../src/desktop/renderer/models.ts#ruleLabel)이 우리말로(`grpo` GRPO 정책, `equal_weight` 같은 비중, `inverse_volatility` 변동성 역수 비중, `initial_policy` 학습 전 정책, `mean_variance` 평균-분산; 모르는 이름은 그대로) |
| 날짜, 상태 | 시작 시각(한국 시각), [statusLabel](../../../src/desktop/renderer/models.ts#statusLabel)(성공, 실패, 끝나지 않음, 깨진 기록) |
| 성적 | [scoreLine](../../../src/desktop/renderer/models.ts#scoreLine): 실험은 조정 샤프와 고른 횟수, 씨앗 사이 퍼짐(하나뿐이면 "씨앗 하나라 퍼짐을 모름"). 운용은 날 수와 `net_return`(비용과 무위험 수익률을 뺀 하루 평균 ± 오차). 전략은 "조정 샤프: 전략 X, 지금 정책 Y". `reward`(효용)는 이 칸과 수익률 칸에 넣지 않는다. 실패·깨진 것은 오류 글. 성공했는데 `validation`이 없으면 "매매할 수 없는 예측(성적 없음)" |
| 수익률(비교 기간) | [itemReturn](../../../src/desktop/renderer/models.ts#itemReturn): 비교 기간(`validation`)의 비용을 뺀 `total_return`(전략은 `strategy.total_return`). 칸 이름에 "비교 기간"을 적는다. 자세히의 검증 구간 전체와 다를 수 있기 때문이다 |
| 최종 시험 구간 | [holdoutLabel](../../../src/desktop/renderer/models.ts#holdoutLabel): 본 적 있음, 없음, 모름(`null`). 운용·전략 시도는 홀드아웃을 열지 않으므로 "예측 N번이 최종 시험 구간을 본 적 있음"처럼 빌려 온 예측을 적는다 |

**숫자 쓰기.** 음수는 늘 빼기 글자 `−`를 쓴다(수익률은 [formatRate](../../../src/desktop/renderer/models.ts#formatRate), 샤프·정보 비율·상관은 [formatNumber](../../../src/desktop/renderer/models.ts#formatNumber)). 최대 낙폭은 엔진이 크기(양수)로 주든 음수로 주든 [formatDrawdown](../../../src/desktop/renderer/models.ts#formatDrawdown)이 `−14.6%`로 쓴다. 좋은 값처럼 보이지 않게 하기 위해서다. 회전율, 비중, 비용은 방향이 없어 [formatShare](../../../src/desktop/renderer/models.ts#formatShare)가 `+` 없이 쓴다.

**수익률의 한 줄**([returnLine](../../../src/desktop/renderer/models.ts#returnLine)): `+11.8% (2023-01-02~2025-05-22, 비용 뺌) · 같은 기간 KOSPI +8.3%`. 비용은 `after_costs`로 "비용 뺌", "비용 빼기 전", "비용 모름". `benchmark.already_subtracted`가 참인 것(운용 시도의 `net_return`)은 `비용과 무위험 수익률을 뺀 하루 평균 +0.034% ± 0.012% (2023-01-02~2025-05-22)`로 보이고, 비교 지수를 모른다고 숨기지 않는다(기간이 없으면 `validation`의 `start`, `end`로 채운다). 그 밖에 견준 지수의 값이 `null`이면 `같은 기간 KOSPI 모름(<why>)`이라고 적는다. **기간(`start`, `end`)이나 `benchmark`가 없으면 숫자를 보이지 않고** "수익률을 보이지 않음(기간이나 견준 지수를 모름)"이라고 적는다. 값이 없으면 `—`다.

**(3) 자세히.** 줄을 누르면 그 시도를 읽어 아래에 보인다(늦게 온 옛 응답은 버린다).

- 종류, 모델, 상태, 제안 까닭, 실패면 오류 글. 다시 SELECTION_WARNING.
- 성적(목록의 성적 칸과 같음). 운용 시도는 그 아래에 [rewardLine](../../../src/desktop/renderer/models.ts#rewardLine)·[utilityLine](../../../src/desktop/renderer/models.ts#utilityLine)의 "보상(효용, 수익률 아님) 하루 평균 X ± E, 시도 수로 깎으면 D (기간)"을 따로 두고 수익률과 견주지 않는다고 적는다. 효용은 %로 보이지 않는다.
- 시도 횟수([multipleTestingLine](../../../src/desktop/renderer/models.ts#multipleTestingLine)): 예측은 "시도 N번 중 고름. 우연의 기준(조정 샤프) X를 넘음/못 넘음 · 깨진 기록 K개는 시도 수에만 듦". 기준(`chance_threshold`)이 `null`이면 "우연의 기준을 잴 수 없어 넘었는지 모름", `passes`만 `null`이면 "넘었는지 모름". 운용은 "운용 시도 N번을 반영해 깎은 하루 평균(start~end): 비용과 무위험 수익률을 뺀 수익률 …%, 보상(효용) …"이고 기간은 `validation`의 `start`~`end`다. 기간을 모르면 "…깎은 하루 평균: 기간을 몰라 보이지 않음"으로 수익률을 보이지 않는다. `allocation_count`가 `null`이면 "운용 시도 수(모름)를 반영해…"다.
- 실험은 기간을 적어 둘 다 보인다: "비교 기간: <validation.total_return의 한 줄>"(목록의 수익률과 같음)과 "검증 구간 전체: <whole.total_return의 한 줄>". 전략 시도는 [strategyLines](../../../src/desktop/renderer/models.ts#strategyLines)로 `validation`(비교 기간)과 `whole`(검증 구간 전체)의 `strategy`(전략)와 `policy`(지금 정책)를 각각 "<기간 이름> 전략: <수익률의 한 줄> · 조정 샤프 X" 한 줄씩 보인다. 한쪽이 없으면 "성적 없음".
- 구간마다의 성적([foldRows](../../../src/desktop/renderer/models.ts#foldRows), [FoldRow](../../../src/desktop/renderer/models.ts#FoldRow)): 실험은 학습·검증 기간(`training_start`, `training_end`, `validation_start`, `validation_end`; 없으면 `?`), 수익률의 한 줄, 순위 상관과 오차 비율. 운용은 학습·검증·시험 기간과 규칙마다의 `net_return`과 `reward`(각각 위의 글), 그리고 "시험 기간(start~end)의 하루 평균".
- 견줄 기준([referenceLines](../../../src/desktop/renderer/models.ts#referenceLines)): 실험은 묶음(KOSPI 지수, 같은 비중 바구니, 낮은 변동성 바구니)마다 `<이름> (기간, 비용 표시): 수익률 X · 같은 기간 KOSPI Y · <주요 지표>` 한 줄이다([referenceRows](../../../src/desktop/renderer/models.ts#referenceRows), [ReferenceRow](../../../src/desktop/renderer/models.ts#ReferenceRow)). KOSPI 지수 자신의 줄에는 "같은 기간 KOSPI"를 쓰지 않는다. 비용 표시는 한 번만 적는다: `kospi`는 "비용 없음(지수라 비용과 배당이 없다)"이고 "비용 빼기 전"을 함께 쓰지 않는다. 바구니는 "비용 뺌". 지표는 `metrics` 안(과 겉)의 수를 [metricGroups](../../../src/desktop/renderer/models.ts#metricGroups)([MetricGroups](../../../src/desktop/renderer/models.ts#MetricGroups))가 우리말 이름으로 적고, 값이 `null`인 것은 뺀다. 샤프, 조정 샤프, 연 수익률, 최대 낙폭, 평균 현금 비중, 이 실험과의 초과수익 상관(이 차례)만 그 줄에 보이고, 나머지(정보 비율, 회전율, 최대 비중, `blocked_buy_count` "상한가 등으로 사지 못한 횟수", `blocked_sell_count` "하한가 등으로 팔지 못한 횟수", `excess_correlation` "이 실험과의 초과수익 상관(1에 가까우면 거의 같은 전략)"(이 실험과 그 기준의 초과수익이 얼마나 같이 움직이는지. 1에 가까우면 그 기준과 거의 같은 전략이라는 경고라 접지 않고 주요 지표 끝에 보인다) 등)는 접은 칸 "다른 지표 N개"에 둔다. 모르는 지표는 접은 칸에 원래 이름으로 보인다. [metricLines](../../../src/desktop/renderer/models.ts#metricLines)는 둘을 이은 것이다. 기간이 없으면 "기간을 몰라 지표를 보이지 않음". 운용 시도의 `baselines`는 규칙마다 `net_return`과 `reward`(이은 시험 기간 전체의 하루 평균).
- 최종 시험 구간([holdoutDetail](../../../src/desktop/renderer/models.ts#holdoutDetail)): 본 적 있음·없음·모름, 사용자가 평가한 것마다 "<분기> 분기에 평가함: 통과/통과 못 함 (홀드아웃 기간, 비용 뺌) · KOSPI 수익률 모름(<까닭>) · KOSPI와 견준 정보 비율 <information_ratio>"(엔진의 영어 `why` "the ledger does not keep the KOSPI return …"는 "장부에 그 기간의 KOSPI 수익률이 없다. 정보 비율이 KOSPI와 견준 값이다"로), 끝나지 않은 평가 수, 장부에서 읽지 못한 파일 수.
- 깨진 기록이면 "깨진 기록이라 읽지 못했다: <오류의 종류와 파일>"만 보인다.
- **모양이 틀린 항목**: `attempts`(목록), `folds`(구간), `holdout.evaluated`(평가)가 배열이 아니거나 그 항목이 객체가 아니면(`null` 등) 건너뛰고 "읽지 못한 항목 N개(건너뜀)"(평가는 "읽지 못한 평가 항목 N개(건너뜀)")를 그 자리에 알린다([readableItems](../../../src/desktop/renderer/models.ts#readableItems), [unreadNote](../../../src/desktop/renderer/models.ts#unreadNote)). 화면은 멈추지 않는다.

**상태마다의 모습.**

| 상태 | 모습 |
| --- | --- |
| 읽는 중 | "읽는 중", "시도 목록을 읽는 중" |
| 실험 기록 폴더 설정 없음(`not_configured`) | 지금 쓰는 모델과 목록 자리에 "실험 기록 폴더 설정이 없다. 엔진에 실험 기록 폴더를 정하면 보인다." |
| 엔진이 꺼지는 중(`shutting_down`, 503) | "엔진이 꺼지는 중이다. 엔진을 다시 띄운 뒤 다시 읽는다." |
| 없는 번호(`attempt_not_found`), 기록 폴더를 읽지 못함(`models_unreadable`), 읽는 일이 결과 없이 끝남(`models_failed`), 엔진의 60초 초과(`models_timeout`), 닿지 못함, 앱의 시간 초과, 토큰 거부, 답을 읽을 수 없음 | [modelFailure](../../../src/desktop/renderer/models.ts#modelFailure)의 글. 모르는 `code`는 "모델 기록을 읽지 못했다(<code>)." |
| 깨진 기록 | 목록에 남기고 붉게, 상태 "깨진 기록", 성적 칸에 오류. 개수를 목록 위에 |
| 실패한 시도 | 붉게, 성적 칸에 오류 글 |
| 설정과 목표 파일이 다름 | 맨 위 주황 띠 |
| 예외 | "엔진의 답을 읽을 수 없다."(화면이 멈추지 않음) |

**옛 자료 경고**([earlyDataLines](../../../src/desktop/renderer/models.ts#earlyDataLines)). 시도 항목의 `early_data`(4.8)가 `null`이 아니면 그 시도를 보이는 세 자리 모두에 주황 글로 보인다: 목록의 모델 칸 아래, 자세히의 첫 줄 아래, 지금 쓰는 모델의 예측·운용 줄 아래([CurrentView](../../../src/desktop/renderer/models.ts#CurrentView)의 `predictionEarly`, `allocationEarly`). 깨진 기록에는 보이지 않는다(항목을 읽지 못했으므로).

- 늘: [EARLY_DATA_WARNING](../../../src/desktop/renderer/models.ts#EARLY_DATA_WARNING) "2020년 앞의 자료를 썼다(<start>부터). 다른 시도와 성적을 견줄 수 없고 매매에 쓰지 않는다."
- `survivors_only`가 참이면 더함: [SURVIVORS_WARNING](../../../src/desktop/renderer/models.ts#SURVIVORS_WARNING) "상장폐지된 종목이 빠져 있어 성적이 실제보다 좋게 보일 수 있다."
- 키가 없거나 `null`이면 아무것도 보이지 않는다.
- 모양이 틀리면(객체가 아니거나, 다섯 칸 중 하나라도 위의 모양이 아님) 숨기지 않고 [EARLY_DATA_UNREADABLE](../../../src/desktop/renderer/models.ts#EARLY_DATA_UNREADABLE) "2020년 앞의 자료를 썼다는 표시가 있지만 모양이 틀려 읽지 못했다. 다른 시도와 성적을 견줄 수 있는지 모르니 매매에 쓰는 모델로 고르지 않는다."를 보인다.
- 예시 자료(`?sample=1`)의 예측 목록에는 이 표시가 있는 시도가 하나 있다.

- 이 화면에 있어도 위의 붙은 칸의 계좌 띠와 긴급 정지는 그대로 쓴다(5.6).

#### 5.7.1 모델 후보 화면

메뉴의 [모델 후보 화면](../../../src/desktop/renderer/ModelCandidatesPanel.vue)은 지금 쓰는 모의·실전 묶음, 사람이 할 일, 막힌 일과 까닭, 읽지 못한 자료, 남은 시험 자리, 세 층의 후보 상태를 표시한다. `next`, `blocked`, `unreadable`이 모두 비었을 때만 “할 일 없음”을 표시한다. `null`인 층·자리·관문·단계는 모름이다. 목표 파일의 읽기 실패와 아직 만든 파일이 없는 경우를 가른다. 지금의 모의 묶음이 실제 돈의 자격을 갖추지 못한 까닭과 할 일을 막은 까닭의 문구를 따로 쓴다. 모르는 까닭과 조건 이름은 받은 글 그대로 보인다. [표시 문구](../../../src/desktop/renderer/modelCandidates.ts#candidateText)와 [이름 표시](../../../src/desktop/renderer/modelCandidates.ts#candidateLabel)가 이 글을 정한다.

층의 후보 수는 `chosen_count`를 쓰고 배열 순서를 유지한다. 3층의 강화학습 후보와 배우지 않는 규칙을 따로 두고, 실제 사용하는 시도 번호는 `in_use_number`를 쓴다. 관문 상세에서 [고르기 구간의 값](../../../src/desktop/renderer/modelCandidates.ts#choosingMetrics)과 주의 문구를 같이 보인다. 명령, 필요한 자리와 사용 안내는 글로 보인다. 창이 좁으면 칸을 한 열로 두고 명령은 줄을 바꾼다. 상세는 키보드로 펼칠 수 있다. 읽은 시각은 한국 시각이다. 화면을 열거나 새로 읽을 때 조회하며, [5.13](#513-엔진-연결이-끊기고-돌아올-때)대로 끊김 때 비우고 복구하면 다시 읽는다.

### 5.8 시작 화면

엔진을 띄우지 못했거나 컴퓨터에 빠진 것이 있을 때 무엇을 할지 보이는 화면이다. 판단과 글은 [setup.ts](../../../src/desktop/renderer/setup.ts)에 있다.

**엔진 알림**([EngineBanner.vue](../../../src/desktop/renderer/EngineBanner.vue)). 메뉴 위의 붙은 칸(계좌 띠와 긴급 정지 아래)에 둔다. 어느 화면에서나 보인다. `starting`이면 1초마다, 그 밖이면 30초마다 상태를 다시 읽는다.

- `ready`, `attached`, `external`이고 경고가 없으면 알림이 없다. `attached`면 작게 "이미 떠 있던 엔진 API에 붙었다. 앱을 닫아도 끄지 않는다.", 경고가 있으면 노랑으로 경고를 보인다(예: 위험 관리 폴더가 없으면 "긴급 정지가 듣지 않는다").
- `starting`: "엔진 API를 띄우는 중이다."
- `failed`, `exited`: 빨강으로 [engineView](../../../src/desktop/renderer/setup.ts#engineView)의 제목과 까닭, 할 일, `problems`를 보이고 "다시 띄우기" 단추(`startEngine`)와 "시작 화면 보기"를 둔다.
- **띄운 뒤 다시 확인한 결과가 5**(4.9의 다시 확인): 아래 종료 코드 5와 같이 크게 알리고 제목은 "엔진이 쓰는 폴더가 매매 컨테이너와 달라졌다", 할 일은 `.env`와 매매 컨테이너를 맞추고 앱을 다시 켜는 것이다.
- **긴급 정지 뒤**: 정지 결과 아래에 확인하는 동안 [STOP_CHECKING](../../../src/desktop/renderer/setup.ts#STOP_CHECKING) "정지가 매매에 닿았는지 확인하는 중이다."를, 끝나면 [stopReachLine](../../../src/desktop/renderer/setup.ts#stopReachLine)을 보인다.
  - 다름(5): 붉은 테두리의 큰 글로 "정지가 매매에 닿지 않았을 수 있다. 엔진이 쓰는 폴더가 매매 컨테이너와 다르다."와 텔레그램 정지 방법.
  - 확인하지 못함: 같은 큰 글로 "정지가 매매에 닿았는지 확인하지 못했다(<까닭>)."와 텔레그램 정지 방법. 말 없음이나 "같다"로 두지 않는다.
  - 같음: 작은 회색 글 "엔진이 매매 컨테이너와 같은 폴더를 쓴다고 다시 확인했다."
- 경고는 띄울 때의 `warnings`와 다시 확인한 `warnings`를 함께(같은 글은 한 번) 보인다.
- **종료 코드 5(매매 컨테이너와 폴더가 다름)**: 알림 전체를 크게 빨강으로 하고 "화면의 긴급 정지가 매매 서비스에 닿지 않는다."를 맨 위에 둔다. 그 아래 [TELEGRAM_STOP](../../../src/desktop/renderer/setup.ts#TELEGRAM_STOP)의 "텔레그램 봇에 `/halt <까닭>`을 보내 멈춘다. 봇이 없으면 매매 서비스 쪽에서 `python -m roboframework.risk halt`를 돌리거나 증권사 앱에서 멈춘다."를 적는다.

[engineView](../../../src/desktop/renderer/setup.ts#engineView)의 글:

| 상태 | 제목 | 할 일 |
| --- | --- | --- |
| 종료 코드 2 | 엔진 설정이 틀렸다 | `.env`의 `ROBOFRAMEWORK_TRADING_DIR`이 있는 폴더의 절대 경로인지 본다. 시작 화면의 준비 확인을 본다 |
| 종료 코드 4 | 엔진 API의 포트(8731)를 다른 프로그램이 쓴다 | 그 프로그램을 끄고 다시 띄운다(`ss -ltnp 'sport = :8731'`로 찾는다) |
| 종료 코드 5 | 엔진이 쓸 폴더가 매매 컨테이너와 다르다(또는 견줄 수 없다) | `.env`와 셸의 값, 매매 컨테이너를 띄운 `.env`를 맞추고 다시 띄운다. 긴급 정지 안내(위) |
| 그 밖의 종료 코드 | 엔진 API가 띄우기 전에 끝났다(코드 N) | 터미널에서 `engine-api check`를 돌려 본다 |
| `spawn_failed` | uv를 찾지 못해 엔진을 띄우지 못했다 | 시작 화면의 준비 확인을 따라 uv를 깔고, 앱을 다시 켠다 |
| `no_token` | 엔진 API가 60초 안에 뜨지 않았다 | 다시 띄운다. 되풀이되면 터미널에서 `engine-api run`을 돌려 오류를 본다 |
| `bad_output` | 엔진 API의 답을 읽지 못했다 | 같음 |
| `exited` | 엔진 API가 도중에 멈췄다(코드 N) | 다시 띄운다. 긴급 정지가 지금은 듣지 않는다 |

터미널 명령은 [engineCheckCommand](../../../src/desktop/renderer/setup.ts#engineCheckCommand)로 저장소 경로 없이 `uv run --extra api python -m roboframework.services engine-api check`를 보인다(저장소 루트에서 돌린다고 적는다).

**시작 화면**([SetupPanel.vue](../../../src/desktop/renderer/SetupPanel.vue), 메뉴 `시작`):

1. **엔진 API**: 위의 알림과 같은 내용에 다시 확인의 결과([recheckLine](../../../src/desktop/renderer/setup.ts#recheckLine): 같다, 다르다, 확인하지 못했다와 까닭), `attached`면 앱이 띄운 것이 아니라 닫아도 끄지 않는다는 말과 끄는 명령(복사만), `check`의 매매 컨테이너 상태([containerLabel](../../../src/desktop/renderer/setup.ts#containerLabel))와 쓰는 폴더(`settings`. 이름은 [settingLabel](../../../src/desktop/renderer/setup.ts#settingLabel)의 쉬운 이름과 원래 이름), 경고를 더한다.
   - **빈 설정의 글**([settingNotes](../../../src/desktop/renderer/setup.ts#settingNotes)): `settings`에서 값이 `null`(또는 빈 글)인 것마다 무엇이 안 되는지와 어디를 고치는지를 쓴다(변수 이름만 쓰지 않는다). 위의 알림(엔진의 경고 앞)에 한 번만 보인다(이 화면도 그 알림을 위에 둔다. 같은 글을 두 번 쓰지 않는다). `risk_settings`: "위험 관리 설정 파일을 찾지 못했다(.env의 ROBOFRAMEWORK_RISK_DIR에 그 파일이 든 폴더를 적는다). 이대로는 앱의 긴급 정지가 걸리지 않고 계좌 화면이 '정지 여부 모름'으로 보인다.", `trading_dir`: "매매 기록 폴더가 정해지지 않았다. 계좌, 주문, 자동 투자 스위치를 볼 수 없다.", `targets_dir`: "목표 파일 폴더가 정해지지 않았다. 오늘의 목표 비중을 볼 수 없다.", `data_dir`: "시세 저장소 폴더가 정해지지 않았다. 최근가와 체결 견줌을 볼 수 없다.", 모르는 이름: "엔진의 설정 <이름>이 비었다." 끝에 늘 고치는 곳([SETTING_FIX](../../../src/desktop/renderer/setup.ts#SETTING_FIX))을 붙인다: "저장소 맨 위의 설정 파일 .env에 그 폴더를 적고(매매 컨테이너와 같은 값) 앱을 다시 켠다. .env가 없으면 터미널에서 bash deploy/setup.sh를 돌려 만든다."
2. **컴퓨터 준비**: 화면을 열면 `checkSetup()`을 한 번 부르고 "다시 확인" 단추를 둔다(도는 동안 막는다. 오래 걸릴 수 있다고 적는다). 결과의 `ready`면 "준비됨", 아니면 "할 일이 있다". `restart`가 `login`·`reboot`면 다시 로그인·다시 켜라고 맨 위에 적는다.
   - 항목마다 [checkGroup](../../../src/desktop/renderer/setup.ts#checkGroup)으로 **준비됨**(`ok`), **할 일**(`missing`, `action`, `waiting`), **확인 필요**(`warning`), **건너뜀**(`skipped`), **모름**(그 밖의 상태)으로 나눠, 할 일을 맨 위에 둔다. 줄에는 이름, 상태 이름([setupStatusLabel](../../../src/desktop/renderer/setup.ts#setupStatusLabel)), `detail`, `action`.
   - **설치할 차례**(`steps`): 단계마다 이름, 주의, 명령. 앱은 설치하지 않는다. "터미널에서 `bash deploy/setup.sh install`을 돌리면 묻고 차례로 한다"고 적는다.
   - **사람이 할 관리자 명령**(`manual_steps`): 단계마다 이름, 주의, 명령과 "복사" 단추. 앱은 이 명령을 돌리지 않는다. 복사는 화면의 클립보드 쓰기(`navigator.clipboard.writeText`)이고, 쓰지 못하면 명령 글을 골라 두었다고 알린다.
   - **`.env` 채우기**(`fill`): `lines`가 있으면 파일(`env_file`, 만들어야 하면 그렇다고), 줄마다 지금 상태, 적을 줄, 폴더를 만드는지를 보인다. 앱은 쓰지 않는다. "터미널에서 저장소 루트로 가서 `bash deploy/setup.sh`를 돌리면 이것을 보여 주고 `y`로 동의할 때 쓴다"를 적고 그 명령을 복사하게 한다([FILL_COMMAND](../../../src/desktop/renderer/setup.ts#FILL_COMMAND)).
   - 실패: [setupFailure](../../../src/desktop/renderer/setup.ts#setupFailure)의 글(`spawn_failed`: bash나 저장소의 `deploy/setup.sh`를 찾지 못함, `timeout`, `bad_output`, `exit_2`: 명령이 틀림).
- 이 화면에도 위의 붙은 칸의 긴급 정지가 그대로 있다(5.6).

**설치 앱의 시작 화면과 엔진 알림.** 주 프로세스가 패키지 실행 여부를 기준으로 구분한다. 저장소에서 실행하는 개발용 앱에서는 위의 준비 확인, 엔진 띄우기와 폴더 다시 확인을 그대로 쓴다. 설치 앱에서는 다음과 같이 보인다.

| 숨길 것 | 대신 보일 것 |
| --- | --- |
| `deploy/setup.sh`의 컴퓨터 준비 칸, 개발 도구 설치 단계, 관리자 명령, 저장소 `.env` 안내 | ‘엔진 API 연결’에서 로컬 주소와 토큰 파일을 고르는 설정과 현재 연결 상태를 보인다. API 준비가 필요하면 운영 담당이 제공하는 시작 안내를 따른다. |
| `uv`로 엔진을 띄우거나 다시 띄우는 단추, 엔진을 끄는 명령 | ‘다시 연결’로 [8.4](#84-설치한-앱과-엔진-api의-연결)의 연결과 호환 여부를 다시 확인한다. 엔진 알림에도 연결이 실패한 까닭과 이 동작을 보인다. |
| 폴더를 견주는 `uv` 명령과 그 명령을 부르는 ‘다시 확인’ 단추 | [8.4](#84-설치한-앱과-엔진-api의-연결)의 `GET /v1/engine-check`로 폴더 확인 결과를 보인다. 다르거나 확인하지 못했으면 앱에서 보낸 정지가 매매 서비스에 닿았다고 표시하지 않고 텔레그램 `/halt`를 안내한다. |

설치 앱의 주 프로세스에서는 시작할 때나 화면 요청을 받을 때도 위의 세 명령을 실행하지 않는다. API에 연결되면 폴더 확인도 새로 요청한다. 긴급 정지 응답을 받은 뒤에는 API가 답한 정지 결과와 폴더 확인 결과를 따로 보인다. Mac의 연결 설정에는 실제 계좌와 긴급 정지에 Ubuntu로 가는 SSH 연결이 필요하다고 적는다.

### 5.9 자동 투자 칸

계좌 화면에서 요약 칸 넷 바로 아래, 화면 너비 전체의 칸이다([AutoTradingPanel.vue](../../../src/desktop/renderer/AutoTradingPanel.vue)). 자료를 주는 쪽이 자동 투자의 함수 둘을 가질 때만 그린다([pickAutoTrading](../../../src/desktop/renderer/bridge.ts#pickAutoTrading)). 안전 상태 칸에는 한 줄 "자동 투자: 켜짐/꺼짐/모름 (아래 칸에서 바꾼다)"만 둔다.

- **긴급 정지와 나눔**: 긴급 정지는 맨 위 붙은 칸의 붉은 단추와 붉은 확인 칸이다. 자동 투자는 계좌 화면 안의 칸이고 테두리와 단추가 파란색·회색이며 붉은색을 쓰지 않는다. 제목은 "자동 투자"이고 그 아래에 "긴급 정지와 다르다. 끄면 다음 매매 회차부터 새 주문을 내지 않을 뿐이다."를 둔다.
- **상태**([autoTradingView](../../../src/desktop/renderer/autoTrading.ts#autoTradingView), [AutoTradingView](../../../src/desktop/renderer/autoTrading.ts#AutoTradingView)): 큰 글 "자동 투자: 켜짐", "자동 투자: 꺼짐", "자동 투자: 모름". 읽지 못했으면(응답 없음, 실패, 모양이 틀림) 켜짐이나 꺼짐으로 보이지 않고 "모름"과 실패 글을 보인다. 그 아래 바꾼 시각(한국 시각), 바꾼 곳(`app` 앱, `telegram` 텔레그램, `command` 명령줄, 모르는 값은 그대로), 까닭. 바꾼 기록이 없으면(`changed_at`이 `null`) "바꾼 기록 없음(처음부터 켜짐)". `problem`이 있으면 주황 줄 "자동 투자 파일을 읽지 못해 꺼짐으로 본다: <problem>". 켜짐인데 긴급 정지가 켜져 있으면 "긴급 정지가 켜져 있어 지금은 주문이 나가지 않는다."를 더한다.
- **끄기**(켜짐이거나 모름일 때 `자동 투자 끄기`): 누르면 바로 바꾸지 않고 확인 칸을 연다([OFF_CONFIRM](../../../src/desktop/renderer/autoTrading.ts#OFF_CONFIRM)): "자동 투자를 끌까요? 가진 주식은 그대로 두고, 다음 매매 회차부터 새 주문만 쉰다. 이미 낸 주문은 취소되지 않는다(증권사 앱에서 확인한다). 급하면 위의 긴급 정지를 쓴다." 까닭 입력(선택, 200자), `끈다`, `취소`.
- **켜기**(꺼짐일 때 `자동 투자 켜기`): 확인 칸을 연다([onConfirmLines](../../../src/desktop/renderer/autoTrading.ts#onConfirmLines)`(halted)`): "자동 투자를 켤까요? 다음 매매 회차부터 새 주문이 나간다." 긴급 정지가 켜져 있으면 "긴급 정지가 켜져 있어 켜도 주문이 나가지 않는다. 정지를 풀려면 텔레그램에서 /resume을 보낸다. 풀어도 그날 주문은 다시 나가지 않는다(다음 회차부터 나간다)."를, 긴급 정지 상태를 모르면 "긴급 정지가 켜져 있는지 모른다. 켜져 있으면 켜도 주문이 나가지 않는다."를 더한다. 까닭 입력, `켠다`, `취소`.
- **결과**([changeLine](../../../src/desktop/renderer/autoTrading.ts#changeLine)): `changed`면 "자동 투자를 껐다."·"자동 투자를 켰다."(이미 그 상태였으면 "이미 꺼져 있다."·"이미 켜져 있다."). `refused`면 code마다의 글([autoTradingMessage](../../../src/desktop/renderer/autoTrading.ts#autoTradingMessage)): `live_account` "실계좌에서는 앱이 자동 투자를 켜지 않는다. 상태는 그대로다.", `auto_trading_unwritable` "엔진이 자동 투자 파일을 쓰지 못했거나, 실계좌인지 보려고 읽은 주문 기록이 깨져 켜지 않았다. 상태는 그대로다.", `not_configured` "엔진에 자동 투자 설정(계좌 폴더)이 없다.", `bad_request` "요청이 틀렸다(까닭은 200자 이하).", `unauthorized`, `unreachable` 등 연결 실패의 글, 모르는 code는 "자동 투자를 바꾸지 못했다(<code>)." `unknown`이면 "답을 받지 못해 바뀌었는지 모른다. 다시 읽어 확인한다." 그 뒤 화면은 늘 상태를 다시 읽는다([afterUnknownLine](../../../src/desktop/renderer/autoTrading.ts#afterUnknownLine)). `unknown` 뒤 다시 읽은 상태가 바란 것이면 "다시 읽어 보니 꺼져(켜져) 있다.", 그대로면 [LATE_RECHECK](../../../src/desktop/renderer/autoTrading.ts#LATE_RECHECK) "엔진이 늦게 바꿀 수 있어 잠시 뒤 다시 읽는다."를 보이고 3초 뒤 한 번 더 읽는다. 끄기 뒤 다시 읽은 값이 켜짐이면 첫 읽기부터 "자동 투자가 아직 켜져 있다."를 주황색 경고로 보인다. 다시 읽어 꺼짐을 확인하면 그 경고를 내린다. 그 늦은 읽기를 기다리는 동안 끄기·켜기를 새로 눌렀거나 더 새 읽기(다시 읽기 단추, 30초마다의 읽기)가 화면을 고쳤으면, 늦은 답은 결과 글을 바꾸지 않는다(요청마다 차례 번호를 두고 늦은 답이 자기 차례인지 본다). 다시 읽지도 못했으면 상태를 "모름"으로 둔다. 결과 글은 자기가 말하는 상태를 함께 갖고([ResultLine](../../../src/desktop/renderer/autoTrading.ts#ResultLine)의 `claims`), 나중에 읽은 상태(30초마다의 읽기 등)가 그와 다르면 결과 글을 지운다.
- **낡은 엔진**: 이 경로가 없는 엔진(404, `not_found`나 `http_404`)이면 읽기와 바꾸기 모두 [OLD_ENGINE](../../../src/desktop/renderer/autoTrading.ts#OLD_ENGINE) "엔진이 낡아 자동 투자를 모른다. 엔진을 새 판으로 바꾼다."를 보이고, 상태는 "모름"이며 끄기·켜기 단추를 두지 않는다.
- 켜기·끄기 요청의 응답을 기다리는 동안에는 단추를 막는다. 상태를 읽는 동안이나 연결을 기다리는 동안에도 끄기를 시도할 수 있다. 계좌 자료를 새로 읽을 때(30초마다, 새로 고침, 긴급 정지 뒤) 자동 투자도 다시 읽는다. 다만 다른 메뉴로 옮겨 칸이 숨겨진 동안에는 읽지 않고, 다시 보일 때 읽는다(5.6). 늦게 온 옛 답은 버린다.
- 다른 메뉴로 옮길 때 요청 중이 아니면 열린 확인 칸과 까닭을 닫는다(키 화면처럼). 켜기 확인 칸은 꺼짐일 때만 보낼 수 있다. 다시 읽은 상태가 꺼짐이 아니면(켜짐, 모름) 켜기 확인 칸을 닫고, `켠다`를 눌러도 보내지 않는다.
- 실전 주문을 켜는 단추는 없다. 실계좌에서 켜기를 누르면 엔진이 거부하고 그 글을 보인다.

### 5.10 Docker 정리 화면

- 연결이 끊기면 정리 상태와 미리 보기를 비운다. 저장의 답을 받지 못하면 다시 읽어 현재 켜짐·꺼짐과 저장하려던 주기 또는 빌드 캐시의 실제 값을 보인다. 끊긴 사이에 요청을 다시 보내지 않는다.

메뉴의 `Docker 정리`([DockerCleanupPanel.vue](../../../src/desktop/renderer/DockerCleanupPanel.vue))다. 자료를 주는 쪽이 Docker 정리의 함수 넷을 가질 때만 있다([pickDockerCleanup](../../../src/desktop/renderer/bridge.ts#pickDockerCleanup)). 글과 셈은 [dockerCleanup.ts](../../../src/desktop/renderer/dockerCleanup.ts)에 있다. 칸은 위에서부터 상태, 설정, 미리 보기, 지금 정리하기다. 제목 아래에 [CLEANUP_NOTE](../../../src/desktop/renderer/dockerCleanup.ts#CLEANUP_NOTE) "RoboFramework가 만든 이미지 가운데 이름이 없고 어느 컨테이너도 쓰지 않는 것만 지운다. 쓰는 이미지(멈춘 컨테이너 포함), 이름이 붙은 이미지, 다른 프로젝트의 이미지는 지우지 않는다. 빌드 캐시는 따로 켰을 때만 지운다."를 둔다.

**크기 쓰기**([formatBytes](../../../src/desktop/renderer/dockerCleanup.ts#formatBytes)): 바이트 수를 docker처럼 1000 단위로 `6.2GB`, `350MB`, `12kB`, `512B`로 쓴다. 수가 아니거나 음수면 `—`. 빌드 캐시의 `total`·`reclaimable`·`reclaimed`가 글이면(docker의 표기) 그대로 쓴다.

**(1) 상태**([cleanupView](../../../src/desktop/renderer/dockerCleanup.ts#cleanupView), [CleanupView](../../../src/desktop/renderer/dockerCleanup.ts#CleanupView)):

- 큰 글 "Docker 정리: 켜짐", "Docker 정리: 꺼짐", "Docker 정리: 설정이 깨짐", "Docker 정리: 모름". 읽지 못했으면(엔진이 꺼짐, 시간 초과, 모양이 틀림) "모름"과 실패 글([cleanupMessage](../../../src/desktop/renderer/dockerCleanup.ts#cleanupMessage))이고 다른 칸의 단추를 막는다.
- 주기([scheduleLabel](../../../src/desktop/renderer/dockerCleanup.ts#scheduleLabel)): `daily`면 "매일 03:00", `weekly`면 "매주 일요일 04:30"(요일 `mon`~`sun`을 월요일~일요일로, [WEEKDAYS](../../../src/desktop/renderer/dockerCleanup.ts#WEEKDAYS)). 모르는 주기나 요일은 그대로 쓴다. 꺼져 있으면 "(꺼져 있어 돌지 않음)"을 붙인다.
- 예약: 켜짐인데 예약(`schedule.installed`)이 없으면 주황 "켜져 있는데 예약이 걸려 있지 않다. 설정을 다시 저장하면 다시 건다.", 꺼짐인데 예약이 남았으면 "꺼져 있는데 예약 파일이 남아 있다. 남은 예약이 돌아도 정리가 꺼져 있어 아무것도 지우지 않는다. 다시 끄면 치운다."
- 빌드 캐시: 꺼짐이면 "빌드 캐시: 지우지 않음", 켜짐이면 주황 "빌드 캐시: <N>일보다 오래된 것을 지움(다른 프로젝트의 빌드 캐시도 지워진다)".
- 마지막 정리([lastLines](../../../src/desktop/renderer/dockerCleanup.ts#lastLines)): `last`가 `null`이면 "정리한 적이 없다." 있으면 "마지막 정리: <한국 시각> · <결과>". 결과는 도구의 `status` 넷([Deploy.md 16.4](Deploy.md#164-정리한-기록))마다 다르다: `done`(실패 없음)이면 "끝남 · 이미지 <N>개, <크기>를 되찾음"(지운 이미지가 없으면 "끝남 · 지울 이미지가 없었다"), `partial`(일부 실패)이면 주황 "일부 실패 · <이미지 줄>", `failed`(docker가 없거나 목록을 받지 못함)면 주황 "실패(지우지 못했다)", `disabled`(꺼져 있어 하지 않음)면 "꺼져 있어 정리하지 않았다." 엔진이 기록 파일을 읽지 못한 `unreadable`이면 "정리 기록을 읽지 못했다(<error>)", 그 밖의 값은 "결과: <status>"와 이미지 줄. 빌드 캐시를 지웠으면(`build_cache.reclaimed`가 `null`이 아님) "빌드 캐시 <크기>를 되찾음". `failures`가 비어 있지 않으면 주황 "실패 <N>건:"과 그 아래 한 줄씩([failureText](../../../src/desktop/renderer/dockerCleanup.ts#failureText)): 도구의 항목은 `{"what": "image <ID>"|"build cache"|"docker"|"lock", "detail": <글>}`뿐이고([Deploy.md 16.4](Deploy.md#164-정리한-기록)) "<what>: <detail>"로 쓴다. 모양이 다르면 글은 그대로, 그 밖은 JSON을 200자로 자른 것이다. 실패 줄과 일부 실패·실패의 결과 줄은 앱 전체의 작은 회색 글이 아니라 주황 글이다. `build_cache.reclaimed`는 `"12.3GB"` 같은 docker의 글이다. 단, 예약된 정리와 앱의 정리가 겹쳐 한쪽이 하지 않고 끝난 기록(`status: "failed"`이고 `failures`가 모두 `what: "lock"`)은 고장이 아니므로 주황 글 없이 "마지막 정리: <시각> · 다른 정리가 돌고 있어 이번에는 하지 않았다."로 보인다.
- 앱에서 시작한 정리가 기록 없이 끝났으면(`last_request`) 주황 "앱에서 시작한 정리가 기록을 남기지 못하고 끝났다(<시각>): <엔진의 글>".
- 도는 중(`running`)이면 "지금 정리하는 중(<시각>에 시작). 30분까지 걸릴 수 있다." 화면은 도는 동안 3초마다 상태를 다시 읽는다(`pollMs`).
- 설정이 깨졌으면 주황 "설정 파일이 깨져 정리가 돌지 않는다: <settings_error>"와 "끄기는 할 수 있다. 아래의 다섯 칸을 모두 정해 새로 쓰면 꺼진 채로 고쳐진다."
- 설정 파일과 기록 파일의 경로를 작게 보인다.
- `다시 읽기` 단추.

**(2) 설정.**

- 켜고 끄기: 꺼짐이면 `정리 켜기`, 켜짐이면 `정리 끄기`. 누르면 확인 칸을 연다. 켜기 확인([ON_CONFIRM](../../../src/desktop/renderer/dockerCleanup.ts#ON_CONFIRM)): "Docker 정리를 켤까요? 정한 주기마다 쓰지 않는 RoboFramework 이미지를 지운다. 쓰는 이미지와 다른 프로젝트의 이미지는 지우지 않는다." 빌드 캐시가 켜져 있으면 "빌드 캐시도 지운다(다른 프로젝트의 것도)."를 더한다. 끄기 확인([OFF_CONFIRM](../../../src/desktop/renderer/dockerCleanup.ts#OFF_CONFIRM)): "Docker 정리를 끌까요? 예약을 지우고 더 지우지 않는다. 이미 지운 것은 돌아오지 않는다." 보내는 본문은 `{"enabled": true}`나 `{"enabled": false}`뿐이다.
- 주기와 시각: 주기(`매일`·`매주`), 요일(`매주`일 때만, 월~일), 시각(`HH:MM`, 입력 칸), 빌드 캐시의 날수(1 이상의 정수). `저장`은 바뀐 칸만 보낸다(`schedule`, `weekday`, `time`, `build_cache.older_than_days`). 바뀐 것이 없으면 누를 수 없다. 시각이 `HH:MM`(00:00~23:59, ASCII 숫자)이 아니거나 날수가 1~3650의 정수가 아니면 보내지 않고 그 자리에 까닭을 보인다. 켜져 있으면 저장하면 엔진이 새 주기로 예약을 다시 건다.
- **빌드 캐시**: 꺼짐이 기본이다. `빌드 캐시도 지우기`를 누르면 따로 확인 칸을 연다([CACHE_CONFIRM](../../../src/desktop/renderer/dockerCleanup.ts#CACHE_CONFIRM)): "빌드 캐시도 지울까요? 빌드 캐시는 컴퓨터 전체가 함께 쓰는 것이라 다른 프로젝트의 빌드 캐시도 <N>일보다 오래되면 지워진다. 지운 뒤 처음 빌드는 오래 걸린다." 확인해야 `{"build_cache": {"enabled": true}}`를 보낸다. 켜져 있으면 `빌드 캐시 지우지 않기`가 확인 없이 `{"build_cache": {"enabled": false}}`를 보낸다.
- 설정이 깨졌을 때: 켜기·저장·빌드 캐시 단추 대신 `정리 끄기`(`{"enabled": false}`, 엔진이 예약만 지움)와 `이 설정으로 새로 쓰기(꺼진 채)`를 둔다. 새로 쓰기는 다섯 키를 모두 보낸다(`enabled: false`, 기본 매주 일요일 04:30, 빌드 캐시 꺼짐 14일에서 사람이 고친 값). 확인 칸 "깨진 설정 파일을 이 값으로 새로 쓴다. 정리는 꺼진 채다. 켜려면 그 뒤에 켠다."를 거친다.
- 요청 중에는 모든 단추를 막고 "바꾸는 중(엔진이 예약을 거는 데 몇 분 걸릴 수 있다)"을 보인다. 요청의 제한 시간은 6분 40초다(4.11).
- **결과**([changeLines](../../../src/desktop/renderer/dockerCleanup.ts#changeLines)`(change, before)`): `before`는 보내기 전의 켜짐(참·거짓·모름).
  - `changed`: "바꿨다. Docker 정리: 켜짐/꺼짐."(새 상태의 `settings.enabled`).
  - `refused`이고 `state`가 있음: 글(`message`)과 `outcome`의 이름이 아니라 `state.enabled`로 지금 상태를 쓴다. 참이면 "바꾸지 못했다(<까닭>). Docker 정리는 지금 켜져 있다.", 거짓이면 "…지금 꺼져 있다.", `null`이면 "…켜져 있는지 확인하지 못했다. 다시 읽어 확인한다." **보내기 전에 켜져 있었는데 `state.enabled`가 거짓이면** 붉은 띠([TURNED_OFF_ALERT](../../../src/desktop/renderer/dockerCleanup.ts#TURNED_OFF_ALERT)) "켜져 있던 Docker 정리가 꺼졌다. 설정을 바꾸다 실패해 엔진이 정리를 껐다. 정리를 다시 켜려면 설정을 확인하고 다시 켠다."를 결과 맨 위에 둔다(`outcome`이 `turned_off`가 아니어도 같다). `state.schedule_installed`가 참이고 `state.enabled`가 참이 아니면(켜져 있으면 예약이 남은 것이 정상이다) "예약 파일이 남아 있다. 정리가 꺼져 있으면 남은 예약이 돌아도 지우지 않는다. 다시 끄면 치운다."를 더한다.
  - `refused`이고 `state`가 없음: code마다의 글(아래)과 "상태는 그대로다." 단, `internal`이면 "바꾸지 못했다(엔진 안에서 오류가 났다). 엔진 안에서 오류가 나 지금 상태를 모른다. 상태를 다시 읽는다."이고 다시 읽은 뒤 `unknown`처럼 글을 더한다.
  - `unknown`: "답을 받지 못해 바뀌었는지 모른다. 상태를 다시 읽는다." 다시 읽은 뒤 "다시 읽어 보니 Docker 정리는 켜져(꺼져) 있다."를 더한다. 보내기 전에 켜져 있었는데 다시 읽은 상태가 꺼짐이고 끄기를 보낸 것이 아니면 같은 붉은 띠를 둔다. 다시 읽지 못했으면 "다시 읽지 못해 지금 상태를 모른다."
  - 무엇이든 그 뒤 상태를 다시 읽는다.
- code의 글([cleanupMessage](../../../src/desktop/renderer/dockerCleanup.ts#cleanupMessage)): `bad_request` "값이 틀렸다(엔진의 글: <message>).", `cleanup_busy` "정리나 설정 바꾸기가 이미 도는 중이다. 끝난 뒤 다시 한다.", `cleanup_disabled` "정리가 꺼져 있어 지금 정리할 수 없다. 먼저 켠다.", `cleanup_settings_broken` "설정 파일이 깨져 있다. 끄거나 다섯 칸을 모두 정해 새로 쓴다.", `cleanup_settings_unwritable` "설정 파일을 쓰지 못했다.", `cleanup_failed` "정리 도구가 답 없이 끝났다.", `schedule_failed` "예약을 걸거나 지우지 못했다.", `docker_unavailable` "Docker가 없거나 멈춰 있다. Docker를 켠 뒤 다시 한다.", `cleanup_timeout` "정리 도구가 120초 안에 끝나지 않았다.", 연결 실패의 글(`unreachable` "엔진에 닿지 못했다. 엔진 API가 켜져 있는지 본다." 등), `not_found`·`http_404` "엔진이 낡아 Docker 정리를 모른다. 엔진을 새 판으로 바꾼다.", 모르는 code "Docker 정리를 하지 못했다(<code>)."

**(3) 미리 보기**([previewLines](../../../src/desktop/renderer/dockerCleanup.ts#previewLines)). 오래 걸릴 수 있어(엔진이 도구를 최대 120초 기다림) 열 때 읽지 않고 `미리 보기` 단추로 읽는다. 읽는 동안 "지울 것을 세는 중(최대 2분)". 결과:

- "지금 정리하면 이미지 <N>개, 어림 <크기>를 지운다(층을 함께 쓰는 이미지는 실제보다 크게 셀 수 있다)." 지울 것이 없으면 "지금 정리하면 지울 이미지가 없다."
- 쓰는 중이라 뺀 수가 있으면 "쓰는 중이라 지우지 않는 이미지 <M>개."
- 늘 "쓰는 이미지와 다른 프로젝트의 이미지는 지우지 않는다."
- 빌드 캐시: 켜져 있으면 주황 "빌드 캐시: <N>일보다 오래된 것을 지운다. 다른 프로젝트의 빌드 캐시도 지워진다. 전체 <total>, 되찾을 수 있는 크기 <reclaimable>(날수로 가리기 전)." 꺼져 있으면 "빌드 캐시는 지우지 않는다(지금 전체 <total>)."
- 미리 보기의 `enabled`가 거짓이면 "정리가 꺼져 있어 지금은 아무것도 지우지 않는다."를 앞에 둔다.
- 실패: `docker_unavailable`이면 "Docker가 없거나 멈춰 있다. Docker를 켠 뒤 다시 한다."와 엔진의 글, 그 밖은 code의 글.

**(4) 지금 정리하기.** `지금 정리하기` 단추. 누를 수 없을 때는 파란색을 빼고 `저장`처럼 흐리게 보인다(꺼짐, 도는 중, 깨짐, 요청 중. 상태를 모르면 이 칸 자체를 그리지 않는다). 누를 수 없는 때와 그 자리의 까닭([runBlocked](../../../src/desktop/renderer/dockerCleanup.ts#runBlocked)): 상태를 모름 "상태를 읽지 못해 정리할 수 없다.", 설정이 깨짐 "설정 파일이 깨져 정리할 수 없다.", 꺼짐 "정리가 꺼져 있어 지금 정리할 수 없다. 먼저 켠다.", 도는 중 "이미 정리하는 중이다.", 요청 중. 누르면 확인 칸([RUN_CONFIRM](../../../src/desktop/renderer/dockerCleanup.ts#RUN_CONFIRM)): "지금 정리할까요? 쓰지 않는 RoboFramework 이미지를 지운다(미리 보기로 먼저 볼 수 있다). 쓰는 이미지와 다른 프로젝트의 이미지는 지우지 않는다. 30분까지 걸릴 수 있고, 지운 것은 돌아오지 않는다." 빌드 캐시가 켜져 있으면 "빌드 캐시도 <N>일보다 오래된 것을 지운다(다른 프로젝트의 것도)."를 더한다. `정리한다`, `취소`.

- `started`면 "정리를 시작했다(<시각>)." 그 뒤 상태를 다시 읽고, `running`인 동안 3초마다 읽는다. 도는 동안 읽기가 한 번 실패해도 다시 읽기를 멈추지 않는다. 끝나면(`running`이 거짓이 되면) 상태 칸의 마지막 정리가 새 기록이 되고, 결과 줄을 새 기록에 따라 바꾼다([finishedLine](../../../src/desktop/renderer/dockerCleanup.ts#finishedLine)): `done` "정리가 끝났다. 위의 마지막 정리를 본다.", `partial` "정리가 일부 실패로 끝났다. 위의 실패 줄을 본다.", `failed` "정리가 실패로 끝났다. 위의 실패 줄을 본다.", 겹침(`lock`) "다른 정리가 돌고 있어 이번에는 하지 않고 끝났다.", `disabled` "정리가 꺼져 있어 하지 않고 끝났다.", 새 `last_request`가 생겼으면 "정리가 기록을 남기지 못하고 끝났다. 위의 글을 본다."
- 끝났다고 말하는 것은 도는 것(`running`)을 보았거나 시작 앞과 다른 새 기록(`last.at`이나 `last_request.at`)을 보았을 때뿐이다. 시작의 답을 잃었는데(`unknown`) 둘 다 보지 못했으면 "정리가 시작된 흔적이 없다. 상태를 다시 읽거나 다시 정리한다."다.
- `refused`면 code의 글(`cleanup_busy`면 "이미 정리하는 중이다."). `unknown`이면 "답을 받지 못해 정리가 시작됐는지 모른다. 상태를 다시 읽는다." 무엇이든 상태를 다시 읽는다.
- 화면을 떠나면 다시 읽기를 멈춘다. 돌아오면 다시 읽는다.

**상태마다의 모습.**

| 상태 | 모습 |
| --- | --- |
| 읽는 중 | "Docker 정리 상태를 읽는 중" |
| 켜짐 | 파란 테두리, "Docker 정리: 켜짐", 주기, 마지막 정리, 단추 모두 |
| 꺼짐 | 회색 테두리, "Docker 정리: 꺼짐", 지금 정리하기는 막히고 까닭 |
| 정리한 적 없음 | "정리한 적이 없다." |
| 설정이 깨짐 | 주황 테두리, "Docker 정리: 설정이 깨짐"과 까닭, 끄기와 새로 쓰기만 |
| 정리 중 | "지금 정리하는 중(…)", 지금 정리하기는 막힘, 3초마다 다시 읽음 |
| Docker가 없거나 멈춤 | 미리 보기 자리에 "Docker가 없거나 멈춰 있다. …"(상태 읽기는 파일만 읽어 그대로 보인다) |
| 엔진이 꺼짐 | "Docker 정리: 모름"과 "엔진에 닿지 못했다. …", 단추는 `다시 읽기`만 |
| 켜져 있던 정리가 꺼짐 | 결과 맨 위의 붉은 띠 |
| 확인하지 못함(`state.enabled: null`) | "켜져 있는지 확인하지 못했다. 다시 읽어 확인한다."와 다시 읽은 상태 |

- 이 화면에도 위의 붙은 칸의 계좌 띠와 긴급 정지는 그대로 있다(5.6). Docker 정리는 매매와 상관이 없고, 정리는 쓰는 중인 매매 컨테이너의 이미지를 지우지 않는다.

### 5.11 전략 카드 화면

메뉴의 `전략 카드`([AgentsPanel.vue](../../../src/desktop/renderer/AgentsPanel.vue))다. 자료를 주는 쪽이 에이전트의 함수 여섯을 가질 때만 있다([pickAgents](../../../src/desktop/renderer/bridge.ts#pickAgents)). 글과 셈은 [agents.ts](../../../src/desktop/renderer/agents.ts)에 있다. 사용자는 개발자가 아니다. 쉬운 우리말로 쓰고, 카드 ID, 상태의 영어 이름, 실행기 이름, 파일 자리 같은 것은 "자세히 보기"(접힌 칸)에만 둔다. 칸은 위에 에이전트의 상태, 그 아래 왼쪽에 카드 목록, 오른쪽에 고른 카드의 일지다. 제목 아래에 [AGENTS_NOTE](../../../src/desktop/renderer/agents.ts#AGENTS_NOTE) "에이전트는 늘 스스로 전략을 모으고 시험한다. 여기서 언제든 무엇을 했는지 보고, 마음에 들지 않는 카드를 거절하거나 에이전트를 멈출 수 있다."를 둔다.

**(1) 에이전트의 상태**([statusView](../../../src/desktop/renderer/agents.ts#statusView)):

- 큰 글 "에이전트: 도는 중", "에이전트: 멈춤", "에이전트: 모름"(읽지 못함, 까닭은 [failureText](../../../src/desktop/renderer/agents.ts#failureText)).
- 실행기마다 마지막 실행 한 줄: 이름([RUNNER_LABELS](../../../src/desktop/renderer/agents.ts#RUNNER_LABELS): 모으기는 "전략 모으기", 바꾸기는 "식으로 바꾸기", `model`은 "모델 제안", `trade`는 "운용 제안", `execute`는 "제안 시험", 모르는 이름은 "다른 일(<이름>)". 엔진의 실행기 다섯([AGENT_NAMES](EngineAgents.md))을 모두 안다), 시작한 때(한국 시각), 끝났는지("끝남", "도는 중이거나 멈춤")와 끝난 까닭의 짧은 이름(`idle` 할 일이 없어 쉼, `limit` 한 번의 양을 채움, `stopped` 멈춤으로 그만둠, `budget` AI 쓰기 한도로 그만둠(한도의 종류 `limit`이 있으면 `money` 돈의 한도로, `day` 하루 횟수의 한도로, `minute` 분당 횟수의 한도로 그만둠), `ledger` 비용 기록 오류로 그만둠, `llm` AI의 답을 받지 못해 그만둠, `sandbox` 격리 도구 오류로 그만둠, `backlog` 밀려서 쉼, `error` 오류로 그만둠, 모르는 까닭은 "알 수 없는 까닭"). 실행이 없으면 "아직 돈 적 없음". 실행 기록을 읽지 못했으면(`broken`) 그 줄은 "<이름>: 마지막 실행의 기록을 읽지 못했다(파일이 깨졌을 수 있다)."이고 붉게 드러낸다. 오류로 그만둔 실행(`ledger`, `llm`, `sandbox`, `error`)의 까닭 줄도 붉게 드러낸다.
- 멈춘 까닭과 다시 돌리는 방법(M5-T7, [stopNotes](../../../src/desktop/renderer/agents.ts#stopNotes)): 쉬운 말로 한 줄씩 쓴다. 정상으로 끝난 실행(할 일이 없음 `idle`, 한 번의 양을 채움 `limit`)과 도는 중인 실행에는 쓰지 않는다.
  - 모두 멈춤(`stopped`가 참): "누군가 모두 멈춤을 눌렀다(이 앱, 명령줄, 텔레그램 가운데 하나). 아래 '다시 돌리기'를 누르면 다음 차례부터 다시 돈다."
  - 실행기의 마지막 실행이 끝난 까닭(`last_runs.<실행기>.reason`)마다 "<이름>: <까닭>. <다시 도는 방법>":
    - `stopped`: "모두 멈춤 때문에 멈췄다." 지금 멈춤이 풀렸으면 "다음 차례에 하던 것을 이어서 한다."
    - `budget`: 돈, 부르는 횟수, 하루, 한 달, 무료 몫이 모두 `budget`으로 오므로 단정하지 않는다(M5-T3 고칠 점 둘째 (2)·(3)). 엔진이 실행 기록에 한도의 종류 `limit`([LIMIT_REASONS](../../../src/desktop/renderer/agents.ts#LIMIT_REASONS), [endOf](../../../src/desktop/renderer/agents.ts#endOf), [Connectors.md 4.8.1의 한도의 까닭](Connectors.md#481-무료의-다시-부르기와-모델-넘기기))을 실으면 그대로 고른다:
      - `limit`이 없거나 모름: "정해 둔 AI 쓰기 한도(돈, 부르는 횟수, 무료 몫 가운데 하나)에 닿아 멈췄다. 한도가 다시 차면 다음 차례에 저절로 다시 돈다."
      - `money`: "AI에 쓸 수 있는 돈의 한도에 닿아 멈췄다. 하루 한도면 한국 시각 자정이, 한 달 한도면 다음 달이 되어야 다음 차례에 다시 돈다."
      - `day`: "오늘 AI를 부를 수 있는 횟수(무료 몫 포함)를 다 써서 멈췄다. 날이 바뀌면 다음 차례에 저절로 다시 돈다."
      - `minute`: "무료 AI의 분당 횟수가 차서 멈췄다. 잠시 뒤 다음 차례에 저절로 다시 돈다."
    - `ledger`: "쓴 돈의 기록을 읽지 못해 멈췄다. 기록 파일을 고쳐야 다시 돈다."
    - `llm`: "AI의 답을 잇달아 받지 못해 멈췄다(연결 실패나 붐빔). 다음 차례에 저절로 다시 해 본다." 실행 기록에 `limit`이 있으면 한도 때문이므로 `budget`과 같이 쓰고 붉게 드러내지 않는다(무료 몫이 찬 것을 연결 실패로 말하지 않는다).
    - `sandbox`: "시험을 돌릴 격리된 자리를 쓸 수 없어 멈췄다. 격리 도구(Docker)가 돌아가야 다시 돈다."
    - `backlog`: 모으기면 "다음 단계가 밀려 쉬는 중이다(식으로 바꾸기를 기다리는 카드 N개). M개 아래로 줄면 저절로 다시 돈다."(`cards.waiting`, `cards.resume_at`. 없으면 수를 빼고 "기다리는 카드가 줄면"), 그 밖이면 "다음 단계가 밀려 쉬는 중이다. 기다리는 일이 줄면 저절로 다시 돈다."
    - `error`: "뜻밖의 오류로 멈췄다. 다음 차례에 다시 해 본다. 되풀이되면 엔진의 기록을 본다."
    - 모르는 까닭: "알 수 없는 까닭으로 멈췄다. 다음 차례에 다시 해 본다." 원래 까닭은 자세히 보기에 있다.
- 쓴 돈: "오늘 쓴 돈: 1,234원 · 이번 달: 5,678원". 비용 칸이 없거나 `null`이면 "쓴 돈: 아직 볼 수 없음"이다(엔진이 더하는 중). 엔진이 비용 기록을 열지 못해 `{"error": …}`를 주면 주황 "쓴 돈의 기록을 읽지 못했다."다.
- 카드: "기다리는 카드 N개(코드가 필요한 것 M개)", 읽을 수 없는 카드가 있으면 주황 "읽을 수 없는 카드 파일 N개".
- **에이전트가 한 일**([activityView](../../../src/desktop/renderer/agents.ts#activityView)가 [ActivityView](../../../src/desktop/renderer/agents.ts#ActivityView)를 낸다. 실행마다는 [ActivityRun](../../../src/desktop/renderer/agents.ts#ActivityRun), 그만둔 일은 [GivenUpLine](../../../src/desktop/renderer/agents.ts#GivenUpLine), 걸린 시간은 [durationText](../../../src/desktop/renderer/agents.ts#durationText). M5-T2, S69): 상태 칸 아래의 접힌 칸 "에이전트가 한 일 보기"다. 엔진이 이미 주는 값(2.26의 `spent`, `week`, `last_runs`의 `counts`·`seconds`·`calls`·`spent`, `given_up`, `revived_broken`)만 보인다. 문제가 있을 때(그만둔 일이 있음, 살린 기록이 깨짐, 아래 운용 시도와 창에 사람이 볼 것이 있음)만 칸을 처음부터 펴고 제목을 붉게 "에이전트가 한 일 보기 — 사람이 볼 것이 있다"로 바꾼다. 그 밖에는 접혀 있어 화면이 길어지지 않는다.
  - **쓴 돈**: "오늘 1,234.5원 · 이번 달 18,200원"과 "무료 호출을 유료로 셈하면 오늘 860원 어치"(`free_shadow_today_krw`, 실제로 나간 돈이 아니라는 말을 붙인다. 모르면 "무료 호출을 유료로 셈한 값: 모름"). 칸이 없거나 숫자 글이 아니면 그 값은 "모름"이다. 0으로 쓰지 않는다. 비용 기록을 열지 못했으면(`error`) "쓴 돈의 기록을 읽지 못해 모른다."다. 돈은 위의 계좌 화면과 같은 원 표기([formatWon](../../../src/desktop/renderer/dashboard.ts#formatWon), 소수 둘째 자리까지)다.
  - **이번 주에 쓴 몫**(월~일, 한국 시각): "새 후보 12개 / 한 주 30개", "시험 실행 5번 / 35번", "운용 시도 1번 / 15번", 출처마다 "arXiv 논문 4개 / 출처마다 10개". 상한에 닿았으면 그 줄 끝에 "(다 씀, 다음 주까지 쉰다)". `week`가 없거나 값이 수가 아니면 "이번 주에 쓴 몫: 모름"이나 그 줄의 "모름"이다.
  - **실행마다**(실행기의 쉬운 이름 차례대로, 마지막 실행. 이름 아래 한 줄에 " · "로 잇는다): "처리 7개(끝남 5, 실패 1, 건너뜀 1)", "걸린 시간 3분 20초", "부른 횟수: 무료 12번, 유료 3번", "이 실행이 끝난 때 오늘 쓴 돈 310원". 처리 상태의 이름은 `done` 끝남, `failed` 실패, `skipped` 건너뜀, `given_up` 그만둠이고 모르는 이름은 "그 밖 N"으로 합친다. 실행이 없으면 "아직 돈 적 없음", 아직 끝나지 않았으면 "도는 중이거나 멈춤 — 처리 수는 끝난 뒤에 보인다", 옛 실행이라 칸이 없으면 그 값은 "모름"이다(옛 실행의 `calls`는 `null`). 기록이 깨진 실행은 "기록을 읽지 못했다".
  - **그만둔 일**(`given_up`): 같은 할 일이 세 번 실패하면 엔진이 다시 고르지 않는다(EngineAgents.md 2.5). 줄마다 "<실행기>: 할 일 하나를 N번 실패해 그만뒀다. 같은 실패에 돈을 더 쓰지 않으려고 다시 고르지 않는다. 까닭을 고친 뒤 명령줄에서 살린다."와 명령 `python -m roboframework.agents revive <실행기> '<할 일 ID>'`(할 일 ID는 작은따옴표로 감싸 이 명령 안에만 둔다). 실행기 이름이나 할 일 ID에 `[A-Za-z0-9._:-]`가 아닌 글자가 있으면 명령을 보이지 않고 끝 문장을 "할 일의 이름에 쓸 수 없는 글자가 있어 살리는 명령을 보이지 않는다. 명령줄에서 확인한다."로 바꾼다(복사한 명령이 셸에서 다른 일을 하지 않게). 붉게 드러낸다. 한 실행기의 칸이 객체가 아니면 "<실행기>: 그만둔 일 모름"을 주황으로 보인다(문제 없음으로 보이지 않는다). 하나도 없고 깨진 칸도 없으면 "그만둔 일 없음", 칸이 없으면(옛 엔진) "그만둔 일: 모름"이다.
  - **살린 기록이 깨짐**(`revived_broken`): "<실행기>: 살린 기록(revived.jsonl)을 읽지 못했다. 그만둔 일을 다시 고를지 알 수 없다." 붉게 드러낸다. `revived_broken`이 없거나 배열이 아니면 "살린 기록을 읽었는지 모름" 한 줄을 주황으로 보인다.
  - **운용 시도와 강화학습**([tradeView](../../../src/desktop/renderer/agents.ts#tradeView)가 [TradeView](../../../src/desktop/renderer/agents.ts#TradeView)를 낸다. 엔진의 `trade`, [EngineAgents.md 18.12](EngineAgents.md#1812-사용자가-보는-운용-에이전트의-상태)): 칸이 없는 옛 엔진이면 제목까지 보이지 않는다("모름"이 아니다). 운용 시도는 주식을 얼마씩 나눠 담을지의 방법을 하나 시험하는 것이다.
    - 켜짐: "운용 에이전트: 켜져 있다" / "운용 에이전트: 꺼져 있다. 운용 시도를 새로 내지 않고, 낸 제안도 돌리지 않는다."
    - 제안의 수: "운용 시도 제안 9개: 차례를 기다림 2, 돌리는 중 1, 끝남 3, 돌리지 않고 닫음 2, 실패 1". 0인 상태는 빼고, 하나도 없으면 "운용 시도 제안: 아직 없음". 돌리는 중 가운데 멈춘 것은 "돌리던 것 가운데 1개는 잠시 멈췄다. 다음 계산 시간에 이어서 한다."(`paused`), 멈춘 횟수는 "돌리다가 잠시 멈춘 횟수: 모두 4번"(`pauses`).
    - 닫은 까닭: 상태마다 한 줄 "돌리지 않고 닫은 까닭: 강화학습이 아직 닫혀 있음 1개, 시간이 너무 오래 걸림 1개". 까닭의 쉬운 이름은 [TRADE_END_REASONS](../../../src/desktop/renderer/agents.ts#TRADE_END_REASONS)(`before_training`, `too_long`, `not_a_setting`, `not_allocation`, `trade_agent_off`, `rejected_by_human`, `too_many_pauses`, `backlog`)이고 모르는 까닭은 "그 밖"으로 합친다.
    - 사람이 볼 것(붉게, 칸을 펴 둠): `left_for_person`이 있으면 "돌리다 만 운용 시도 N개는 끝났는지 알 수 없어 다시 돌리지 않는다. 실험 기록을 사람이 확인한다.", `broken`이 있으면 "처리 기록이 깨진 운용 시도 제안이 N개 있다. 돌리지 않고 둔다. 사람이 확인한다."
    - 강화학습: 열렸으면 "강화학습(AI가 연습하며 배우는 운용): 지금 시작할 수 있다", 닫혔으면 "강화학습(AI가 연습하며 배우는 운용): 닫혀 있다. <까닭>". 까닭은 [TRAINING_REASON_TEXTS](../../../src/desktop/renderer/agents.ts#TRAINING_REASON_TEXTS): `trade_agent_off` 운용 에이전트가 꺼져 있다, `gate_missing` 앞 단계를 통과했다는 확인 기록이 아직 없다, `gate_broken` 확인 기록 파일이 깨져 읽지 못했다(사람이 볼 것), `layers_not_passed` 예측 모델과 매매 전략이 모두 시험을 통과해야 열린다, `table_ids_not_ready` 처음에 돌릴 시험 목록이 아직 준비되지 않았다, `resting` 정해 둔 시험을 마치고 다음 분기까지 쉰다, 모르는 까닭은 "까닭을 알 수 없다."
    - 앞 단계: "예측 모델(1층): 통과 · 매매 전략(2층): 아직 통과하지 못함". 엔진이 모르면(`unknown`) "확인하지 못함"이다. 시험의 수치는 엔진이 주지 않고 화면도 말하지 않는다.
  - **시험 계산을 시작하지 못한 날**([closedView](../../../src/desktop/renderer/agents.ts#closedView)가 [ClosedView](../../../src/desktop/renderer/agents.ts#ClosedView)를 낸다. 엔진의 `closed`, 지난 7일): 칸이 없는 옛 엔진이면 보이지 않는다. 하나도 없으면 "지난 7일 동안 없음". 까닭마다 "<까닭>: 2일(마지막 1월 12일 23:30)": `homework_lock_missing` "컴퓨터의 다른 큰 계산(숙제)과 겹치지 않게 하는 잠금 파일이 없음"과 `homework_lock_unusable` "…잠금 파일을 열 수 없음"은 사람이 고쳐야 열리므로 붉게 드러내고 칸을 편다. `homework_wanted` "사람이 맡긴 큰 계산(숙제)에 자리를 내줌"은 보통의 일이다. `other`와 모르는 까닭은 "그 밖의 까닭" 한 줄로 합친다. 둘 이상을 합치면 같은 날이 겹칠 수 있어 가장 큰 날 수로 "적어도 2일"이라 쓰고, 마지막은 가장 늦은 때다. 기록이 깨졌으면(`broken`) 붉게 "시험 계산을 시작하지 못한 날의 기록을 읽지 못했다."
  - `trade`나 `closed`의 칸이 있는데 그 안의 값이 빠지거나 모양이 틀리면 그 값만 "모름"이고 칸을 편다. 0으로 쓰지 않는다. `paused`, `pauses`, `left_for_person`("돌리던 것 가운데 잠시 멈춘 것: 모름", "돌리다가 잠시 멈춘 횟수: 모름", "사람이 확인할 돌리다 만 운용 시도: 모름")과 두 층의 칸도 같다. 층의 `unknown`은 엔진이 준 값이라 "확인하지 못함"이고 칸을 펴지 않는다. `total`이 0이어도 나머지 칸을 보며, 0이 아니거나 틀린 것이 있으면 그대로 보인다.
  - 칸이 있는데 모양이 깨졌으면(`given_up`이나 그 실행기의 칸이 객체가 아님, `revived_broken`이 배열이 아님) 사람이 볼 것으로 보아 펴 둔다. 칸이 아예 없는 옛 엔진은 모름만 쓰고 펴지 않는다.
  - 최종 시험 구간(홀드아웃)의 결과는 화면에 보이지 않는다는 5.7의 약속을 지킨다: 이 칸은 수, 시간, 돈만 보이고 실험의 결과(수익률 등)는 보이지 않는다. 엔진의 상태 답에도 그런 값이 없다.
- 단추: 도는 중이면 **"모두 멈춤"**(한 번에 보낸다. 멈춤은 언제든 안전한 쪽이다), 멈춤이면 **"다시 돌리기"**(한 번 더 묻는다: [RESUME_CONFIRM](../../../src/desktop/renderer/agents.ts#RESUME_CONFIRM) "에이전트가 다시 스스로 전략을 모으고 시험하며, 정해 둔 한도 안에서 돈을 쓴다. 다시 돌릴까요?"). 상태를 모르면 "모두 멈춤"만 보인다(멈춤은 두 번 보내도 된다). 이미 돌던 일은 끊지 않고 다음 일 앞에서 멈춘다는 것을 결과 줄에 적는다: "멈췄다. 하던 일 하나는 마저 끝내고, 그 뒤로는 새 일을 시작하지 않는다."
- 결과 줄([changeText](../../../src/desktop/renderer/agents.ts#changeText)): 결과 줄에는 차례가 있다. 답이 온 뒤의 다시 읽기는 늘 한다. 카드를 여는 것은 이미 보인 결과 줄만 지운다(지운 줄은 뒤의 덧붙임으로 되살아나지 않는다). 답을 기다리던 '모두 멈춤'과 '다시 돌리기'의 결과는 그사이 다른 카드를 열었어도 반드시 보인다. 카드의 결정은 그사이 다른 카드를 열었으면 실패나 모름일 때만 보이고, 실패와 모름의 글 앞에는 카드 제목을 붙인다("<제목>: 바뀌지 않았다. …"). 늦게 끝난 앞 일의 덧붙임은 뒤 일의 결과 줄을 덮지 않는다. `done`이면 바뀐 것, `refused`면 "바뀌지 않았다."와 까닭, `unknown`이면 "엔진의 답을 받지 못해 바뀌었는지 모른다." 그 뒤 상태를 다시 읽어, 읽었으면 " 상태를 다시 읽었다.", 읽지 못했으면 " 상태도 다시 읽지 못했다."를 붙인다(읽지 못했는데 읽었다고 쓰지 않는다).

**(2) 카드 목록**([cardRows](../../../src/desktop/renderer/agents.ts#cardRows)):

- 거르기: 상태(전체와 [STATUS_LABELS](../../../src/desktop/renderer/agents.ts#STATUS_LABELS)의 이름, 고르면 엔진에 `status`로 묻는다), 출처(전체, arXiv 논문, 공개 알파 목록, 그 밖), 제목의 글(대소문자 무관, 화면 안에서 거른다).
- 줄마다: 제목(80자에서 자르고 "…", 비었으면 "(제목 없음)"), 상태의 쉬운 이름, 출처의 이름, 지금 상태가 된 날(한국 날짜). 지금 상태가 된 지 14일이 넘었고 아직 닫히지 않은 카드(기다림, 허락, 보류, 못 씀)는 주황 "14일 넘게 그대로"를 붙인다([staleDays](../../../src/desktop/renderer/agents.ts#staleDays)). 줄을 누르면 일지가 열린다.
- 상태의 쉬운 이름: `ready` 차례를 기다림, `approved` 허락함, `held` 보류함, `rejected_by_human` 거절함, `needs_data` 자료가 없어 못 씀, `needs_operator` 계산법이 없어 못 씀, `not_daily` 하루 단위가 아니라 못 씀, `over_window` 너무 긴 기간이 필요해 못 씀, `duplicate` 이미 있는 것과 같음, `variant` 이미 있는 것의 변형, `taken` 식으로 바꾸는 중, `converted` 식으로 바꿈, `screened` 시험을 마침, `in_experiment` 실험에 들어감, `failed` 실패함, `given_up` 그만둠, `expired` 오래 밀려 닫힘. 모르는 상태는 "알 수 없는 상태"이고 원래 이름은 자세히 보기에 있다.
- 비었으면 "아직 모은 카드가 없다."(거르기를 했으면 "고른 조건에 맞는 카드가 없다.") 읽을 수 없는 카드 파일과 결정 파일이 깨진 카드는 목록 아래에 수를 알린다: "읽을 수 없는 카드 파일이 N개 있다.", "결정 파일이 깨진 카드 N개는 보류한 것으로 친다." 이름은 자세히 보기에 있다. 엔진이 준 줄 가운데 모양이 틀려 뺀 줄도 "읽을 수 없는 줄 N개를 뺐다."로 알린다.

**(3) 카드의 일지**([journalView](../../../src/desktop/renderer/agents.ts#journalView)):

- 제목, 생각(`idea`), 출처(종류, 출처의 제목, 링크), 식(`calculation.written`이 있으면 그것, 없고 `formula`가 있으면 그것, 코드가 필요한 카드면 "식이 아직 없다. 코드로 만들어야 한다."), 예측 기간("20거래일 뒤를 본다"), 상태의 흐름(때, 쉬운 이름, 바꾼 쪽: 모으기·바꾸기·시험·사람, 까닭), 결정의 이력(때, 허락·보류·거절, 메모, 낸 곳: 앱·명령줄·텔레그램, 지금 쓰이는 결정인지), 시험의 결과(그 카드를 쓴 제안마다 처리 상태와 까닭), 쓴 돈("이 카드를 만드는 데 쓴 돈: 120원", 여러 카드가 나눴으면 "(한 번의 호출로 카드 여럿을 만들어 나눈 값)").
- 결정이 깨졌으면 주황 "결정 파일이 깨져 보류한 것으로 친다. 다시 결정하면 고쳐진다."
- 긴 글: 글은 줄을 바꿔 다 보이되 생각과 식은 2,000자에서 자르고 "(길어서 줄임)"을 붙인다. 한 낱말이 길어도 칸 밖으로 나가지 않게 줄을 바꾼다.
- 자세히 보기(접힌 칸): 카드 ID, 파일의 상태와 상태의 원래 이름, 분류, 근거, 판정과 겹침의 원래 값, 만든 실행, 받은 글의 SHA-256과 파일 자리.
- 일지를 읽지 못하면 그 까닭(깨진 카드면 `agents_unreadable`의 글, (6))을 보이고 목록은 그대로 둔다. 모양이 틀린 일지(4.12의 모양 검사에 걸림)는 "엔진의 답을 읽을 수 없다."다. 배열 안의 줄 가운데 객체가 아닌 것은 빼고 주황 "이 카드의 기록 가운데 읽지 못한 줄이 있다."를 붙인다.

**(4) 거절, 보류, 허락**: 단추와 메모 칸(400자까지, 없어도 됨)은 일지에 있다. 목록의 줄을 누르면 그 카드의 일지가 열린다.

- **거절**은 한 번 더 묻는다([REJECT_CONFIRM](../../../src/desktop/renderer/agents.ts#REJECT_CONFIRM) "이 카드를 거절한다. 에이전트는 이 카드로 새 시험을 하지 않는다. 이미 끝난 시험과 실험은 되돌리지 않는다. 거절할까요?"). **보류**("잠시 쓰지 않음")는 바로 보낸다. **허락**은 보류하거나 거절한 카드에만 "되돌리기(허락)"로 보이고 바로 보낸다(다시 쓰이게 하는 것이 아니라 막은 것을 푸는 것이라는 뜻으로, 결과 줄에 "막은 것을 풀었다."를 쓴다).
- 결정은 에이전트가 다음 일 앞에서 듣는다. 결과 줄은 카드의 제목(80자에서 자름)을 넣어 "거절했다: <제목>. 에이전트가 다음 일 앞에서 이 결정을 본다."처럼 쓴다. 보낸 뒤 목록과 일지를 다시 읽는다.
- 변경 요청의 응답을 기다리는 동안에는 결정과 멈춤 단추를 막는다. 상태나 카드를 읽는 동안 또는 연결을 기다리는 동안에도 아직 멈췄다고 확인하지 못했으면 모두 멈춤을 시도할 수 있다.

**(5) 밖에서 온 글과 링크**: 카드의 제목, 생각, 식, 출처의 제목과 주소는 LLM과 밖의 글에서 왔다. 화면은 글로만 넣고(Vue의 글 넣기, `v-html`을 쓰지 않음) HTML로 풀지 않는다. 링크는 `<a>`로 두지 않고 "브라우저로 열기" 단추로, 주 프로세스의 `openAgentLink`를 부른다. 열 주소는 `new URL(url).href`로 다듬은 것이다(화면과 주 프로세스 모두). 정해진 곳([isAllowedLink](../../../src/desktop/main/contract.ts#isAllowedLink))이 아니면 단추 없이 주소를 글로만 보이고 "정해진 곳이 아니라 열지 않는다."를 붙인다. `openAgentLink`가 없으면(브라우저의 예시) 주소를 글로 보인다.

**(6) 실패의 글**([failureText](../../../src/desktop/renderer/agents.ts#failureText), 원래 `code`는 자세히 보기에):

| 때 | 글 |
| --- | --- |
| 엔진 503 `not_configured` | 에이전트를 아직 켜지 않았다. 에이전트가 쓸 폴더를 정하고 엔진을 다시 켜면 여기에 보인다. |
| 엔진 500 `agents_refused` | 에이전트 폴더가 지켜야 할 곳(저장소, 계좌·데이터 폴더, 키)과 겹쳐 엔진이 읽기를 거절했다. 폴더 설정을 고쳐야 한다. |
| 엔진 500 `agents_unreadable` | 카드나 기록 파일을 읽지 못했다. 파일이 깨졌을 수 있다. |
| 엔진 500 `agents_failed` | 엔진이 에이전트 기록을 읽다가 실패했다. 잠시 뒤 다시 읽어 본다. |
| 엔진 504 `agents_timeout` | 엔진이 30초 안에 답하지 않았다. 잠시 뒤 다시 읽어 본다. |
| 엔진 404 `card_not_found` | 이 카드를 찾을 수 없다. 목록을 다시 읽는다. |
| 엔진 400 `bad_request`, 앱의 `bad_request` | 요청의 모양이 틀려 보내지 않았다. |
| 엔진 503 `shutting_down` | 엔진이 꺼지는 중이다. |
| 앱의 실패(닿지 못함, 시간 초과, 토큰 거절, 읽을 수 없는 답, 설정 없음) | 주 프로세스가 준 글(4.2) |
| 그 밖의 엔진 `code` | 엔진이 요청을 처리하지 못했다. |

#### 5.11.1 에이전트 성적표

전략 카드 화면의 에이전트 상태 아래 [AgentScoreboardPanel.vue](../../../src/desktop/renderer/AgentScoreboardPanel.vue)가 표시한다. 모델 에이전트 꺼짐은 기록 없음·읽을 수 없음과 별도로 표시해서, 꺼져 있어도 과거 자료를 볼 수 있다. 이번 주 모델·무작위·전체의 사용 수와 한도, 끊겨 남은 제안 수, 현재·번갈아 돌리는 지시문 판을 보인다. `unreadable`의 네 범위는 서로 독립이고 읽지 못한 수와 엔진이 `null`로 준 지표를 0으로 바꾸지 않는다.

마지막 겨룸의 상태, 두 쪽의 실행 수와 값 없는 비율, 새로움, 주마다의 차이를 보인다. 판정한 뒤에만 엔진의 답 네 가지를 번역해 보인다. 진행 중의 차이나 지표에는 우열 표시를 하지 않는다. 판정한 겨룸은 그때 굳힌 견줌을 쓰며 전체 기간 집계와 자리를 나눈다. 별도의 비용 칸에서 `costs`의 지시문 판마다 쓴 돈, 검사·폐기한 제안 수와 버린 비율을 보인다. `state`의 `none`은 “기록 없음”, `broken`은 “읽지 못함”, `ok`는 기록된 금액과 수를 보인다. 원화를 모르는 호출이 있으면 횟수를 함께 표시한다. 성적표 기록이 없거나 깨져도 비용 칸을 보인다. `costs`가 없는 옛 엔진은 기존처럼 `arms`의 비용과 `null`의 “확인할 수 없음”을 표시한다. 새 비용 칸에는 무작위 제안의 줄이 없다. 엔진 추천은 판정 뒤에만 표시한다. 추천과 선택된 판은 읽기 전용이며 고르거나 켜는 단추는 두지 않는다.

표시하는 시각은 한국 시각이다. 상세 내용은 키보드로 펼칠 수 있고, 좁은 창에서는 칸이 한 열로 줄바꿈된다. 화면을 열 때, 다시 읽을 때, 화면이 보이는 동안 엔진이 돌아올 때 읽는다. 연결 상태는 5.13의 공통 처리를 사용해 끊기면 모름으로 표시하며 늦은 답은 버린다.

### 5.12 체결 견줌 화면

- 연결이 끊기면 하루와 한 달 결과를 비운다. 다시 연결되면 선택한 날짜와 월을 유지한 채 다시 읽고 이전 응답은 버린다.

메뉴의 `체결 견줌`([FillComparePanel.vue](../../../src/desktop/renderer/FillComparePanel.vue))이다. 자료를 주는 쪽이 함수 둘을 가질 때만 있다([pickFillCompare](../../../src/desktop/renderer/bridge.ts#pickFillCompare)). 글과 셈은 [fillCompare.ts](../../../src/desktop/renderer/fillCompare.ts)에 있다. 모의 매매에서 실제로 체결된 값이 백테스트가 가정한 체결과 얼마나 다른지를 하루와 한 달로 본다. 사용자는 개발자가 아니다. 쉬운 우리말로 쓰고, 영어 이름과 주문 ID, 엔진의 영어 한 줄 말은 "자세히 보기"(접힌 칸)에만 둔다. **읽기만 한다.** 무엇을 바꾸는 단추는 없다. 날짜와 달의 입력은 볼 것을 고르는 데만 쓴다(바꾸면 그것을 읽는다).

**위의 칸.**

- 제목 "체결 견줌"과 설명 한 줄([FILL_INTRO](../../../src/desktop/renderer/fillCompare.ts#FILL_INTRO)): "백테스트는 주문이 그날 시가 근처(저가와 고가 사이)에서 체결된다고 가정한다. 모의 매매의 실제 체결이 이 가정과 얼마나 다른지 본다."
- **늘 보이는 한 줄**([MOCK_SERVER_NOTE](../../../src/desktop/renderer/fillCompare.ts#MOCK_SERVER_NOTE)): "모의투자 서버의 체결은 실제 시장과 다를 수 있다. 우리 주문이 실제 호가를 먹지 않아 시장 충격과 줄 서기가 없고, 체결되지 않는 비율도 실제와 다를 수 있다." 자료를 읽지 못해도 보인다.
- 하루나 한 달의 답이 예시 자료(`source: "sample"`)면 제목 옆에 `예시 자료` 띠를 붙인다.

**읽지 못함**([fillFailureText](../../../src/desktop/renderer/fillCompare.ts#fillFailureText)). 하루와 한 달 칸에 따로 보인다. 같은 글이 위의 연결 실패 알림이나 하루 칸에 있으면 "위와 같은 까닭으로 읽지 못했다."다(5.6).

- `not_found`, `http_404`, `method_not_allowed`: **"아직 없는 기능이다. 엔진이 체결 견줌을 아직 주지 않는다."**(주황이 아니라 회색. 고장이 아니다. 하루와 한 달 칸 모두에 그대로 쓴다.)
- `bad_request`: "날짜나 달의 모양이 틀렸다." `fill_compare_unreadable`: "주문 기록을 읽지 못해 견줄 수 없다." `daily_bars_unreadable`: "저장된 일봉을 읽지 못해 견줄 수 없다." `fill_compare_timeout`: "엔진이 30초 안에 견줌을 마치지 못했다." `fill_compare_failed`: "엔진이 견줌을 마치지 못했다." `shutting_down`: "엔진이 꺼지는 중이다." `not_configured`: "엔진의 데이터 폴더 설정이 없어 견줄 수 없다."
- 연결 실패: `unreachable` "엔진에 닿지 못했다.", `timeout` "엔진이 제때 답하지 않았다.", `unauthorized` "엔진이 토큰을 받지 않았다.", `bad_response` "엔진의 답을 읽을 수 없다." 모르는 `code`는 "체결 견줌을 읽지 못했다(<code>)."

**하루**([dayView](../../../src/desktop/renderer/fillCompare.ts#dayView)). 날짜 입력(처음은 비움 = 엔진이 고른 날)과 "2026년 12월 28일" 제목.

- 비운 날은 줄 대신 까닭을 보인다([DAY_MISSING](../../../src/desktop/renderer/fillCompare.ts#DAY_MISSING)). 이것은 "0"이 아니라 "자료 없음"이다.
  - `no_run`: "그날은 매매 회차가 없었다(주말, 휴장일, 자동 투자를 돌리지 않은 날). 견줄 것이 없다."
  - `no_bars`: "그날의 일봉이 아직 없어 견줄 수 없다. 저녁 일봉 수집이 끝난 뒤 다시 본다."
  - `no_fills`: "그날 낸 주문의 체결 기록이 아직 없어 견줄 수 없다. 체결 확인을 돌린 뒤 다시 본다(모두 체결되지 않은 날과는 아직 가리지 못한다)."
  - `no_orders`: "그날 회차는 돌았지만 낸 주문이 없었다." 회차는 있는데 주문 판단이 하나도 없는 날이다(휴장, 자동 투자를 끈 날, 정상으로 끝났지만 바꿀 것이 없던 날 등). 줄이 0개인 날과 같은 글이다. 기다릴 자료가 아니므로 한 달의 "일봉이나 체결 기록이 아직 없어" 판정([pendingData](../../../src/desktop/renderer/fillCompare.ts#pendingData))에 들지 않는다.
  - 모르는 까닭(이 앱보다 새 엔진이 더한 것): "그날은 견줄 수 없다. 이 앱이 모르는 까닭(<까닭>)이다. 앱을 새 판으로 바꾸면 뜻을 보인다." 기다릴 자료로 보지 않는다.
- 회차는 있었는데 줄이 0개면: "그날 회차는 돌았지만 낸 주문이 없었다." 자료 없음과 다르다.
- 한 줄 셈([dayCounts](../../../src/desktop/renderer/fillCompare.ts#dayCounts)): "주문 9개: 체결 3, 일부 체결 1, 체결 안 됨 2, 위험 관리가 막음 1, 내지 않음 1, 주문 실패 1". 0인 상태는 뺀다.
- 표의 줄마다([rowView](../../../src/desktop/renderer/fillCompare.ts#rowView)):
  - 종목: "삼성전자(005930)", 이름이 없으면 "005930"([fillStockLabel](../../../src/desktop/renderer/fillCompare.ts#fillStockLabel)).
  - 주문: "매수 10주", "매도 3주"(모르는 쪽은 "주문 10주").
  - 상태([FILL_STATUS_LABELS](../../../src/desktop/renderer/fillCompare.ts#FILL_STATUS_LABELS)): `filled` 체결, `partial` "일부 체결(2/5주)", `unfilled` 체결 안 됨, `rejected` 위험 관리가 막음, `not_placed` 내지 않음, `place_failed` 주문 실패, 모르는 상태는 "알 수 없는 상태".
  - 시가, 체결가(평균): 원으로. 체결이 없으면 체결가는 "체결 없음", 그 종목의 그날 일봉이 없으면(`missing: no_bar`) 시가는 "일봉 없음"이다. 둘 다 0원과 다르다.
  - 시가와의 차이([priceGap](../../../src/desktop/renderer/fillCompare.ts#priceGap)): 체결가 − 시가를 원과 %로. 사는 주문이면 "시가보다 300원(0.42%) 비싸게 삼", "시가보다 … 싸게 삼", 파는 주문이면 "… 비싸게 팖", "… 싸게 팖", 같으면 "시가와 같음(0원, 0.00%)". 옆에 쪽을 붙인다: 사는데 비싸거나 파는데 싸면 **나쁨**(주황), 반대면 좋음을 붙인다(같으면 앞의 글로 충분해 붙이지 않는다). 9.11의 `slippage`와 같은 쪽이다(양수가 나쁨). 체결가나 시가가 없으면 차이는 "—"이고 까닭(체결 없음, 일봉 없음)을 그 칸에 쓴다.
  - 백테스트라면: `backtest_fills`가 참이면 "체결됨", 거짓이면 "체결 안 됨(상·하한가로 잠김)", 모르면 "—".
  - 까닭([reasonText](../../../src/desktop/renderer/fillCompare.ts#reasonText)): 체결되지 않았거나 내지 않은 줄 밑에 쉬운 말로.
    - `partial_fill`: "주문한 수량의 일부만 체결됐다."
    - `locked_up`: "상한가로 잠겨 사지 못했다. 백테스트도 이날은 사지 않는다." `locked_down`: "하한가로 잠겨 팔지 못했다. 백테스트도 이날은 팔지 않는다."
    - `no_fill_record`: "주문은 냈지만 체결 기록이 없다. 모의 서버가 체결하지 않았거나 아직 체결을 확인하지 않았다."
    - `rejected`: 쉼표로 나눈 거부 까닭마다 5.2의 [reasonLabel](../../../src/desktop/renderer/dashboard.ts#reasonLabel)을 "· "로 이어 "위험 관리가 막았다: 한 종목 비중 한도를 넘음 · 하루 주문 금액 한도를 넘음".
    - `not_submitted:<끝 상태>`: `halted` "긴급 정지 중이라 내지 않았다.", `auto_off` "자동 투자가 꺼져 있어 내지 않았다.", `place_failed` "앞 주문이 실패해 남은 주문을 내지 않았다.", `interrupted`·`crashed` "회차가 도중에 멈춰 내지 않았다.", `broker_error` "증권사 연결 오류로 회차가 멈춰 내지 않았다.", 그 밖의 상태와 `not_submitted` "회차가 이 주문 앞에서 끝나 내지 않았다."
    - `unknown_result`: "주문을 냈는데 결과를 모른다(증권사의 답을 받지 못했다)."
    - `place_failed`의 까닭(오류의 종류): "증권사에 주문을 내지 못했다."
    - 모르는 까닭: "까닭: <원래 글>".
  - 자세히 보기(접힌 칸): 주문 ID, 상태와 까닭의 원래 이름, 고가·저가, 삼각 모델의 기대 차이(`model_slippage`), 범위 안의 자리(`quantile`), 백테스트 비용(`backtest_cost`), 체결까지 걸린 초.
- 엔진이 준 줄 가운데 모양이 틀려 뺀 줄이 있으면 "읽을 수 없는 줄 N개를 뺐다."

**한 달**([monthView](../../../src/desktop/renderer/fillCompare.ts#monthView)). 달 입력(처음은 비움 = 이번 달)과 "2026년 12월" 제목.

- 그달에 회차가 없으면(`missing: no_run` 또는 `days`가 비었음): "그달에는 매매 회차가 없었다. 견줄 것이 없다." 요약(`summary`)이 `null`인데 날이 있으면 "그달의 요약을 만들지 못했다."
- **한 줄 결론**([monthConclusion](../../../src/desktop/renderer/fillCompare.ts#monthConclusion)). 엔진의 `verdict`(영어)를 옮기지 않고 같은 규칙으로 `excess_over_triangular`의 평균 `m`과 오차 `e`에서 쓴다. 차이는 %로 소수 둘째 자리까지다.
  - `m`이 `null`이고 일봉이나 체결 기록이 아직 없는 때([pendingData](../../../src/desktop/renderer/fillCompare.ts#pendingData): 비운 날(`missing_days`나 하루 문서의 `missing`)에 `no_bars`·`no_fills`가 있거나, `no_fills_days`가 0보다 크거나, 상태에 `filled`·`partial`이 있음): "일봉이나 체결 기록이 아직 없어 견줄 수 없다. 저녁 일봉 수집과 체결 확인 뒤 다시 본다." 12-28 저녁 일봉 수집 전에 바로 보이는 글이다. "체결된 주문이 없다"나 "0개"로 쓰지 않는다.
  - `m`이 `null`이고 기다릴 자료는 없는데 비운 날에 모르는 까닭(이 앱이 모르는 `missing`, [hasUnknownMissing](../../../src/desktop/renderer/fillCompare.ts#hasUnknownMissing))이 있는 때: "이 앱이 모르는 까닭으로 비운 날이 있어 견줄 수 없다. 앱을 새 판으로 바꾸면 뜻을 보인다." 0이나 "체결된 주문이 없다"로 쓰지 않는다.
  - `m`이 `null`이고 그 밖: "이달은 체결된 주문이 없어 견줄 수 없다."
  - `e`가 `null`(하루치): "하루치뿐이라 오차를 잴 수 없다. 그날은 실제 체결이 백테스트의 가정보다 0.12% 나빴다(좋았다)."
  - `m > 2e`: "실제 체결이 백테스트의 가정보다 나쁘다(백테스트가 후하다): +0.12% ± 0.04%, 18일, 주문 260개."
  - `m < −2e`: "실제 체결이 백테스트의 가정보다 좋다(백테스트가 박하다): −0.12% ± 0.04%, …"
  - 그 밖: "실제 체결이 백테스트의 가정과 오차 안에서 맞는다: +0.01% ± 0.04%, …"
  - `reasons`가 있으면 끝에 " 아직 판단하기에 모자라다."를 붙인다.
- **아직 판단하기에 모자란지**([enoughText](../../../src/desktop/renderer/fillCompare.ts#enoughText)): `reasons`가 있으면 주황 "아직 판단하기에 모자라다"와 까닭마다 한 줄(`filled orders 23 < 200` → "견줄 수 있는 체결 주문이 23개로, 200개는 있어야 한다.", `days 7 < 15` → "견준 날이 7일로, 15일은 있어야 한다.", 모르는 글은 그대로). 없으면 "판단할 만큼 모였다(체결된 주문 200개, 날 15일 이상)." `recommend`가 있으면 "백테스트의 체결 가정을 바꾸기를 권하는 것이 N가지 있다. 자동으로 바꾸지 않고 사람이 정한다(같은 쪽의 권함이 두 달 이어진 뒤)." 권함의 원래 글은 자세히 보기에 있다.
- **값의 표**([estimateRows](../../../src/desktop/renderer/fillCompare.ts#estimateRows)): 줄 넷, 칸은 무엇, 백테스트의 가정, 평균, 오차(±), 날, 주문.
  - "시가와의 차이"(`slippage`, 가정 0%), "삼각 모델과의 차이"(`excess_over_triangular`, 가정 0%), "저가~고가 안의 자리"(`quantile`, 가정 0.50, 0이 가장 좋고 1이 가장 나쁨), "체결되지 않은 몫"(`shortfall`, 가정 0%).
  - 평균이 `null`이면 "자료 없음"이고, 오차가 `null`이면 "잴 수 없음(날이 하나)"이다. 0은 "0.00%"로 쓴다.
  - 표 아래: 자리의 퍼짐(`quantile_spread`, "고르게 퍼지면 약 0.29"), 상태마다의 수(하루의 셈과 같은 이름), "체결 기록이 없어 뺀 날 N일"(`no_fills_days`가 0보다 클 때).
- **비운 날**([missingDays](../../../src/desktop/renderer/fillCompare.ts#missingDays)): `missing_days`와 `days`의 `missing`을 날짜 차례로 "12월 3일: 회차 없음", "12월 10일: 일봉 없음", "12월 11일: 체결 기록 없음", "12월 25일: 낸 주문 없음". 모르는 까닭은 까닭 이름만 두지 않고 "알 수 없는 까닭(<까닭>)"이다.
- 자세히 보기: 엔진의 한 줄 말(`verdict`), 권함(`recommend`), 첫날과 끝날.

**모르는 판**([versionNote](../../../src/desktop/renderer/fillCompare.ts#versionNote)). 하루 문서나 한 달 요약의 `format_version`이 1이 아니면 그 칸 위에 주황 "엔진의 자료가 이 앱이 모르는 판(N)이다. 일부 칸이 틀리게 보일 수 있다. 앱을 새 판으로 바꾼다."를 보이고 아는 칸은 그대로 보인다. 한 달은 요약과 하루 문서 가운데 처음 만난 모르는 판을 쓴다.

**긴 종목 이름.** 종목 칸은 한 낱말이 길어도 칸 밖으로 나가지 않게 줄을 바꾼다(`overflow-wrap: anywhere`).

**어두운 모양.** 앱에는 아직 어두운 모양이 없다. 컴퓨터가 어두운 모양(`prefers-color-scheme: dark`)이어도 화면은 밝은 모양 그대로 그려지고, 글과 바탕의 대비는 같다. 이 화면도 색을 따로 정하지 않고 틀의 색을 따른다. 앱 전체의 어두운 모양은 남은 것이다.

### 5.13 엔진 연결이 끊기고 돌아올 때

- [engineConnection.ts](../../../src/desktop/renderer/engineConnection.ts)의 [provideEngineConnection](../../../src/desktop/renderer/engineConnection.ts#provideEngineConnection)으로 화면마다 엔진 연결 상태를 받는다. 앱이 엔진 종료·준비 실패 또는 엔진과 통신하지 못한 것을 확인하면 현재 상태 표시를 비운다. 처음 엔진을 띄우지 못한 경우에는 시작 화면으로 옮기고, 동작 중 연결이 끊긴 경우에는 보고 있던 화면을 그대로 둔다.
- 각 화면은 [useEngineConnection](../../../src/desktop/renderer/engineConnection.ts#useEngineConnection)으로 연결이 끊기면 이전 요청을 무효로 만들고, 연결이 돌아오면 보고 있던 항목을 다시 읽는다. 한 조회의 시간 초과와 특정 기능을 쓸 수 없다는 엔진의 답은 전체 연결이 끊긴 것과 구별한다. 시간 초과는 그 조회의 상태와 오류 글에 반영한다. 다시 연결됐어도 새 읽기가 끝날 때까지 바뀐 상태를 추측하지 않는다.
- 상태를 바꾸는 중 연결이 끊기면 새 엔진에서 요청을 다시 보내지 않는다. 이어서 상태를 읽고 실제로 보이는 값만 알린다.
- 자동 투자와 에이전트는 저장된 상태를 잠시도 현재 값으로 남기지 않는다. 다시 읽은 자동 투자 상태 또는 에이전트 멈춤 상태를 표시하고, 응답을 잃은 변경은 다시 보내지 않는다. 좁은 창에서는 메뉴와 상단 조작을 줄바꿈하고 계좌의 두 표를 위아래로 놓는다. 시작 화면의 긴 설정 줄도 창 너비에 맞춰 줄바꿈한다.

## 6. 빌드와 실행

루트에서 npm 스크립트로 실행한다.

**앱을 켜는 명령 하나**: 저장소 맨 위에서 `npm run app`. 빌드한 뒤(`npm run build`) 앱을 띄운다(`npm start`). 엔진 API는 앱이 띄우고(4.9), 엔진이 저장소의 `.env`를 읽는다. 처음이면 그 전에 한 번 `npm install`을 한다.

| 명령 | 하는 일 |
| --- | --- |
| `npm test` | Vitest로 `tests/unit/desktop/`의 단위 테스트를 한 번 돌린다 |
| `npm run typecheck` | `vue-tsc`로 `src/desktop/tsconfig.json`의 타입을 검사한다(출력 없음) |
| `npm run build` | 타입 검사, 화면 빌드([vite.config.ts](../../../src/desktop/vite.config.ts), `out/desktop/renderer/`), 주 프로세스 컴파일(`tsc`, `out/desktop/main/`)을 차례로 한다 |
| `npm run app` | `npm run -s build && npm start`. 위의 켜는 명령 하나다 |
| `npm start` | 빌드한 앱을 Electron으로 띄운다. 먼저 `npm run build`를 한다. 띄우기 전에 샌드박스를 확인한다([4.13](#413-샌드박스-확인)). 엔진 API는 앱이 띄운다([4.9](#49-엔진-띄우기)). 따로 띄운 엔진에 붙으려면 `ROBOFRAMEWORK_ENGINE_TOKEN_FILE`(필요하면 `ROBOFRAMEWORK_ENGINE_URL`)을 준다 |
| `npm run start:sample` | 예시 자료로 띄운다(`electron . --sample`). 엔진이 필요 없다. 샌드박스를 먼저 확인한다 |
| `npm run test:e2e` | 빌드한 뒤 진짜 Electron을 화면 없이 띄워 끝에서 끝까지 본다([7](#7-테스트)). `npm test`와 따로 부른다 |
| `npm run screenshot:sample` | 예시 자료로 띄워 화면을 `out/desktop/screenshot.png`로 남기고 끝낸다(`electron . --sample --screenshot=out/desktop/screenshot.png`). 화면(디스플레이)이 있어야 한다. 리눅스 서버에서는 `xvfb-run -a npm run screenshot:sample` |

- Electron 없이 화면만 그림으로 남길 때: `npm run build` 뒤 `out/desktop/renderer`를 `python3 -m http.server 8765 --bind 127.0.0.1`로 열고 `google-chrome --headless=new --window-size=1200,1500 --virtual-time-budget=3000 --screenshot=<경로> "http://127.0.0.1:8765/index.html?sample=1"`. 모듈 스크립트를 `file://`로는 읽지 못하므로 로컬 서버를 거친다. preload가 없으므로 [4.4](#44-예시-자료)의 브라우저 예시 자료를 쓴다.
- Node.js 22.12 이상이 필요하다(`package.json`의 `engines`). Electron과 Vite가 요구하는 최소 버전이다.
- 단위 테스트와 빌드에는 Electron 실행 파일이 필요 없다. `electron` 패키지(45 이상)는 설치 때 실행 파일을 내려받지 않고 `npm start`로 처음 띄울 때 내려받으므로, 일괄 검사와 CI의 설치는 실행 파일을 내려받지 않는다.
- 일괄 검사가 쓰는 한 줄 명령은 `npm install --no-audit --no-fund && npm test`다. 이미 설치되어 있으면 `npm install`은 바로 끝난다.

## 7. 테스트

- I83 종단 시험은 임시 위험 관리 설정으로 실제 엔진을 띄운다. 별도 프로세스의 `risk halt`와 `risk resume`으로 상태를 바꾸고, 엔진을 종료하면 화면이 정지 여부를 모름으로 바꾸는지 확인한다. 엔진이 멈춘 동안 외부에서 정지를 풀고 시작 화면에서 엔진을 다시 띄운다. 수동 새로 고침 없이 화면에 바뀐 상태가 보이는지 확인한다.
- I83 화면 단위 시험은 계좌 읽기와 엔진 상태 확인의 답이 엇갈리는 경우를 다룬다. 종료 확인이 먼저 오면 즉시 모름으로 표시한다. 이전 계좌 응답이 엔진이 내려간 동안 오거나 새 계좌 응답 앞뒤에 와도, 재시작한 엔진의 답만 현재 안전 상태에 쓴다. 정지 뒤 먼저 보낸 재확인의 답도 뒤에 확인한 종료를 덮지 않는다.

- 위치: `tests/unit/desktop/` 아래에 `src/desktop/`의 구조를 따라 둔다. 파일 이름은 `<대상>.test.ts`다.
- 실행: 루트에서 `npm test`. 설정은 [vitest.config.ts](../../../src/desktop/vitest.config.ts)이고, 저장소 루트를 기준으로 `tests/unit/desktop/**/*.test.ts`를 찾는다. 테스트 환경은 `happy-dom`이며 `.vue` 파일은 Vite의 Vue 플러그인으로 읽는다.
- 주 프로세스 테스트는 `electron` 모듈을 가짜로 바꿔(`vi.mock`) Electron 없이 돈다. 테스트는 외부 API를 부르지 않는다.
- **진짜 Electron으로 끝에서 끝까지 보는 시험**(M4-T1, [app.e2e.ts](../../../tests/unit/desktop/e2e/app.e2e.ts), 설정 [vitest.e2e.config.ts](../../../src/desktop/vitest.e2e.config.ts)): `npm test`에 넣지 않고 `npm run test:e2e`(빌드한 뒤)로 따로 부른다. 기본 `npm test`는 Electron 없이 지금처럼 돈다.
  - **사용자의 화면에 창을 띄우지 않는다.** `DISPLAY`와 `WAYLAND_DISPLAY`를 지우고 `--ozone-platform=headless`로 띄운다(이 컴퓨터에는 `xvfb-run`이 없다). 샌드박스 도우미의 권한이 없는 컴퓨터에서도 돌도록 **시험에서만** `--no-sandbox`를 준다([4.13](#413-샌드박스-확인)). 프로필(`--user-data-dir`)과 `HOME`, XDG 폴더는 임시 폴더다. `--remote-debugging-port=0`으로 띄워 임시 프로필의 `DevToolsActivePort`에서 번호를 읽고, Chrome DevTools Protocol(Node의 WebSocket)로 화면을 읽고 누른다.
  - **예시 자료**(`--sample`): 창(제목 "RoboFramework", 앱의 `index.html`)이 뜨고, 메뉴마다 눌러 그 화면이 그려지며, 그동안 화면의 예외(`Runtime.exceptionThrown`)와 `console.error`가 없다. preload의 다리 `window.roboframework`가 정한 함수 서른하나만 주고(이름의 목록이 같음, 모두 함수), 화면에 `require`와 `process`가 없다.
  - **진짜 엔진**: 임시 폴더(계좌, 예측 기록, 목표, 에이전트 폴더, 키 보관소와 세션의 자리)와 가짜 키 하나(`GEMINI_API_KEY`에 가짜 값, 바깥을 부르지 않는 길만 씀)로 엔진을 띄운다. 앱은 정한 명령(`uv run … engine-api run --json`)으로 엔진을 띄우는데, 이 명령은 저장소의 `.env`(실제 키)를 읽으므로 시험은 PATH 맨 앞에 **시험 전용 `uv`**(임시 폴더의 셸 글)를 둔다. 그 `uv`는 엔진 명령일 때만 `python -m roboframework.api --port <빈 포트> --token-file <임시 토큰>`으로 바뀌고(자기 번호를 파일에 남김), 엔진이 토큰을 쓰고 포트를 연 **뒤에만** 앱이 읽는 확인 한 줄(`state: "ready"`, 포트, 토큰 파일)을 쓴다. 엔진이 먼저 끝나면 쓰지 않는다. 그 밖의 명령이면 실패로 끝난다. 앱이 엔진을 찾아 시작하고(`engineStatus`가 `ready`), 계좌 화면과 에이전트 상태를 읽고, 시험이 임시 에이전트 폴더에 넣은 카드 하나를 전략 카드 화면에서 열어 보류를 누르면 엔진이 그 결정을 적고(카드 일지의 결정이 `hold`), 체결 견줌 화면은 예시 띠 없이 엔진의 답(시험의 엔진은 데이터 폴더가 없어 설정 없음의 글, 경로가 없는 옛 엔진이면 "아직 없는 기능")을 보이고, 앱을 닫으면 앱이 띄운 엔진의 번호가 사라지고 토큰 파일이 지워진다. 실제 계좌, 증권사, Gemini, 텔레그램, `private/`, `.env`는 쓰지 않는다(`SUPABASE_URL`을 주지 않는다).
  - **보내는 중 닫기**([4.1](#41-창과-앱-수명)): 시험 안에 띄운 **답을 늦추는 가짜 엔진**(127.0.0.1의 HTTP 서버. 토큰이 맞는 `POST /v1/safety/stop`만 정한 시간 뒤에 "정지했다"나 정지 실패(`stop_not_applied`)로 답하고 그 밖은 바로 404)에 앱을 붙인다(`ROBOFRAMEWORK_ENGINE_TOKEN_FILE`과 `ROBOFRAMEWORK_ENGINE_URL`, 앱은 엔진을 띄우지 않는다. 시험 전용 `uv`는 어떤 명령도 돌리지 않는다). 화면에서 긴급 정지를 보내고 요청이 엔진에 닿은 뒤, 주 프로세스의 검사기(`--inspect`, 시험에서만)로 `BrowserWindow.close()`를 불러 닫기 단추를 누른 것과 같게 한다. 네 경우를 본다. (1) **3초 뒤의 답**: 답이 오기 전에는 창이 그대로 있고, 엔진이 답을 다 보낸 뒤 알림 없이 종료 코드 0으로 닫힌다. (2) **20초 뒤의 답**: 요청이 끊긴 때(5초)쯤 "정지가 걸리지 않았을 수 있다"의 글을 표준 오류에 한 번 적고 종료 코드 0으로 닫힌다(답을 기다리지 않고, 말없이 바로 닫히지도 않으며, 화면 없는 곳에서 알림 창 때문에 막히거나 죽지 않는다). (3) **닫기 세 번과 `SIGTERM` 두 번**(20초 뒤의 답): 둘째 신호에도 앱이 살아 있고, 긴급 정지 요청은 하나이며, 글을 한 번만 적고 종료 코드 0으로 닫힌다. (4) **2초 뒤의 정지 실패**: "긴급 정지가 걸리지 않았다"의 글을 표준 오류에 한 번 적고 종료 코드 0으로 닫힌다. 알림 창 자체(확인을 누를 때까지 기다림)는 화면이 있어야 해서 이 시험이 보지 못한다.
  - **샌드박스의 글**: [check-sandbox.mjs](../../../src/desktop/scripts/check-sandbox.mjs)를 돌려, 이 컴퓨터처럼 권한이 없으면 종료 코드 1과 두 명령이 든 글을, 권한이 있으면 종료 코드 0을 본다.
  - 끝나면 시험이 띄운 Electron과 엔진을 자기가 띄운 번호로만 끄고 임시 폴더를 지운다.
- **화면마다 진짜 엔진에 붙여 보는 검사**([screens.live.ts](../../../tests/unit/desktop/live/screens.live.ts), 띄우고 끄는 도움 [liveEngine.ts](../../../tests/unit/desktop/live/liveEngine.ts)의 [launch](../../../tests/unit/desktop/live/liveEngine.ts#launch)·[shutdown](../../../tests/unit/desktop/live/liveEngine.ts#shutdown)(엔진 하나를 [Launched](../../../tests/unit/desktop/live/liveEngine.ts#Launched)로 돌려줌, 빈 포트 [freePort](../../../tests/unit/desktop/live/liveEngine.ts#freePort), 기다림 [waitFor](../../../tests/unit/desktop/live/liveEngine.ts#waitFor)), `npm run test:live`): 4.15의 표를 확인한다. 엔진의 `HOME`, `XDG_CONFIG_HOME`, `XDG_DATA_HOME`, 키 보관소와 열쇠 파일(`ROBOFRAMEWORK_SECRETS_FILE`, `ROBOFRAMEWORK_SECRETS_KEY_FILE`), 세션 파일을 모두 임시 폴더로 옮겨 사용자의 `~/.config/roboframework`와 `~/.local/share/roboframework`에 닿지 않는다. 회원 서버는 127.0.0.1에 띄운 가짜 서버, docker는 늘 실패하는 가짜 명령이고, 증권사와 텔레그램은 부르지 않는다. 주문 기록과 목표 파일은 지어낸다(EngineTrading.md 3.2의 줄 모양). 처음 쓰는 사람의 길을 차례로 따라간다: 공개 키 없음의 안내, 빈 키 보관소와 첫 키 넣기(값이 답에 나오지 않음), 틀린·맞는 로그인과 로그아웃, 빈 계좌와 기록이 생긴 계좌(계좌·주문·목표 비중·평가액·한도 사용), 자동 투자 끄고 켜기와 실계좌의 켜기 거부, 긴급 정지. 그 뒤 화면마다 비었을 때와 실패할 때를 본다: 에이전트(빈 폴더, 틀린 카드 번호), Docker 정리(설정 없음, Docker 없음, 깨진 설정), 체결 견줌(일봉 없음의 날과 달), 깨진 주문 기록(계좌·주문·평가액은 깨짐, 목표는 그대로, 체결 견줌은 쉬운 글), 깨진 키 보관소, 엔진이 죽은 뒤(읽기는 닿지 못함, 긴급 정지는 정지되지 않았다고 확실히 알림).
- **진짜 엔진에 이어 보는 검사**([engineApi.live.ts](../../../tests/unit/desktop/live/engineApi.live.ts), 설정 [vitest.live.config.ts](../../../src/desktop/vitest.live.config.ts)): 엔진을 띄우느라 느려서 `npm test`에 넣지 않고 `npm run test:live`로 따로 부른다. 임시 폴더(계좌 폴더, 예측 기록 폴더, 목표 폴더, 키 보관소와 세션 파일의 자리)와 빈 환경 변수로 `python -m roboframework.api`(저장소의 `.venv/bin/python`, 없으면 `python3`, `ROBOFRAMEWORK_LIVE_PYTHON`으로 바꿈)를 빈 포트에 띄우고, [createEngineSource](../../../src/desktop/main/engine.ts#createEngineSource)로 계좌 화면의 다섯 읽기(화면의 셈까지), 회원 계정(`SUPABASE_URL`이 없어 `not_configured`, 바깥에 나가지 않음), 키 목록(이름이 `KEY_NAMES`와 같음), 모델 읽기 세 경로, 자동 투자 끄기·켜기, 긴급 정지를 부른다. 위험 관리 설정을 주지 않으므로 긴급 정지는 `stop_not_applied`(정지되지 않음이 확실함)를 확인한다. 끝에 엔진을 끄고 토큰 파일이 지워졌는지 본다. 엔진은 토큰 파일을 만든 뒤 주소에 묶으므로, 띄운 뒤 회원 계정 읽기가 닿을 때까지 기다린다. 긴급 정지가 실제로 걸리는 길은 엔진을 하나 더 띄워 본다: 임시 폴더 안에 위험 관리 설정 파일([EngineRisk.md 3.1](EngineRisk.md#31-위치와-형식), 한도 둘과 `halt_file = "HALT"`)을 만들어 `ROBOFRAMEWORK_RISK_SETTINGS`로 주고, 안전 칸이 정지 아님(`settings_ok`, 한도)인 것, 정지를 누르면 `stopped`와 정지 시각이 오고 그 자리에 긴급 정지 파일(까닭 `desktop: <까닭>`)이 생기는 것, 다시 읽은 안전 칸이 정지로 보이는 것, 다시 누르면 파일을 건드리지 않고 `alreadyHalted`인 것을 본다. 실제 계좌 폴더, `.env`, 키 보관소, 바깥 네트워크는 쓰지 않는다.

| 테스트 | 확인하는 동작 |
| --- | --- |
| [main/app.test.ts](../../../tests/unit/desktop/main/app.test.ts) | [4.1](#41-창과-앱-수명)의 `createMainWindow`(격리 설정과 preload, 파일 읽기, 읽기 실패 시 거부, 다른 주소로 옮기기·돌려보내기와 새 창을 막고 앱 주소는 둠)와 `startApp`(준비되면 IPC 등록과 창 열기, 모든 창이 닫힐 때의 플랫폼별 동작, 활성화 시 창 다시 열기, 창을 열지 못하면 종료 코드 1, 그림 남기기), `parseLaunchOptions`, 보내는 중 닫기의 알림(표준 오류와 알림 창, 화면 없이 띄웠으면 표준 오류만)과 끝내라는 신호(몇 번을 받아도 `app.quit()`, 처리기는 한 번만 검), 회원 계정을 주면 그 채널 넷도 등록함([4.6](#46-회원-계정)), 키 관리를 주면 그 채널 셋도 등록함([4.7](#47-키-관리)) |
| [main/pending.test.ts](../../../tests/unit/desktop/main/pending.test.ts) | [4.1](#41-창과-앱-수명)의 보내는 중 닫기: 바꾸는 요청만 세고 결과와 읽기는 그대로, 실패도 끝난 것으로 셈, 기다리는 요청이 없으면 바로 닫고 있으면 답까지 미룬 뒤 알림 없이 닫음, 다시 눌러도 한 번만 기다림, 한도가 지나면 정지가 걸리지 않았을 수 있다는 글(긴급 정지를 먼저)과 함께 닫음, 결과를 성공, 확실하지 않음(`maybe`, `unknown`, `timeout`·`dropped`·`bad_response`·`http_<상태>`), 확실한 실패(`not_stopped`, `refused`, 키의 그 밖의 실패)로 가림, 미루는 동안 확실하지 않게 끝나면(거부된 요청도) 한도 전이라도 남은 요청까지 기다린 뒤 알리고 닫음, 미루기 전에 끝난 것은 세지 않음, 확실한 실패도 종류마다의 글로 알리고 닫음(긴급 정지를 맨 앞에), 키와 자동 투자에 확실하지 않은 것이 섞이면 확실하지 않은 글만 적음, 긴급 정지는 성공이 하나라도 있으면 조용히, 없고 하나라도 모르면 모름, 모두 실패면 실패(닫기 전의 답도 듦, 답이 뒤바뀌어 와도 같음, 화면에 보인 실패만 있고 기다리는 정지가 없으면 조용히), 성공 뒤에 보낸 읽기가 정지 안 됨이면 앞의 성공을 잊음(먼저 보낸 읽기, 모름, 실패면 잊지 않음), 옛 모름도 함께 잊음, `watchSafety`가 있으면 그것으로 들음, 알리다 실패해도 닫음, 화면과 preload의 소스에 `window.close()`가 없음 |
| [main/engine.test.ts](../../../tests/unit/desktop/main/engine.test.ts) | [4.3](#43-엔진-api-부르기): 다섯 경로를 토큰과 함께 부름, 설정 없음·밖 주소, 토큰 파일 없음, 닿지 못함, 시간 초과, 401, JSON 아님, 본문이 멈추면 시간 초과, `empty`·`broken`은 실패가 아님, 다른 읽기가 실패해도 안전 상태를 `watchSafety`로 줌(깨졌으면 `null`, 그 읽기가 실패하면 주지 않음), 정지 성공·이미 정지, `stop_failed_settings_broken`과 `stop_not_applied`의 다른 글, 모르는 코드·이상한 답·보낸 뒤 시간 초과·보낸 뒤 끊긴 연결은 `maybe`, 연결이 맺어지지 않은 실패만 `not_stopped`, 결과와 실패 글에 토큰이 없음; [4.6](#46-회원-계정): 로그인 상태 읽기, 로그인·가입의 본문과 결과에 비밀번호가 없음, 실패 `code`, 닿지 못함·설정 없음·JSON 아님, 로그아웃은 본문 없음, 회원 계정 요청의 긴 제한 시간; [4.7](#47-키-관리): 키 목록, 넣기의 PUT 본문과 결과에 값이 없음, 지우기의 DELETE, 실패 `code` 일곱, 닿지 못함; [4.8](#48-모델-관리): 세 경로를 토큰과 함께 GET, JSON 그대로, 설정 없음·없는 번호·닿지 못함의 `code`, 결과에 토큰이 없음, 자동 투자의 읽기·바꾸기(PUT 본문, 까닭이 비면 뺌), `enabled`가 틀린 답, `live_account` 거부, 보낸 뒤 시간 초과·끊김은 모름, 보내기 전 실패·토큰 거절은 거부 |
| [main/launcher.test.ts](../../../tests/unit/desktop/main/launcher.test.ts) | [4.9](#49-엔진-띄우기)(가짜 프로세스): 정해진 명령을 셸 없이 저장소 루트에서 띄움, 토큰 파일이 생기면 `ready`, 다시 띄우지 않음, 종료 코드 3은 붙고 끄지 않음, 2·4·5·그 밖은 `failed`와 `problems`, 명령 없음과 다시 띄우기, 토큰 파일이 생기지 않으면 끄고 `no_token`, 띄우기 전부터 있던 토큰 파일로는 `ready`가 되지 않음(1초 너그러움), 3인데 JSON 없음, 도중에 죽음은 `exited`, 앱을 닫을 때 자기 것만 끔, 토큰 파일 설정이 있으면 띄우지 않음, 첫 줄만 읽음, 다시 확인(5를 남김, 함께 기다림, 떠 있지 않으면 안 돌리고 `not_running`, 시간 초과, 5분마다와 멈춤), 붙은 엔진이 죽음(다시 확인의 `ready`면 `exited`와 다시 띄우기, `running`이면 그대로, 계좌 읽기가 닿지 않으면 바로 다시 확인), 준비 확인(JSON, 함께 기다림, 종료 코드 2·JSON 아님·명령 없음·시간 초과) |
| [main/localHttpFetch.test.ts](../../../tests/unit/desktop/main/localHttpFetch.test.ts) | [4.11](#411-docker-정리): 이 컴퓨터의 작은 서버로 방법·머리·본문·상태·JSON, signal로 끊음, 닫힌 포트는 연결이 맺어지지 않은 실패, 설정 바꾸기가 기본으로 이것을 쓰고 앱의 제한 시간을 지킴. 300초를 넘는 진짜 확인은 [live/longRequest.live.ts](../../../tests/unit/desktop/live/longRequest.live.ts)(310초 늦는 로컬 서버, `ROBOFRAMEWORK_LIVE_SLOW=1 npm run test:live`일 때만) |
| [main/sampleCleanup.test.ts](../../../tests/unit/desktop/main/sampleCleanup.test.ts) | [4.11](#411-docker-정리): 예시 Docker 정리의 장면 모두, 켜고 끄기와 주기 바꾸기가 메모리에만 남음, 지금 정리하면 도는 중을 거쳐 기록이 쌓임, 꺼짐·깨짐·도는 중의 거부, 실패의 `state` |
| [main/dockerCleanup.test.ts](../../../tests/unit/desktop/main/dockerCleanup.test.ts) | [4.11](#411-docker-정리): 네 경로를 토큰과 함께 부름(GET·GET·PUT 본문·POST 본문 없음), 경로마다의 제한 시간(설정 바꾸기 6분 40초를 견딤, 미리 보기 130초), 모양이 틀린 답, 오류 code, `state`의 `enabled` 참·거짓·`null`과 틀린 `state`, 보낸 뒤 시간 초과·끊김은 모름, 보내기 전 실패는 거부, 202의 `started_at`; IPC 네 채널, 앱 밖 거절, 틀린 패치는 엔진을 부르지 않음, 예외를 바꿈, preload의 네 함수 |
| [renderer/dockerCleanup.test.ts](../../../tests/unit/desktop/renderer/dockerCleanup.test.ts) | [5.10](#510-docker-정리-화면): 크기 쓰기, 주기 이름, 상태의 큰 글(켜짐·꺼짐·깨짐·모름), 예약이 맞지 않음, 빌드 캐시 줄, 마지막 정리(없음, 끝남, 읽지 못함, 실패 목록, 모르는 결과), 앞 요청의 실패, 미리 보기의 글(지울 것 없음, 쓰는 중, 빌드 캐시 켜짐·꺼짐, 꺼진 정리), 설정 바꾸기 결과가 `state.enabled`로 켜짐·꺼짐·확인하지 못함을 정함(모르는 `outcome`, 글과 다른 `outcome`), 켜져 있던 정리가 꺼지면 붉은 띠, 남은 예약, 모름 뒤 다시 읽음, code의 글, 지금 정리를 막는 까닭, 시각과 날수 검사 |
| [renderer/DockerCleanupPanel.test.ts](../../../tests/unit/desktop/renderer/DockerCleanupPanel.test.ts) | [5.10](#510-docker-정리-화면)·[5.6](#56-메뉴): 예시 자료의 장면마다의 모습, 켜기·끄기·빌드 캐시·지금 정리는 확인 뒤에만 보냄, 바뀐 칸만 저장, 깨진 설정은 끄기와 새로 쓰기(다섯 키), 실패 뒤 `state.enabled`로 보이고 붉은 띠, 모름 뒤 다시 읽음, 정리 중 다시 읽기와 끝난 결과, 꺼짐이면 지금 정리를 누를 수 없음, Docker 없음, 엔진 꺼짐, 메뉴의 `Docker 정리`와 `#cleanup`, 설정 바꾸는 중에 메뉴를 옮겼다 와도 결과와 붉은 띠가 남고 다시 보이면 실제 상태를 읽음, 시작의 답을 잃고 흔적이 없으면 끝났다고 하지 않음, 도는 중 읽기 실패에도 다시 읽음과 겹침으로 끝남 |
| [main/agents.test.ts](../../../tests/unit/desktop/main/agents.test.ts) | [4.12](#412-에이전트): 일곱 경로를 토큰과 함께 부름(성적표 읽기, 거를 상태, 결정의 본문, 멈춤·다시 돎의 본문 없음), 모양이 틀린 답, 목록의 틀린 줄 빼기, 엔진의 오류 `code`와 `from`(엔진의 `not_configured`와 앱의 `not_configured`), 보낸 뒤 끊김의 `unknown`, 보내기 전 실패의 `refused`, IPC의 인자 검사와 예외, 링크의 허락 목록과 `openExternal`, 예시 자료의 장면과 결정·멈춤, 확실히 바뀌지 않은 코드만 `refused`(꺼지는 중·내부 오류·모르는 코드는 `unknown`), 멈춤은 `stopped` 참·다시 돎은 거짓일 때만 `done`, 모양이 틀린 일지, 다듬은 링크 |
| [renderer/agents.test.ts](../../../tests/unit/desktop/renderer/agents.test.ts) | [5.11](#511-전략-카드-화면): 상태의 쉬운 이름(모든 상태와 모르는 상태), 출처의 이름, 제목 자르기와 빈 제목, 14일 넘게 그대로, 거르기(상태·출처·제목), 에이전트 상태의 글(도는 중·멈춤·모름, 마지막 실행, 쓴 돈과 없는 칸), 일지의 글(식이 없음, 긴 글 줄임, 결정의 이력, 시험의 결과, 나눈 돈, 깨진 결정), 실패의 글 모두, 결과 줄, 끝난 까닭의 짧은 이름과 멈춘 까닭·다시 도는 방법(붉게 드러낼 것), 결과 줄의 카드 제목, 다시 읽었는지의 사실, 다듬은 링크, 같은 오류 글을 짧게 바꿈. 에이전트가 한 일(쓴 돈과 무료 셈, 이번 주 몫과 다 씀, 실행마다의 처리 수·걸린 시간·부른 횟수, 그만둔 일과 살리는 명령, 깨진 살린 기록, 옛 엔진과 모양이 틀린 칸은 모름이고 틀린 0이 없음), 운용 시도의 수와 닫은 까닭·강화학습이 닫힌 까닭 모두·앞 단계·계산을 열지 못한 날(사람이 볼 것은 펴서 붉게, 옛 엔진이면 보이지 않음, 틀린 모양은 모름), 깨진 그만둔 일과 살린 기록의 칸(모름으로 펴서 보임), 살리는 명령의 따옴표와 쓸 수 없는 글자의 ID |
| [renderer/ModelCandidatesPanel.test.ts](../../../tests/unit/desktop/renderer/ModelCandidatesPanel.test.ts) | [5.7.1](#571-모델-후보-화면): 문서의 예 넷, 자격과 작업 차단의 까닭, 모르는 값, 후보 순서, 끊김과 늦은 응답 |
| [renderer/AgentScoreboardPanel.test.ts](../../../tests/unit/desktop/renderer/AgentScoreboardPanel.test.ts) | [5.11.1](#5111-에이전트-성적표): 문서의 예 넷, 판정 답 넷과 실패 원인, 부분 오류, 한국 시각, 끊김과 늦게 온 옛 답 |
| [renderer/AgentsPanel.test.ts](../../../tests/unit/desktop/renderer/AgentsPanel.test.ts) | [5.11](#511-전략-카드-화면)·[5.6](#56-메뉴): 예시 자료의 장면마다의 모습, 멈춤은 한 번에, 다시 돌리기와 거절은 확인 뒤에만 보내고 취소하면 보내지 않음, 보류·허락, 결과 줄과 다시 읽기, 일지와 링크(정해진 곳만 열기 단추, 아닌 곳은 글), 글을 HTML로 풀지 않음(`v-html` 없음, 꺾쇠 글이 그대로 보임), 빈 목록·거른 빈 목록·깨진 카드, 메뉴를 옮겨도 결과가 남고 숨은 동안 읽지 않음, 다른 화면의 동작이 그대로, 멈춘 까닭과 붉은 줄(오류, 읽지 못한 실행 기록, 쓴 돈의 기록), 다시 읽지 못했을 때의 결과 줄, 모양이 틀린 줄, 같은 오류 글은 한 번만(모델·Docker 정리 화면 포함). 에이전트가 한 일의 칸이 평소에는 접히고 그만둔 일이 있으면 펴지고 붉음, 옛 엔진은 모름 |
| [main/fillCompare.test.ts](../../../tests/unit/desktop/main/fillCompare.test.ts) | [4.14](#414-체결-견줌): 두 경로를 토큰과 함께 부름(날과 달이 없으면 묻지 않음), 경로를 모르는 엔진의 `not_found`, 3.2 모양이 아닌 `http_<상태>`, 엔진의 `code`, 닿지 못함·시간 초과·설정 없음, 200인데 모양이 틀린 답, 틀린 줄을 빼고 셈, 글이 아닌 이름·까닭·상태와 틀린 요약(배열이 아닌 `reasons`·`recommend`, 글이 아닌 `verdict`, 틀린 사전)은 `bad_response`, 모르는 판은 읽음, IPC의 날과 달 검사(없는 날, 13월, 모양)와 예외, 앱 밖의 요청 거절, 예시 자료의 장면 모두와 고른 날·달 |
| [renderer/fillCompare.test.ts](../../../tests/unit/desktop/renderer/fillCompare.test.ts) | [5.12](#512-체결-견줌-화면): "회사 이름(코드)", 실패의 글과 아직 없는 기능, 시가와의 차이(사고 파는 쪽, 나쁨·좋음·같음, 0과 자료 없음, 소수 가격), 까닭의 쉬운 말(잠김, 체결 기록 없음, 위험 관리, 내지 않은 까닭마다, 결과 모름, 주문 실패, 모르는 까닭), 줄의 칸, 하루의 셈과 비운 날·주문이 없던 날·뺀 줄, 한 달의 결론(나쁨, 좋음, 오차 안, 하루치, 체결 없음, 모자람, 일봉이나 체결 기록이 아직 없는 달은 "체결된 주문이 없다"로 쓰지 않음), 모자란 까닭("견줄 수 있는 체결 주문이 N개로")과 권함, 모르는 판의 알림, 값의 표, 비운 날의 차례, 모르는 까닭만 있는 달의 결론 |
| [renderer/FillComparePanel.test.ts](../../../tests/unit/desktop/renderer/FillComparePanel.test.ts) | [5.12](#512-체결-견줌-화면)·[5.6](#56-메뉴): 예시 자료의 하루와 한 달, 바꾸는 단추 없음, 날과 달을 고르면 읽음, 비운 날, 주문이 없던 날과 체결 없는 달, 권함, 아직 없는 기능(예시 띠 없음), 위의 알림과 같은 글, 예외, 늦게 온 옛 하루, 저녁 일봉 수집 전의 달(`pending`), 모르는 판의 알림, 메뉴와 `#fills`, 함수가 없으면 메뉴 없음, 늘 보이는 한 줄 |
| [main/sample.test.ts](../../../tests/unit/desktop/main/sample.test.ts) | [4.4](#44-예시-자료): 예시 자료의 모양과 합(총액 = 현금 + 보유), 정지를 누르면 켜짐, 예시 회원 계정의 로그인·로그아웃과 실패 흉내, 이메일 가리기, 예시 키 관리의 열두 개 키와 넣기·지우기, 실패 흉내, 예시 모델 자료가 실제 `catalog` 모양(견줄 기준의 `metrics`, 전략 시도, 수 `predictions`, 운용 구간의 `number`·`training`), 예시 자동 투자(처음 켜짐, 끄고 켬, 이미 그 상태면 기록 그대로, 장면 넷) |
| [main/ipc.test.ts](../../../tests/unit/desktop/main/ipc.test.ts) | [4.5](#45-ipc와-그림-남기기): 채널 등록, 앱 밖에서 보낸 요청 거절(다른 `file:` HTML과 프레임 없음 포함, `isAppPage`의 쿼리·경로, 설치 경로의 특수 글자), 정지 예외는 `maybe`, 까닭 검사, 예외를 실패로 바꿈, preload가 내놓는 함수와 채널 이름이 같고 토큰을 다루지 않음; [4.6](#46-회원-계정): 네 채널 등록, 앱 밖 거절, 이메일·비밀번호 검사, 예외를 비밀번호 없이 실패로 바꿈, preload가 아홉 함수만 내놓고 콘솔·저장소를 쓰지 않음; [4.7](#47-키-관리): 세 채널 등록, 앱 밖 거절, 모르는 이름·틀린 값은 엔진을 부르지 않음, 예외를 값 없이 실패로 바꿈; [4.8](#48-모델-관리): 세 채널 등록, 앱 밖 거절, 틀린 종류·번호는 엔진을 부르지 않음, 예외를 `bad_response`로, preload가 열여섯 함수만 내놓고 시작 화면의 채널은 인자가 없음; [4.9](#49-엔진-띄우기): 네 채널 등록, 화면이 보낸 인자(명령 글)를 넘기지 않음, 앱 밖 거절, 예외, 자동 투자의 두 채널과 앱 화면만 받음, 틀린 인자는 엔진을 부르지 않음, 예외를 바꿈, preload의 두 함수 |
| [renderer/dashboard.test.ts](../../../tests/unit/desktop/renderer/dashboard.test.ts) | [5.2](#52-표시-규칙): 금액과 비율의 표시, 모르는 값, 계좌 종류의 띠, 현금 비중, 오늘 바뀐 금액과 입출금, 오늘이 아닌 계좌 조회의 제목, 비중 차이, 그래프, 주문 줄(증권사 거부·취소는 접수가 아님), 안전 요약(설정 오류, 주문 기록만 깨짐, `halted` 없음은 모름), 정지 결과의 글, 연결 실패에 마지막 자료 남기기 |
| [renderer/auth.test.ts](../../../tests/unit/desktop/renderer/auth.test.ts) | [5.4](#54-회원-계정-화면): 엔진 API 2.12의 13개 `code`와 연결 실패 넷의 글(하나라도 빠지면 실패), 모르는 `code`, 결과 줄, 상태마다의 제목 |
| [renderer/AuthPanel.test.ts](../../../tests/unit/desktop/renderer/AuthPanel.test.ts) | [5.4](#54-회원-계정-화면): 로그인하지 않은 상태와 쓰임, 로그인·가입·로그아웃 성공, 틀린 비밀번호, 이미 있는 이메일, 연결 안 됨과 설정 없음, 상태를 읽지 못함, 예외, 비밀번호가 보내기 전에 지워지고 화면·저장소·콘솔에 남지 않음, 로그인하지 않고 긴급 정지, 계정 함수가 없으면 칸이 없음, `signed_in`의 `problem`, 요청 중 탭 막기, 배치(탭, 이름표, 보내는 단추 하나); [5.6](#56-메뉴): App에서 로그인 중에 메뉴를 옮겼다 와도 결과 줄이 남음, 떠나면 숨은 화면의 비밀번호 칸이 비고 이메일은 남음, 떠난 동안 세션이 끊기면 돌아와 결과 줄을 지움(읽지 못하면 남김), 늦게 온 옛 로그인 상태를 버림 |
| [renderer/keys.test.ts](../../../tests/unit/desktop/renderer/keys.test.ts) | [5.5](#55-키-관리-화면): 엔진 API 2.16의 여덟 `code`와 연결 실패 다섯의 글(하나라도 빠지면 실패), 모의·실전 묶음, 들어 있음·바꾼 날·쓰는 서비스, 확인이 필요한 때, 결과와 상태의 글 |
| [renderer/KeysPanel.test.ts](../../../tests/unit/desktop/renderer/KeysPanel.test.ts) | [5.5](#55-키-관리-화면)·[5.6](#56-메뉴): 모의 앱 키에 실전 키를 넣지 말라는 글, 요청 중 메뉴를 옮겨도 결과와 명령이 남음, 줄의 내용과 모의·실전의 색과 말, 실전 주문 단추 없음, 값이 보내기 전에 지워지고 화면·저장소·콘솔·결과에 남지 않음, 매매에 닿는 키의 확인과 닿는 곳의 명령, 지우기 확인과 취소, 실패의 까닭마다, 예외, 보관소 깨짐·목록 못 읽음, 메뉴를 옮겨도 계좌 띠와 긴급 정지가 보이고 됨, 키 함수가 없으면 메뉴에 없음, 화면을 떠나면 보내지 않은 값과 입력 단계가 지워지고 결과 줄과 명령은 남음, `timeout`·`dropped` 뒤 다시 읽는 동안 옛 목록의 읽는 중 표시와 다 읽은 뒤 지움, 바뀐 것이 확실한 실패에는 표시하지 않음 |
| [renderer/autoTrading.test.ts](../../../tests/unit/desktop/renderer/autoTrading.test.ts) | [5.9](#59-자동-투자-칸): 켜짐·꺼짐과 바꾼 시각·곳·까닭, 읽지 못하면 모름(끄기만), 망가진 파일의 꺼짐과 까닭, 켜짐인데 긴급 정지 중, 끄기·켜기의 확인 글(/resume, 그날 주문은 다시 나가지 않음, 정지 상태 모름), 바뀜·이미 그 상태·거부(code마다)·모름의 글, 모름 뒤 다시 읽은 결과, 끄기 확인의 긴급 정지 안내, 낡은 엔진(404), 늦게 바뀜에 대비한 두 번째 읽기의 글 |
| [renderer/AutoTradingPanel.test.ts](../../../tests/unit/desktop/renderer/AutoTradingPanel.test.ts) | [5.9](#59-자동-투자-칸): 확인 뒤에만 바꿈과 취소, 긴급 정지가 켜진 때 켜기, 실계좌 거부, 시간 초과 뒤 다시 읽음, 예외와 다시 읽기 실패의 모름, 읽지 못함의 모름, 예시 자료의 칸과 안전 칸의 한 줄, 긴급 정지와 다른 자리·색, 답이 없고 다시 읽어도 그대로면 잠시 뒤 한 번 더 읽음, 그 늦은 답이 새 요청과 새 읽기의 글을 덮지 않음, 나중에 읽은 상태가 다르면 결과 글을 지움, 낡은 엔진; [5.6](#56-메뉴): App에서 끄는 중에 메뉴를 옮겼다 와도 결과 줄이 남음, 숨은 동안 계좌 자료를 읽어도 자동 투자는 읽지 않음, 돌아오면 한 번 읽어 실제 상태를 보임, 떠날 때 확인 칸과 까닭을 닫음, "모름"이 되면 켜기 확인을 닫고 보내지 않음, App에서 켜기 확인을 열고 떠났다가 엔진이 꺼진 뒤 돌아와도 켤 수 없음 |
| [renderer/models.test.ts](../../../tests/unit/desktop/renderer/models.test.ts) | [5.7](#57-모델-관리-화면): 수익률의 한 줄(기간, 비용, 같은 기간 지수), 기간이나 지수가 없으면 숫자를 보이지 않음, 운용의 `net_return`은 비용과 무위험을 뺀 하루 평균으로 숨기지 않음, 지수 값이 없으면 까닭, `reward`는 효용이라 %가 아니고 수익률 칸에 없음, 구간별 `rewards`와 `baselines`의 시험 기간과 하루 평균, 평가한 홀드아웃의 기간·비용·까닭·정보 비율, 견줄 기준의 기간·비용 곁 지표(kospi는 비용 없음), 상태·종류의 이름, 모델과 성적의 글, 최종 시험 구간 있음·없음·모름, 시도 횟수와 우연의 기준, 구간 성적, 견줄 기준, 설정과 목표 파일이 다름, 목표 파일 없음, 실패 글, 실제 `catalog` 출력의 모양([catalogOutput.ts](../../../tests/unit/desktop/renderer/catalogOutput.ts))으로 빌려 온 예측 번호·규칙의 우리말 이름·전략 시도의 전략과 지금 정책·견줄 기준의 `metrics`·구간 날짜·영어 까닭을 우리말로·kospi의 비용 표시가 한 번·"예측 N번이 본 적 있음"·우연의 기준이 없으면 "넘었는지 모름", 운용 모델의 네 상태(쓰지 않음, 모름, 설정에만 있음, 설정 번호 모름), 최대 낙폭은 늘 빼기·회전율과 비중에 + 없음·음수의 `−`, 주요 지표 다섯과 접는 칸(우리말 이름, 모르는 지표는 원래 이름), 지수 자신의 줄에 "같은 기간 KOSPI" 없음, 운용 깎은 값의 기간과 기간 모름, 초과수익 상관의 이름과 자리, 모양이 틀린 항목을 건너뜀, 엔진의 글 표시와 빈칸 있는 경로, `shutting_down`, 전략 이름, `null` 판·수, 옛 자료 경고(없음·`null`·표시·생존 종목만·모양이 틀림, 지금 쓰는 모델의 두 줄) |
| [renderer/catalogOutput.ts](../../../tests/unit/desktop/renderer/catalogOutput.ts) | 테스트 자료: 실제 `catalog list\|show\|current` 출력을 본뜬 실험·전략·운용 시도와 지금 쓰는 모델(목표 폴더 모름 포함). models.test.ts가 쓴다 |
| [renderer/ModelsPanel.test.ts](../../../tests/unit/desktop/renderer/ModelsPanel.test.ts) | [5.7](#57-모델-관리-화면)·[5.6](#56-메뉴): 예시 자료로 지금 쓰는 모델·목록·자세히·운용 시도 탭, 깨진 기록과 실패한 시도, 바꾸는 단추 없음과 바꾸는 방법, 설정 불일치 띠, 실험 기록 설정 없음, 예외와 늦게 온 옛 목록, 모델 화면에서도 긴급 정지가 됨, 모델 함수가 없으면 메뉴에 없음, 전략 시도의 전략·지금 정책 줄과 "넘었는지 모름", 운용 시도의 빌려 온 예측 번호와 "예측 N번이 본 적 없음", 수익률 칸 이름의 비교 기간과 자세히의 비교 기간·검증 구간 전체 두 줄, 목록·구간의 `null` 항목을 건너뛰고 수를 알림, 옛 자료 경고가 목록·자세히·지금 쓰는 모델에 보이고 표시 없는 시도에는 없음, 모양이 틀린 표시를 숨기지 않음 |
| [renderer/setup.test.ts](../../../tests/unit/desktop/renderer/setup.test.ts) | [5.8](#58-시작-화면): 떠 있음·붙음·띄우는 중의 알림, 종료 코드 2·4·5·그 밖의 제목과 할 일, 명령 없음·토큰 없음·출력 없음·도중에 죽음, 다시 확인이 5면 크게 알림, "같다"는 0·3이고 컨테이너가 `running`·`stopped`이고 위험 관리 설정이 있을 때만, 시간 초과·띄우지 못함·떠 있지 않음·예외·다른 코드·견줄 컨테이너 없음·위험 관리 없음은 "확인하지 못했다"와 텔레그램 정지, 다시 확인한 경고, `stopped`의 말, 항목의 묶음(준비됨·할 일·확인 필요·건너뜀·모름), 다시 로그인·켜기, 실패 글, 빈 설정의 쉬운 글과 고칠 파일(`settingNotes`, 변수 이름만 쓰지 않음), 설정의 쉬운 이름, 엔진 알림에서 엔진의 경고 앞에 둠 |
| [renderer/SetupPanel.test.ts](../../../tests/unit/desktop/renderer/SetupPanel.test.ts) | [5.8](#58-시작-화면)·[5.6](#56-메뉴): 항목 묶음과 설치 차례, 관리자 명령과 `.env` 채우기는 복사만(돌리는 단추 없음), 복사 실패, 준비 확인 실패와 다시 확인, 매매 컨테이너·폴더·다시 확인, 장면마다 시작 화면으로 옮기고 까닭(5는 텔레그램 정지)과 다시 띄우기, 붙음은 계좌에 머묾, 시작 화면에서도 긴급 정지가 되고 정지 뒤 다시 확인해 폴더가 다르면 크게 알림, 확인하는 중, 같으면 작게 같다고, 견줄 컨테이너 없음·예외·엔진 없음은 확인하지 못했다고 크게, 붙은 엔진을 끄는 명령은 복사만, 시작 함수가 없으면 메뉴와 알림이 없음 |
| [renderer/App.test.ts](../../../tests/unit/desktop/renderer/App.test.ts) | [5.1](#51-화면-구성)·[5.3](#53-상태마다의-모습): 붙은 칸의 높이를 따르는 `scroll-padding-top`([5.6](#56-메뉴)), 모의와 실제의 띠, 빈 자료, 깨진 자료, 연결 실패와 마지막 자료, 주 프로세스 없음, 정지는 확인을 눌러야만 부름과 취소, 정지 실패 글, 정지 예외도 실패로 보임, 새 자료에서 정지가 꺼져 있으면 "정지했다." 지움, 다른 길로 정지가 켜지면 실패 글 지움, 늦게 온 옛 응답 버림, 설정 오류는 해제 명령 없이 정지 단추를 남김, 정지 여부 모름, 오늘이 아닌 계좌 조회의 제목, 화면에 토큰이 닿지 않음 |


## 8. 설치 패키지와 배포

[로드맵의 M7-T5](../../prospective/Roadmap.md)는 개발 도구가 없는 Mac과 Ubuntu에서 RoboFramework 데스크톱 앱을 설치하고 앱 메뉴에서 켤 수 있게 한다. 패키지에는 앱과 Electron 실행 환경이 들어간다. 매매 서비스는 Docker에서 돌고, 설치 앱이 붙을 엔진 API는 [8.4](#84-설치한-앱과-엔진-api의-연결)에 따라 운영 담당이 따로 준비한다. 앱 설치와 실행에 Node.js, npm, Python, uv, Git 체크아웃이 필요 없어야 한다. 6절의 실행 명령은 개발용이다. 첫 검토는 이 설계이고, 이후 만든 시험 패키지는 로컬 검증에 쓰며 GitHub Releases 게시 시점은 따로 정한다.

### 8.1 패키지 도구와 형식

| 도구 | 쓸 수 있는 방법과 선택 |
| --- | --- |
| Electron Forge와 OS 패키징 도구 | **추천.** Forge의 Package 단계로 앱 빌드와 Electron을 묶는다. Mac은 OS의 `hdiutil`로 디스크 이미지를 만든다. Ubuntu는 앱 전용 AppArmor 프로필의 설치·제거를 넣기 위해 Forge의 패키지 디렉터리를 Debian 패키징 도구에 넘긴다. [Forge 빌드 단계](https://www.electronforge.io/core-concepts/build-lifecycle), [Apple의 macOS 배포 안내](https://developer.apple.com/macos/distribution), [Forge deb](https://www.electronforge.io/config/makers/deb) |
| electron-builder | DMG, deb, AppImage를 한 도구로 만들 수 있다. 여러 Linux 형식을 함께 제공할 때 유리하다. 이번 설계에서는 Ubuntu 권한 파일의 생명주기를 Debian 쪽에서 직접 관리하고, 새 버전 알림은 설치 도구와 독립시킨다. [electron-builder 대상 안내](https://www.electron.build/docs/targets/) |

| 운영체제와 형식 | 설치 경험과 선택 |
| --- | --- |
| Mac `.dmg` | **추천.** 디스크 이미지를 열어 앱을 응용 프로그램 폴더에 복사하고 Finder나 Launchpad에서 켠다. ZIP도 앱 번들을 담을 수 있지만 압축을 푼 뒤 사용자가 놓을 자리를 정한다. 디스크 이미지 형식 자체에는 개발자 인증 효과가 없다. [Forge DMG](https://www.electronforge.io/config/makers/dmg), [Apple의 macOS 배포 안내](https://developer.apple.com/macos/distribution/) |
| Ubuntu `.deb` | **추천.** APT나 로컬 deb 설치를 지원하는 그래픽 설치기를 쓴다. 패키지 관리자가 시스템 라이브러리, 앱 메뉴 항목과 권한 프로필을 함께 설치·갱신·제거한다. 관리자 인증은 일반적인 패키지 설치에서 이뤄지고 설치한 앱은 일반 사용자로 켠다. [Forge deb](https://www.electronforge.io/config/makers/deb) |
| Ubuntu AppImage | 파일 하나를 옮겨 쓸 수 있다. 실행 권한과 FUSE가 필요할 수 있고 사용자가 옮기는 경로는 앱 전용 AppArmor 프로필에 고정하기 어렵다. 첫 설치 형식은 시스템이 위치와 권한 프로필을 함께 관리하는 deb로 정한다. [AppImage의 FUSE 안내](https://docs.appimage.org/user-guide/troubleshooting/fuse.html), [Ubuntu 24.04의 사용자 이름공간 제한](https://documentation.ubuntu.com/release-notes/24.04/#unprivileged-user-namespace-restrictions) |

빌드는 해당 OS의 깨끗한 환경에서 한다. 첫 검증 대상은 Apple Silicon Mac과 Ubuntu 24.04 LTS amd64다. Intel Mac용 x64는 같은 DMG 형식으로 따로 만들어 지원되는 macOS에서 설치·실행을 검증한 뒤 지원 대상에 올린다. 버전은 앱의 `package.json`에서 가져오고 빌드 기록에 Git 커밋, Electron 버전, OS와 아키텍처를 남긴다.

### 8.2 Mac 서명과 공증

| 배포 방식 | 사용자가 겪는 일 | 비용과 운영 |
| --- | --- | --- |
| Developer ID 서명과 공증이 없는 시험판 | DMG를 열 수 있어도 다운로드한 앱을 처음 열 때 Gatekeeper가 개발자를 확인할 수 없거나 악성 소프트웨어 검사 여부를 확인할 수 없다고 막을 수 있다. 배포처와 파일을 확인한 시험 참가자는 macOS가 허용하는 경우 시스템 설정의 ‘개인정보 보호 및 보안’에서 해당 앱 하나에 대해 “그래도 열기”를 선택할 수 있다. 관리형 Mac 정책에 따라 이 선택이 없을 수 있다. | Developer ID 멤버십 비용이 들지 않는다. 경고가 나타나는 경우를 시험하고 참가자에게 설치 경로를 안내해야 한다. [Apple의 앱 열기 안내](https://support.apple.com/ko-kr/102445) |
| Developer ID Application 서명과 Apple 공증 | Gatekeeper가 서명한 배포자를 확인하고 공증 기록을 확인한다. 첫 실행 확인은 여전히 나타날 수 있다. 공증 티켓을 배포 산출물에 붙여 오프라인 설치도 시험한다. | Apple Developer Program은 **멤버십 1년당 미화 99달러**이며 실제 지역 가격은 다를 수 있다. Mac 빌드 환경, 인증서와 개인 키 보관, 서명·공증·티켓 검사 운영이 필요하다. [Apple 멤버십 가격](https://developer.apple.com/programs/enroll/), [Developer ID 인증서](https://developer.apple.com/help/account/certificates/create-developer-id-certificates/), [Apple 공증 절차](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution/) |

Apple Silicon에서 기본 arm64 코드를 실행하는 데 필요한 ad hoc 서명은 시험 산출물에 남기고 완성한 번들에서 확인한다. 이 서명은 배포자 신원을 증명하는 Developer ID와 별개다. 공개 배포에는 Developer ID 서명, Hardened Runtime, 공증과 티켓 검사를 추천한다. 이 설계 단계의 범위는 비교까지다. [Apple Silicon의 코드 서명](https://support.apple.com/guide/security/rosetta-2-on-a-mac-with-apple-silicon-secebb113be1/web), [Electron의 코드 서명 안내](https://www.electronjs.org/docs/latest/tutorial/code-signing)

### 8.3 Ubuntu에서 샌드박스가 켜진 채 실행하기

Ubuntu 24.04 LTS는 AppArmor로 권한 없는 사용자 이름공간 생성과 그 안의 사용을 제한한다. deb는 앱의 실제 실행 파일을 관리자가 소유하고 일반 사용자가 바꿀 수 없는 고정 경로에 설치한다. 패키지는 Ubuntu가 안내하는 실행 파일별 AppArmor 프로필로 그 경로에만 `userns`를 허용한다. 이 프로필의 적용 범위는 설치본의 실행 파일 하나로 검증한다. `dh_apparmor`로 설치와 갱신 때 프로필을 불러오고 제거 때 그 패키지가 관리하는 프로필을 해제한다. 그렇게 하면 사용자가 [4.13](#413-샌드박스-확인)의 `chrome-sandbox` 소유자와 권한을 따로 바꾸지 않고도 Chromium의 사용자 이름공간 샌드박스를 사용할 수 있다. [Ubuntu 24.04 AppArmor 정책](https://documentation.ubuntu.com/release-notes/24.04/#unprivileged-user-namespace-restrictions), [Ubuntu의 dh_apparmor](https://manpages.ubuntu.com/manpages/noble/man1/dh_apparmor.1.html), [Electron 프로세스 샌드박스](https://www.electronjs.org/docs/latest/tutorial/sandbox)

설치 시험에서 프로필이 바로 그 실행 파일에 적용되는지 확인한다. 일반 사용자가 앱 메뉴로 켰을 때 렌더러의 `process.sandboxed`와 커널의 이름공간·seccomp를 각각 확인한다. 프로필 적용 실패는 설치 오류로 알린다. 전역 AppArmor와 커널 설정, Electron의 렌더러 샌드박스 상태는 유지한다. [Electron 프로세스 상태](https://www.electronjs.org/docs/latest/api/process#processsandboxed-readonly)

### 8.4 설치한 앱과 엔진 API의 연결

매매 서비스는 Docker에서 돈다. 지금은 저장소에서 실행한 앱이 `uv run`으로 엔진 API를 띄우고 저장소의 `.env`로 설정한다([4.9](#49-엔진-띄우기)). 설치 앱에 연결할 API는 Ubuntu의 사용자 systemd 서비스로 따로 띄울 계획이다. 운영 담당은 설치 앱 구현에 앞서 서비스 구성 파일과 시작 절차를 만든다. API는 Ubuntu의 루프백에만 열고 매매 서비스와 같은 계좌 폴더와 위험 관리 설정을 사용한다. [엔진 API 실행 제약](EngineApi.md#4-켜기)

설치 앱은 별도로 실행 중인 엔진 API에 붙는다. 기본 주소는 `http://127.0.0.1:8731`이고 주 프로세스가 [4.3](#43-엔진-api-부르기)의 로컬 주소와 토큰 검사를 따른다. 앱 설정에는 주소와 토큰 파일 위치를 저장한다. API를 켤 때마다 토큰이 바뀌므로 주 프로세스는 다시 연결할 때 토큰 파일을 새로 읽어 인증한다. 긴급 정지 요청도 파일을 새로 읽어 보낸다. 토큰 값은 루프백 인증에만 쓰고 앱 설정, 화면, 로그에 남기지 않는다. 앱과 API의 시작·종료는 따로 관리한다. [엔진 API 인증](EngineApi.md#31-인증)

**Mac에서 실제 계좌를 보거나 긴급 정지할 때**는 SSH 로컬 포트 전달로 Mac의 루프백 주소를 Ubuntu의 엔진 API에 잇는다. 앱에는 전달 포트의 로컬 주소와 해당 Ubuntu API의 현재 토큰을 담은 보호된 로컬 파일을 지정한다. 운영 담당의 시작 절차에는 API 재시작 뒤 Mac 쪽 토큰 파일을 갱신하는 방법도 넣는다. Mac에서 개발용으로 직접 띄운 API의 긴급 정지는 Ubuntu의 매매 서비스에 닿지 않는다. [OpenSSH 포트 전달](https://man.openbsd.org/ssh#L)

설치 앱의 주 프로세스는 첫 연결, 연결 설정 변경, 연결 복구 때 인증이 필요한 [`GET /v1/health`](EngineApi.md#21-get-v1health)에서 `api_version`을 확인한다. 처음 지원하는 API 버전은 1이다.

| 상태 | 화면과 동작 |
| --- | --- |
| 호환 API | 기능을 연다. 앱 버전과 `engine_version`은 정보 화면에 표시한다. 호환 API에서 선택 기능 경로만 404면 그 기능에만 엔진 버전 안내를 보인다. |
| 지원 밖의 API 버전 | “앱과 엔진 API 버전이 맞지 않습니다”를 띄우고 설치된 앱 버전, 엔진 버전, 받은 API 버전과 앱이 지원하는 API 버전을 표시한다. 호환되는 앱 또는 엔진 API로 맞춘 뒤 ‘다시 연결’할 수 있게 한다. |
| 연결 또는 토큰 문제, 건강 확인 응답을 읽을 수 없음 | “엔진에 연결할 수 없음”, “엔진 토큰 확인 필요”, “엔진 API 호환 여부를 확인할 수 없음”을 나누어 보인다. 설정과 다시 연결로 돌아갈 수 있다. |

호환이 확인되기 전에는 일반 상태 조회와 긴급 정지 이외의 변경 요청을 잠근다. 이전 연결의 상태와 늦게 도착한 응답은 버리고, 안전 상태는 ‘정지 여부 모름’으로 표시한다.

**매매 서비스와 같은 폴더인지 확인한다.** 인증된 [`GET /v1/engine-check`](EngineApi.md#230-get-v1engine-check)의 제한 시간은 65초다. 주 프로세스는 연결을 새로 확인할 때마다 늘어나는 번호를 화면에 보낸다. 화면은 그 번호가 바뀌면 폴더 상태와 진행 중이던 확인을 지우고 다시 묻는다. 긴급 정지 뒤에는 엔진에서 받은 시각과 `checked_at`을 견준다. 처음 정지를 걸었으면 새 정지 파일의 `halted_at`을 쓰고, 그 시각이 없거나 이미 정지해 있었으면 응답의 `Date`를 쓴다. `Date`는 초 단위이므로 그 초가 끝난 뒤 시작한 확인을 받는다. 앞서 시작한 확인이면 ‘확인하는 중’을 유지하며 한 번 더 묻고, 다시 앞서거나 시각을 확인할 수 없으면 ‘확인하지 못했습니다’를 보인다.

정지 응답에는 요청에 쓴 주소·토큰 파일 위치·토큰 값의 번호를 담는다. 이 번호는 연결 세션 없이 정지를 보낼 때도 정해지며, 연결을 다시 열거나 파일 선택을 취소해도 접속 정보가 같으면 바뀌지 않는다. 정지 응답을 표시하는 동안 그 요청의 폴더 확인도 계속 표시한다. 접속 정보가 같으면 새 연결에서도 정지 시각을 기준으로 다시 묻는다. 접속 정보가 달라졌거나 정지 요청과 현재 접속 정보를 맞춰 볼 수 없으면 ‘이 정지가 매매 서비스에 닿았는지 확인하지 못했습니다. 매매를 멈춰야 하면 텔레그램에서 `/halt`를 보내세요.’를 보인다.

정지 요청의 응답이 끊긴 뒤 API가 `halted: true`로 답하면 엔진의 정지 상태를 표시한다. 설치 앱은 그 상태를 읽은 뒤에도 요청 결과와 폴더 확인을 남긴다. API와 매매 서비스의 폴더가 다르거나 정지가 매매 서비스에 닿았는지 확인할 수 없으면 어느 화면에서나 텔레그램 `/halt`를 안내한다.

설치 앱에서 긴급 정지 요청이 실패한 뒤 같은 접속 정보로 읽은 안전 상태가 `halted: true`이면, 실패 문구를 ‘엔진은 정지 상태입니다.’로 바꾼다. 정지 후 확인에서 같은 폴더임을 확인하지 못했으면 ‘매매 서비스에 닿았는지는 확인하지 못했습니다. 매매를 멈춰야 하면 텔레그램에서 `/halt`를 보내세요.’를 함께 보인다.

| 응답 | 시작 화면과 정지 결과 옆의 표시 |
| --- | --- |
| `status: "same"`, `reason: null`, 빈 `findings` 배열 | ‘엔진 API와 매매 서비스가 같은 폴더를 씁니다.’ `same`과 다른 칸이 어긋나면 확인하지 못한 것으로 표시한다. |
| `status: "different"` | ‘엔진 API와 매매 서비스가 다른 폴더를 씁니다. 앱의 정지가 매매 서비스에 닿지 않을 수 있습니다.’와 텔레그램 `/halt` 안내. |
| `status: "unknown"`, HTTP 404, 시간 초과, 연결 오류 또는 읽을 수 없는 응답 | ‘매매 서비스와 같은 폴더를 쓰는지 확인하지 못했습니다.’와 텔레그램 `/halt` 안내. 첫 응답을 기다리는 동안에도 폴더가 같다고 표시하지 않는다. |

**호환 여부와 관계없이 긴급 정지를 시도한다.** API 버전이 맞지 않거나 호환 여부를 모를 때도 단추를 누를 수 있다. 확인을 누르면 `GET /v1/health`와 `GET /v1/engine-check`의 결과를 기다리지 않고, 기존 루프백 주소와 토큰 검사에 따라 [`POST /v1/safety/stop`](EngineApi.md#27-post-v1safetystop)을 보낸다. 보낼 주소나 읽을 수 있는 토큰 파일이 없으면 보내지 못한 까닭을 알린다. [4.3](#43-엔진-api-부르기)의 결과 구분을 그대로 써서 응답으로 정지가 확인되면 API가 확인한 결과를 보인다. 명시적인 거부나 실패는 그 까닭을, 시간 초과·끊김·해석할 수 없는 응답은 결과를 모른다고 보인다. 실패했거나 모르면 ‘정지되지 않았을 수 있음’과 텔레그램에서 `/halt`를 보내는 방법을 함께 보인다. [5.8](#58-시작-화면)에서는 이 결과와 폴더 확인 결과를 함께 보인다. [`GET /v1/safety`](EngineApi.md#26-get-v1safety)의 `halted: null`은 기존과 같이 ‘정지 여부 모름’으로 보인다.

### 8.5 새 버전 알림

공개 배포가 승인된 뒤 설치 앱의 주 프로세스는 공식 GitHub 저장소의 공개 릴리스 목록을 인증 없이 읽는다. 승인 전 빌드에서는 자동 확인과 수동 확인 모두 꺼 둔다. 앱 배포 태그는 `desktop-v<버전>`으로 고정한다. 정식 앱 릴리스 중 현재 OS·아키텍처의 패키지가 있고 설치한 앱보다 SemVer가 높은 최신 판만 알린다. 앱 버전 확인은 계좌나 엔진 연결과 독립이다. 지금은 가짜 릴리스 응답으로 동작을 시험한다. [GitHub 릴리스 목록 API](https://docs.github.com/en/rest/releases/releases#list-releases), [node-semver](https://github.com/npm/node-semver)

앱을 켰을 때 하루 한 번 확인하고 정보 화면의 ‘새 버전 확인’으로도 읽을 수 있게 한다. 검사에는 제한 시간을 두고, 요청 한도를 넘겼으면 다시 확인할 수 있는 시각까지 기다린다. 응답 헤더가 정한 대기는 최대 하루다. “새 앱 버전 … 사용 가능”과 ‘릴리스 보기’를 제공한다. 릴리스 보기는 확인한 공식 저장소의 페이지를 시스템 브라우저에서 연다. 사용자가 설치 파일을 골라 직접 설치한다. 응답 실패와 공개 앱 릴리스가 아직 없는 경우를 구분하고, 응답을 못 받았을 때 “최신 버전”이라고 단정하지 않는다.

### 8.6 패키지 내용 검사와 설치 시험

- 깨끗한 체크아웃에서 기존 빌드를 한 뒤 허용 목록을 따라 별도 작업 폴더를 만든다. 앱 빌드 출력, 실행에 필요한 의존성, 공개 아이콘과 라이선스, 패키지 메타데이터만 넣는다. Vite 빌드와 패키징의 환경 변수도 공개 빌드값으로 한정한다. 개인 설정과 기록을 작업 폴더에 복사할 필요가 없는 흐름을 먼저 만든다.
- 최종 DMG를 읽기 전용으로 열고 deb는 설치 스크립트를 실행하지 않고 풀어 파일 목록을 검사한다. 내부 `app.asar`와 풀린 리소스, deb의 제어 파일·설치 스크립트, 번들된 JS·설정·맵을 함께 검사한다. 목록에 없는 앱 파일, 경로 바깥을 가리키는 링크, `.env`류, `private/`, Git 정보, 키·토큰·세션·계좌 파일을 걸러낸다. [Electron ASAR](https://github.com/electron/asar)
- 압축을 푼 산출물에 Gitleaks와 프로젝트 전용 검사를 함께 돌린다. 토큰·키·계좌번호 형태, 개인 이메일과 홈 경로, 개발자의 절대 작업 경로, 등록한 가짜 누출 표식을 확인한다. OS의 설치 경로처럼 공개가 필요한 자리만 구체적으로 허용한다. 발견한 원문은 로그에 적지 않고 상대 파일 위치와 규칙 이름만 남긴다. 금지 파일이나 가짜 누출 표식을 일부러 넣은 시험에서 검사가 실패하는지도 본다. [Gitleaks](https://github.com/gitleaks/gitleaks)
- 각 대상의 깨끗한 OS에서 개발 도구와 저장소 없이 설치·실행·재실행·제거를 확인한다. 설치 앱에서 준비 확인, 엔진 띄우기, 폴더 다시 확인이 숨겨지고 관련 명령이 실행되지 않는지 본다. 연결 설정과 ‘다시 연결’, 폴더를 확인하지 못했다는 안내가 보이는지 확인한다. 저장소에서 실행한 개발용 앱에서는 기존 세 동작을 확인한다.
- Ubuntu의 사용자 systemd 서비스로 가짜 데이터를 쓰는 API를 띄워 첫 연결과 앱 종료 뒤 API 유지, 외부 호스트의 API 직접 접근 거부를 확인한다. Mac에서 SSH를 통해 연결한 경우와 Mac의 개발용 API에 붙은 경우를 견준다. API를 다시 띄워 토큰 파일 내용이 바뀌면 ‘다시 연결’이 새 토큰을 읽고 늦게 온 이전 응답이 화면을 덮지 않는지 본다.
- `GET /v1/engine-check`의 `same`, `different`, `unknown`, HTTP 404, 응답 지연과 시간 초과를 시험한다. 60초에 온 답을 받을 수 있고, `same`을 받은 현재 연결에서만 폴더가 같다고 표시하는지 확인한다. `GET /v1/safety`의 `halted: null`은 ‘정지 여부 모름’으로 보이는지 확인한다.
- API 버전이 지원 범위 밖이거나 호환 여부를 모를 때, 그리고 폴더 확인의 답을 기다릴 때 긴급 정지 단추로 `POST /v1/safety/stop`이 바로 보내지는지 확인한다. 호환 여부를 모르면 긴급 정지 외의 변경은 계속 막혀야 한다. 정지 확인, 명시적 실패, 시간 초과·끊김·해석할 수 없는 응답을 넣어 결과를 구분하고, 실패와 모름에서 ‘정지되지 않았을 수 있음’과 텔레그램 `/halt`가 보이는지 확인한다. API에서 정지를 확인했어도 폴더가 같은지 모를 때 매매 서비스에 닿았다고 표시하지 않는지 확인한다.
- 새 버전 알림은 새 판·같은 판·네트워크 실패의 가짜 응답으로 시험한다. Ubuntu 설치 시험에는 8.3의 샌드박스 판정을 포함한다.

### 8.7 구현 때 추가할 도구와 의존성

| 이름 | 쓰는 곳과 까닭 |
| --- | --- |
| `@electron-forge/cli` | 빌드 환경에서 Electron 앱 번들을 만든다. |
| `dpkg`의 `dpkg-buildpackage`·`dpkg-deb`, `debhelper`, `dh-apparmor` | Ubuntu 빌드 환경에서 패키지 작성과 내용 검사를 하고, 패키지가 AppArmor 프로필 생명주기를 관리한다. |
| `semver`, `@types/semver` | 실행 중 새 앱 버전과 현재 버전을 비교하고 TypeScript에서 그 호출을 검사한다. |
| `@electron/asar`, `gitleaks` | 검증 환경에서 앱 내부 묶음을 열고 산출물의 비밀 값 노출을 검사한다. |
| macOS 빌드 도구의 `ditto`, `hdiutil`, `codesign`, `notarytool`, `stapler` | Mac 앱의 서명을 유지하며 복사하고 DMG를 만들어 검사한다. 서명 배포가 승인되면 공증과 티켓 부착에 사용한다. |

추가 도구의 버전은 구현 PR에서 고정한다. 설치 사용자는 Electron이 들어 있는 앱과 OS 패키지 관리자가 설치하는 실행 라이브러리를 사용한다.

### 8.8 설치 앱 구현

- [createEngineSource](../../../src/desktop/main/engine.ts#createEngineSource)의 설치 앱 분기는 요청에 쓰는 [연결 설정과 상태](../../../src/desktop/main/installedTypes.ts)와 토큰을 함께 확인한다. 일반 요청은 같은 연결과 토큰으로 확인한 API 판을 요구하고, `stopTrading`은 그 판정을 거치지 않는다. 인증이나 연결이 끊기거나 설정이 달라지면 이전 연결의 늦은 응답을 버린다. `loadInstalledHealth`와 `loadEngineFolders`는 각각 설치 앱의 호환 판정과 폴더 상태를 제공한다.
- [createInstalledSettings](../../../src/desktop/main/installed.ts#createInstalledSettings)는 Electron의 사용자 데이터 폴더에 주소와 토큰 파일 위치를 저장한다. [writeInstalledJson](../../../src/desktop/main/installed.ts#writeInstalledJson)은 같은 폴더에서 임시 파일을 써 원자적으로 바꾼다. [registerInstalledHandlers](../../../src/desktop/main/installed.ts#registerInstalledHandlers)는 앱 창에서 온 요청만 받으며 토큰 파일 선택은 시스템 파일 선택 창에서 한다. 화면에는 주소와 파일을 선택했는지만 보낸다. [InstalledPanel.vue](../../../src/desktop/renderer/InstalledPanel.vue)는 주소, 토큰 파일, 다시 연결, API와 앱 버전, 폴더 상태를 보인다. 호환 확인 전 일반 화면의 조작을 막고 긴급 정지와 연결 설정을 사용할 수 있게 둔다.
- [createReleaseChecker](../../../src/desktop/main/releases.ts#createReleaseChecker)는 공식 저장소에서 현재 OS·아키텍처의 산출물이 있는 정식 `desktop-v<버전>`을 찾는다. 공식 릴리스 주소만 브라우저로 열며, 하루 한 번 자동으로 조회한 결과와 요청 한도를 따로 관리한다.
- `npm run package:desktop`([패키징 명령](../../../src/desktop/packaging/package.mjs))은 깨끗한 임시 앱 폴더에 새 빌드의 HTML, JS, CSS와 런타임 패키지를 복사해 Forge로 묶고, Mac에서 DMG, Ubuntu에서 deb를 만든다. `npm run verify:desktop-package -- <파일>`([verifyPackage](../../../src/desktop/packaging/verify.mjs#verifyPackage))은 최종 설치 파일에서 앱과 제어 파일을 꺼내 검사한다. 산출물은 `out/install/`에 둔다. Debian 원본은 `src/desktop/packaging/debian/`에 두고 `/opt/roboframework/roboframework-desktop` 전용 AppArmor 프로필을 설치한다. 패키징과 검사는 게시 권한 없이 로컬에서 실행한다.
- 빌드 환경에는 `npm ci`로 설치한 의존성과 `gitleaks`가 필요하다. Ubuntu 24.04 amd64에서는 `build-essential`, `dpkg-dev`, `debhelper`, `dh-apparmor`도 필요하다. Electron이 앱 안에서 쓰는 라이브러리는 패키지의 시스템 공유 라이브러리 제공 목록에 올리지 않는다. Mac의 빌드 명령은 아키텍처가 들어간 `RoboFramework-<버전>-macos-<아키텍처>.dmg`를, Ubuntu의 빌드 명령은 `roboframework-desktop_<버전>_amd64.deb`를 만든다. 검사를 통과한 산출물만 `out/install/`에 둔다.
- 개발용 앱과 설치 앱 모두 토큰을 최대 4 KiB의 보통 파일에서 읽고 2초 안에 읽지 못하면 엔진에 요청을 보내지 못했다고 알린다. 설치 앱의 시작 화면은 그룹이나 다른 사용자가 읽을 수 있는 권한을 경고한다. 연결 설정의 저장 실패와 파일 선택 취소를 구분한다. 설치 앱의 자동 투자 요청이 별도의 조회 실패와 겹쳐도 설정과 토큰이 같은 연결에서 보낸 켜기 성공 응답을 사용한다.
- [개인 자료 검사](../../../src/desktop/packaging/verify.mjs#findPrivateContent)는 저장소 절대 경로, 개인 메일, 계좌·토큰 모양과 일부러 넣은 누출 표식을 검사한다.
- [설치 앱 단위 시험](../../../tests/unit/desktop/main/installed.test.ts)은 가짜 API로 호환 확인과 정지의 독립성, 폴더 상태, 60초가 지난 응답과 다시 연결할 때의 토큰 교체를 검증한다. 주소·토큰 파일 저장과 공개 릴리스 확인도 외부 서비스 없이 시험한다.

## 9. 모의와 실전 계좌

[엔진 API 2.31](EngineApi.md#231-계좌를-고르는-경로)의 계좌 경로를 쓴다. 엔진 API 판은 1이다. 계좌 목록이 404이면 기존 모의 화면과 경로를 쓴다. 그 밖의 실패는 계좌 목록을 확인하지 못한 것이다. 계좌별 200 응답은 빈 자료와 읽지 못한 자료에도 요청한 `account`가 있어야 한다. 오류에 계좌가 있으면 요청한 계좌와 대조한다. 500·503·409에서 계좌가 필요한 경우와 공통 오류는 API 계약을 따른다.

- 상단의 ‘모의’와 ‘실전’ 중 처음에는 모의를 고른다. 계좌 상세는 하나씩 보인다. `partial`은 ‘일부 설정 누락’으로 표시하고, `not_given`은 선택할 수 없는 ‘실전’과 ‘이 엔진은 실전을 모릅니다’를 보인다. 계좌나 연결을 바꾸면 이전 상세와 늦게 온 응답을 거둔다. 새 연결에서는 계좌 목록을 다시 확인한다.
- 실전의 ‘오늘’에는 승인 요청, 매매 회차, 잠금, 허가를 서로 독립적으로 보인다. 모름은 중립색과 ‘모름’으로, 잠금은 붉은 자물쇠와 ‘실전 잠김’으로 보인다. 잠금 파일을 읽지 못해도 잠금은 켜져 있다. 잠긴 시각과 까닭, 컴퓨터의 `live clear` 안내를 둔다. `open`은 ‘잠금 없음’, `running`은 ‘매매 도는 중’이다. 회차 종료는 주문 성공의 뜻이 아니다. 상태 칸이 없더라도 읽은 허가와 잠금 상태를 보여 준다.
- 실전 메뉴의 승인 대기 표시는 그 계좌의 현재 응답에서 가져온다. 승인 기한은 한국 시각으로 쓰고, 남은 분은 `expires_at - as_of`에서 응답을 받은 뒤 단조 시계로 지난 시간을 빼서 구한다. 기한에 닿으면 ‘기한 지남 · 확인 중’을 보이고 바로 다시 읽는다. 답은 텔레그램에서만 한다. 실전 화면은 조회와 안전 동작만 제공한다.
- 긴급 정지와 자동 투자 끄기는 계좌 선택과 별도로 상단에 둔다. 확인에 ‘두 계좌 모두’를 밝힌다. 정지는 한 번의 `POST /v1/safety/stop`, 끄기는 한 번의 `PUT /v1/auto-trading`에 `{"enabled": false}`를 보낸다. 모의가 이미 꺼져 있어도 보낼 수 있다. 두 동작의 결과는 500 응답도 계좌별로 나눈다. 확인받지 못한 결과는 모름으로 표시하고 상태를 다시 읽는다. 계좌별 자동 투자 조작은 모의 켜기만 화면에 둔다.
- 폴더 확인의 `accounts`에서 계좌별 `halt`와 `auto_trading`을 각각 읽는다. 파일 공유 확인과 정지·끄기 요청의 결과는 따로 표시한다. 계좌 설정이나 폴더 확인이 끝나지 않아도 긴급 정지를 보낼 수 있다. 실전이 확인되지 않으면 텔레그램 `/halt`와 `/auto off 실전`을 해당 동작에 맞게 안내한다.
- 기존 엔진 404, 늦은 계좌 응답과 다른 계좌의 응답, 일부만 성공한 정지·끄기, 모름과 자료 없음, 이미 꺼진 모의에서 전체 끄기를 가짜 응답으로 시험한다. 예시 실행에서는 `ROBOFRAMEWORK_DESKTOP_SAMPLE_ACCOUNTS=1` 또는 브라우저의 `?sample=1&accounts=1`로 두 계좌 화면을 연다.

[계좌 계약](../../../src/desktop/main/accounts.ts)은 [계좌 이름](../../../src/desktop/main/accounts.ts#TradingAccount)과 [이름 검사](../../../src/desktop/main/accounts.ts#isTradingAccount), [계좌 설정](../../../src/desktop/main/accounts.ts#AccountEntry), [목록 결과](../../../src/desktop/main/accounts.ts#AccountsResult), [실전의 오늘](../../../src/desktop/main/accounts.ts#LiveToday)을 정한다. [계좌별 결과](../../../src/desktop/main/accounts.ts#AccountOutcomes)는 [정지 결과](../../../src/desktop/main/accounts.ts#AccountStopOutcome), [자동 투자 결과](../../../src/desktop/main/accounts.ts#AccountAutoOutcome), [파일 공유 상태](../../../src/desktop/main/accounts.ts#FileReach)를 담는 [계좌별 폴더 확인](../../../src/desktop/main/accounts.ts#AccountReachReport)에 쓰인다. [두 계좌의 동작 시험](../../../tests/unit/desktop/renderer/TradingAccounts.test.ts)은 가짜 HTTP 응답을 앱까지 전달한다.

### 9.1 국내·미국 보유와 잔고 예시

- 모의 잔고 `GET /v1/accounts/paper/balance`의 선택 항목 `market_snapshot`([MarketSnapshot](../../../src/desktop/main/contract.ts#MarketSnapshot))을 읽는다. `balances`는 통화별 현금과 보유 평가액, `positions`는 시장(`KR`, `US`), 이름, 티커, 거래소, 수량, 통화(`KRW`, `USD`), 해당 통화의 평가액을 담는다. `usd_krw_rate`는 1달러의 원화 값이다. 금액과 환율은 십진 문자열이며 미확인 값은 `null`이다.
- 이 항목을 받으면 원화와 달러의 예수금·보유 평가액을 각각 표시한다. 응답에 통화 행이나 예수금이 없으면 그 칸에 ‘조회 불가’를 표시한다. 보유 표에는 시장, 종목명, 티커, 거래소, 수량, 평가액, 통화를 표시한다. 이름이 없거나 공백이면 종목명 칸에 티커를 쓴다. 달러 평가액에 주어진 환율을 곱한 원화 환산액은 다른 칸에 둔다. 환율이나 평가액을 읽을 수 없으면 해당 칸에 ‘조회 불가’를 표시하고, 확인된 0은 금액으로 표시한다. 환산은 표시용이며 서로 다른 통화의 값을 합치지 않는다.
- 보유 표의 국내 조회 시각은 계좌 응답의 `as_of`를, 미국 조회 시각은 `market_snapshot.us_as_of`를 한국 시각으로 표시한다. `us_status`가 `ok`이고 미국 보유가 0건이면 ‘미국 보유 종목 없음’, `broken`이면 ‘미국 보유 종목 조회 불가’를 표시하고 국내 보유는 유지한다. 계좌 전체의 조회 실패는 ‘잔고와 보유 종목 조회 불가’로 표시한다. 계좌를 전환할 때 이전 계좌의 보유·잔고를 지우고 늦게 온 응답을 버린다.
- 기존 응답의 계좌 총액·현금·손익·이력과 목표 비중은 국내 자료로 유지한다. 혼합 화면에서는 이 지표에 국내를 표시한다. `market_snapshot`이 없는 기존 국내 계좌는 앞의 보유 표와 지표를 그대로 쓴다.
- `npm run start:sample`로 국내 전용 계좌를 연다. 환경 변수 `ROBOFRAMEWORK_DESKTOP_SAMPLE_ACCOUNTS`에 `mixed-holdings`, `empty-holdings`, `failed-holdings`를 주면 각각 국내·미국 혼합, 보유 0건, 조회 실패를 연다. 시장별 자료는 조회 예시용이다. [화면 단위 시험](../../../tests/unit/desktop/renderer/App.test.ts)은 국내 표시, 혼합 보유, 0건, 조회 실패, 금액 미확인과 확인된 0을 확인한다. [계좌 전환 시험](../../../tests/unit/desktop/renderer/TradingAccounts.test.ts)은 이전 계좌의 늦은 보유·잔고 응답을 확인한다. [Electron 예시 시험](../../../tests/unit/desktop/e2e/app.e2e.ts)은 좁은 창의 혼합 보유 표와 0건·조회 실패 장면을 확인한다.
