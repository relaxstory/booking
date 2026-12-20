# CLAUDE.md — 預約系統（relaxstory/booking）

Re:LAX Story Lab 劇本殺場次預約網站。規格見 `docs/spec.md`，開發計畫見 `docs/plan.md`。
**接續工作請先讀 `docs/session-handoff.md`（目前進度、待辦、與店主合作方式）。**

## 兩個 repo 的關係

| | 預約系統（本 repo） | 官網 |
|---|---|---|
| repo | `relaxstory/booking` | `relaxstory/relaxstory.github.io` |
| 網址 | https://relaxstory.github.io/booking/（後台 `/booking/admin.html`） | https://relaxstory.github.io/ |
| 技術 | Vite + TypeScript 前端；Google Apps Script 後端；Google Sheets 資料 | Astro 靜態網站 |
| 公開 | 公開 repo（GitHub Pages 免費方案需要） | 公開 repo |

- 官網所有「預約」按鈕連到 `/booking/`（官網 `src/data/site.ts` 的 `bookingUrl`）。
- **劇本 id 兩邊共用**：Sheet `scripts` 的 `id` 就是官網劇本網址代號（`/scripts/<id>/`）與封面檔名（官網 `src/assets/covers/<id>.jpg`）。官網的劇本資料全部從這張試算表讀取。
- 外觀與官網一致（深藍 `#1b2431`、金色 `#b08e61`、米白底；Cormorant Garamond／Noto Sans TC／Noto Serif TC）。調整配色時兩邊一起看。

## 不要動

- `frontend/vite.config.ts` 的 `base: '/booking/'`（根網址屬於官網）。
- 時間表四種狀態必須一眼可分：已預約、待確認、拼團中、不開放（`--booked-*`、`--pending-*`、`--recruit-*`、`--closure-*` 變數）。
- 手機版面優先；改版面後至少檢查 390px 與 320px（iPhone SE）寬度，不可出現左右捲動。
- repo 是公開的：不得放入個資、密鑰或店家內部資訊（官方聯絡窗口只有 Instagram @kac_larpgm）。

## 在哪裡做什麼

| 工作 | 可在哪裡做 | 部署方式 |
|---|---|---|
| `frontend/`（前台、後台畫面、樣式） | 雲端或本機皆可 | push 到 `main` → GitHub Actions 自動部署 |
| `backend/`（Apps Script） | **只能在店主的電腦**（需 `clasp` 的 Google 授權） | `npx clasp push --force` → `npx clasp update-deployment <部署 ID>`（ID 見 `docs/plan.md`） |
| 編輯器函式（`setup`、`importOfficialScripts`、`importSiteCatalog`、`removeSampleScripts`、`clearAllBookings`、`purgeTestData`、`createPasscode`） | Apps Script 編輯器（需登入店主 Google 帳號） | — |

雲端工作階段若被要求改 `backend/`：可以改程式並跑本機測試，但要明確告知「需要在電腦上 `clasp push` 才會生效」，不要假裝已部署。

## 劇本目錄（官網的資料來源）

- **Sheet `scripts` 是劇本的唯一主資料**：前 8 欄供預約使用；右側欄位（`site_status`、`featured`、`sort_order`、`badge`、`tagline`、`genres`、`gender_advice`、`series`、`adapted`、`difficulty`、`hosts`、`description`）供官網使用，說明在 `backend/src/Scripts.js` 的 catalog 區段。
- **角色簡介**：Sheet `characters`（`script_id`、`order`、`name`、`description`，一列一個角色）；catalog 每部劇本附 `characters`（依 order 排序、最多 7 位）。角色圖在官網 `src/assets/characters/<劇本 id>/<order>.jpg`。
- 公開 API：`GET ?action=catalog`，官網在 GitHub Actions 建置時讀取。只能回傳公開欄位。
- 試算表選單「Re:LAX → 🔄 更新官網」（`backend/src/Site.js`）觸發官網重新部署；需要指令碼屬性 `GITHUB_TOKEN`（fine-grained，只限 `relaxstory/relaxstory.github.io`、Actions: Read and write）。權杖絕不寫進程式碼。
- 官網的備援檔 `src/data/catalog.snapshot.json`（在官網 repo）可用後端測試環境重新產生（例：修改 `SITE_CATALOG_` 或 catalog 欄位之後）：
  ```bash
  cd backend && node --input-type=module -e "import { createGas } from './test/gas-mock.mjs'; const g=createGas(new Date().toISOString()); g.run('setup()'); g.run('importOfficialScripts()'); g.run('importSiteCatalog()'); console.log(JSON.stringify(g.get({action:'catalog'}), null, 2))" > ../../relaxstory.github.io/src/data/catalog.snapshot.json
  ```
