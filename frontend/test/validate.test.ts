import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IG_RE, LINE_ID_RE, isValidEmail, normalizeEmail, normalizeIg, normalizeLineId, parseCount, suggestEmail } from '../src/validate.ts';

test('全形英數自動轉半形；IG 開頭的 @ 去掉', () => {
  assert.equal(normalizeLineId(' ｍｉｎｇ＿１２３ '), 'ming_123');
  assert.equal(normalizeIg('@relax.story'), 'relax.story');
  assert.equal(normalizeIg('＠ｋａｃ＿ｌａｒｐｇｍ'), 'kac_larpgm');
  assert.equal(normalizeEmail('ｍｉｎｇ＠ｇｍａｉｌ．ｃｏｍ'), 'ming@gmail.com');
});

test('LINE ID：英文、數字、底線、句點、連字號', () => {
  for (const ok of ['ming123', 'ming_123', 'ming.chen', 'ming-chen', 'A1']) assert.ok(LINE_ID_RE.test(ok), ok);
  for (const bad of ['小明', 'ming chen', 'ming@123', 'ming!', '', 'a'.repeat(31)]) assert.ok(!LINE_ID_RE.test(bad), bad);
});

test('IG：英文、數字、底線、句點（不含連字號）', () => {
  for (const ok of ['kac_larpgm', 'relax.story', 'abc123']) assert.ok(IG_RE.test(ok), ok);
  for (const bad of ['kac-larpgm', '小明', 'a b', '']) assert.ok(!IG_RE.test(bad), bad);
});

test('Email 格式', () => {
  for (const ok of ['ming@gmail.com', 'a.b+tag@yahoo.com.tw', 'x_y@mail.example.org']) assert.ok(isValidEmail(ok), ok);
  for (const bad of ['ming', 'ming@', '@gmail.com', 'ming@gmail', 'ming@gmail.c', 'ming @gmail.com', 'ming@gmail..com', '.ming@gmail.com', 'ming.@gmail.com', '小明@gmail.com', 'ming@gmail.com。']) {
    assert.ok(!isValidEmail(bad), bad);
  }
});

test('常見網域打錯時給建議；正確或陌生網域不建議', () => {
  assert.equal(suggestEmail('ming@gmial.com'), 'ming@gmail.com');
  assert.equal(suggestEmail('ming@gmai.com'), 'ming@gmail.com');
  assert.equal(suggestEmail('ming@gmail.con'), 'ming@gmail.com');
  assert.equal(suggestEmail('ming@yahoo.com.w'), 'ming@yahoo.com.tw');
  assert.equal(suggestEmail('ming@hotmial.com'), 'ming@hotmail.com');
  assert.equal(suggestEmail('ming@gmail.com'), null);
  assert.equal(suggestEmail('ming@company.com.tw'), null);
  assert.equal(suggestEmail('ming@ntu.edu.tw'), null);
});

test('人數只接受純數字', () => {
  assert.equal(parseCount('3'), 3);
  assert.equal(parseCount(' ３ '), 3);
  for (const bad of ['3.5', '1e1', '-1', 'abc', '', '0x3']) assert.ok(Number.isNaN(parseCount(bad)), bad);
});
