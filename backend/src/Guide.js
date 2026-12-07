/**
 * 試算表選單「Re:LAX → 📖 更新欄位說明」：
 * 建立（或覆寫）「scripts欄位說明」分頁，說明 scripts 分頁每一欄的意思與填法。
 * 這個分頁只是說明，程式不會讀取；可以隨時重建。
 * 新增 scripts 欄位時，請一併在 SCRIPTS_GUIDE_ 補上說明（backend/test/guide.test.mjs 會檢查）。
 */

const SCRIPTS_GUIDE_SHEET_ = 'scripts欄位說明';

/** [欄位, 用途, 意思, 怎麼填, 例子] */
const SCRIPTS_GUIDE_ = [
  ['id', '預約＋官網', '劇本代號', '英文小寫、用 - 連接、不可重複；也是官網網址與封面檔名。建立後不要改', 'diesu'],
  ['name', '預約＋官網', '劇本名稱', '文字', '蝶溯'],
  ['players', '預約＋官網', '人數', '數字', '5'],
  ['duration_min', '預約＋官網', '時長', '以「分鐘」計', '210（3.5 小時）'],
  ['male', '預約＋官網', '角色男性人數', '數字；性別不限時 male、female 兩格都留空', '2'],
  ['female', '預約＋官網', '角色女性人數', '同上', '3'],
  ['price', '預約', '每人價格', '數字，顯示在預約系統的劇本選單；可留空', '600'],
  ['active', '預約＋官網', '開放預約', 'TRUE＝開放；FALSE＝不出現在預約選單', 'TRUE'],
  ['site_status', '官網', '官網上的狀態', '上架中／即將推出／隱藏；空白時依 active 決定', '上架中'],
  ['featured', '官網', '首頁精選', 'TRUE 就放首頁精選（最多 6 部）', 'TRUE'],
  ['sort_order', '官網', '排序', '數字，小的排前面', '5'],
  ['badge', '官網', '標記', '新上架、熱門，或留空', '新上架'],
  ['tagline', '官網', '一句話簡介', '文字，顯示在卡片與詳細頁標題下方', '交錯的人生，但只愛你一人'],
  ['genres', '官網', '類型標籤', '用 / 分隔；可反串就加「可反串」', '推理/還原/沉浸/可反串'],
  ['series', '官網', '系列', '文字，可留空', '牛鬼蛇神系列'],
  ['adapted', '官網', '劇本繁化', 'TRUE＝詳細頁顯示「本劇本已完成繁體中文化編排」', 'TRUE'],
  ['difficulty', '官網', '推理難度', '1–5，顯示成星星；空白不顯示', '3'],
  ['hosts', '預約＋官網', '主持人', '主持人代號，多位用 , 分隔（kaike 凱克、daidai 玳玳、zhizhi 芝芝）；也是預約表單「指定主持人」的選項', 'kaike, daidai'],
  ['description', '官網', '故事簡介', '長文；儲存格內換行用 Alt+Enter，空一行＝分段', '（詳細頁「故事簡介」）'],
  ['author', '官網', '作者', '文字，可換行', '小游《請將我深埋》'],
  ['features', '官網', '特色', '用 / 分隔，顯示成深藍色標籤', '強設定推理/平行時空'],
  ['suits', '官網', '適合的玩家', '用 / 分隔，每項一行', '喜歡設定推理/還原時間線'],
  ['experience', '官網', '經驗需求', '文字', '新手可'],
  ['reading_load', '官網', '閱讀量', '文字', '6000字／共同資訊多'],
  ['curator_note', '官網', '館長筆記', '長文，可換行；署名「— K」', '（詳細頁便條紙）'],
  ['host_fee', '官網', '主持服務費', '文字；官網目前隱藏（官網 site.ts 的 showPrice 開啟才顯示）', '每人 NT$ 300'],
  ['presentation_fee', '官網', '劇本呈現費', '文字；同上', '每人 NT$ 250'],
  ['gender_advice_male', '官網', '玩家性別建議：男', '數字；male／female 兩格都空白＝不限（只建議男性時，女填 0）', '2'],
  ['gender_advice_female', '官網', '玩家性別建議：女', '數字；同上', '3'],
  ['npc_hosts', '官網', '擔任 NPC 的主持人', '在這本可以當 NPC 的人的代號，多位用 , 分隔；沒有 NPC 留空。官網主持人區會標示 GM（hosts 欄）／NPC（這欄）', 'zhizhi'],
];

const SCRIPTS_GUIDE_NOTES_ = [
  '・改「預約」欄位：預約系統立即生效。改「官網」欄位：按選單「Re:LAX → 🔄 更新官網」，或等每天 04:13 自動更新。',
  '・欄位順序可以調整（系統依第一列的欄位名稱讀取），但欄位名稱不要改。',
  '・下架：active 改 FALSE（停止預約）、site_status 改「隱藏」（官網不顯示）。不要刪除整列，舊的預約紀錄還會用到。',
  '・角色簡介在 characters 分頁：一列一個角色（script_id＝劇本 id、order＝順序 1～7、name、description）；角色圖上傳到 relaxstory.github.io 的 src/assets/characters/<劇本 id>/<order>.jpg。',
  '・封面圖不在試算表：上傳到 GitHub relaxstory/relaxstory.github.io 的 src/assets/covers/，檔名＝id（例：diesu.jpg）。',
  '・這個分頁只是說明，可以隨時用選單「Re:LAX → 📖 更新欄位說明」重建。',
];

/** 說明分頁的內容（二維陣列，第一列為標題） */
function scriptsGuideRows_() {
  const rows = [['欄位', '用途', '意思', '怎麼填', '例子']].concat(SCRIPTS_GUIDE_);
  rows.push(['', '', '', '', '']);
  SCRIPTS_GUIDE_NOTES_.forEach(function (n) { rows.push([n, '', '', '', '']); });
  return rows;
}

/** 建立／覆寫「scripts欄位說明」分頁 */
function writeScriptsGuide() {
  const ss = ss_();
  let sh = ss.getSheetByName(SCRIPTS_GUIDE_SHEET_);
  if (!sh) sh = ss.insertSheet(SCRIPTS_GUIDE_SHEET_);
  sh.clear();
  const rows = scriptsGuideRows_();
  sh.getRange(1, 1, rows.length, 5).setValues(rows);
  sh.getRange(1, 1, 1, 5).setFontWeight('bold').setBackground('#1b2431').setFontColor('#ffffff');
  sh.getRange(2, 1, SCRIPTS_GUIDE_.length, 1).setFontFamily('Consolas').setFontWeight('bold');
  sh.getRange(1, 1, rows.length, 5).setWrap(true).setVerticalAlignment('top');
  // 用途欄：預約相關的列加底色，方便辨識
  SCRIPTS_GUIDE_.forEach(function (r, i) {
    if (r[1].indexOf('預約') >= 0) sh.getRange(i + 2, 1, 1, 5).setBackground('#f4efe5');
  });
  const notesStart = SCRIPTS_GUIDE_.length + 3;
  for (let i = 0; i < SCRIPTS_GUIDE_NOTES_.length; i++) sh.getRange(notesStart + i, 1, 1, 5).merge().setWrap(true);
  sh.setFrozenRows(1);
  [130, 90, 120, 360, 200].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  try { SpreadsheetApp.getActive().toast('已更新「' + SCRIPTS_GUIDE_SHEET_ + '」分頁', '欄位說明', 5); } catch (e) { /* 從編輯器執行時沒有試算表畫面 */ }
}
