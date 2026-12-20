import { api, type Block, type Rules, type Script } from './api.ts';
import { clear, h } from './dom.ts';
import { dayNum, dayStr, mondayOf } from './time.ts';
import { monthOf, renderSchedule } from './views/schedule.ts';
import { renderPrivacy } from './views/privacy.ts';
import { renderShell } from './views/shell.ts';

export class App {
  scripts: Script[] = [];
  rules!: Rules;
  /** 今天（台北），由後端回傳的最早可預約日 − 1 推得，不依賴使用者電腦時區 */
  today = 0;
  minDay = 0;
  maxDay = 0;
  /** 時間表檢視：月（預設）或週 */
  view: 'month' | 'week' = 'month';
  monthStart = 0;
  weekStart = 0;

  private cache = new Map<string, Promise<Block[]>>();
  private main!: HTMLElement;

  constructor(private root: HTMLElement) {}

  async start(): Promise<void> {
    this.main = renderShell(this.root);
    this.main.append(h('p', { class: 'loading' }, '載入中…'));
    // 與劇本列表同時預先載入本月時間表（Apps Script 每次請求約 1–3 秒，平行可省一半等待）
    const guessToday = dayNum(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date()));
    this.monthBlocks(monthOf(guessToday)).catch(() => {});
    try {
      const r = await api.scripts();
      this.scripts = r.scripts;
      this.applyRules(r.rules);
      this.weekStart = mondayOf(this.today);
      this.monthStart = monthOf(this.today);
    } catch (e) {
      clear(this.main);
      this.main.append(h('p', { class: 'error-box' }, (e as Error).message));
      return;
    }
    window.addEventListener('hashchange', () => this.route());
    this.route();
  }

  applyRules(rules: Rules): void {
    this.rules = rules;
    this.minDay = dayNum(rules.min_date);
    this.maxDay = dayNum(rules.max_date);
    this.today = this.minDay - 1;
  }

  route(): void {
    clear(this.main);
    if (location.hash === '#/privacy') {
      this.main.append(renderPrivacy());
      document.title = '隱私權聲明｜Re:LAX Story Lab';
    } else {
      this.main.append(renderSchedule(this));
      document.title = 'Re:LAX Story Lab 場次預約';
    }
  }

  /** 重新繪製時間表（不重新載入資料） */
  refresh(): void {
    if (location.hash !== '#/privacy') this.route();
  }

  /** 取得日期範圍內的區塊（含快取） */
  blocks(fromDay: number, toDay: number): Promise<Block[]> {
    const key = `${fromDay}:${toDay}`;
    // 已載入的範圍若涵蓋所需日期就直接沿用（多出來的區塊不影響衝突判斷）
    for (const [k, cached] of this.cache) {
      const [f, t] = k.split(':').map(Number);
      if (f <= fromDay && t >= toDay) return cached;
    }
    let p = this.cache.get(key);
    if (!p) {
      p = api.schedule(dayStr(fromDay), dayStr(toDay)).then((r) => {
        this.applyRules(r.rules);
        return r.blocks;
      });
      p.catch(() => this.cache.delete(key));
      this.cache.set(key, p);
    }
    return p;
  }

  /** 月檢視的區塊：該月所在的完整週（週一～週日），多抓一天給跨午夜的場次 */
  monthBlocks(first: number): Promise<Block[]> {
    const t = new Date(first * 86400000);
    const last = Math.round(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0) / 86400000);
    return this.blocks(mondayOf(first), mondayOf(last) + 7);
  }

  /** 送出後資料已變更，清除快取 */
  invalidate(): void {
    this.cache.clear();
  }

  isBookable(day: number): boolean {
    return day >= this.minDay && day <= this.maxDay;
  }
}
