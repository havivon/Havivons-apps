import * as e from './engine.js';
import { METHODS, DEFAULT_METHOD, EMPTY_COIN } from './texts.js';
import { scene, icon, diagram, lucide } from './art.js';
import { visit, prefs, purse, today, chrome, option, chip, roomFor } from './ui.js';

chrome('index.html');
const S = visit.get(), P = prefs.get(), DAY = today();
S.noted = false;
const main = document.querySelector('.wizard'), panel = document.querySelector('.panel');
document.querySelector('.stage').innerHTML = scene();
const save = () => { visit.set(S); prefs.set(P); };

const questions = () => e.pickingQuestions(S.ids, DAY, P.method, S.ask);
const verdict = () => e.decide({ ids: S.ids, source: S.source, method: P.method, picked: S.picked, today: DAY });

/* ---------- which questions are asked, and when one is answered ---------- */
const STEPS = {
  cats: { need: () => true, done: () => S.cats.length > 0 },
  species: { need: () => S.cats.join() !== 'etrog', done: () => S.cats.every(c => S.ids.some(id => e.byId[id].cat === c)) },
  source: { need: () => true, done: () => !!S.source },
  age: { need: () => e.needsAge(S.ids, S.source), done: () => !!S.age },
  method: { need: () => true, done: () => !!P.method },
  when: { need: () => questions().length > 0, done: () => questions().every(q => q.ids.every(id => S.picked[id])) },
  coin: { need: () => verdict().redeem, done: () => !!S.coin },
  ready: { need: () => true, done: () => false },
};
const firstOpen = () => Object.keys(STEPS).find(k => STEPS[k].need() && !STEPS[k].done());
const order = Object.keys(STEPS);

let current = null;
const go = step => { if ('#' + step === location.hash) show(); else location.hash = step; };
const next = () => { save(); go(firstOpen()); };

function show() {
  let step = location.hash.slice(1) || 'cats';
  const open = firstOpen();
  if (!STEPS[step] || !STEPS[step].need() || order.indexOf(step) > order.indexOf(open)) { history.replaceState(null, '', '#' + open); step = open; }
  const stop = step !== 'cats' && step !== 'species' && step !== 'source' && step !== 'age' ? stopReason() : null;
  const rev = current && order.indexOf(step) < order.indexOf(current);
  const first = current === null;
  current = step;
  main.dataset.step = step;
  const progress = Math.round(order.indexOf(step) / (order.length - 1) * 4);
  requestAnimationFrame(() => document.querySelectorAll('.grow').forEach(g => g.classList.toggle('on', +g.dataset.grow <= progress)));
  panel.innerHTML = (step === 'cats' ? '' : `<button type="button" class="backlink" id="back">${lucide('back')}חזרה</button>`) + (stop ? stopView(stop) : VIEWS[step]());
  panel.classList.remove('enter', 'rev'); void panel.offsetWidth;
  if (!first) panel.classList.add('enter'); panel.classList.toggle('rev', !!rev);
  const back = document.getElementById('back');
  if (back) back.onclick = () => { const prev = order.slice(0, order.indexOf(step)).filter(k => STEPS[k].need()).pop(); go(stop ? (stop.startsWith('age') ? 'age' : 'source') : prev); };
  if (stop) bindStop(stop); else BIND[step]?.();
  if (!first) { window.scrollTo({ top: 0 }); panel.querySelector('h1')?.focus({ preventScroll: true }); }
}

const head = (title, sub = '') => `<div class="head"><h1 tabindex="-1">${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`;
const cta = (text, off) => `<div class="foot"><button type="button" class="cta" id="next"${off ? ' disabled' : ''}>${text}</button></div>`;
const each = (sel, fn) => panel.querySelectorAll(sel).forEach(b => { b.onclick = () => fn(b.dataset.v, b); });
const toggle = (list, v) => { const i = list.indexOf(v); if (i < 0) list.push(v); else list.splice(i, 1); return i < 0; };

