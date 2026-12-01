// scripts 欄位說明分頁：內容必須涵蓋 scripts 分頁的每一欄，且順序一致
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGas } from './gas-mock.mjs';

test('欄位說明涵蓋 SHEETS.scripts 的每一欄（順序相同、沒有多餘）', () => {
  const gas = createGas('2026-12-01T10:00:00+08:00');
  const cols = JSON.parse(gas.run('JSON.stringify(SHEETS.scripts)'));
  const guided = JSON.parse(gas.run('JSON.stringify(SCRIPTS_GUIDE_.map(function (r) { return r[0]; }))'));
  assert.deepEqual(guided, cols);
});

test('每一列都有 5 欄且內容不為空（例子除外可空）', () => {
  const gas = createGas('2026-12-01T10:00:00+08:00');
  const rows = JSON.parse(gas.run('JSON.stringify(scriptsGuideRows_())'));
  assert.deepEqual(rows[0], ['欄位', '用途', '意思', '怎麼填', '例子']);
  for (const r of rows) assert.equal(r.length, 5);
  for (const r of rows.slice(1, 29)) for (const c of r.slice(0, 4)) assert.ok(String(c).trim(), JSON.stringify(r));
});
