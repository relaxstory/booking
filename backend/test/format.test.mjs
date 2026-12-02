// 欄位格式：人數為整數、Email 格式、LINE／IG 半形字元（全形自動轉半形）
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createGas } from './gas-mock.mjs';

let gas;
beforeEach(() => {
  gas = createGas('2026-11-18T10:00:00+08:00');
  gas.setup();
  n = 0;
});

// 每次登記用不同日期，避免時段衝突
let n = 0;
const nextDate = () => new Date(Date.UTC(2026, 10, 20 + n++)).toISOString().slice(0, 10);
const book = (over = {}) => {
  gas.clearRateLimit();
  return gas.post({
    action: 'book', script_id: 's-sample-1', date: nextDate(), start: '14:00',
    nickname: '小明', email: 'ming@mail.com', line_id: 'ming_123', ig: '', note: '', male: 3, female: 3, ...over,
  });
};

test('人數必須是整數', () => {
  for (const bad of ['3.5', 'abc', '-1', '1e1', '0x3']) {
    const r = book({ male: bad });
    assert.equal(r.ok, false, bad);
    assert.equal(r.field, 'male', bad);
  }
  assert.equal(book({ male: '3', female: '3' }).ok, true, '字串的整數可以');
  assert.equal(book({ male: '３', female: '３' }).ok, true, '全形數字可以');
});

test('全形英數自動轉半形；IG 開頭 @ 去掉', () => {
  const r = book({ email: 'ｍｉｎｇ＠ｍａｉｌ．ｃｏｍ', line_id: 'ｍｉｎｇ＿１２３', ig: '@relax.story' });
  assert.equal(r.ok, true, JSON.stringify(r));
  const p = gas.rows('participants').at(-1);
  assert.deepEqual([p.email, p.line_id, p.ig], ['ming@mail.com', 'ming_123', 'relax.story']);
});

test('LINE ID：可用英文、數字、_ . -；不可有中文、空白、其他符號', () => {
  for (const ok of ['ming.chen', 'ming-chen', 'Ming_1']) assert.equal(book({ line_id: ok }).ok, true, ok);
  for (const bad of ['小明', 'ming chen', 'ming@123', 'a'.repeat(31)]) {
    const r = book({ line_id: bad });
    assert.equal(r.ok, false, bad);
    assert.equal(r.field, 'line_id', bad);
  }
});

test('IG：可用英文、數字、_ .；不可有連字號', () => {
  assert.equal(book({ line_id: '', ig: 'kac_larpgm' }).ok, true);
  const r = book({ line_id: '', ig: 'kac-larpgm' });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'ig');
});

test('Email 格式', () => {
  for (const bad of ['ming', 'ming@gmail', 'ming@gmail.c', 'ming @gmail.com', 'ming@gmail..com', '小明@gmail.com']) {
    const r = book({ email: bad });
    assert.equal(r.ok, false, bad);
    assert.equal(r.field, 'email', bad);
  }
  assert.equal(book({ email: 'a.b+tag@yahoo.com.tw' }).ok, true);
});

test('暱稱不檢查格式（中文、符號、emoji 都可以）', () => {
  assert.equal(book({ nickname: '小明★🎭 (Ming)' }).ok, true);
});
