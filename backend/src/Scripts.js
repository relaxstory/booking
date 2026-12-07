/** 劇本資料 */

function loadScripts_() {
  return readAll_('scripts').map(function (r) {
    return {
      id: r.id,
      name: r.name,
      players: int_(r.players),
      duration_min: int_(r.duration_min),
      male: int_(r.male),
      female: int_(r.female),
      price: r.price === '' ? null : Number(r.price),
      active: bool_(r.active),
      hosts: splitList_(r.hosts),
    };
  });
}

/** 主持人代號 → 名字（未登記的代號直接顯示代號） */
function hostName_(id) {
  return HOSTS[id] || String(id || '');
}

/** 資料完整、可供預約的劇本 */
function isUsableScript_(s) {
  return !!s.id && !!s.name && s.players > 0 && s.duration_min > 0;
}

function publicScript_(s) {
  return {
    id: s.id,
    name: s.name,
    players: s.players,
    duration_min: s.duration_min,
    male: isNaN(s.male) ? null : s.male,
    female: isNaN(s.female) ? null : s.female,
    price: s.price,
    hosts: s.hosts.map(function (id) { return { id: id, name: hostName_(id) }; }),
  };
}

function handleScripts_() {
  const scripts = loadScripts_()
    .filter(function (s) { return s.active && isUsableScript_(s); })
    .map(publicScript_);
  return { ok: true, scripts: scripts, rules: publicRules_() };
}

/* ---------- 官網劇本目錄（GET ?action=catalog） ----------
 * 官網建置時讀取，用於劇本總覽、詳細頁、首頁精選。只含公開資訊。
 * 欄位（試算表 scripts 分頁右側）：
 *   site_status   官網顯示：上架中／即將推出／隱藏（空白 = 依 active：上架→上架中、下架→隱藏）
 *   featured      TRUE = 首頁精選
 *   sort_order    排序（數字小的在前，空白排最後）
 *   badge         新上架／熱門（其他值不顯示）
 *   tagline       一句話簡介
 *   genres        類型標籤，以 / 、 , 分隔（例：推理/還原/戀陪；可反串的劇本加上「可反串」）
 *   gender_advice_male / gender_advice_female  玩家性別建議的男／女人數（數字；兩格都空白＝不限）
 *                 （舊的文字欄 gender_advice 若還在，只在兩格都空白時當備援）
 *   series        系列
 *   adapted       TRUE = 劇本繁化
 *   difficulty    推理難度 1–5（空白不顯示）
 *   hosts         主持人代號，以 , 分隔（對應官網 src/content/hosts 檔名，例：kaike）
 *   description   故事簡介（儲存格內換行；空一行 = 分段）
 *   author        作者
 *   features      特色，以 / 、 , 分隔（例：強設定推理/平行時空）
 *   suits         適合哪些玩家，以 / 、 , 分隔（例：喜歡設定推理/還原時間線）
 *   experience    經驗需求（例：新手可）
 *   reading_load  閱讀量（例：6000字／共同資訊多）
 *   curator_note  館長筆記（推薦詞，儲存格內換行即分段）
 *   host_fee          主持服務費（文字，例：每人 NT$ 300；官網是否顯示由官網 site.ts 的 showPrice 控制）
 *   presentation_fee  劇本呈現費（文字，例：每人 NT$ 250）
 * 角色配置由 male／female 推算（兩者皆空白 = 不限）。
 */

const SITE_STATUSES_ = ['上架中', '即將推出', '隱藏'];
const SITE_BADGES_ = ['新上架', '熱門'];

function splitList_(v) {
  return String(v === undefined || v === null ? '' : v)
    .split(/[\/、,，]/)
    .map(function (x) { return x.trim(); })
    .filter(function (x) { return x; });
}

function cellText_(v) {
  return String(v === undefined || v === null ? '' : v).replace(/\r\n?/g, '\n').trim();
}

