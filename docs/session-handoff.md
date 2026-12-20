# 工作階段交接（2026-12-04）

給下一個 Claude 工作階段（雲端或桌機）的接續說明。兩個 repo 的 `CLAUDE.md` 是長期規則；這份是**目前進度與注意事項**。

---

## 一、開新工作階段的步驟（給店主）

1. 打開 https://claude.ai/code ，按「新工作階段」。
2. **兩個 repo 都要選**：`relaxstory/booking`、`relaxstory/relaxstory.github.io`。
3. 確認 claude.ai 的連接器已接上 **Google Sheets**（https://claude.ai/customize/connectors ，用 kaclarpgm 帳號授權）。連接器只在工作階段開始時載入。
4. 第一則訊息貼上：

   ```
   這是 Re:LAX Story Lab 官網與預約系統的接續工作。
   請先讀 relaxstory/booking 的 docs/session-handoff.md 和兩個 repo 的 CLAUDE.md，
   再用 Google Sheets 連接器確認讀得到預約試算表（ID 在 backend/src/Config.js 的 SPREADSHEET_ID），
   讀完簡短回報目前狀態與待辦。
   ```

---

## 二、系統一覽

| | 官網 | 預約系統 |
|---|---|---|
| repo | `relaxstory/relaxstory.github.io`（Astro） | `relaxstory/booking`（Vite＋TS 前端、Apps Script 後端） |
| 網址 | https://relaxstory.github.io/ | https://relaxstory.github.io/booking/ （後台 `/booking/admin.html`） |
| 部署 | push 到 `main` 自動部署；另每天 04:13 自動重建；試算表選單「🔄 更新官網」也會觸發 | 前端：push 自動部署。後端：**只能在店主電腦** `clasp push` |
| 資料 | 劇本從預約試算表讀取（`?action=catalog`），讀不到用 `src/data/catalog.snapshot.json` | Google 試算表（`scripts`、`sessions`、`participants`、`closures`、`passcodes`、`admins`、`scripts欄位說明`） |

- 預約試算表 ID：`backend/src/Config.js` 的 `SPREADSHEET_ID`。
- Apps Script 部署 ID：`docs/plan.md`（`clasp update-deployment` 用）。
- `GITHUB_TOKEN`（「更新官網」按鈕用）存在 Apps Script 指令碼屬性，**有效期限約一年**（2026-11-20 建立），過期後按鈕會失敗、每日自動更新不受影響。

---

## 三、雲端工作階段能做／不能做

| 能做 | 不能做（要請店主或改用其他方式） |
|---|---|
| 改兩個 repo 的程式並 push（前端、官網自動部署） | `clasp push`、Apps Script 編輯器執行函式 → 請店主在電腦上做 |
| 用 Google Sheets 連接器直接讀寫預約試算表 | 連到 `github.io`、`script.google.com`（網路被擋）→ 部署結果用 `gh run list` 確認，畫面請店主用手機看 |
| 觸發官網重建：`gh api -X POST repos/relaxstory/relaxstory.github.io/actions/workflows/deploy.yml/dispatches -f ref=main` | |
| 後端本機測試（`npm --prefix backend test`，以記憶體模擬 Apps Script） | |

**店主的電腦**：Windows、PowerShell；預約系統資料夾 `E:\Claude\ReLaxStoryLabSchedule`。PowerShell 擋 `npx`／`npm` 時改用 `npx.cmd`／`npm.cmd`。給指令時照這個寫：

```
git pull
cd backend
npm.cmd test
npx.cmd clasp push --force
npx.cmd clasp update-deployment <部署 ID>     ← 只有對外 API 有改時需要
```
之後若新增試算表欄位，再請店主到 Apps Script 編輯器執行 `setup`。

---

## 四、目前狀態（2026-12-04）

**已完成並上線**
- 官網：首頁、關於我們、劇本總覽／詳細頁（封面、故事簡介、館長筆記、體驗建議指南、作者、特色）、主持人頁（凱克／玳玳／芝芝含頭像）。
- 劇本 19 部上架，**封面 19／19 齊全**。
- 預約系統：外觀與官網一致；表單只收暱稱、Email、LINE／IG（擇一）、男女人數；指定主持人（選填）；送出即寄「已收到登記」；欄位驗證（人數整數、Email 格式＋打錯提醒、LINE／IG 半形字元、全形自動轉半形）；前後台都能點日期直接跳日；iOS 日期欄跑版已修。
- 後台：重寄通知信；後台建立包場時聯絡資料可不填。

**2026-12-04 剛做的**
- 用 Google Sheets 連接器在 `scripts` 新增 4 筆（第 21–24 列）：晴天神社 `qingtian-shenshe`、賣快樂的人 `mai-kuaile-de-ren`（5 人）、屍體光臨 `shiti-guanglin`、送子娘娘 `songzi-niangniang`。目前 `active=FALSE`、`site_status=隱藏`，**等店主提供人數、時長、角色男女等資料再上架**。

