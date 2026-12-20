import type { App } from '../app.ts';
import type { Block, SessionBlock } from '../api.ts';
import { clear, h } from '../dom.ts';
import { clipSegments, splitByDay, type Segment } from '../layout.ts';
import { DAY_MS, dateLabel, dayStr, hmToMin, minToHm, mondayOf, rangeLabel, shortDate, weekdayOf, WEEKDAYS } from '../time.ts';
import { dateJump } from './dateJump.ts';
import { openBooking } from './booking.ts';
import { openJoin } from './join.ts';
import { HOLIDAYS } from '../holidays.ts';

/** 週六日或國定假日（日期紅字）；回傳假日名稱，週末回傳 '' */
function redDay(day: number): string | null {
  const name = HOLIDAYS[dayStr(day)];
  if (name) return name;
  return weekdayOf(day) >= 5 ? '' : null;
}

/**
 * 前台時間表（版面參考凱克行程表）：
 * - 月：每天一格，格子裡一條 08:00–24:00 的橫向時間軸，色塊＝已預約／待確認／拼團中，灰塊＝不開放；點一週進入週檢視
 * - 週：每天一列，時間軸＋場次清單＋可預約的空檔（點空檔直接登記）
 */
const VIEW_START = 8 * 60;
const VIEW_LEN = 16 * 60;

const STATUS_LABEL: Record<SessionBlock['status'], string> = {
  booked: '已預約',
  pending: '待確認',
  recruiting: '拼團中',
};

/** 該月 1 日的日序 */
export function monthOf(day: number): number {
  const t = new Date(day * DAY_MS);
  return Math.round(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1) / DAY_MS);
}
function addMonths(first: number, n: number): number {
  const t = new Date(first * DAY_MS);
  return Math.round(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + n, 1) / DAY_MS);
}
function monthTitle(first: number): string {
  const t = new Date(first * DAY_MS);
  return `${t.getUTCFullYear()} 年 ${t.getUTCMonth() + 1} 月`;
}
const dateNum = (day: number) => new Date(day * DAY_MS).getUTCDate();

