/**
 * 凱克行程表（relaxstory/kac-schedule）連動。
 * 凱克行程表上有行程的時段（含自動排班的上班），預約系統的前台視為「不開放」：
 * - 前台時間表顯示「不開放」（不透露行程內容）
 * - 玩家送出預約時擋下
 * 後台建立／修改／確認場次不受影響（店主可自行判斷），後台時間表會顯示「凱克行程」供參考。
 *
 * 類別在 KAC_IGNORE_CATS 的行程（凱克私團）不擋。
 * 讀的是行程表的公開 API（私人類別只回傳「忙碌」與時間），只取時間，不存任何內容。
 * 讀不到時沿用最近一次成功讀到的資料（存在指令碼屬性，不會過期），已關閉的時段維持關閉；
 * 從沒讀成功過才不擋（以免整個預約系統無法使用）。
 */

/** 行程表公開 API（與 kac-schedule 的 config.js API_URL 相同；公開網址，非密鑰）。留空即停用連動。 */
const KAC_SCHEDULE_URL = 'https://script.google.com/macros/s/AKfycbyZLINuK1MwKZlBGlKs-mtqttUYLq0mk6_WjAChBY0shc9RwYMxiE7X0961ElyQh-jnZw/exec?action=events';
const KAC_CACHE_SEC = 300; // 5 分鐘內重複使用（玩家開頁面時才讀，最多每 5 分鐘一次）
/** 最後一次成功的資料存在指令碼屬性（單一值上限 9 KB，分段存） */
const KAC_LAST_PREFIX = 'KAC_LAST_';
const KAC_LAST_CHUNK = 8000;
const KAC_LAST_MAX_CHUNKS = 40;
const KAC_LABEL = '凱克行程';
/** 這些類別的行程不擋預約（例：凱克私團本身就是在店裡開的場次，已登錄在預約系統） */
const KAC_IGNORE_CATS = ['凱克私團'];

/** 讀取行程表 API 原始文字（測試時替換） */
function kacFetchText_() {
  const res = UrlFetchApp.fetch(KAC_SCHEDULE_URL, { muteHttpExceptions: true, followRedirects: true });
  if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
  return res.getContentText();
}

/** 行程表的行程（已排除 KAC_IGNORE_CATS），只留日期與時間：[{ date, start, end }] */
function kacEvents_() {
  if (!KAC_SCHEDULE_URL) return [];
  const cache = CacheService.getScriptCache();
  const hit = cache.get('kac:events');
  if (hit) return JSON.parse(hit);
  try {
    const body = JSON.parse(kacFetchText_());
    if (!body || !body.ok || !Array.isArray(body.events)) throw new Error('回應格式錯誤');
    const slim = body.events.filter(function (e) {
      return KAC_IGNORE_CATS.indexOf(String(e.cat || '')) < 0;
    }).map(function (e) {
      return { date: String(e.date || ''), start: String(e.start || ''), end: String(e.end || '') };
    });
    const text = JSON.stringify(slim);
    if (text.length < 95000) cache.put('kac:events', text, KAC_CACHE_SEC);
    kacSaveLast_(slim);
    return slim;
  } catch (err) {
    console.warn('讀不到凱克行程表，改用最後一次成功的資料：' + err);
    const last = kacLoadLast_();
    if (last) cache.put('kac:events', JSON.stringify(last), 60); // 1 分鐘後再試
    return last || [];
  }
}

/** 存最後一次成功的資料（只存昨天以後的行程；格式 日期,開始,結束;…） */
function kacSaveLast_(events) {
  const from = dayNum_(todayStr_()) - 1;
  const text = events.filter(function (e) {
    const d = dayNum_(e.date);
    return d !== null && d >= from;
  }).map(function (e) { return [e.date, e.start, e.end].join(','); }).join(';');
  const chunks = [];
  for (let i = 0; i < text.length; i += KAC_LAST_CHUNK) chunks.push(text.slice(i, i + KAC_LAST_CHUNK));
  if (chunks.length > KAC_LAST_MAX_CHUNKS) {
    console.warn('凱克行程表資料過大，未更新備份');
    return;
  }
  try {
    const kv = {};
    kv[KAC_LAST_PREFIX + 'N'] = String(chunks.length);
    chunks.forEach(function (c, i) { kv[KAC_LAST_PREFIX + i] = c; });
    PropertiesService.getScriptProperties().setProperties(kv);
  } catch (err) {
    console.warn('凱克行程表備份失敗：' + err);
  }
}

/** 讀最後一次成功的資料；從沒成功過回傳 null */
function kacLoadLast_() {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(KAC_LAST_PREFIX + 'N');
  if (raw === null) return null;
  const n = Number(raw) || 0;
  let text = '';
  for (let i = 0; i < n; i++) text += props.getProperty(KAC_LAST_PREFIX + i) || '';
  return text ? text.split(';').map(function (row) {
    const p = row.split(',');
    return { date: p[0] || '', start: p[1] || '', end: p[2] || '' };
  }) : [];
}

/**
 * 行程 → 絕對分鐘區間（已合併重疊）。規則與行程表相同：
 * 沒寫開始與結束＝整天；只有開始＝2 小時；結束早於開始＝跨午夜。
 */
function kacBusy_() {
  const out = [];
  kacEvents_().forEach(function (e) {
    const day = dayNum_(e.date);
    if (day === null) return;
    const hasS = /^\d{1,2}:\d{2}$/.test(e.start);
    const hasE = /^\d{1,2}:\d{2}$/.test(e.end);
    let s = hasS ? hmToMin_(e.start) : 0;
    let t = hasE ? hmToMin_(e.end) : (hasS ? s + 120 : 1440);
    if (!hasS && !hasE) { s = 0; t = 1440; }
    if (t <= s) t += 1440;
    out.push({ start: day * 1440 + s, end: day * 1440 + t });
  });
  return mergeIntervals_(out);
}

function mergeIntervals_(list) {
  const sorted = list.slice().sort(function (a, b) { return a.start - b.start; });
  const out = [];
  sorted.forEach(function (x) {
    const last = out[out.length - 1];
    if (last && x.start <= last.end) last.end = Math.max(last.end, x.end);
    else out.push({ start: x.start, end: x.end });
  });
  return out;
}

/** 從區間扣掉另一組區間（前台不在已有場次上重複畫「不開放」） */
function subtractIntervals_(list, cuts) {
  let out = list.map(function (x) { return { start: x.start, end: x.end }; });
  mergeIntervals_(cuts).forEach(function (c) {
    const next = [];
    out.forEach(function (x) {
      if (c.end <= x.start || x.end <= c.start) { next.push(x); return; }
      if (x.start < c.start) next.push({ start: x.start, end: c.start });
      if (c.end < x.end) next.push({ start: c.end, end: x.end });
    });
    out = next;
  });
  return out;
}

/** 玩家預約時：與凱克行程重疊就擋下 */
function assertKacFree_(start, end) {
  const hit = kacBusy_().some(function (b) { return start < b.end && b.start < end; });
  if (hit) fail_('conflict', '此時段已有其他預約或不開放，請選擇其他時間');
}

/** 指定範圍內的凱克行程區間（絕對分鐘），可扣掉 cuts */
function kacBusyInRange_(rangeStart, rangeEnd, cuts) {
  const busy = kacBusy_().filter(function (b) { return b.start < rangeEnd && rangeStart < b.end; });
  return cuts && cuts.length ? subtractIntervals_(busy, cuts) : busy;
}
