// The halachic rules, as pure functions. Every rule here is documented with its source in docs/HALACHA.md.
// Dates are day numbers: whole days since 1970-01-01, with no time zone.

/* ---------- Hebrew calendar (arithmetic) ---------- */

export const dayNum = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / 864e5);
export const civil = n => { const d = new Date(n * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: d.getUTCDay() }; };

const elapsed = y => {
  const months = Math.floor((235 * y - 234) / 19);
  const day = months * 29 + Math.floor((12084 + 13753 * months) / 25920);
  return (3 * (day + 1)) % 7 < 3 ? day + 1 : day;
};
const memo = f => { const c = new Map(); return x => { if (!c.has(x)) c.set(x, f(x)); return c.get(x); }; };
/** Day number of 1 Tishrei of Hebrew year y. */
export const roshHashana = memo(y => {
  const a = elapsed(y - 1), b = elapsed(y), c = elapsed(y + 1);
  return b + (c - b === 356 ? 2 : b - a === 382 ? 1 : 0) - 2092590;
});
export const isLeap = y => (7 * y + 1) % 19 < 7;

export function monthsOf(y) {
  const kind = (roshHashana(y + 1) - roshHashana(y)) % 10; // 3 short, 4 regular, 5 full
  return [
    ['תשרי', 30], ['חשוון', kind === 5 ? 30 : 29], ['כסלו', kind === 3 ? 29 : 30], ['טבת', 29], ['שבט', 30],
    ...(isLeap(y) ? [['אדר א׳', 30], ['אדר ב׳', 29]] : [['אדר', 29]]),
    ['ניסן', 30], ['אייר', 29], ['סיוון', 30], ['תמוז', 29], ['אב', 30], ['אלול', 29],
  ];
}
export const hebYear = n => { let y = civil(n).y + 3761; while (roshHashana(y) > n) y--; return y; };
export function hebDate(n) {
  const y = hebYear(n);
  let left = n - roshHashana(y);
  for (const [name, len] of monthsOf(y)) { if (left < len) return { y, month: name, d: left + 1 }; left -= len; }
}
export const hebDay = (y, month, d) => {
  let n = roshHashana(y);
  for (const [name, len] of monthsOf(y)) { if (name === month) return n + d - 1; n += len; }
};
/** 15 Shvat, the new year for tree fruit. */
export const tuBishvat = memo(y => hebDay(y, 'שבט', 15));
export const treeYear = n => { const y = hebYear(n); return n >= tuBishvat(y) ? y : y - 1; };

const ONES = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'], TENS = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
export function gematria(n) {
  let s = '';
  for (n %= 1000; n >= 400; n -= 400) s += 'ת';
  if (n >= 100) { s += ' קרש'[Math.floor(n / 100)]; n %= 100; }
  s += n === 15 ? 'טו' : n === 16 ? 'טז' : TENS[Math.floor(n / 10)] + ONES[n % 10];
  return s.length > 1 ? s.slice(0, -1) + '״' + s.slice(-1) : s + '׳';
}
export const hebDateText = n => { const h = hebDate(n); return `${gematria(h.d)} ב${h.month} ${gematria(h.y)}`; };
export const civilText = n => { const c = civil(n); return `${c.d}.${c.m}.${c.y}`; };

/* ---------- Shabbat and Yom Tov (in Israel), when nothing may be separated or redeemed ---------- */

export function isHolyDay(n) {
  if (civil(n).dow === 6) return 'שבת';
  const h = hebDate(n), at = (m, ...d) => h.month === m && d.includes(h.d);
  return at('תשרי', 1, 2, 10, 15, 22) || at('ניסן', 15, 21) || at('סיוון', 6) ? 'יום טוב' : null;
}
/** Sunset in Jerusalem as minutes after midnight UTC. Accurate to about a minute. */
export function sunsetUTC(n) {
  const rad = Math.PI / 180, c = civil(n), doy = n - dayNum(c.y, 1, 1);
  const g = 2 * Math.PI / 365 * (doy + 0.25);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const lat = 31.78 * rad;
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)) / rad;
  return 720 - 4 * (35.22 - ha) - eq;
}
/** 'שבת' / 'יום טוב' while it is in, from 40 minutes before sunset until 45 minutes after the next one; else null. */
export function holyNow(ms) {
  const n = Math.floor((ms + 2 * 36e5) / 864e5), min = ms / 6e4 - n * 1440, set = sunsetUTC(n);
  if (min > set - 40) { const next = isHolyDay(n + 1); if (next) return next; }
  return min < set + 45 ? isHolyDay(n) : null;
}