export function renderSchedule(app: App): HTMLElement {
  const month = app.view === 'month';
  const firstMonth = monthOf(app.today);
  const lastMonth = monthOf(app.maxDay);
  const firstWeek = mondayOf(app.today);
  const lastWeek = mondayOf(app.maxDay);

  const go = (delta: number) => {
    if (month) app.monthStart = Math.min(lastMonth, Math.max(firstMonth, addMonths(app.monthStart, delta)));
    else app.weekStart = Math.min(lastWeek, Math.max(firstWeek, app.weekStart + delta * 7));
    app.refresh();
  };
  const goToday = () => {
    app.monthStart = firstMonth;
    app.weekStart = firstWeek;
    app.refresh();
  };
  const setView = (v: 'month' | 'week') => {
    if (v === 'week') {
      // 從月檢視切到週：本月就看本週，其他月份看該月第一週
      app.weekStart = app.monthStart === firstMonth ? firstWeek : mondayOf(app.monthStart);
    } else {
      app.monthStart = monthOf(Math.max(app.weekStart, app.today));
    }
    app.view = v;
    app.refresh();
  };
  /** 選日期：切到那一週 */
  const jumpTo = (day: number) => {
    const d = Math.min(app.maxDay, Math.max(app.today, day));
    app.weekStart = mondayOf(d);
    app.view = 'week';
    app.refresh();
  };

  const atFirst = month ? app.monthStart <= firstMonth : app.weekStart <= firstWeek;
  const atLast = month ? app.monthStart >= lastMonth : app.weekStart >= lastWeek;
  const label = month ? monthTitle(app.monthStart) : `${shortDate(app.weekStart)} – ${shortDate(app.weekStart + 6)}`;
  const isNow = month ? app.monthStart === firstMonth : app.weekStart === firstWeek;

  const toolbar = h('div', { class: 'cal-bar' },
    h('div', { class: 'cal-nav' },
      h('button', { class: 'icon-btn', 'aria-label': month ? '上個月' : '上一週', disabled: atFirst, onclick: () => go(-1) }, '‹'),
      dateJump(label, { value: month ? Math.max(app.monthStart, app.today) : Math.max(app.weekStart, app.today), min: app.today, max: app.maxDay, onPick: jumpTo }),
      h('button', { class: 'icon-btn', 'aria-label': month ? '下個月' : '下一週', disabled: atLast, onclick: () => go(1) }, '›'),
      !isNow && h('button', { class: 'text-btn', onclick: goToday }, '今天'),
    ),
    h('div', { class: 'cal-actions' },
      h('div', { class: 'seg', role: 'group', 'aria-label': '檢視' },
        h('button', { type: 'button', 'aria-pressed': String(month), onclick: () => setView('month') }, '月'),
        h('button', { type: 'button', 'aria-pressed': String(!month), onclick: () => setView('week') }, '週'),
      ),
      h('button', { class: 'primary-btn', onclick: () => openBooking(app, { date: app.minDay }) }, '登記預約'),
    ),
  );

  // 月檢視顯示整個月份所在的完整週（週一～週日）
  const from = month ? mondayOf(app.monthStart) : app.weekStart;
  const to = month ? mondayOf(addMonths(app.monthStart, 1) - 1) + 6 : app.weekStart + 6;

  const body = h('div', { class: 'cal-body is-loading' }, h('p', { class: 'loading' }, '載入時間表…'));
  const root = h('section', { class: 'schedule' },
    toolbar,
    body,
    renderLegend(),
    h('p', { class: 'help' },
      month ? '點一週查看每天的詳細時間與可預約空檔。' : '點「可預約」的空檔直接登記，或按「登記預約」。',
      '可預約明天起至 ', app.rules.max_date, '，開場時間 ', app.rules.earliest_start, '–', app.rules.latest_start, '。'),
  );

  const key = `${app.view}:${from}`;
  app.blocks(from, to + 1).then(
    (blocks) => {
      if (`${app.view}:${month ? mondayOf(app.monthStart) : app.weekStart}` !== key) return;
      clear(body);
      body.classList.remove('is-loading');
      const byDay = clipSegments(splitByDay(blocks, from, to, VIEW_START), VIEW_LEN);
      body.append(month ? renderMonth(app, from, to, byDay) : renderWeek(app, from, byDay));
    },
    (e: Error) => {
      clear(body);
      body.classList.remove('is-loading');
      body.append(h('p', { class: 'error-box' }, e.message, ' ', h('button', { class: 'text-btn', onclick: () => app.refresh() }, '重新載入')));
    },
  );

  return root;
}

type ByDay = Map<number, Segment<Block>[]>;

function kindClass(b: Block): string {
  return b.kind === 'closure' ? 't-closure' : `t-${b.status}`;
}

/** 橫向時間軸（08:00–24:00） */
function track(segs: Segment<Block>[], withLabels: boolean): HTMLElement {
  return h('div', { class: 'track', 'aria-hidden': withLabels ? undefined : 'true' },
    segs.map((s) => {
      const b = s.block;
      const style = `left:${(s.start / VIEW_LEN) * 100}%;width:${((s.end - s.start) / VIEW_LEN) * 100}%`;
      const text = b.kind === 'closure' ? '不開放' : b.script_name;
      return h('span', { class: `tblk ${kindClass(b)}`, style, title: `${rangeLabel(s.startAbs, s.endAbs)} ${b.kind === 'closure' ? '不開放' : `${b.script_name}（${STATUS_LABEL[b.status]}）`}` },
        withLabels ? h('span', null, text) : null);
    }),
  );
}

/* ───────── 月 ───────── */

