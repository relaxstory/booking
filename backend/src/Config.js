/**
 * 全域設定。
 *
 * 場次狀態（sessions.status）：
 *   pending        包場待確認（佔時段，前台顯示「待確認」）
 *   confirmed      已預約（佔時段，前台顯示「已預約」；包場或成團的拼場）
 *   group_pending  拼團待確認（不佔時段，前台不顯示）
 *   recruiting     待拼團（佔時段，前台顯示人數與男女缺額）
 *   rejected       已拒絕
 *   cancelled      已取消
 *
 * 參與者狀態（participants.status）：joined 已加入、applied 申請中、rejected 已拒絕
 */

const SPREADSHEET_ID = '1YApuRxavmAeYQuqVdBzMhsZwEjTBzAMJg1BuVnwKuQk';
const TZ = 'Asia/Taipei';

/** 後台 Google 登入的 OAuth 用戶端 ID（公開值，非密鑰；需與 frontend/.env 的 VITE_GOOGLE_CLIENT_ID 相同） */
const GOOGLE_CLIENT_ID = '298103485927-4647bjf0l5qn3e7m8bucf77davqq3f0r.apps.googleusercontent.com';

/** 通知信使用的店家資訊（contact 留空時，信中請玩家直接回覆此信） */
const SHOP = {
  name: 'Re:LAX Story Lab',
  url: 'https://relaxstory.github.io/booking/',
  contact: 'Instagram @kac_larpgm',
};

/**
 * 主持人代號 → 名字（與官網 src/content/hosts/ 的檔名一致）。
 * 劇本試算表 scripts 分頁的 hosts 欄填代號；預約表單的「指定主持人」選單、後台、通知信顯示名字。
 * 新增主持人時，在這裡加一行，並在官網新增對應的主持人檔案。
 */
const HOSTS = { kaike: '凱克', daidai: '玳玳', zhizhi: '芝芝' };

/** 各工作表欄位（第一列為標題，依標題名稱讀寫，欄位順序可調整） */
const SHEETS = {
  // 前 8 欄供預約使用；之後的欄位是官網劇本目錄（catalog）用，預約系統不讀
  scripts: ['id', 'name', 'players', 'duration_min', 'male', 'female', 'price', 'active',
    'site_status', 'featured', 'sort_order', 'badge', 'tagline', 'genres', 'series',
    'adapted', 'difficulty', 'hosts', 'description',
    'author', 'features', 'suits', 'experience', 'reading_load', 'curator_note', 'host_fee', 'presentation_fee',
    'gender_advice_male', 'gender_advice_female', 'npc_hosts'],
  // 官網劇本詳細頁的「角色簡介」：一列一個角色，script_id 對應 scripts 的 id
  characters: ['script_id', 'order', 'name', 'description'],
  sessions: ['id', 'type', 'script_id', 'start_at', 'end_at', 'status', 'passcode', 'created_at', 'updated_at', 'admin_note', 'reminded_at', 'requested_host'],
  participants: ['id', 'session_id', 'status', 'is_host', 'name', 'nickname', 'phone', 'email', 'line_id', 'ig', 'count', 'male', 'female', 'note', 'created_at', 'updated_at', 'purged_at'],
  closures: ['id', 'start_at', 'end_at', 'note', 'created_at'],
  passcodes: ['code', 'created_at', 'expires_at', 'used_at', 'session_id'],
  admins: ['email', 'name', 'active'],
};

const RULES = {
  earliestStart: 9 * 60, // 09:00
  latestStart: 19 * 60, // 19:00
  slotMinutes: 30,
  monthsAhead: 6, // 可預約至「本月 + 6 個月」月底
  passcodeDays: 7,
  rateLimitCount: 5, // 同一 Email 在時間窗內最多送出次數
  rateLimitWindowSec: 600,
  maxScheduleDays: 62, // 時間表單次查詢最多天數
  reminderHour: 10, // 每天此時（台北時間）寄出隔天場次的提醒
  purgeHour: 3, // 每天此時清除過期個資
  purgeMonths: 6, // 場次結束滿幾個月後清除參與者個資
};

/** 個資清除時清空的參與者欄位（spec 第 9 節） */
const PERSONAL_FIELDS = ['name', 'phone', 'email', 'line_id', 'ig', 'note'];

/** 佔用時段的場次狀態 */
const OCCUPYING_STATUSES = ['pending', 'confirmed', 'recruiting'];

/** 進行中（尚未拒絕或取消）的場次狀態 */
const ACTIVE_STATUSES = ['pending', 'confirmed', 'group_pending', 'recruiting'];

/** 後台登入有效時間（秒；CacheService 上限 6 小時） */
const ADMIN_SESSION_SEC = 21600;

/** 場次狀態 → 前台顯示用狀態 */
const PUBLIC_STATUS = { pending: 'pending', confirmed: 'booked', recruiting: 'recruiting' };