/* ---------- The seven-year cycle ---------- */

/** Place in the shmita cycle: 1-7. */
export const cycle = y => y % 7 || 7;
export const titheOf = y => ({ 3: 'ani', 6: 'ani', 7: 'shmita' }[cycle(y)] || 'sheni');
/** 'sheni' / 'ani' when every candidate year agrees, 'both' when in doubt, 'shmita' as soon as a shmita year may be involved. */
export function statusOf(years) {
  const t = new Set([...years].map(titheOf));
  return t.has('shmita') ? 'shmita' : t.size === 1 ? [...t][0] : 'both';
}

/* ---------- Produce ----------
   rule:  what fixes the tithe year (see yearsFor)
   keep:  months the produce normally stays in use after picking
   turn:  the month in which picking of the new crop starts (tree rules); it may come a month early
   span:  days from flowering to picking, at most, where no source decides the year
   end:   the last month of picking, where the season is limited
   overlap: the old crop may still be on the trees in the turn month
   early: may set fruit before 15 Shvat
   deg:   degree of obligation, for counting perutot: 3 grain, grapes, olives; 2 tree fruit and legumes; 1 vegetables */

export const CATS = [
  { id: 'tree', name: 'פירות האילן', art: 'pomegranate' },
  { id: 'veg', name: 'ירקות', sub: 'גם אבטיח ותות', art: 'carrot' },
  { id: 'citrus', name: 'פירות הדר', art: 'orange' },
  { id: 'vine', name: 'ענבים וזיתים', sub: 'גם יין ושמן', art: 'grapes' },
  { id: 'grain', name: 'דגן וקטניות', art: 'wheat' },
  { id: 'etrog', name: 'אתרוג', art: 'etrog' },
];

const T = (id, name, turn, keep, x) => ({ id, name, cat: 'tree', rule: 'tree', turn, keep, deg: 2, ...x });
const C = (id, name, x) => ({ id, name, cat: 'citrus', rule: 'citrus', turn: 9, keep: 2, overlap: true, deg: 2, ...x });
const V = (id, name, keep = 2, x) => ({ id, name, cat: 'veg', rule: 'veg', keep, deg: 1, ...x });
const G = (id, name, rule, deg) => ({ id, name, cat: 'grain', rule, keep: 24, deg });
const E = { early: true };

