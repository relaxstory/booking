// 後台：重寄通知信；後台建立包場時聯絡資料可不填
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createGas } from './gas-mock.mjs';

let gas;
let token;
beforeEach(() => {
  gas = createGas('2026-11-18T10:00:00+08:00');
  gas.setup(); // s-sample-1：6 人本
  token = gas.post({ action: 'admin_login', id_token: 'mock:owner@example.com' }).token;
  gas.mails.splice(0);
});

const admin = (action, body = {}) => gas.post({ action, token, ...body });
const take = () => gas.mails.splice(0).map((m) => ({ to: m.to, subject: m.subject }));
const book = (over = {}) => {
  gas.clearRateLimit();
  return gas.post({
    action: 'book', script_id: 's-sample-1', date: '2026-11-20', start: '14:00',
    nickname: '小明', email: 'ming@mail.com', line_id: 'line', ig: '', note: '', male: 3, female: 3, ...over,
  });
};
const participantOf = (sessionId) => gas.rows('participants').find((p) => p.session_id === sessionId);

test('Email 填錯：後台修正後重寄，寄到新地址、主旨依目前狀態', () => {
  const r = book({ email: 'wrong@mial.com' });
  admin('admin_confirm', { session_id: r.session_id });
  take();
  const p = participantOf(r.session_id);
  assert.equal(admin('admin_update_participant', { participant_id: p.id, contact: { nickname: '小明', email: 'right@mail.com', line_id: 'line', ig: '', note: '', male: 3, female: 3 } }).ok, true);
  assert.deepEqual(take(), [], '修改資料本身不寄信');

  const res = admin('admin_resend_mail', { participant_id: p.id });
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.equal(res.to, 'right@mail.com');
  const mails = take();
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'right@mail.com');
  assert.match(mails[0].subject, /預約成立/);
});

test('重寄的信依狀態：待確認＝已收到包場登記、拼團待確認＝已收到拼團登記', () => {
  const a = book({ date: '2026-11-21' });
  take();
  admin('admin_resend_mail', { participant_id: participantOf(a.session_id).id });
  assert.match(take()[0].subject, /已收到包場登記/);

  const g = book({ date: '2026-11-22', male: 1, female: 1 });
  take();
  admin('admin_resend_mail', { participant_id: participantOf(g.session_id).id });
  assert.match(take()[0].subject, /已收到拼團登記/);
  admin('admin_confirm', { session_id: g.session_id });
  take();
  admin('admin_resend_mail', { participant_id: participantOf(g.session_id).id });
  assert.match(take()[0].subject, /拼場開始招募/);
});

test('無法重寄：沒有 Email、取消的場次', () => {
  const r = admin('admin_create_session', { type: 'private', script_id: 's-sample-1', date: '2026-11-25', start: '10:00', admin_note: '', host: { male: 3, female: 3 } });
  assert.equal(r.ok, true, JSON.stringify(r));
  const s = gas.rows('sessions').find((x) => x.start_at.startsWith('2026-11-25'));
  const p = participantOf(s.id);
  const noMail = admin('admin_resend_mail', { participant_id: p.id });
  assert.equal(noMail.ok, false);
  assert.equal(noMail.error, 'no_email');

  const b = book({ date: '2026-11-23' });
  admin('admin_cancel', { session_id: b.session_id });
  const cancelled = admin('admin_resend_mail', { participant_id: participantOf(b.session_id).id });
  assert.equal(cancelled.error, 'invalid_status');
});

test('後台建立包場：暱稱、Email、LINE／IG 都可不填，且不寄信', () => {
  const r = admin('admin_create_session', { type: 'private', script_id: 's-sample-1', date: '2026-11-25', start: '10:00', admin_note: '電話預約', host: { nickname: '', email: '', line_id: '', ig: '', note: '', male: 2, female: 4 } });
  assert.equal(r.ok, true, JSON.stringify(r));
  const s = gas.rows('sessions').find((x) => x.start_at.startsWith('2026-11-25'));
  assert.equal(s.status, 'confirmed');
  assert.equal(participantOf(s.id).count, '6');
  assert.deepEqual(take(), []);
});

test('後台建立包場：有填 Email 仍檢查格式；人數仍必填', () => {
  const bad = admin('admin_create_session', { type: 'private', script_id: 's-sample-1', date: '2026-11-25', start: '10:00', admin_note: '', host: { email: 'abc', male: 3, female: 3 } });
  assert.equal(bad.ok, false);
  assert.equal(bad.field, 'email');
  const noPeople = admin('admin_create_session', { type: 'private', script_id: 's-sample-1', date: '2026-11-25', start: '10:00', admin_note: '', host: { male: 0, female: 0 } });
  assert.equal(noPeople.ok, false);
  assert.equal(noPeople.field, 'male');
});

test('後台建立拼場：主揪的暱稱、Email、LINE／IG 仍必填', () => {
  const r = admin('admin_create_session', { type: 'group', script_id: 's-sample-1', date: '2026-11-25', start: '10:00', admin_note: '', host: { male: 1, female: 1 } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'nickname');
  const r2 = admin('admin_create_session', { type: 'group', script_id: 's-sample-1', date: '2026-11-25', start: '10:00', admin_note: '', host: { nickname: '主揪', email: 'h@mail.com', line_id: '', ig: '', male: 1, female: 1 } });
  assert.equal(r2.error, 'contact_required');
});

test('前台登記仍要求暱稱、Email、LINE／IG（不受後台放寬影響）', () => {
  assert.equal(book({ nickname: '' }).field, 'nickname');
  assert.equal(book({ email: '' }).field, 'email');
  assert.equal(book({ line_id: '' }).error, 'contact_required');
});
