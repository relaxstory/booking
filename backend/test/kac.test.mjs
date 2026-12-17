// 凱克行程表連動：有行程的時段前台不開放、玩家不能預約；凱克私團不擋；後台不受限
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createGas } from './gas-mock.mjs';

let gas;
let token;
beforeEach(() => {
  gas = createGas('2026-11-18T10:00:00+08:00');
  gas.setup();
  token = gas.post({ action: 'admin_login', id_token: 'mock:owner@example.com' }).token;
});

const book = (date, start) => {
  gas.clearRateLimit();
  return gas.post({
    action: 'book', script_id: 's-sample-2', date, start, // 四人本 180 分鐘
    nickname: '小明', email: 'ming@mail.com', line_id: 'line', ig: '', note: '', male: 2, female: 2,
  });
};
const closures = (from, to) => gas.get({ action: 'schedule', from, to }).blocks.filter((b) => b.kind === 'closure');

test('行程表上的時段：前台顯示不開放、玩家預約被擋', () => {
  gas.setKac([
    { date: '2026-11-20', start: '18:00', end: '23:00', cat: '忙碌', busy: true },
    { date: '2026-11-21', start: '', end: '', cat: '忙碌', busy: true }, // 整天
    { date: '2026-11-22', start: '22:00', end: '01:00', cat: '帶本', name: 'X' }, // 跨午夜
  ]);
  assert.deepEqual(closures('2026-11-20', '2026-11-23').map((b) => [b.start_at, b.end_at]), [
    ['2026-11-20 18:00', '2026-11-20 23:00'],
    ['2026-11-21 00:00', '2026-11-22 00:00'],
    ['2026-11-22 22:00', '2026-11-23 01:00'],
  ]);
  const blocked = book('2026-11-20', '16:00'); // 16:00–19:00 與 18:00 重疊
  assert.equal(blocked.ok, false);
  assert.equal(blocked.error, 'conflict');
  assert.equal(book('2026-11-21', '14:00').error, 'conflict');
  assert.equal(book('2026-11-20', '14:00').ok, true); // 14:00–17:00 沒重疊
});

test('凱克私團不擋；前台不透露行程內容', () => {
  gas.setKac([{ date: '2026-11-20', start: '14:00', end: '18:00', cat: '凱克私團', name: '某團' }]);
  assert.equal(closures('2026-11-20', '2026-11-20').length, 0);
  assert.equal(book('2026-11-20', '14:00').ok, true);
  gas.setKac([{ date: '2026-11-25', start: '14:00', end: '18:00', cat: '帶本', name: '秘密', note: '某店' }]);
  const text = JSON.stringify(gas.get({ action: 'schedule', from: '2026-11-25', to: '2026-11-25' }));
  assert.doesNotMatch(text, /秘密|某店|帶本/);
});

test('前台不在已有場次上重複畫不開放', () => {
  assert.equal(book('2026-11-20', '14:00').ok, true); // 14:00–17:00 待確認
  gas.setKac([{ date: '2026-11-20', start: '13:00', end: '18:00', cat: '忙碌', busy: true }]);
  assert.deepEqual(closures('2026-11-20', '2026-11-20').map((b) => [b.start_at, b.end_at]), [
    ['2026-11-20 13:00', '2026-11-20 14:00'],
    ['2026-11-20 17:00', '2026-11-20 18:00'],
  ]);
});

test('後台：顯示凱克行程，但建立場次不受限', () => {
  gas.setKac([{ date: '2026-11-20', start: '14:00', end: '18:00', cat: '忙碌', busy: true }]);
  const d = gas.post({ action: 'admin_load', token, from: '2026-11-16', to: '2026-11-22' });
  assert.deepEqual(d.kac_busy, [{ start_at: '2026-11-20 14:00', end_at: '2026-11-20 18:00' }]);
  const r = gas.post({ action: 'admin_create_session', token, type: 'private', script_id: 's-sample-2', date: '2026-11-20', start: '14:00', admin_note: '', host: { male: 2, female: 2 } });
  assert.equal(r.ok, true, JSON.stringify(r));
});

test('讀不到行程表：一直沿用上次成功的資料（不會過期）；從沒成功過就不擋', () => {
  gas.setKac(new Error('timeout'));
  assert.equal(closures('2026-11-20', '2026-11-20').length, 0);
  gas.setKac([
    { date: '2026-11-20', start: '14:00', end: '18:00', cat: '忙碌', busy: true },
    { date: '2026-11-21', start: '', end: '', cat: '忙碌', busy: true },
    { date: '2026-10-01', start: '10:00', end: '12:00', cat: '忙碌', busy: true }, // 過去的不必備份
  ]);
  assert.equal(closures('2026-11-20', '2026-11-21').length, 2);
  gas.setKac(new Error('timeout')); // 快取清掉，改用指令碼屬性的備份
  gas.setNow('2026-11-19T10:00:00+08:00'); // 一天後仍有效
  assert.deepEqual(closures('2026-11-20', '2026-11-21').map((b) => [b.start_at, b.end_at]), [
    ['2026-11-20 14:00', '2026-11-20 18:00'],
    ['2026-11-21 00:00', '2026-11-22 00:00'],
  ]);
  assert.equal(book('2026-11-20', '14:00').error, 'conflict');
});

test('行程很多時分段備份（指令碼屬性單一值上限 9 KB）', () => {
  const events = [];
  for (let i = 0; i < 600; i++) events.push({ date: `2027-0${1 + (i % 9)}-${String(1 + (i % 28)).padStart(2, '0')}`, start: '09:00', end: '18:00', cat: '忙碌', busy: true });
  gas.setKac(events);
  gas.get({ action: 'schedule', from: '2027-01-01', to: '2027-01-07' });
  gas.setKac(new Error('timeout'));
  assert.equal(closures('2027-01-01', '2027-01-07').length, 7); // 01-01〜01-07 每天 09–18（約 14 KB → 分 2 段存）
});