export const SPECIES = [
  T('apple', 'תפוח', 6, 11, { end: 11 }), T('pomegranate', 'רימון', 8, 5, { end: 12 }), T('date', 'תמר', 8, 18, { end: 12 }), T('fig', 'תאנה', 5, 2, { end: 12 }),
  T('mango', 'מנגו', 6, 3, { end: 12 }), T('avocado', 'אבוקדו', 8, 2, { end: 6, overlap: true }), T('pear', 'אגס', 6, 12, { end: 12, early: true }), T('peach', 'אפרסק או נקטרינה', 4, 2, { end: 10, early: true }),
  T('plum', 'שזיף', 5, 3, { end: 11, early: true }), T('apricot', 'משמש', 4, 2, { end: 8, early: true }), T('cherry', 'דובדבן', 5, 2, { end: 8 }), T('persimmon', 'אפרסמון', 9, 5, { end: 1 }),
  T('guava', 'גויאבה', 8, 2, { end: 1 }), T('loquat', 'שסק', 3, 2, { end: 6, early: true }), T('kiwi', 'קיווי', 9, 8, { end: 12 }), T('lychee', 'ליצ׳י', 6, 2, { end: 9 }),
  T('almond', 'שקד', 2, 24, { end: 10, early: true }), T('walnut', 'אגוזים או פקאן', 9, 24, { end: 12 }), T('mulberry', 'תות עץ', 4, 1, { end: 7 }),
  T('banana', 'בננה', 1, 2, { rule: 'unknown', span: 200, noOrlah: true }), T('pineapple', 'אננס', 1, 2, { rule: 'unknown', span: 230, noOrlah: true }),
  T('papaya', 'פפאיה', 1, 2, { rule: 'unknown', orlahDoubt: true }), T('passionfruit', 'פסיפלורה', 1, 2, { rule: 'unknown', span: 150, orlahDoubt: true }),
  T('tree-other', 'פרי אחד שלא ברשימה', 1, 12, { rule: 'unknown' }), T('tree-many', 'כמה פירות שלא ברשימה', 1, 12, { rule: 'unknown', many: true }),

  V('tomato', 'עגבנייה'), V('cucumber', 'מלפפון'), V('pepper', 'פלפל'), V('lettuce', 'חסה'), V('cabbage', 'כרוב'),
  V('herbs', 'עשבי תיבול'), V('carrot', 'גזר', 10), V('potato', 'תפוח אדמה', 10), V('onion', 'בצל', 10), V('garlic', 'שום', 12),
  V('sweetpotato', 'בטטה', 8), V('zucchini', 'קישוא'), V('eggplant', 'חציל'), V('pumpkin', 'דלעת', 10), V('beet', 'סלק', 8),
  V('radish', 'צנון או צנונית'), V('cauliflower', 'כרובית'), V('broccoli', 'ברוקולי'), V('celery', 'סלרי'),
  V('watermelon', 'אבטיח'), V('melon', 'מלון'), V('strawberry', 'תות שדה', 1, { rule: 'unknown', span: 90, noOrlah: true }),
  V('veg-other', 'ירק אחד שלא ברשימה', 10), V('veg-many', 'כמה ירקות שלא ברשימה', 10, { many: true }),

  C('orange', 'תפוז', E), C('clementine', 'קלמנטינה או מנדרינה'), C('lemon', 'לימון', E), C('grapefruit', 'אשכולית'),
  C('pomelo', 'פומלה'), C('lime', 'ליים', E), C('kumquat', 'תפוז סיני'),
  C('citrus-other', 'הדר אחד שלא ברשימה', E), C('citrus-many', 'כמה מיני הדר שלא ברשימה', { early: true, many: true }),

  { id: 'grape', name: 'ענבים, צימוקים או יין', cat: 'vine', rule: 'tree', turn: 5, end: 12, keep: 36, deg: 3 },
  { id: 'olive', name: 'זיתים או שמן זית', cat: 'vine', rule: 'tree', turn: 9, end: 2, keep: 36, deg: 3 },

  G('wheat', 'חיטה, כוסמין או שעורה', 'grain', 3), G('chickpea', 'חומוס', 'grain', 2), G('lentil', 'עדשים', 'grain', 2),
  G('bean', 'שעועית, פול או אפונה', 'grain', 2), G('corn', 'תירס', 'grain', 2), G('peanut', 'בוטנים', 'grain', 2),
  G('rice', 'אורז', 'rice', 2), G('sesame', 'שומשום', 'rice', 2), G('grain-other', 'מין אחד שלא ברשימה', 'rice', 3),
  { ...G('grain-many', 'כמה מינים שלא ברשימה', 'rice', 3), many: true },

  { id: 'etrog', name: 'אתרוג', cat: 'etrog', rule: 'etrog', turn: 8, keep: 3, overlap: true, deg: 2 },
];
export const byId = Object.fromEntries(SPECIES.map(s => [s.id, s]));

/** The springs in which fruit picked on day n may have set; 1 April is always after 15 Shvat. */
export function springs(sp, n) {
  const c = civil(n), out = [c.m >= sp.turn ? c.y : c.y - 1];
  const before = c.m === sp.turn - 1; // the new crop may come a month early
  if (before && sp.end && !sp.overlap) out[0] = c.y; // the old season ended long ago
  else if (before) out.push(c.y);
  else if (sp.overlap && c.m === sp.turn) out.push(c.y - 1); // the last of the old crop
  return out;
}

