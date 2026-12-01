// 預約表單「指定主持人」（選填）
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createGas } from './gas-mock.mjs';

let gas;
let token;
beforeEach(() => {
  gas = createGas('2026-11-18T10:00:00+08:00');
  gas.setup();
  // s-sample-1 可由凱克、玳玳主持
  gas.run(`(function(){ const r = readAll_('scripts').filter(function (x) { return x.id === 's-sample-1'; })[0]; r.hosts = 'kaike, daidai'; update_('scripts', r); })()`);
  token = gas.post({ action: 'admin_login', id_token: 'mock:owner@example.com' }).token;
  gas.mails.splice(0);
});

const book = (over = {}) => {
  gas.clearRateLimit();
  return gas.post({
    action: 'book', script_id: 's-sample-1', date: '2026-11-20', start: '14:00',
    nickname: '小明', email: 'ming@mail.com', line_id: 'line', ig: '', note: '', male: 3, female: 3, ...over,
  });
};

test('公開劇本清單附上可指定的主持人（代號＋名字）', () => {
  const s = gas.get({ action: 'scripts' }).scripts.find((x) => x.id === 's-sample-1');
  assert.deepEqual(s.hosts, [{ id: 'kaike', name: '凱克' }, { id: 'daidai', name: '玳玳' }]);
  assert.deepEqual(gas.get({ action: 'scripts' }).scripts.find((x) => x.id === 's-sample-2').hosts, []);
});

test('指定主持人會記在場次上，並出現在通知信與後台', () => {
  const r = book({ requested_host: 'daidai' });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(gas.rows('sessions')[0].requested_host, 'daidai');
  assert.match(gas.mails[0].body, /指定主持人：玳玳/);
  const s = gas.post({ action: 'admin_load', token, from: '2026-11-16', to: '2026-11-30' }).sessions[0];
  assert.deepEqual([s.requested_host, s.requested_host_name], ['daidai', '玳玳']);
});

test('不指定（空白）也可以；信中不出現指定主持人', () => {
  const r = book();
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(gas.rows('sessions')[0].requested_host, '');
  assert.doesNotMatch(gas.mails[0].body, /指定主持人/);
});

test('指定不屬於此劇本的主持人 → 錯誤', () => {
  const r = book({ requested_host: 'zhizhi' });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'requested_host');
});
