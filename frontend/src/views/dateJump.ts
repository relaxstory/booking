import { h } from '../dom.ts';
import { dayNum, dayStr } from '../time.ts';

/**
 * 可點選的日期標籤：顯示文字（例如「12/21 – 12/27」），點下去開啟原生日期選擇器，選好後呼叫 onPick。
 * 做法：透明的 <input type="date"> 覆蓋在文字上（iOS 點擊即開啟），支援 showPicker() 的瀏覽器另外主動開啟。
 * 樣式在 style.css 的 .date-jump。
 */
export function dateJump(text: string, opts: { value: number; min?: number; max?: number; onPick: (day: number) => void }): HTMLElement {
  const input = h('input', {
    type: 'date',
    class: 'jump-input',
    'aria-label': '選擇日期',
    min: opts.min !== undefined ? dayStr(opts.min) : undefined,
    max: opts.max !== undefined ? dayStr(opts.max) : undefined,
    value: dayStr(opts.value),
    onchange: (e: Event) => {
      const v = (e.target as HTMLInputElement).value;
      if (v) opts.onPick(dayNum(v));
    },
  });
  input.addEventListener('click', () => {
    try {
      (input as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
    } catch {
      /* 部分瀏覽器不支援，改由點擊本身開啟 */
    }
  });
  return h('label', { class: 'week-label date-jump', title: '選擇日期' },
    text,
    h('span', { class: 'jump-icon', 'aria-hidden': 'true' }, '▾'),
    input,
  );
}