/** Every tithe year the produce may belong to if it was picked on day n, by the chosen method. */
export function yearsFor(sp, n, method) {
  const out = new Set();
  const byFruitSet = () => { for (const y of springs(sp, n)) { out.add(y + 3760); if (sp.early) out.add(y + 3759); } };
  switch (sp.rule) {
    case 'veg': out.add(hebYear(n)); break;
    case 'grain': out.add(hebYear(n)).add(hebYear(n - 60)); break; // a third grown, up to two months before harvest
    case 'rice': out.add(hebYear(n)).add(hebYear(n - 150)); break; // picking or rooting, disputed
    case 'tree': byFruitSet(); break;
    case 'citrus': byFruitSet(); if (method !== 'maran') out.add(treeYear(n)); break;
    case 'etrog': out.add(treeYear(n)); if (titheOf(hebYear(n)) === 'shmita') out.add(hebYear(n)); if (method !== 'maran') byFruitSet(); break;
    default: for (const d of [n, n - (sp.span || 300)]) out.add(hebYear(d)).add(treeYear(d)); // no deciding source
  }
  return out;
}

const back = (n, months) => { const c = civil(n); return dayNum(c.y, c.m - months, c.d); };

/** Out of season nothing new is picked, so those days say nothing. */
function season(sp, n) {
  if (!sp.end) return true;
  const m = civil(n).m, start = (sp.turn + 10) % 12 + 1;
  return start <= sp.end ? m >= start && m <= sp.end : m >= start || m <= sp.end;
}

/** Splits the time the produce may have been picked in, newest first, into stretches with one status. */
export function periods(sp, today, method, months = sp.keep) {
  const out = [];
  const end = back(today, months);
  const inSeason = (() => { for (let n = today; n >= end; n--) if (season(sp, n)) return true; return false; })();
  for (let n = today; n >= end; n--) {
    if (inSeason && !season(sp, n)) continue;
    const years = yearsFor(sp, n, method), status = statusOf(years), last = out[out.length - 1];
    if (last && last.status === status) { last.from = n; years.forEach(y => last.years.add(y)); } else out.push({ status, from: n, to: n, years });
  }
  return out;
}

/** What has to be asked about picking time. Species with the same stretches share one question; `ask` also asks where one answer is enough. */
export function pickingQuestions(ids, today, method, ask = false) {
  const groups = new Map();
  for (const id of ids) {
    const sp = byId[id], list = periods(sp, today, method, ask ? Math.max(sp.keep, 24) : sp.keep);
    if (list.length < 2) continue;
    const key = list.map(p => p.status + p.from).join();
    if (!groups.has(key)) groups.set(key, { key, ids: [], periods: list });
    groups.get(key).ids.push(id);
  }
  return [...groups.values()];
}

/**
 * Species of which the house may hold two crops of different tithe years. One year is never tithed from another,
 * even when both are maaser sheni years. `picked` narrows the time to the stretch that was chosen.
 */
export function twoCrops(ids, today, method, picked = {}) {
  return ids.filter(id => {
    const sp = byId[id], p = picked[id];
    if (sp.rule === 'unknown' || p && p.from === undefined) return false; // no line can be drawn between the crops
    let common = null;
    for (let n = p ? p.to : today, end = p ? p.from : back(today, sp.keep); n >= end; n -= 3) {
      if (!season(sp, n)) continue;
      const years = yearsFor(sp, n, method);
      common = common ? common.filter(y => years.has(y)) : [...years];
      if (!common.length) return true;
    }
    return false;
  });
}

/* ---------- The first years of a tree ---------- */

/**
 * When a tree must have been planted for its latest fruit to be past the fourth year, in it, or before it.
 * Planted by 15 Av, the rest of that year counts as the first year; later, counting starts at the next 1 Tishrei.
 * Fruit belongs to the year by 15 Shvat. Shulchan Aruch, Yoreh Deah 294, 4-5.
 * Species that share the dates share a row: { ids, old: planted up to this day, revai: up to this day, or null,
 * spring: the civil year in which the fruit set }.
 */
export function plantingDates(ids, today) {
  const rows = new Map();
  for (const id of ids.filter(hasOrlah)) {
    const sp = byId[id];
    let n = today;
    while (!season(sp, n)) n--;
    const set = sp.rule === 'unknown' ? [treeYear(n - (sp.span || 300)), treeYear(n)] : springs(sp, n).map(y => y + 3760);
    if (sp.rule !== 'unknown' && civil(n).m === sp.turn - 1) set.push(civil(n).y + 3759); // hardly any of the new crop yet: what is at hand may be last year's
    const min = Math.min(...set), max = Math.max(...set), key = min + '-' + max;
    if (!rows.has(key)) rows.set(key, { ids: [], old: hebDay(min - 4, 'אב', 15), revai: min === max ? hebDay(min - 3, 'אב', 15) : null, spring: min - 3760 });
    rows.get(key).ids.push(id);
  }
  return [...rows.values()];
}