function renderMonth(app: App, from: number, to: number, byDay: ByDay): HTMLElement {
  const first = app.monthStart;
  const next = addMonths(first, 1);
  const openWeek = (w: number) => {
    app.weekStart = Math.max(w, mondayOf(app.today));
    app.view = 'week';
    app.refresh();
    window.scrollTo({ top: 0 });
  };

  const weeks: HTMLElement[] = [];
  for (let w = from; w <= to; w += 7) {
    const clickable = w + 6 >= app.today && w <= app.maxDay;
    const row = h('div', {
      class: `wk${clickable ? ' is-clickable' : ''}`,
      role: clickable ? 'button' : undefined,
      tabindex: clickable ? '0' : undefined,
      'aria-label': clickable ? `查看 ${shortDate(w)} – ${shortDate(w + 6)} 這週` : undefined,
      onclick: clickable ? () => openWeek(w) : undefined,
      onkeydown: clickable ? (e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openWeek(w);
        }
      } : undefined,
    },
      Array.from({ length: 7 }, (_, i) => {
        const d = w + i;
        const out = d < first || d >= next;
        const segs = byDay.get(d) ?? [];
        const sessions = segs.filter((s) => s.block.kind === 'session');
        const cls = `cell${out ? ' out' : ''}${d === app.today ? ' today' : ''}${!app.isBookable(d) ? ' closed' : ''}`;
        const red = redDay(d);
        return h('div', { class: `${cls}${red !== null ? ' holiday' : ''}`, title: red || undefined },
          h('b', null, String(dateNum(d)), red ? h('small', { class: 'hname' }, red) : null),
          out ? null : track(segs, false),
          out ? null : h('ul', null,
            sessions.slice(0, 3).map((s) => {
              const b = s.block as SessionBlock;
              return h('li', { class: kindClass(b) }, `${minToHm((s.startAbs % 1440))} ${b.script_name}`);
            }),
            sessions.length > 3 ? h('li', { class: 'more' }, `還有 ${sessions.length - 3} 場`) : null,
          ),
        );
      }),
    );
    weeks.push(row);
  }

  return h('div', { class: 'month' },
    h('div', { class: 'mhd' }, WEEKDAYS.map((wd, i) => h('div', { class: `wd${i >= 5 ? ' holiday' : ''}` }, wd))),
    weeks,
  );
}

/* ───────── 週 ───────── */

/** 一天之中可以開場的空檔（相對 08:00 的分鐘）：至少放得下最短的劇本 */
function freeGaps(app: App, segs: Segment<Block>[]): { start: number; end: number; firstStart: number }[] {
  const earliest = hmToMin(app.rules.earliest_start) - VIEW_START;
  const latest = hmToMin(app.rules.latest_start) - VIEW_START;
  const slot = app.rules.slot_minutes || 30;
  const shortest = Math.min(...app.scripts.map((s) => s.duration_min).filter((n) => n > 0), 24 * 60);
  const busy = segs.map((s) => [s.start, s.end]).sort((a, b) => a[0] - b[0]);
  const out: { start: number; end: number; firstStart: number }[] = [];
  let cur = 0;
  const push = (s: number, e: number) => {
    const firstStart = Math.ceil(Math.max(s, earliest) / slot) * slot;
    if (firstStart <= latest && e - firstStart >= Math.min(shortest, VIEW_LEN)) out.push({ start: Math.max(s, earliest), end: e, firstStart });
  };
  busy.forEach(([s, e]) => {
    if (s > cur) push(cur, s);
    cur = Math.max(cur, e);
  });
  if (VIEW_LEN > cur) push(cur, VIEW_LEN);
  return out;
}