function siteStatus_(r) {
  const s = cellText_(r.site_status);
  if (SITE_STATUSES_.indexOf(s) >= 0) return s;
  return bool_(r.active) ? '上架中' : '隱藏';
}

/** 玩家性別建議：由 gender_advice_male／female 組成「1女1男」；兩格都空白時用舊文字欄，再沒有就是「不限」 */
function genderAdviceText_(r) {
  const m = int_(r.gender_advice_male);
  const f = int_(r.gender_advice_female);
  if (isNaN(m) && isNaN(f)) return cellText_(r.gender_advice) || '不限';
  const parts = [];
  if (f > 0) parts.push(f + '女');
  if (m > 0) parts.push(m + '男');
  return parts.join('') || '不限';
}

function catalogScript_(r) {
  const male = int_(r.male);
  const female = int_(r.female);
  const difficulty = int_(r.difficulty);
  const order = Number(cellText_(r.sort_order));
  const badge = cellText_(r.badge);
  return {
    id: cellText_(r.id),
    name: cellText_(r.name),
    site_status: siteStatus_(r),
    bookable: bool_(r.active),
    featured: bool_(r.featured),
    sort_order: cellText_(r.sort_order) !== '' && !isNaN(order) ? order : null,
    badge: SITE_BADGES_.indexOf(badge) >= 0 ? badge : null,
    tagline: cellText_(r.tagline),
    genres: splitList_(r.genres),
    players: isNaN(int_(r.players)) ? null : int_(r.players),
    duration_min: isNaN(int_(r.duration_min)) ? null : int_(r.duration_min),
    male: isNaN(male) ? null : male,
    female: isNaN(female) ? null : female,
    gender_advice: genderAdviceText_(r),
    series: cellText_(r.series),
    adapted: bool_(r.adapted),
    difficulty: difficulty >= 1 && difficulty <= 5 ? difficulty : null,
    hosts: splitList_(r.hosts),
    npc_hosts: splitList_(r.npc_hosts),
    price: cellText_(r.price) === '' || isNaN(Number(r.price)) ? null : Number(r.price),
    description: cellText_(r.description),
    author: cellText_(r.author),
    features: splitList_(r.features),
    suits: splitList_(r.suits),
    experience: cellText_(r.experience),
    reading_load: cellText_(r.reading_load),
    curator_note: cellText_(r.curator_note),
    host_fee: cellText_(r.host_fee),
    presentation_fee: cellText_(r.presentation_fee),
  };
}

/** 每部劇本最多顯示幾位角色 */
const MAX_CHARACTERS_ = 7;

/**
 * characters 分頁 → { 劇本 id: [{ order, name, description }] }。
 * 依 order 排序（空白排最後），每部最多 MAX_CHARACTERS_ 位；分頁不存在時回傳空物件。
 */
function charactersByScript_() {
  const out = {};
  if (!ss_().getSheetByName('characters')) return out;
  readAll_('characters').forEach(function (r) {
    const id = cellText_(r.script_id);
    const name = cellText_(r.name);
    if (!id || !name) return;
    const order = int_(r.order);
    (out[id] = out[id] || []).push({
      order: isNaN(order) ? null : order,
      name: name,
      description: cellText_(r.description),
    });
  });
  Object.keys(out).forEach(function (id) {
    out[id] = out[id]
      .map(function (c, i) { return { c: c, i: i }; })
      .sort(function (a, b) {
        const ao = a.c.order === null ? Infinity : a.c.order;
        const bo = b.c.order === null ? Infinity : b.c.order;
        return ao - bo || a.i - b.i;
      })
      .slice(0, MAX_CHARACTERS_)
      .map(function (x) { return x.c; });
  });
  return out;
}

function handleCatalog_() {
  const chars = charactersByScript_();
  const scripts = readAll_('scripts')
    .map(catalogScript_)
    .filter(function (s) { return s.id && s.name && s.site_status !== '隱藏'; });
  scripts.forEach(function (s) { s.characters = chars[s.id] || []; });
  return { ok: true, scripts: scripts };
}