/* ---------- year wording, used in the question and in the summary ---------- */
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const KIND = { sheni: 'מעשר שני', ani: 'מעשר עני', both: 'ספק: מעשר שני או עני' };
const WHY = {
  veg: 'לפי יום הקטיף', tree: 'לפי האביב שבו הפרי התחיל לגדול', citrus: 'לפי תחילת הגידול, ובהדר יש שחוששים גם ליום הקטיף',
  etrog: 'לפי הקטיף, סביב ט״ו בשבט', grain: 'לפי הזמן שבו הגיעו לשליש מגידולם', rice: 'נחלקו מה קובע בהם, ולכן נבדקו כל האפשרויות',
  unknown: 'לא נמצאה הכרעה מה קובע בהם, ולכן נבדקו כל האפשרויות',
};
const yearsText = ys => ys.length ? [...ys].sort().map(e.gematria).join(' או ') : '';

function periodLabel(p, i, tree) {
  if (tree) {
    const m = n => { const c = e.civil(n); return `${MONTHS[c.m - 1]} ${c.y}`; };
    return m(p.from) === m(p.to) ? `ב${m(p.from)}` : i === 0 ? `מ${m(p.from)} והלאה` : `בין ${m(p.from)} ל${m(p.to)}`;
  }
  const d = n => `${e.hebDateText(n)} (${e.civilText(n)})`;
  return i === 0 ? `מ־${d(p.from)} והלאה` : `מ־${d(p.from)} עד ${d(p.to)}`;
}

