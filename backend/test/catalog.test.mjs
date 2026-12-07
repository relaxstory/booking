import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createGas } from './gas-mock.mjs';

let gas;

beforeEach(() => {
  gas = createGas('2026-11-20T10:00:00+08:00');
  gas.setup(); // 含測試用範例劇本 s-sample-1～3（s-sample-3 下架）
  gas.run('importOfficialScripts()');
});

const catalog = () => gas.get({ action: 'catalog' }).scripts;
const edit = (id, fields) =>
  gas.run(`(function(){ const r = readAll_('scripts').filter(function (x) { return x.id === ${JSON.stringify(id)}; })[0]; Object.assign(r, ${JSON.stringify(fields)}); update_('scripts', r); })()`);

test('setup 會補上官網目錄欄位', () => {
  const header = gas.rows('scripts')[0];
  for (const k of ['site_status', 'featured', 'sort_order', 'badge', 'tagline', 'genres', 'series', 'adapted', 'difficulty', 'hosts', 'description', 'author', 'features', 'suits', 'experience', 'reading_load', 'curator_note', 'host_fee', 'presentation_fee', 'gender_advice_male', 'gender_advice_female', 'npc_hosts']) {
    assert.ok(k in header, k);
  }
});

test('catalog：site_status 空白時依 active 決定；隱藏的不回傳', () => {
  const ids = catalog().map((s) => s.id);
  assert.ok(ids.includes('s-sample-1'));
  assert.ok(!ids.includes('s-sample-3'), '下架且未指定 site_status → 隱藏');

  edit('s-sample-3', { site_status: '即將推出' });
  const soon = catalog().find((s) => s.id === 's-sample-3');
  assert.equal(soon.site_status, '即將推出');
  assert.equal(soon.bookable, false);

  edit('s-sample-1', { site_status: '隱藏' });
  assert.ok(!catalog().some((s) => s.id === 's-sample-1'));
});

test('importSiteCatalog：填入官網資料，只填空白欄位，可重複執行', () => {
  edit('diesu', { tagline: '店主自己改過的簡介' });
  gas.run('importSiteCatalog()');

  const c = catalog();
  const chutao = c.find((s) => s.id === 'chutao-lianticun');
  assert.deepEqual(
    { featured: chutao.featured, badge: chutao.badge, genres: chutao.genres, adapted: chutao.adapted, hosts: chutao.hosts, male: chutao.male, female: chutao.female, sort_order: chutao.sort_order },
    { featured: true, badge: '新上架', genres: ['推理', '還原', '戀陪'], adapted: true, hosts: ['kaike'], male: 1, female: 4, sort_order: 1 },
  );
  assert.equal(c.find((s) => s.id === 'diesu').tagline, '店主自己改過的簡介', '已填的內容不覆蓋');
  const half = c.find((s) => s.id === 'half-world-deduction');
  assert.deepEqual([half.male, half.female, half.badge, half.featured], [null, null, '熱門', true]);
  assert.deepEqual(c.filter((s) => s.featured).map((s) => s.id).sort(), ['chutao-lianticun', 'diesu', 'half-world-deduction']);

  gas.run('importSiteCatalog()');
  assert.equal(catalog().length, c.length);
});

test('catalog：欄位整理（分隔符號、換行、無效值）', () => {
  edit('diesu', {
    genres: '推理、還原, 沉浸／', hosts: 'kaike, daidai', badge: '亂填', difficulty: '9',
    description: '第一段\r\n\r\n第二段', price: '650', sort_order: '',
  });
  const d = catalog().find((s) => s.id === 'diesu');
  assert.deepEqual(d.genres, ['推理', '還原', '沉浸／']);
  assert.deepEqual(d.hosts, ['kaike', 'daidai']);
  assert.equal(d.badge, null);
  assert.equal(d.difficulty, null);
  assert.equal(d.description, '第一段\n\n第二段');
  assert.equal(d.price, 650);
  assert.equal(d.sort_order, null);
});

test('catalog 不含任何預約或個資欄位', () => {
  gas.run('importSiteCatalog()');
  const keys = new Set(catalog().flatMap((s) => Object.keys(s)));
  for (const k of ['name_', 'phone', 'email', 'line_id', 'ig', 'note', '_row']) assert.ok(!keys.has(k), k);
});

test('catalog：簡介、館長筆記、適性資訊（蝶溯）', () => {
  gas.run('importSiteCatalog()');
  const d = catalog().find((s) => s.id === 'diesu');
  assert.equal(d.author, '小游《請將我深埋》');
  assert.deepEqual(d.features, ['強設定推理', '平行時空']);
  assert.deepEqual(d.suits, ['喜歡設定推理', '還原時間線']);
  assert.equal(d.experience, '新手可');
  assert.equal(d.reading_load, '6000字／共同資訊多');
  assert.match(d.curator_note, /命運的交錯感/);
  assert.deepEqual(d.genres, ['推理', '還原', '沉浸', '可反串']);
  const paras = d.description.split('\n\n');
  assert.equal(paras.length, 6);
  assert.equal(paras[0], '如何殺死一個死亡回溯者？');
  assert.equal(paras[3].split('\n').length, 3);
  // 其他劇本沒有這些資料時為空值
  const c = catalog().find((s) => s.id === 'tongliu-hewu');
  assert.deepEqual([c.author, c.features, c.suits, c.curator_note], ['', [], [], '']);
});

