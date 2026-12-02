/**
 * 表單欄位的格式規則（與後端 backend/src/Validate.js 一致）。
 * - 全形英數會先轉成半形（中文輸入法常打出全形）。
 * - LINE ID：半形英文、數字、底線、句點、連字號。
 * - IG：半形英文、數字、底線、句點；開頭的 @ 自動去掉。
 * - Email：半形、不能有空白，網域需含「.」與至少 2 個英文字母的結尾。
 */

/** 全形英數與符號轉半形、去頭尾空白 */
export function toHalfWidth(s: string): string {
  return s.normalize('NFKC').trim();
}

export function normalizeLineId(s: string): string {
  return toHalfWidth(s);
}

export function normalizeIg(s: string): string {
  return toHalfWidth(s).replace(/^@+/, '');
}

export function normalizeEmail(s: string): string {
  return toHalfWidth(s);
}

export const LINE_ID_RE = /^[A-Za-z0-9._-]{1,30}$/;
export const IG_RE = /^[A-Za-z0-9._]{1,30}$/;
export const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

export const LINE_ID_MSG = 'LINE ID 只能包含半形英文、數字、底線（_）、句點（.）、連字號（-）';
export const IG_MSG = 'IG 帳號只能包含半形英文、數字、底線（_）、句點（.）';

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email) && !email.includes('..') && !/^\.|\.@|@\./.test(email);
}

/** 人數：只接受純數字（全形數字可）；其他（3.5、1e1、-1…）回傳 NaN */
export function parseCount(s: string): number {
  const v = toHalfWidth(s);
  return /^[0-9]+$/.test(v) ? Number(v) : NaN;
}

/* ---------- Email 網域打錯提醒（只提醒，不擋送出） ---------- */

const COMMON_DOMAINS = [
  'gmail.com', 'yahoo.com.tw', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com',
  'msn.com', 'live.com', 'me.com', 'protonmail.com', 'pchome.com.tw', 'hotmail.com.tw',
];

/** 編輯距離（相鄰字元對調算 1） */
function distance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** 常見網域打錯時，回傳建議的完整 Email；否則回傳 null */
export function suggestEmail(email: string): string | null {
  const at = email.lastIndexOf('@');
  if (at < 1) return null;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  if (!domain || COMMON_DOMAINS.includes(domain)) return null;
  let best: string | null = null;
  let bestD = Infinity;
  for (const c of COMMON_DOMAINS) {
    const dd = distance(domain, c);
    if (dd < bestD) {
      best = c;
      bestD = dd;
    }
  }
  // 短網域只容許 1 個錯字，長網域 2 個，避免把真的公司網域誤判成打錯
  const limit = domain.length <= 9 ? 1 : 2;
  return best && bestD > 0 && bestD <= limit ? `${local}@${best}` : null;
}