/* ---------- screens ---------- */
const VIEWS = {
  cats: () => head('מה מעשרים היום?', 'בוחרים, עונים על כמה שאלות קצרות, ומקבלים את הנוסח המדויק. אפשר לבחור כמה סוגים.') +
    `<div class="tiles">${e.CATS.map(c => `<button type="button" class="tile" data-v="${c.id}" aria-pressed="${S.cats.includes(c.id)}">${icon(c.art)}<span>${c.name}</span>${c.sub ? `<small>${c.sub}</small>` : ''}</button>`).join('')}</div>` + cta('', true),

  species: () => head('אילו מינים בדיוק?', 'כל מין מתעשר בפני עצמו, והמין קובע את שנת המעשר.') +
    `<div class="body">${e.CATS.filter(c => S.cats.includes(c.id) && c.id !== 'etrog').map(c => `<fieldset class="group"><legend>${c.name}</legend><div class="chips">${e.SPECIES.filter(s => s.cat === c.id).map(s => chip(s.id, s.name, S.ids.includes(s.id))).join('')}</div></fieldset>`).join('')}</div>` + cta('', true),

  source: () => head('מאיפה הפירות?', 'מעשרים יחד רק פירות שהגיעו מאותו מקום.') + `<div class="options">` + [
    ['garden', 'מהגינה או מהחצר שלי', 'גם מעציץ או אדנית בחוץ'],
    ['grower', 'מגינה או משדה של מישהו אחר', 'וידוע שעוד לא עישרו אותם'],
    ['shop', 'מחנות או מהשוק, בלי תעודת כשרות', 'או שלא ידוע אם עישרו'],
    ['certified', 'מחנות עם תעודת כשרות בתוקף'],
    ['indoor', 'מעציץ בתוך הבית, או גידול במים'],
    ['nonjew', 'משדה של מי שאינו יהודי'],
    ['abroad', 'מחוץ לארץ'],
    ['hefker', 'פטריות, או צמחי בר מהטבע'],
  ].map(o => option(o[0], o[1], o[2], S.source === o[0])).join('') + '</div>',

  age: () => head('בני כמה העצים?', 'בשנים הראשונות של עץ או גפן יש לפירות דין אחר.') + `<div class="options">` + [
    ['old', 'עברו את שנת הרבעי', 'בדרך כלל מהשנה החמישית לנטיעה'], ['revai', 'השנה הרביעית', 'פירות רבעי'],
    ['orlah', 'שלוש השנים הראשונות', 'פירות ערלה'], ['unknown', 'לא ידוע'],
  ].map(o => option(o[0], o[1], o[2], S.age === o[0])).join('') + '</div>',

  method: () => head('איזה נוסח לומר?', 'הבחירה נשמרת במכשיר, ולא נשאל שוב.') + `<div class="body">
    <fieldset class="group"><legend>מנהג הבית</legend><div class="chips" id="custom">${[['ashkenaz', 'אשכנזי'], ['sefarad', 'ספרדי'], ['other', 'אחר']].map(c => chip(c[0], c[1], P.custom === c[0])).join('')}</div></fieldset>
    <div class="options" id="texts">${Object.entries(METHODS).map(([id, m]) => option(id, m.name, m.about, P.method === id)).join('')}</div>
    <p class="note">במקורות שנבדקו אין נוסח הפרשה ״אשכנזי״ או ״ספרדי״. המנהג רק מסמן נוסח להתחיל ממנו, ואפשר לבחור כל נוסח אחר. מי שיש לו רב, יעשה כהוראתו.</p></div>` + cta('המשך', !P.method),

  when: () => head(S.cats.includes('grain') ? 'מתי הם נקטפו או נקצרו?' : 'מתי הם נקטפו?', 'כאן התאריך משנה את סוג המעשר.') + `<div class="body">${questions().map((q, k) => {
    const tree = q.ids.every(id => ['tree', 'citrus'].includes(e.byId[id].rule));
    return `<fieldset class="group" data-q="${k}"><legend>${q.ids.map(id => e.byId[id].name).join(', ')}</legend><div class="options">${q.periods.map((p, i) => option(i, periodLabel(p, i, tree), '', S.picked[q.ids[0]]?.key === q.key + i)).join('')}${option('x', 'לא ידוע, או לפני כן', 'הנוסח יכסה את שתי האפשרויות', S.picked[q.ids[0]]?.key === q.key + 'x')}</div></fieldset>`;
  }).join('')}</div>` + cta('המשך', !STEPS.when.done()),

  coin: () => {
    const c = purse.get(), left = purse.has() ? e.coinLeft(c, verdict().degrees) : null, full = left === 0;
    return head('יש מקום במטבע?', 'את המעשר השני מעבירים אל מטבע מיוחד. כל חילול תופס בו שווי של פרוטה, עד שהוא מתמלא.') + `<div class="options">` +
      (full ? '' : option('own', left === null ? 'כן, יש לי מטבע ויש בו מקום' : `כן, ${roomFor(left)}`, left === null ? '' : 'לפי המונה ששמור במכשיר', S.coin === 'own')) +
      option('full', full ? 'המטבע שלי התמלא' : 'לא, הוא מלא או שאני לא יודע', 'איך מפנים אותו, ואיך ממשיכים') +
      option('none', 'אין לי מטבע כזה', 'מכינים אחד בדקה') +
      option('fund', 'אני מנוי בקרן מעשרות', '', S.coin === 'bhl' || S.coin === 'machon') + `</div><div id="more" class="body"></div>` +
      `<p class="note"><b>מעט מאוד פירות?</b> כשכולם יחד שווים פחות מכ־${(c.peruta / 9).toFixed(1).replace(/\.0$/, '')} ש״ח, המעשר השני שבהם שווה פחות מפרוטה. מחללים אותו רק על מטבע שכבר חיללו עליו מעשר שני שחיובו חמור לפחות כמוהו.</p>`;
  },

  ready: () => {
    const v = verdict(), groups = new Map();
    for (const it of v.items) {
      const rule = S.picked[it.id] ? 'picked' : e.byId[it.id].rule, key = rule + it.status + [...it.years].sort();
      if (!groups.has(key)) groups.set(key, { ...it, rule, names: [] });
      groups.get(key).names.push(e.byId[it.id].name);
    }
    const why = [...groups.values()].map(g => `<b>${g.names.join(', ')}:</b> ${g.years.length ? `${yearsText(g.years)}, ` : ''}${v.mixed || groups.size > 1 ? KIND[g.status] + ', ' : ''}${g.rule === 'picked' ? g.years.length ? 'לפי מועד הקטיף שבחרתם' : 'מועד הקטיף לא ידוע' : WHY[g.rule]}`).join('<br>');
    const bless = v.blessRedeem ? 'שתיים: על ההפרשה ועל הפדיון' : v.blessSeparate ? `אחת, על ההפרשה${v.status === 'both' ? '. השנה בספק, ולכן אין ברכה על הפדיון' : ''}` : 'לא ברור שיש חיוב, ולכן לא מברכים';
    const holy = e.holyNow(Date.now()), fund = S.coin === 'bhl';
    const kinds = v.items.length;
    return head('מכינים את הפירות', 'כמה דברים קטנים לפני שמתחילים לומר.') +
      (holy ? `<p class="warn">עכשיו ${holy} בישראל. בשבת וביום טוב לא מפרישים ולא מחללים, אלא אם נאמר תנאי מבעוד יום.</p>` : '') +
      `<div class="sheet">${diagram('aside').replace('class="diagram"', 'class="diagram" style="margin:0 auto"')}
      <ol class="list"><li>פותחים אריזות ושקיות, ומקרבים את כל הפירות זה לזה.</li>
      <li><b>${v.many ? 'מכל מין בנפרד' : 'מהפירות'} מניחים בצד קצת יותר מאחוז אחד.</b> מקילו: קצת יותר מ־10 גרם. לפי העין לוקחים בשפע, כי פחות מאחוז לא מועיל.</li>
      ${v.redeem && !fund ? '<li>שמים לידכם את המטבע.</li>' : ''}<li>מכאן ועד סוף הנוסח לא מזיזים את הפירות.</li></ol></div>
      <div class="sheet"><dl class="facts">
      <div><dt>${KIND[v.status]}</dt><dd>${why}</dd><button type="button" class="quiet" data-v="when">נקטפו בזמן אחר</button></div>
      <div><dt>${v.blessSeparate ? 'עם ברכה' : 'בלי ברכה'}</dt><dd>${bless}</dd><button type="button" class="quiet" data-v="source">שינוי</button></div>
      <div><dt>${kinds > 1 ? `${kinds} מינים` : v.many ? 'כמה מינים' : 'מין אחד'}</dt><dd>${v.many ? 'הנוסח אומר ״כל מין על מינו״' : 'בלי התוספת ״כל מין על מינו״'}</dd><button type="button" class="quiet" data-v="species">שינוי</button></div>
      <div><dt>נוסח ${METHODS[P.method].short}</dt><dd>${v.redeem ? (fund ? 'חילול על המטבע של קרן המעשרות' : 'חילול על המטבע שלכם') : 'בשנת מעשר עני הנוסח הזה בלי חילול'}</dd><button type="button" class="quiet" data-v="method">שינוי</button></div></dl>
      ${v.mixed ? '<p class="note">חלק מהמינים שייכים לשנת מעשר שני וחלק לשנת מעשר עני. הנוסח מכסה את שניהם. מי שרוצה לברך גם על הפדיון, יעשר כל שנה בנפרד.</p>' : ''}</div>
      <div class="foot"><a class="cta" href="nusach.html">הנחתי בצד, אל הנוסח</a></div>`;
  },
};