test('catalog：2026-11-21 加入的劇本（夜鶯不曾安眠、頭等玩家）', () => {
  gas.run('importSiteCatalog()');
  const c = catalog();
  const y = c.find((s) => s.id === 'yeying-buceng-anmian');
  assert.deepEqual(
    [y.name, y.players, y.duration_min, y.male, y.female, y.gender_advice, y.adapted, y.genres, y.tagline, y.hosts, y.bookable],
    ['夜鶯不曾安眠', 6, 300, 3, 3, '1男', true, ['還原', '暗黑', '沉浸'], '有著暗黑癖好的家族故事', ['kaike'], true],
  );
  const t = c.find((s) => s.id === 'toudeng-wanjia');
  assert.deepEqual([t.players, t.male, t.female, t.badge, t.sort_order], [4, null, null, '新上架', 7]);
  assert.equal(c.filter((s) => !s.id.startsWith('s-sample-')).length, 19);
});

test('catalog：主持服務費、劇本呈現費（文字，空白時為空字串）', () => {
  edit('diesu', { host_fee: '每人 NT$ 300', presentation_fee: '每人 NT$ 250' });
  const d = catalog().find((s) => s.id === 'diesu');
  assert.deepEqual([d.host_fee, d.presentation_fee], ['每人 NT$ 300', '每人 NT$ 250']);
  const t = catalog().find((s) => s.id === 'tongliu-hewu');
  assert.deepEqual([t.host_fee, t.presentation_fee], ['', '']);
});

test('玩家性別建議：由男女人數組成；只有男、兩格空白、舊文字備援', () => {
  edit('s-sample-1', { gender_advice_male: '2', gender_advice_female: '3' });
  edit('s-sample-2', { gender_advice_male: '1', gender_advice_female: '0' });
  edit('chutao-lianticun', { gender_advice_male: '', gender_advice_female: '' });
  // 正式試算表仍保留舊的 gender_advice 文字欄：在測試表最右邊補上這一欄
  gas.run(`(function(){ const sh = sheet_('scripts'); sh.getRange(1, sh.getLastColumn() + 1).setValues([['gender_advice']]); })()`);
  edit('diesu', { gender_advice: '舊的寫法', gender_advice_male: '', gender_advice_female: '' });
  const c = catalog();
  const g = (id) => c.find((s) => s.id === id).gender_advice;
  assert.equal(g('s-sample-1'), '3女2男');
  assert.equal(g('s-sample-2'), '1男');
  assert.equal(g('chutao-lianticun'), '不限');
  assert.equal(g('diesu'), '舊的寫法');
  edit('diesu', { gender_advice_male: '2', gender_advice_female: '3' });
  assert.equal(catalog().find((s) => s.id === 'diesu').gender_advice, '3女2男', '新欄有值時優先');
});

test('catalog：characters 依 order 排序、最多 7 位、只回傳公開欄位', () => {
  const add = (o) => gas.run(`insert_('characters', ${JSON.stringify(o)})`);
  add({ script_id: 'chutao-lianticun', order: '2', name: '歸鄉人', description: '男。' });
  add({ script_id: 'chutao-lianticun', order: '1', name: '外鄉人', description: '' });
  add({ script_id: 'chutao-lianticun', order: '', name: '無序' });
  for (let i = 3; i <= 8; i++) add({ script_id: 'chutao-lianticun', order: String(i), name: '角色' + i });
  add({ script_id: 'chutao-lianticun', order: '9', name: '' }); // 沒名字略過
  add({ script_id: 'diesu', order: '1', name: '甲' });
  const all = catalog();
  const c = all.find((s) => s.id === 'chutao-lianticun').characters;
  assert.equal(c.length, 7);
  assert.deepEqual(c[0], { order: 1, name: '外鄉人', description: '' });
  assert.deepEqual(c[1], { order: 2, name: '歸鄉人', description: '男。' });
  assert.deepEqual(c.map((x) => x.name).slice(2), ['角色3', '角色4', '角色5', '角色6', '角色7']);
  assert.equal(all.find((s) => s.id === 'diesu').characters.length, 1);
  assert.deepEqual(all.find((s) => s.id === 's-sample-1').characters, []);
});

test('catalog：沒有 characters 分頁時仍可運作', () => {
  gas.run(`ss_().deleteSheet(ss_().getSheetByName('characters'))`);
  assert.deepEqual(catalog().find((s) => s.id === 'diesu').characters, []);
});

test('catalog：npc_hosts 拆成陣列，空白為 []', () => {
  edit('diesu', { hosts: 'kaike, zhizhi', npc_hosts: 'zhizhi、daidai' });
  const d = catalog().find((s) => s.id === 'diesu');
  assert.deepEqual(d.hosts, ['kaike', 'zhizhi']);
  assert.deepEqual(d.npc_hosts, ['zhizhi', 'daidai']);
  assert.deepEqual(catalog().find((s) => s.id === 's-sample-1').npc_hosts, []);
});
