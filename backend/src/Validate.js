/** 表單欄位檢查與防灌單 */

const FIELD_LIMITS = { name: 50, nickname: 30, phone: 20, email: 100, line_id: 50, ig: 50, note: 500 };

function text_(p, key, label, required) {
  const v = p[key] === undefined || p[key] === null ? '' : String(p[key]).trim();
  if (required && !v) fail_('missing_field', '請填寫' + label, { field: key });
  if (v.length > FIELD_LIMITS[key]) fail_('invalid_field', label + '過長（最多 ' + FIELD_LIMITS[key] + ' 字）', { field: key });
  return v;
}

function intField_(p, key, label, min) {
  const raw = p[key];
  if (raw === undefined || raw === null || String(raw).trim() === '') fail_('missing_field', '請填寫' + label, { field: key });
  // 只接受純數字（拒絕 3.5、1e1、-1、全形以外的符號等）
  const digits = typeof raw === 'number' ? Number.isInteger(raw) && raw >= 0 : /^[0-9]+$/.test(halfWidth_(raw));
  const n = digits ? Number(halfWidth_(raw)) : NaN;
  if (isNaN(n) || n < min || n > 99) fail_('invalid_field', label + '請填 ' + min + ' 以上的整數', { field: key });
  return n;
}

/* ---------- 格式規則（與前端 frontend/src/validate.ts 一致） ---------- */

/** 全形英數與符號轉半形、去頭尾空白（中文輸入法常打出全形） */
function halfWidth_(v) {
  return String(v === undefined || v === null ? '' : v).normalize('NFKC').trim();
}

const LINE_ID_RE_ = /^[A-Za-z0-9._-]{1,30}$/;
const IG_RE_ = /^[A-Za-z0-9._]{1,30}$/;
const EMAIL_RE_ = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

function isValidEmail_(e) {
  return EMAIL_RE_.test(e) && e.indexOf('..') < 0 && !/^\.|\.@|@\./.test(e);
}

/** 先轉半形（IG 去掉開頭 @）再交給 text_ 檢查長度 */
function handleField_(p, key) {
  const v = halfWidth_(p[key]);
  const copy = {};
  copy[key] = key === 'ig' ? v.replace(/^@+/, '') : v;
  return copy;
}

/**
 * 檢查聯絡資料與人數，回傳可直接寫入 participants 的欄位。
 * - 暱稱、Email（寄確認信）必填；LINE ID 與 IG 為主要聯繫方式，至少填一項。
 *   opts.contactOptional 為 true 時（後台建立／編輯包場），暱稱、Email、LINE／IG 都可不填；有填仍檢查格式。
 * - 姓名、電話已從表單移除：有傳才檢查並寫入，沒傳就不回傳該欄（編輯舊資料時保留原值）。
 * - 人數 = 男 + 女；count 可省略，有傳則必須等於男女加總。
 */
function validateContact_(p, opts) {
  const optional = !!(opts && opts.contactOptional);
  const out = {};
  const name = text_(p, 'name', '姓名', false);
  if (name) out.name = name;
  out.nickname = text_(p, 'nickname', '暱稱', !optional);
  const phone = text_(p, 'phone', '電話', false);
  if (phone) {
    if (!/^[0-9+\-() ]{8,20}$/.test(phone)) fail_('invalid_field', '電話格式錯誤', { field: 'phone' });
    out.phone = phone;
  }
  out.email = text_(handleField_(p, 'email'), 'email', 'Email', !optional);
  if (out.email && !isValidEmail_(out.email)) fail_('invalid_field', 'Email 格式不正確，請確認（例：name@gmail.com）', { field: 'email' });
  out.line_id = text_(handleField_(p, 'line_id'), 'line_id', 'LINE ID', false);
  if (out.line_id && !LINE_ID_RE_.test(out.line_id)) fail_('invalid_field', 'LINE ID 只能包含半形英文、數字、底線（_）、句點（.）、連字號（-）', { field: 'line_id' });
  out.ig = text_(handleField_(p, 'ig'), 'ig', 'IG 帳號', false);
  if (out.ig && !IG_RE_.test(out.ig)) fail_('invalid_field', 'IG 帳號只能包含半形英文、數字、底線（_）、句點（.）', { field: 'ig' });
  if (!optional && !out.line_id && !out.ig) fail_('contact_required', 'LINE 或 IG 是主要聯繫方式，請至少填寫一項', { field: 'line_id' });
  out.note = text_(p, 'note', '備註', false);
  out.male = intField_(p, 'male', '男性人數', 0);
  out.female = intField_(p, 'female', '女性人數', 0);
  out.count = out.male + out.female;
  if (out.count < 1) fail_('invalid_field', '請填寫男女人數（至少 1 人）', { field: 'male' });
  const given = p.count === undefined || p.count === null || p.count === '' ? NaN : int_(p.count);
  if (!isNaN(given) && given !== out.count) fail_('gender_mismatch', '男性人數與女性人數加總需等於總人數', { field: 'male' });
  return out;
}

/** 隱藏陷阱欄位：真人看不到，機器人會填 */
function isBot_(p) {
  return !!(p.website && String(p.website).trim());
}

/** 同一 Email 在時間窗內的送出次數限制 */
function rateLimit_(email) {
  const cache = CacheService.getScriptCache();
  const key = 'rl:' + String(email).toLowerCase();
  const n = Number(cache.get(key) || 0);
  if (n >= RULES.rateLimitCount) fail_('rate_limited', '送出次數過多，請稍後再試');
  cache.put(key, String(n + 1), RULES.rateLimitWindowSec);
}