const counted = (n, one, many) => n === 1 ? one : `${n} ${many}`;
const BIND = {
  cats() {
    const paint = () => { const b = document.getElementById('next'), n = S.cats.length; b.disabled = !n; b.textContent = n ? `המשך עם ${counted(n, 'סוג אחד', 'סוגים')}` : 'בוחרים לפחות סוג אחד'; };
    each('.tile', (v, b) => { b.setAttribute('aria-pressed', toggle(S.cats, v)); paint(); });
    paint();
    document.getElementById('next').onclick = () => {
      S.ids = S.ids.filter(id => S.cats.includes(e.byId[id].cat));
      if (S.cats.includes('etrog') && !S.ids.includes('etrog')) S.ids.push('etrog');
      save(); go(STEPS.species.need() ? 'species' : firstOpen());
    };
  },
  species() {
    const paint = () => {
      const b = document.getElementById('next'), n = S.ids.length, miss = e.CATS.find(c => S.cats.includes(c.id) && !S.ids.some(id => e.byId[id].cat === c.id));
      b.disabled = !!miss; b.textContent = miss ? `חסר מין מתוך ${miss.name}` : `המשך עם ${counted(n, 'מין אחד', 'מינים')}`;
    };
    each('.chip', (v, b) => { b.setAttribute('aria-pressed', toggle(S.ids, v)); S.picked = {}; S.ask = false; paint(); });
    paint(); document.getElementById('next').onclick = next;
  },
  source() { each('.option', v => { S.source = v; S.age = null; save(); const stop = e.stopFor(S); if (stop) showStop(stop); else next(); }); },
  age() { each('.option', v => { S.age = v; save(); const stop = e.stopFor(S); if (stop) showStop(stop); else next(); }); },
  method() {
    const pick = id => { if (P.method !== id) { P.method = id; S.picked = {}; if (S.coin === 'bhl' || S.coin === 'machon') S.coin = null; } panel.querySelectorAll('#texts .option').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === id)); document.getElementById('next').disabled = false; };
    each('#custom .chip', (v, b) => { P.custom = v; panel.querySelectorAll('#custom .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); pick(DEFAULT_METHOD[v]); });
    each('#texts .option', pick);
    document.getElementById('next').onclick = next;
  },
  when() {
    const qs = questions();
    panel.querySelectorAll('[data-q]').forEach(f => {
      const q = qs[f.dataset.q];
      f.querySelectorAll('.option').forEach(b => { b.onclick = () => {
        const p = q.periods[b.dataset.v];
        const answer = p ? { status: p.status, years: [...p.years], key: q.key + b.dataset.v } : { status: q.periods.some(x => x.status === 'shmita') ? 'shmita' : 'both', years: [], key: q.key + 'x' };
        q.ids.forEach(id => { S.picked[id] = answer; });
        f.querySelectorAll('.option').forEach(x => x.setAttribute('aria-pressed', x === b));
        document.getElementById('next').disabled = !STEPS.when.done(); save();
      }; });
    });
    document.getElementById('next').onclick = next;
  },
  coin() {
    const more = document.getElementById('more');
    const open = html => { more.innerHTML = html; more.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    each('.options .option', (v, b) => {
      panel.querySelectorAll('.options .option').forEach(x => x.setAttribute('aria-pressed', x === b));
      if (v === 'own') { S.coin = 'own'; next(); return; }
      if (v === 'full') open(`<div class="sheet"><h2>מפנים את המטבע</h2><ol class="list"><li>לוקחים כמה כפות סוכר, בשווי של כחצי שקל, ואומרים:<p class="say" style="font-size:25px">${EMPTY_COIN}</p></li><li>ממיסים את הסוכר במים חמים ושופכים לכיור.</li><li>המטבע שוב ריק, ואפשר לחלל עליו מחדש.</li></ol><p>כך בקונטרס ״שורש״. יש שהורו לא להשתמש שוב במטבע שהתמלא, אלא להשליך אותו לאיבוד ולייחד מטבע חדש.</p><button type="button" class="cta" id="fresh">${purse.has() ? 'פיניתי, לאפס את המונה' : 'יש לי מטבע פנוי, ממשיכים'}</button></div>`);
      if (v === 'none') open(`<div class="sheet"><h2>מכינים מטבע</h2><ol class="list"><li>לוקחים מטבע שלכם, חצי שקל לפחות. ב־5 ש״ח יש מקום לכ־${e.coinLeft({ value: 500, peruta: purse.get().peruta })} חילולים.</li><li>מחליטים שהוא מיועד רק לחילול מעשר שני.</li><li>שומרים אותו בקופסה או במעטפה מסומנת, ולא קונים בו דבר.</li></ol><p>מומלץ שהחילול הראשון יהיה על פירות מהגינה או על ענבים, זיתים או דגן, ובשווי של פרוטה לפחות.</p><button type="button" class="cta" id="fresh">הכנתי, ממשיכים</button></div>`);
      if (v === 'fund') open(`<fieldset class="group"><legend>איזו קרן?</legend><div class="chips">${chip('bhl', 'קרן המעשרות, בית המדרש להלכה', S.coin === 'bhl')}${chip('machon', 'בית האוצר, מכון התורה והארץ', S.coin === 'machon')}</div></fieldset><p class="note">כל קרן קובעת את הנוסח שלה, ולכן הבחירה כאן מחליפה גם את הנוסח. מנויי קרן אחרת אומרים את נוסח החילול שקיבלו ממנה.</p>`);
      document.getElementById('fresh')?.addEventListener('click', () => { if (v === 'full' && purse.has()) purse.set({ ...purse.get(), used: 0, log: [] }); S.coin = 'own'; next(); });
      more.querySelectorAll('.chip').forEach(c => { c.onclick = () => { S.coin = c.dataset.v; if (P.method !== S.coin) { P.method = S.coin; S.picked = {}; } next(); }; });
    });
  },
  ready() { save(); each('.facts .quiet', v => { if (v === 'when') { S.ask = true; S.picked = {}; if (!questions().length) { S.ask = false; panel.querySelector('[data-v=when]').outerHTML = ''; return; } } save(); go(v); }); },
};

/* ---------- where the answer is not a text ---------- */
const STOPS = {
  certified: ['כבר עישרו אותם', 'פירות שנמכרים בהשגחה של תעודת כשרות בתוקף כבר הופרשו מהם תרומות ומעשרות. אין צורך להפריש שוב.', 'מי שרוצה להחמיר יכול להפריש שוב, בלי ברכה.', 'להפריש שוב, בלי ברכה'],
  abroad: ['פירות חוץ לארץ פטורים', 'תוצרת שגדלה ונגמרה מלאכתה בחוץ לארץ פטורה מתרומות ומעשרות.', 'אם הפירות הובאו בתפזורת ועובדו או נארזו בארץ, שואלים רב.'],
  hefker: ['פטורים מתרומות ומעשרות', 'פטריות אינן גידולי קרקע, וצמחי בר שגדלו בהפקר פטורים גם הם.', 'פירות שגדלו בגינה או במטע אינם הפקר, גם אם מותר לקטוף מהם.'],
  nonjew: ['כאן צריך לשאול רב', 'הדין תלוי בשאלה מי גידל, מי עיבד ומתי הפירות נקנו. לכן האתר לא מציג נוסח.', 'עד שמקבלים תשובה לא אוכלים מהפירות.'],
  'age-orlah': ['הפירות אסורים', 'פירות של שלוש השנים הראשונות הם ערלה. הם אסורים באכילה ובהנאה, והפרשה לא מתירה אותם.', 'ספירת השנים תלויה בתאריך הנטיעה. אם יש ספק, שואלים רב.'],
  'age-revai': ['פירות רבעי: פדיון אחר', 'פירות השנה הרביעית פטורים מתרומות ומעשרות, אבל אסור לאכול אותם לפני שפודים אותם בנוסח משלהם.', '<a href="https://bhl.org.il/%D7%A0%D7%95%D7%A1%D7%97-%D7%97%D7%99%D7%9C%D7%95%D7%9C-%D7%A8%D7%91%D7%A2%D7%99/" target="_blank" rel="noopener">נוסח חילול רבעי באתר בית המדרש להלכה בהתיישבות</a>'],
  'age-unknown': ['קודם מבררים את גיל העץ', 'בשלוש השנים הראשונות הפירות אסורים, ובשנה הרביעית הם צריכים פדיון משלהם. בלי לדעת את הגיל אי אפשר לתת נוסח.', 'אפשר לשאול את מי ששתל, או רב שמכיר את הלכות ערלה. עד אז לא אוכלים מהפירות.'],
  shmita: ['יבול של שנת שמיטה', 'לפחות חלק מהפירות עשויים להיות יבול שמיטה, ויש להם דין אחר לגמרי: בדרך כלל הם פטורים ממעשרות וקדושים בקדושת שביעית.', 'שואלים רב מה לעשות בהם.'],
};
const stopReason = () => e.stopFor(S) || (STEPS.when.done() && verdict().status === 'shmita' ? 'shmita' : null);
const stopView = k => { const [title, a, b, act] = STOPS[k]; return head(title) + `<div class="sheet"><p>${a}</p><p>${b}</p></div><div class="foot">${act ? `<button type="button" class="cta" id="anyway">${act}</button>` : ''}<button type="button" class="quiet" id="again">לעשר משהו אחר</button></div>`; };
function bindStop() {
  document.getElementById('anyway')?.addEventListener('click', () => { S.source = 'shop'; next(); });
  document.getElementById('again').onclick = () => { visit.clear(); location.href = 'index.html'; };
}
function showStop(k) {
  panel.innerHTML = `<button type="button" class="backlink" id="back">${lucide('back')}חזרה</button>` + stopView(k);
  document.getElementById('back').onclick = show; bindStop();
  window.scrollTo({ top: 0 }); panel.querySelector('h1').focus({ preventScroll: true });
}

addEventListener('hashchange', show);
addEventListener('pageshow', ev => { if (ev.persisted) location.reload(); });
show();