**2026-12-05：角色簡介**
- 試算表新增 `characters` 分頁（已用連接器建立，填入出逃連體村 5 位角色，description 空白待店主填）。
- 後端 catalog 附上 `characters`；官網詳細頁在「故事簡介」下方顯示「角色簡介」（圓形頭像＋名字＋介紹）。
- 後端已由店主部署（2026-12-05），官網建置紀錄確認讀到 chutao-lianticun 5 位角色。
- 角色圖：官網 `src/assets/characters/<劇本 id>/<order>.jpg`。

**2026-12-07：主持人 GM／NPC 標籤**
- `scripts` 新增 `npc_hosts` 欄；catalog 回傳 `npc_hosts`；官網詳細頁主持人名字旁顯示 GM（`hosts`）／NPC（`npc_hosts`）。

**2026-12-17：凱克行程表連動（方案 A）**
- 後端 `backend/src/Kac.js` 讀凱克行程表的公開 API（`relaxstory/kac-schedule`，`?action=events`）：凱克有行程的時段，前台顯示「不開放」、玩家預約被擋；**`凱克私團` 類別不擋**（私團請照常在預約系統建立場次）。
- 後台不受限（可照常建立場次）；後台時間表以灰色虛線「凱克行程」區塊顯示（唯讀）。
- 最多每 5 分鐘讀一次行程表；讀不到時一直沿用最後一次成功的資料（存在指令碼屬性，不會過期），已關閉的時段維持關閉。
- 後端已由店主部署（2026-12-17），前台「不開放」與後台「凱克行程」皆已確認顯示。

**2026-12-20：前台時間表改為月／週（版面參考凱克行程表）**
- `frontend/src/views/schedule.ts`：預設月檢視，每天一條 08:00–24:00 橫向時間軸（深藍已預約、橘斜紋待確認、綠拼團中、灰斜紋不開放）；點一週進週檢視，每天列出場次、不開放與「可預約」空檔（點空檔直接開登記表、帶入日期與開場時間；拼團點「申請加入」）。
- 後台時間表不變。後台通關碼清單：已使用／已過期收合。

**待店主在電腦上做**
- `clasp push` ＋ `clasp update-deployment` ＋ 編輯器執行 `setup`（新增 `npc_hosts` 欄）；之後在 `npc_hosts` 填代號。
- `clasp push`：讓「`purgeTestData` 也認暱稱 `TEST-`」的修正生效（commit `4763b8f`，不急，下次更新後端時一起）。

**內容待補（店主提供後可用連接器直接填）**
- 上面 4 部新劇本的資料（封面已上傳，2026-12-05）。
- 角色介紹（`characters` 分頁 description）、角色圖、其他劇本的角色。
- 部分劇本的 `tagline`（例：妖魔鬼怪目前空白）、`author`、`curator_note`、`suits`／`experience`／`reading_load`。
- `hosts` 欄：同流合屋、妖魔鬼怪已有 `kaike, zhizhi`，其他多為 `kaike`；影響預約表單「指定主持人」的選項。
- 費用：`host_fee`／`presentation_fee` 欄已建立；官網 `src/data/site.ts` 的 `showPrice` 目前為 `false`。

---

## 五、和店主合作的方式

- 一律用**繁體中文（台灣用語）**、白話、短句；店主多用**手機**操作，常傳手機截圖。
- 用試算表連接器**批次修改前先列出要改的內容請店主確認**；少量新增／修改可直接做並回報。
- 試算表是正式資料（預約系統即時讀取），改官網用欄位後要觸發官網重建（按鈕或上面的 `gh api` 指令）。
- 資料沒有就問，**不要自己編劇本內容、價格、難度**。
- 官方聯絡窗口只有 Instagram @kac_larpgm；兩個 repo 都是公開的，不放私人 Email／電話。
- 改版面後用 Playwright 在 390px 與 320px 寬截圖檢查，並傳截圖給店主。

---

## 六、踩過的坑（別再犯）

- **Apps Script 全域命名衝突**：所有 `.js` 共用全域，同名函式會靜默覆蓋（曾讓 `text_()` 被蓋掉）。`backend/test/globals.test.mjs` 會檢查。
- **前後端部署順序**：後端若「放寬」或「新增」API，前端可先上；若前端送的欄位舊後端不接受（例：拿掉必填欄位），**必須先請店主 `clasp push` 後端，再 push 前端**（可先把前端 commit 放在別的分支）。
- **iOS Safari**：日期欄有內建最小寬度，會撐破兩欄排版（已在 `style.css` 處理）；Chromium 模擬測不出來，要請店主實機確認。
- **中文換行**：用「依標點切段＋`inline-block`」，不要只靠 `text-wrap: balance`。
- **Cormorant Garamond 舊式數字**：標題要保留 `font-variant-numeric: lining-nums`（否則「1/2」看起來像「I/2」）。
- **試算表儲存格內換行**：顯示時要 `white-space: pre-line`（作者欄曾被擠成一行）。
- **GitHub 推送檢查**：commit 作者需為 `Claude <noreply@anthropic.com>`；未推送的 commit 會被 hook 要求推送（需要暫緩上線時推到其他分支）。