function renderWeek(app: App, week: number, byDay: ByDay): HTMLElement {
  const backMonth = () => {
    app.monthStart = monthOf(Math.max(week, app.today));
    app.view = 'month';
    app.refresh();
  };
  const axis: HTMLElement[] = [];
  for (let m = 0; m <= VIEW_LEN; m += 120) {
    axis.push(h('span', { style: `left:${(m / VIEW_LEN) * 100}%` }, minToHm((m + VIEW_START) % 1440)));
  }

  const rows = Array.from({ length: 7 }, (_, i) => {
    const d = week + i;
    const segs = byDay.get(d) ?? [];
    const bookable = app.isBookable(d);
    const keyed: [number, HTMLElement][] = segs.map((s) => [s.start, (() => {
      const b = s.block;
      const time = h('time', null, rangeLabel(s.startAbs, s.endAbs));
      if (b.kind === 'closure') return h('li', { class: 't-closure' }, h('i'), time, h('span', { class: 'what' }, '不開放'));
      if (b.status === 'recruiting') {
        const missing = [b.missing_male ? `男${b.missing_male}` : '', b.missing_female ? `女${b.missing_female}` : ''].filter(Boolean).join(' ');
        return h('li', { class: 't-recruiting' },
          h('button', { type: 'button', class: 'ev-btn', onclick: () => openJoin(app, b) },
            h('i'), time,
            h('span', { class: 'what' }, b.script_name),
            h('span', { class: 'st' }, `拼團中 ${b.joined}/${b.players}${missing ? `・缺 ${missing}` : ''}`),
            h('span', { class: 'cta' }, '申請加入 ›'),
          ),
        );
      }
      return h('li', { class: kindClass(b) }, h('i'), time, h('span', { class: 'what' }, b.script_name), h('span', { class: 'st' }, STATUS_LABEL[b.status]));
    })()]);
    if (bookable) {
      freeGaps(app, segs).forEach((g) => {
        keyed.push([g.start, h('li', { class: 'free' },
          h('button', { type: 'button', class: 'ev-btn', onclick: () => openBooking(app, { date: d, start: g.firstStart + VIEW_START }) },
            h('i'), h('time', null, `${minToHm(g.start + VIEW_START)}–${g.end === VIEW_LEN ? '24:00' : minToHm(g.end + VIEW_START)}`),
            h('span', { class: 'what' }, '可預約'),
            h('span', { class: 'cta' }, '登記 ›'),
          ),
        )]);
      });
    }
    // 依時間排序：場次、不開放、可預約空檔穿插
    const items = keyed.sort((a, b) => a[0] - b[0]).map(([, el]) => el);
    if (!items.length) items.push(h('li', { class: 'none' }, d < app.minDay ? (d === app.today ? '今天不開放線上預約' : '') : '不開放預約'));

    const red = redDay(d);
    return h('section', { class: `day${d === app.today ? ' today' : ''}${bookable ? '' : ' closed'}${red !== null ? ' holiday' : ''}` },
      h('div', { class: 'dh' }, h('b', null, String(dateNum(d))), h('span', null, h('span', { class: 'm' }, `${shortDate(d).split('/')[0]}月・`), `週${WEEKDAYS[weekdayOf(d)]}`, red ? h('span', { class: 'hname' }, red) : null)),
      h('div', { class: 'dm' }, track(segs, true), h('ul', { class: 'evs' }, items)),
    );
  });

  return h('div', null,
    h('button', { type: 'button', class: 'back', onclick: backMonth }, `‹ 回到 ${monthTitle(monthOf(Math.max(week, app.today))).split(' 年 ')[1]}月曆`),
    h('div', { class: 'week', 'aria-label': `${dateLabel(week)} 起一週` },
      h('div', { class: 'axis', 'aria-hidden': 'true' }, axis),
      rows,
    ),
  );
}

function renderLegend(): HTMLElement {
  const item = (cls: string, label: string) => h('span', { class: 'legend-item' }, h('span', { class: `swatch-t ${cls}` }), label);
  return h('div', { class: 'legend' },
    item('t-booked', '已預約'),
    item('t-pending', '待確認'),
    item('t-recruiting', '拼團中（可申請加入）'),
    item('t-closure', '不開放'),
  );
}