/* ---------- The decision ---------- */

/** Trees and vines, whose first years have rules of their own. */
export const hasOrlah = id => ['tree', 'citrus', 'vine', 'etrog'].includes(byId[id].cat) && !byId[id].noOrlah;
// a tree inside a house is bound by them too: Yoreh Deah 294, 26
export const needsAge = (ids, source) => ['garden', 'grower', 'indoor'].includes(source) && ids.some(hasOrlah);

/** Fourth-year fruit: 'certain' is only redeemed, with a blessing; 'doubt' is tithed and redeemed, without one. */
export function revaiOf({ ids = [], source, age, sapling }) {
  if (age !== 'revai' || !needsAge(ids, source)) return null;
  return sapling === 'own' && source !== 'indoor' && !ids.some(id => byId[id].orlahDoubt) ? 'certain' : 'doubt';
}

/** Reasons to stop and not show a text. */
export function stopFor({ ids = [], source, age }) {
  if (['certified', 'abroad', 'hefker', 'nonjew'].includes(source)) return source;
  if (ids.length && needsAge(ids, source) && ['orlah', 'unknown'].includes(age)) return age === 'orlah' && ids.filter(hasOrlah).every(id => byId[id].orlahDoubt) ? 'age-orlah-doubt' : 'age-' + age;
  // redeeming and tithing are two separate orders, so the other kinds wait their turn
  if (ids.length && needsAge(ids, source) && age === 'revai' && !ids.every(hasOrlah)) return 'revai-split';
  return null;
}

/**
 * input: { ids, source, method, picked: { speciesId: status }, today, revai: null|'certain'|'doubt' }
 * result: the year status, which blessings are said, how many perutot are used, and why.
 */
export function decide({ ids, source, method, picked = {}, today, revai = null }) {
  const items = ids.map(id => {
    const sp = byId[id], list = periods(sp, today, method), chosen = picked[id];
    if (chosen) return { id, status: chosen.status, years: chosen.years || [] };
    const years = new Set(list.flatMap(p => [...p.years]));
    return { id, status: statusOf(years), years: [...years] };
  });
  const kinds = new Set(items.map(i => i.status));
  const status = kinds.has('shmita') ? 'shmita' : kinds.size === 1 ? [...kinds][0] : 'both';
  const many = ids.length > 1 || ids.some(id => byId[id].many);
  if (revai === 'certain' && status !== 'shmita') return { items, status: 'revai', revai, certain: true, mixed: false, many, blessSeparate: false, blessRedeem: true, redeem: true, degrees: 1 };
  const certain = (source === 'garden' || source === 'grower') && !revai;
  return {
    items, status, revai, certain,
    mixed: kinds.has('sheni') && kinds.has('ani'),
    many,
    blessSeparate: certain,
    blessRedeem: certain && status === 'sheni',
    // only Rav Revach's text drops the redemption in a certain maaser ani year; the others always include it
    redeem: !(method === 'maran' && status === 'ani') || !!revai,
    degrees: new Set(ids.map(id => byId[id].deg)).size + (revai ? 1 : 0), // never on the same peruta as maaser sheni
  };
}

/* ---------- The personal coin ---------- */

export const PERUTA = { agorot: 17.1, date: '2026-12-22' }; // bhl.org.il, 1/40 gram of silver at retail price
/** Agorot taken by one redemption: a peruta and a quarter for every degree of obligation. */
export const redemptionCost = (peruta, degrees = 1) => peruta * 1.25 * degrees;
/** Redemptions left in the coin, always keeping one whole peruta that already holds sanctity. */
export const coinLeft = ({ value, used = 0, peruta }, degrees = 1) =>
  Math.max(0, Math.floor((value - peruta - used) / redemptionCost(peruta, degrees) + 1e-9));
/** Next removal of maaser sheni: the eve of Pesach of the fourth and seventh years. */
export function nextBiur(today) {
  for (let y = hebYear(today); ; y++) if ([4, 7].includes(cycle(y)) && hebDay(y, 'ניסן', 14) >= today) return { y, day: hebDay(y, 'ניסן', 14) };
}