- **主持人**：代號→名字的對照在 `backend/src/Config.js` 的 `HOSTS`（預約表單「指定主持人」、後台、通知信用）。新增主持人時，這裡和官網 `src/content/hosts/` 都要加。劇本可指定的主持人＝試算表 `scripts` 的 `hosts` 欄（也是官網的 GM 標籤；`npc_hosts` 欄＝官網的 NPC 標籤，預約系統不用）；預約時指定的主持人存在 `sessions.requested_host`。
- Apps Script 所有檔案共用全域範圍：新增函式／常數前確認名稱沒被用過（`backend/test/globals.test.mjs` 會檢查）。

## 凱克行程表連動

- `backend/src/Kac.js`：讀 `relaxstory/kac-schedule` 的公開 API（`?action=events`），凱克有行程的時段 → 前台「不開放」＋玩家預約被擋（`assertKacFree_`）；後台不擋，只在時間表顯示唯讀的「凱克行程」（`admin_load` 的 `kac_busy`）。
- `KAC_IGNORE_CATS`（目前 `凱克私團`）的行程不擋：私團本來就要在預約系統建立場次。
- 前台不回傳行程內容（只有起訖時間）；行程表最多每 5 分鐘讀一次（有人開前台或預約時才讀）；讀取失敗時沿用最後一次成功的資料（存在指令碼屬性 `KAC_LAST_*`，不會過期），從沒成功過才不擋。
- 測試用 `gas.setKac(events)` 設定假行程（`backend/test/kac.test.mjs`）。

## 協作規則

- 開始前 `git pull`，完成後立刻 commit + push；同一時間只在一個地方改本 repo。
- 跨 repo 的功能拆開做：後端部分在電腦，前端／官網部分在任一處；用交接說明（寫在對話或 `docs/`）串接。

## 樣式位置

- `frontend/src/style.css`：前台；配色、字型、間距集中在開頭的 CSS 變數（含深色模式）。
- `frontend/src/admin/admin.css`：後台，沿用 `style.css` 變數。
- `frontend/index.html`、`frontend/admin.html`：頁面骨架、外部字型連結、favicon。
- `frontend/src/views/shell.ts`：前台頁首頁尾（官網 Logo、回官網連結）。
- `frontend/src/site.ts`：店名、官網網址、聯繫管道（Instagram @kac_larpgm）。
- `frontend/public/`：Logo、favicon（從官網複製）。
- `frontend/src/holidays.ts`：國定假日（前台日期紅字；週六日自動紅字）。每年人事行政總處公布新年度辦公日曆後補上。

## 驗證

```bash
npm --prefix frontend test
npx --prefix frontend tsc --noEmit -p frontend
npm --prefix frontend run build
npm --prefix backend test          # 後端本機測試（不需網路）
```

本機預覽：`npm --prefix frontend run dev`，開 `/booking/?mock` 看前台、`/booking/admin.html?mock` 按「模擬登入」看後台（假資料）。

## 慣例

- 使用者介面與文件用繁體中文（台灣用語）。
- commit 訊息用英文，說明改了什麼與原因。
