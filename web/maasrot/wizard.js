import * as e from './engine.js?v=7';
import { METHODS, DEFAULT_METHOD, EMPTYING } from './texts.js?v=7';
import { scene, icon, diagram, lucide } from './art.js?v=7';
import { visit, prefs, purse, today, chrome, option, chip, roomFor } from './ui.js?v=7';

chrome('index.html');
const S = visit.get(), P = prefs.get(), DAY = today();
S.noted = false;
S.seen = [...S.seen || []];
const main = document.querySelector('.wizard'), panel = document.querySelector('.panel');
document.querySelector('.stage').innerHTML = scene();
const save = () => { visit.set(S); prefs.set(P); };

const revai = () => e.revaiOf(S);
// certain fourth-year fruit is not tithed: the picking time matters only where it may be a shmita crop
const questions = () => e.pickingQuestions(S.ids, DAY, P.method, S.ask).filter(q => revai() !== 'certain' || q.periods.some(p => p.status === 'shmita'));
const verdict = () => e.decide({ ids: S.ids, source: S.source, method: P.method, picked: S.picked, today: DAY, revai: revai() });

/* ---------- which questions are asked, and when one is answered ---------- */
const STEPS = {
  cats: { need: () => true, done: () => S.cats.length > 0 },
  species: { need: () => S.cats.join() !== 'etrog', done: () => S.cats.every(c => S.ids.some(id => e.byId[id].cat === c)) },
  source: { need: () => true, done: () => !!S.source },
  age: { need: () => e.needsAge(S.ids, S.source), done: () => !!S.age },
  sapling: { need: () => S.age === 'revai' && S.source !== 'indoor' && e.needsAge(S.ids, S.source) && !S.ids.some(id => e.byId[id].orlahDoubt), done: () => !!S.sapling },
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
  // the browser's own back button, out of a change that was not finished
  if (step === 'ready' && S.change && firstOpen() !== 'ready') undo();
  const open = firstOpen();
  if (!STEPS[step] || !STEPS[step].need() || order.indexOf(step) > order.indexOf(open)) { history.replaceState(null, '', '#' + open); step = open; }
  let stop = step !== 'cats' && step !== 'species' && step !== 'source' && step !== 'age' ? stopReason() : null;
  // the answer that led to a shmita stop can be reached again and corrected
  if (stop === 'shmita' && ['sapling', 'method', 'when'].includes(step) && S.seen.includes(step)) stop = null;
  if (!stop && !S.seen.includes(step)) S.seen.push(step);
  if (step === 'ready' || (step === 'cats' && S.change?.step !== 'cats')) S.change = null;
  visit.set(S);
  if (!history.state) history.replaceState({ prev: current !== step ? current : null }, '');
  const rev = current && order.indexOf(step) < order.indexOf(current);
  const first = current === null;
  current = step;
  main.dataset.step = step;
  if (!stop) { const progress = Math.round(order.indexOf(step) / (order.length - 1) * 4);
  requestAnimationFrame(() => document.querySelectorAll('.grow').forEach(g => g.classList.toggle('on', +g.dataset.grow <= progress))); }
  panel.innerHTML = (step === 'cats' && !S.change ? '' : `<button type="button" class="backlink" id="back">${lucide('back')}חזרה</button>`) + (stop ? stopView(stop) : VIEWS[step]());
  panel.classList.remove('enter', 'rev'); void panel.offsetWidth;
  if (!first) panel.classList.add('enter'); panel.classList.toggle('rev', !!rev);
  const back = document.getElementById('back');
  if (back) back.onclick = () => goBack(step, stop);
  if (stop) bindStop(stop); else BIND[step]?.();
  if (!first) { window.scrollTo({ top: 0 }); panel.querySelector('h1')?.focus({ preventScroll: true }); }
}

/* Back leads to the screen the visitor came from: a question the site skipped, such as a saved text, is skipped on the way back too. */
function goBack(step, stop) {
  let to;
  if (S.change?.step === step && !stop) { undo(); to = 'ready'; }
  else if (stop && stop !== 'shmita') to = /^(age|revai)/.test(stop) ? 'age' : 'source';
  else to = order.slice(0, order.indexOf(step)).filter(k => STEPS[k].need() && S.seen.includes(k)).pop() || 'cats';
  if (history.state?.prev === to) history.back(); else go(to);
}
/* A change started from the last screen and left by "back" is dropped, with everything it touched. */
const ANSWERS = ['cats', 'ids', 'picked', 'source', 'age', 'sapling', 'coin', 'ask'];
function change(step) { S.change = { step, answers: JSON.stringify(Object.fromEntries(ANSWERS.map(k => [k, S[k]]))), method: P.method, custom: P.custom }; }
function undo() {
  const c = S.change, old = JSON.parse(c.answers);
  for (const k of ANSWERS) S[k] = old[k];
  P.method = c.method; P.custom = c.custom; S.change = null; save();
}

const head = (title, sub = '') => `<div class="head"><h1 tabindex="-1">${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`;
const cta = (text, off) => `<div class="foot"><button type="button" class="cta" id="next" data-wait="${!!off}">${text}</button></div>`;
const each = (sel, fn) => panel.querySelectorAll(sel).forEach(b => { b.onclick = () => fn(b.dataset.v, b); });
/* The main button is never dead: while an answer is missing, pressing it leads to the place that waits for one. */
const lock = off => document.getElementById('next').setAttribute('data-wait', !!off);
function onNext(missing, go) {
  document.getElementById('next').onclick = () => {
    const el = missing();
    if (!el) return go();
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge');
    el.querySelector('button')?.focus({ preventScroll: true });
  };
}
const toggle = (list, v) => { const i = list.indexOf(v); if (i < 0) list.push(v); else list.splice(i, 1); return i < 0; };

/* ---------- year wording, used in the question and in the summary ---------- */
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const KIND = { sheni: 'מעשר שני', ani: 'מעשר עני', both: 'ספק: מעשר שני או עני' };
const WHY = {
  veg: () => 'לפי יום הקטיף', tree: () => 'לפי האביב שבו הפרי התחיל לגדול',
  citrus: () => P.method === 'maran' ? 'לפי האביב שבו הפרי התחיל לגדול' : 'לפי תחילת הגידול, ובהדר יש שחוששים גם ליום הקטיף',
  etrog: () => P.method === 'maran' ? 'לפי יום הקטיף, והשנה מתחלפת בט״ו בשבט' : 'לפי יום הקטיף, ויש שחוששים גם לתחילת הגידול',
  grain: () => 'לפי הזמן שבו הגיעו לשליש מגידולם', rice: () => 'נחלקו מה קובע בהם, ולכן נבדקו כל האפשרויות',
  unknown: () => 'לא נמצאה הכרעה מה קובע בהם, ולכן נבדקו כל האפשרויות',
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

/* ---------- the age of a tree, counted for the reader ---------- */
const names = ids => ids.map(id => e.byId[id].name).join(', ');
const planted = n => `${e.hebDateText(n)} (${e.civilText(n)})`;
const ageText = r => ({
  old: `נשתלו עד ${planted(r.old)}`,
  revai: r.revai ? `נשתלו אחרי כן, ועד ${planted(r.revai)}` : 'פירות רבעי',
  orlah: r.revai ? `נשתלו אחרי ${planted(r.revai)}` : 'פירות ערלה',
});
function ageHelp(rows) {
  const loose = rows.filter(r => !r.revai), early = S.ids.filter(id => e.hasOrlah(id) && e.byId[id].early);
  return `<div class="sheet"><h2>איך סופרים את השנים?</h2>
    ${rows.length > 1 ? `<ul class="list">${rows.map(r => `<li><b>${names(r.ids)}:</b> ${r.revai ? `פירות מאביב ${r.spring}. נשתלו עד ${planted(r.old)}, עברו את השנה הרביעית. אחרי כן ועד ${planted(r.revai)}, השנה הרביעית. מאוחר יותר, שלוש השנים הראשונות.` : `נשתלו עד ${planted(r.old)}, עברו את השנה הרביעית. מאוחר יותר, שואלים רב.`}</li>`).join('')}</ul>` : loose.length ? `<p>מי שנשתל עד ${planted(loose[0].old)} כבר עבר את השנה הרביעית. נשתל מאוחר יותר? שואלים רב, כי לא ברור לאיזו שנה הפרי שייך.</p>` : `<p>לא מיום ליום. התאריכים שכאן כבר מחושבים לפירות שהתחילו לגדול באביב ${rows[0].spring}.</p>`}
    <p>יש לכם פירות מהעונה שלפניה? מקדימים כל תאריך בשנה.${early.length ? ` ב${names(early)} הפרי מתחיל לפעמים לגדול כבר לפני ט״ו בשבט. אם זה קרה, גם אז מקדימים בשנה.` : ''}</p>
    <p>סופרים מהיום שבו העץ נשתל אצלכם. שתיל ממשתלה יכול להיות מבוגר יותר, ולכן אם יצא לפי הספירה שהפירות אסורים, כדאי לשאול רב.</p></div>`;
}

/* ---------- shared by the two "ready" screens ---------- */
const holyWarning = () => { const holy = e.holyNow(Date.now()); return holy ? `<p class="warn">עכשיו ${holy} בישראל. בשבת וביום טוב לא מפרישים ולא מחללים, אלא אם נאמר תנאי מבעוד יום.</p>` : ''; };
const kindsText = v => v.items.some(i => e.byId[i.id].many) ? 'כמה מינים' : v.items.length > 1 ? `${v.items.length} מינים` : 'מין אחד';
const fact = (title, text, to, label = 'שינוי') => `<div><dt>${title}</dt><dd>${text}</dd><button type="button" class="quiet" data-v="${to}">${label}</button></div>`;
const readyRevai = v => head('מכינים את הפירות', 'בפדיון רבעי לא מניחים כלום בצד.') + holyWarning() +
  `<div class="sheet">${diagram('revai').replace('class="diagram"', 'class="diagram" style="margin:0 auto"')}
  <ol class="list"><li><b>קוטפים קודם.</b> הפדיון חל רק על פירות בשלים שכבר נקטפו. מה שייקטף בהמשך צריך פדיון נוסף.</li><li>מקרבים את כל הפירות זה לזה.</li>${S.coin !== 'own' ? '' : '<li>שמים לידכם את המטבע. אפשר להשתמש במטבע של המעשר השני.</li>'}</ol></div>
  <div class="sheet"><dl class="facts">
  ${fact('פדיון רבעי', `<b>${v.items.map(i => e.byId[i.id].name).join(', ')}:</b> פירות השנה הרביעית. הם פטורים מתרומות ומעשרות, ולכן רק פודים אותם`, 'age')}
  ${fact('עם ברכה', 'אחת, על הפדיון', 'sapling')}
  ${fact(`נוסח ${METHODS[P.method].short}`, S.coin === 'bhl' ? 'פדיון על המטבע של קרן המעשרות' : S.coin === 'machon' ? 'פדיון על המטבע של בית האוצר' : 'פדיון על המטבע שלכם', 'method')}</dl></div>
  <div class="foot"><a class="cta" href="nusach.html">הכול מוכן, אל הנוסח</a></div>`;

/* ---------- screens ---------- */
const VIEWS = {
  cats: () => head('מה מעשרים היום?', 'בוחרים, עונים על כמה שאלות קצרות, ומקבלים את הנוסח המדויק. אפשר לבחור כמה סוגים.') +
    `<details class="intro"><summary>פעם ראשונה? כך זה עובד</summary><p>פירות וירקות שגדלו בארץ ועוד לא עישרו אותם אסורים באכילה. כדי להתיר אותם מניחים בצד קצת יותר מאחוז אחד, אומרים נוסח קצר, ומעבירים את הקדושה של חלק מהפירות אל מטבע.</p><p>מה שקניתם בחנות עם תעודת כשרות בתוקף כבר מעושר. האתר מיועד בעיקר לפירות מהגינה, משכן או מחבר, או מחנות בלי תעודה.</p><p>מושג לא מוכר? <a href="mekorot.html#milon">כאן יש הסבר קצר לכל מושג</a>.</p></details><div class="tiles">${e.CATS.map(c => `<button type="button" class="tile" data-v="${c.id}" aria-pressed="${S.cats.includes(c.id)}">${icon(c.art)}<span>${c.name}</span>${c.sub ? `<small>${c.sub}</small>` : ''}</button>`).join('')}</div>` + cta('', true),

  species: () => head('אילו מינים בדיוק?', 'כל מין מתעשר בפני עצמו, והמין קובע את שנת המעשר.') +
    `<div class="body">${e.CATS.filter(c => S.cats.includes(c.id) && c.id !== 'etrog').map(c => `<fieldset class="group" data-cat="${c.id}"><legend>${c.name}</legend><div class="chips">${e.SPECIES.filter(s => s.cat === c.id).map(s => chip(s.id, s.name, S.ids.includes(s.id))).join('')}</div><p class="hint">בוחרים כאן לפחות מין אחד${S.cats.length > 1 ? `, או <button type="button" class="quiet drop" data-v="${c.id}">ממשיכים בלי ${c.name}</button>` : '.'}</p></fieldset>`).join('')}</div>` + cta('', true),

  source: () => head('מאיפה הפירות?', 'מעשרים יחד רק פירות שהגיעו מאותו מקום.') + `<div class="options">` + [
    ['garden', 'מהגינה או מהחצר שלי', 'גם מעציץ או אדנית בחוץ'],
    ['grower', 'מגינה או משדה של מישהו אחר', 'הם ניתנו או נמכרו לכם, וידוע שעוד לא עישרו אותם'],
    ['shop', 'מחנות או מהשוק, בלי תעודת כשרות', 'או שלא ידוע אם עישרו'],
    ['certified', 'מחנות עם תעודת כשרות בתוקף'],
    ['indoor', 'מתוך הבית, מחממה, או מגידול במים', 'מעשרים בלי ברכה'],
    ['nonjew', 'משדה של מי שאינו יהודי'],
    ['abroad', 'מחוץ לארץ'],
    ['hefker', 'פטריות, או צמחי בר מהטבע'],
  ].map(o => option(o[0], o[1], o[2], S.source === o[0])).join('') + '</div>',

  age: () => { const rows = e.plantingDates(S.ids, DAY), one = rows.length === 1 && rows[0].revai ? rows[0] : null;
    return head('בני כמה העצים?', 'פירות של שלוש השנים הראשונות אסורים (״ערלה״). פירות השנה הרביעית צריכים פדיון (״רבעי״). עצים בגילים שונים עושים בנפרד.') + ageHelp(rows) + `<div class="options">` + [
    ['old', 'עברו את השנה הרביעית', one ? ageText(one).old : ''], ['revai', 'בשנה הרביעית', one ? ageText(one).revai : 'פירות רבעי'],
    ['orlah', 'בשלוש השנים הראשונות', one ? ageText(one).orlah : 'פירות ערלה'], ['unknown', 'לא ידוע'],
  ].map(o => option(o[0], o[1], o[2], S.age === o[0])).join('') + '</div>'; },

  sapling: () => head('איך העץ התחיל?', 'כך יודעים אם השנה הרביעית ודאית או בספק.') + `<div class="options">` + [
    ['own', 'צמח אצלי מזרע או מענף שנשתל', 'ומועד השתילה ידוע'],
    ['nursery', 'שתיל שנקנה במשתלה', 'בדרך כלל מניין השנים שלו בספק'],
    ['unknown', 'לא ידוע'],
  ].map(o => option(o[0], o[1], o[2], S.sapling === o[0])).join('') + `</div><p class="note">לפי מכון התורה והארץ, שתיל ממשתלה מפוקחת שרושמת את גיל השתילים אינו ספק. מי שיש לו שתיל כזה ורוצה לברך, שואל רב.</p>`,

  method: () => head('איזה נוסח לומר?', 'כל הנוסחים פורסמו על ידי רבנים או מכונים מוכרים. לא בטוחים? בחרו את מנהג הבית, והנוסח המתאים יסומן. הבחירה נשמרת במכשיר.') + `<div class="body">
    <fieldset class="group"><legend>מנהג הבית</legend><div class="chips" id="custom">${[['ashkenaz', 'אשכנזי'], ['sefarad', 'ספרדי'], ['other', 'אחר']].map(c => chip(c[0], c[1], P.custom === c[0])).join('')}</div></fieldset>
    <div class="options" id="texts">${Object.entries(METHODS).map(([id, m]) => option(id, m.name, m.about, P.method === id)).join('')}</div>
    <p class="note">במקורות שנבדקו אין נוסח הפרשה ״אשכנזי״ או ״ספרדי״. המנהג רק מסמן נוסח להתחיל ממנו, ואפשר לבחור כל נוסח אחר. מי שיש לו רב, יעשה כהוראתו.</p></div>` + cta('המשך', !P.method),

  when: () => head(S.cats.includes('grain') ? 'מתי הם נקטפו או נקצרו?' : 'מתי הם נקטפו?', revai() === 'certain' ? 'כאן צריך לוודא שזה לא יבול של שנת שמיטה.' : 'כאן התאריך משנה את סוג המעשר.') + `<div class="body">${questions().map((q, k) => {
    const tree = q.ids.every(id => ['tree', 'citrus'].includes(e.byId[id].rule));
    return `<fieldset class="group" data-q="${k}"><legend>${q.ids.map(id => e.byId[id].name).join(', ')}</legend><div class="options">${q.periods.map((p, i) => option(i, periodLabel(p, i, tree), '', S.picked[q.ids[0]]?.key === q.key + i)).join('')}${option('x', 'לא ידוע, או לפני כן', q.periods.some(p => p.status === 'shmita') ? '' : 'הנוסח יכסה את שתי האפשרויות', S.picked[q.ids[0]]?.key === q.key + 'x')}</div></fieldset>`;
  }).join('')}</div><p class="note">יש לכם גם וגם? מעשרים כל קבוצה לחוד, אחת אחרי השנייה.</p>` + cta('המשך', !STEPS.when.done()),

  coin: () => {
    const c = purse.get(), left = purse.has() ? e.coinLeft(c, verdict().degrees) : null, full = left === 0;
    return head('יש מקום במטבע?', `${revai() === 'certain' ? 'את קדושת הרבעי' : verdict().status === 'ani' ? 'השנה אין מעשר שני, אבל ייתכן שאלה פירות רבעי. את קדושת הרבעי' : 'את המעשר השני'} מעבירים אל מטבע מיוחד. כל העברה כזאת נקראת ״חילול״, ותופסת במטבע סכום קטן (״פרוטה״, כ־20 אגורות), עד שהוא מתמלא.`) + `<div class="options">` +
      (full ? '' : option('own', left === null ? 'כן, יש לי מטבע ויש בו מקום' : `כן, ${roomFor(left)}`, left === null ? '' : 'לפי המונה ששמור במכשיר', S.coin === 'own')) +
      option('full', full ? 'המטבע שלי התמלא' : 'לא, הוא מלא או שאני לא יודע', 'איך מפנים אותו, ואיך ממשיכים') +
      option('none', 'אין לי מטבע כזה', 'מכינים אחד בדקה') +
      option('fund', 'אני מנוי בקרן מעשרות', '', S.coin === 'bhl' || S.coin === 'machon') + `</div><div id="more" class="body"></div>` +
      (revai() === 'certain' || verdict().status === 'ani' ? '' : `<p class="note"><b>מעט מאוד פירות?</b> כשכולם יחד שווים פחות מכ־${(c.peruta / 9).toFixed(1).replace(/\.0$/, '')} ש״ח, המעשר השני שבהם שווה פחות מפרוטה. אז צריך מטבע שכבר חיללו עליו פעם, על פירות ששווים יותר. במטבע חדש או כזה שפונה, מחכים שיצטברו עוד פירות.</p>`);
  },

  ready: () => {
    const v = verdict(), groups = new Map();
    if (v.status === 'revai') return readyRevai(v);
    for (const it of v.items) {
      const rule = S.picked[it.id] ? 'picked' : e.byId[it.id].rule, key = rule + it.status + [...it.years].sort();
      if (!groups.has(key)) groups.set(key, { ...it, rule, names: [] });
      groups.get(key).names.push(e.byId[it.id].name);
    }
    const why = [...groups.values()].map(g => `<b>${g.names.join(', ')}:</b> ${g.years.length ? `${yearsText(g.years)}, ` : ''}${v.mixed || groups.size > 1 ? KIND[g.status] + ', ' : ''}${g.rule === 'picked' ? g.years.length ? 'לפי מועד הקטיף שבחרתם' : 'מועד הקטיף לא ידוע' : WHY[g.rule]()}`).join('<br>');
    const bless = v.revai && S.source !== 'indoor' ? 'ספק אם אלה פירות רבעי, ולכן לא מברכים' : v.blessRedeem ? 'שתיים: על ההפרשה ועל הפדיון' : v.blessSeparate ? `אחת, על ההפרשה${v.mixed ? '. לא כל המינים בשנת מעשר שני, ולכן אין ברכה על הפדיון' : v.status === 'both' ? '. השנה בספק, ולכן אין ברכה על הפדיון' : ''}` : 'לא ברור שיש חיוב, ולכן לא מברכים';
    const fund = { bhl: 'קרן המעשרות', machon: 'בית האוצר' }[S.coin];
    const two = e.twoCrops(S.ids, DAY, P.method, S.picked), shopTree = S.source === 'shop' && v.items.filter(i => e.hasOrlah(i.id));
    const risky = shopTree && shopTree.filter(i => e.byId[i.id].orlahDoubt).map(i => i.id);
    return head('מכינים את הפירות', 'כמה דברים קטנים לפני שמתחילים לומר.') +
      holyWarning() +
      (v.revai ? '<p class="note"><b>ייתכן שאלה פירות השנה הרביעית (״רבעי״):</b> מפרישים תרומות ומעשרות בלי ברכה, ובאותו נוסח פודים גם את הרבעי. עושים זאת רק אחרי שהפירות נקטפו.</p>' : '') +
      (risky?.length ? `<p class="warn"><b>${names(risky)} בלי תעודת כשרות:</b> רוב הפרי בשוק הוא משלוש השנים הראשונות של הצמח. יש פוסקים שאוסרים אותו משום ערלה, ויש שמתירים. ההפרשה לא פותרת את זה, ולכן שואלים רב לפני שאוכלים.</p>` : shopTree?.length ? '<p class="note"><b>קניתם בלי תעודת כשרות?</b> ההפרשה מתירה פירות שלא עושרו, אבל לא פירות של עץ צעיר (״ערלה״). כשאפשר, קונים פירות עץ עם תעודה.</p>' : '') +
      (two.length ? `<p class="note"><b>${names(two)}:</b> אם יש לכם גם מהיבול של השנה וגם מהיבול הקודם, מעשרים כל קבוצה לחוד. אי אפשר להפריש משנה אחת על שנה אחרת.</p>` : '') +
      (v.redeem ? '' : '<p class="note"><b>אין צורך במטבע:</b> הפירות שייכים לשנת מעשר עני. אין בו קדושה, ולכן אין פדיון.</p>') +
      `<div class="sheet">${diagram('aside').replace('class="diagram"', 'class="diagram" style="margin:0 auto"')}
      <ol class="list"><li>מעשרים רק מה שכבר נקטף. פותחים אריזות ושקיות, ומקרבים את כל הפירות זה לזה.</li>
      <li><b>${v.many ? 'מכל מין בנפרד' : 'מהפירות'} מניחים בצד קצת יותר מאחוז אחד.</b> מקילו: קצת יותר מ־10 גרם. לפי העין לוקחים בשפע, כי פחות מאחוז לא מועיל.</li>
      ${v.redeem && !fund ? '<li>שמים לידכם את המטבע.</li>' : ''}<li>מכאן ועד סוף הנוסח לא מזיזים את הפירות.</li></ol></div>
      <div class="sheet"><dl class="facts">
      <div><dt>${v.mixed ? 'מעשר שני ומעשר עני' : KIND[v.status]}</dt><dd>${why}</dd>${e.pickingQuestions(S.ids, DAY, P.method, true).length ? '<button type="button" class="quiet" data-v="when">נקטפו בזמן אחר</button>' : ''}</div>
      <div><dt>${v.blessSeparate ? 'עם ברכה' : 'בלי ברכה'}</dt><dd>${bless}</dd><button type="button" class="quiet" data-v="source">שינוי</button></div>
      <div><dt>${kindsText(v)}</dt><dd>${v.many ? P.method === 'machon' ? 'הנוסח אומר שההפרשה חלה על כל מין בנפרד' : 'הנוסח אומר ״כל מין על מינו״: כל סוג מתוקן רק מתוך עצמו' : 'יש סוג אחד, ולכן הנוסח בלשון קצרה'}</dd><button type="button" class="quiet" data-v="${STEPS.species.need() ? 'species' : 'cats'}">שינוי</button></div>
      <div><dt>נוסח ${METHODS[P.method].short}</dt><dd>${v.redeem ? (fund ? `חילול על המטבע של ${fund}` : 'חילול על המטבע שלכם') : 'בלי פדיון, כי אין מעשר שני'}</dd><button type="button" class="quiet" data-v="method">שינוי</button></div></dl>
      ${v.mixed ? '<p class="note">חלק מהמינים שייכים לשנת מעשר שני וחלק לשנת מעשר עני. הנוסח מכסה את שניהם. מי שרוצה לברך גם על הפדיון, יעשר כל שנה בנפרד.</p>' : ''}</div>
      <div class="foot"><a class="cta" href="nusach.html">הנחתי בצד, אל הנוסח</a></div>`;
  },
};

const counted = (n, one, many) => n === 1 ? one : `${n} ${many}`;
const BIND = {
  cats() {
    const paint = () => { const b = document.getElementById('next'), n = S.cats.length; lock(!n); b.textContent = n ? `המשך עם ${counted(n, 'סוג אחד', 'סוגים')}` : 'בוחרים לפחות סוג אחד'; };
    each('.tile', (v, b) => { b.setAttribute('aria-pressed', toggle(S.cats, v)); paint(); });
    paint();
    onNext(() => S.cats.length ? null : panel.querySelector('.tiles'), () => {
      S.ids = S.ids.filter(id => S.cats.includes(e.byId[id].cat));
      if (S.cats.includes('etrog') && !S.ids.includes('etrog')) S.ids.push('etrog');
      save(); go(STEPS.species.need() ? 'species' : firstOpen());
    });
  },
  species() {
    const missing = () => e.CATS.find(c => S.cats.includes(c.id) && !S.ids.some(id => e.byId[id].cat === c.id));
    const paint = () => {
      const b = document.getElementById('next'), n = S.ids.length, miss = missing();
      lock(miss); b.textContent = miss ? `לבחור מתוך ${miss.name}` : `המשך עם ${S.ids.some(id => e.byId[id].many) ? 'כמה מינים' : counted(n, 'מין אחד', 'מינים')}`;
      panel.querySelectorAll('.group').forEach(g => g.classList.remove('nudge'));
    };
    each('.chip', (v, b) => { b.setAttribute('aria-pressed', toggle(S.ids, v)); S.picked = {}; S.ask = false; paint(); });
    each('.drop', v => { S.cats = S.cats.filter(c => c !== v); S.ids = S.ids.filter(id => e.byId[id].cat !== v); save(); show(); });
    paint(); onNext(() => { const m = missing(); return m && panel.querySelector(`.group[data-cat="${m.id}"]`); }, next);
  },
  source() { each('.option', v => { S.source = v; S.age = S.sapling = null; next(); }); },
  sapling() { each('.option', v => { S.sapling = v; next(); }); },
  age() { each('.option', v => { S.age = v; S.sapling = null; next(); }); },
  method() {
    const pick = id => { if (P.method !== id) { P.method = id; S.picked = {}; if (S.coin === 'bhl' || S.coin === 'machon') S.coin = null; } panel.querySelectorAll('#texts .option').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === id)); lock(false); };
    each('#custom .chip', (v, b) => { P.custom = v; panel.querySelectorAll('#custom .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); pick(DEFAULT_METHOD[v]); });
    each('#texts .option', pick);
    onNext(() => P.method ? null : panel.querySelector('#custom').parentElement, next);
  },
  when() {
    const qs = questions();
    panel.querySelectorAll('[data-q]').forEach(f => {
      const q = qs[f.dataset.q];
      f.querySelectorAll('.option').forEach(b => { b.onclick = () => {
        const p = q.periods[b.dataset.v];
        const answer = p ? { status: p.status, years: [...p.years], from: p.from, to: p.to, key: q.key + b.dataset.v } : { status: q.periods.some(x => x.status === 'shmita') ? 'shmita' : 'both', years: [], key: q.key + 'x' };
        q.ids.forEach(id => { S.picked[id] = answer; });
        f.querySelectorAll('.option').forEach(x => x.setAttribute('aria-pressed', x === b));
        lock(!STEPS.when.done()); f.classList.remove('nudge'); save();
      }; });
    });
    onNext(() => [...panel.querySelectorAll('[data-q]')].find(f => !qs[f.dataset.q].ids.every(id => S.picked[id])), next);
  },
  coin() {
    const more = document.getElementById('more');
    const open = html => { more.innerHTML = html; more.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    each('.options .option', (v, b) => {
      panel.querySelectorAll('.options .option').forEach(x => x.setAttribute('aria-pressed', x === b));
      if (v === 'own') { S.coin = 'own'; next(); return; }
      if (v === 'full') open(`<div class="sheet"><h2>מפנים את המטבע</h2>${EMPTYING(25)}<button type="button" class="cta" id="fresh">${purse.has() ? 'פיניתי, לאפס את המונה' : 'יש לי מטבע פנוי, ממשיכים'}</button></div>`);
      if (v === 'none') open(`<div class="sheet"><h2>מכינים מטבע</h2><ol class="list"><li>לוקחים מטבע שלכם, חצי שקל לפחות. ב־5 ש״ח יש מקום לכ־${e.coinLeft({ value: 500, peruta: purse.get().peruta })} חילולים.</li><li>מחליטים שהוא מיועד רק לחילול מעשר שני ורבעי.</li><li>שומרים אותו בקופסה או במעטפה מסומנת, ולא קונים בו דבר.</li></ol><p>בחילול הראשון מעשרים פירות ששווים יותר מ־2 ש״ח. עדיף מהגינה, או ענבים, זיתים או דגן.</p><button type="button" class="cta" id="fresh">הכנתי, ממשיכים</button></div>`);
      if (v === 'fund') open(`<fieldset class="group"><legend>איזו קרן?</legend><div class="chips">${chip('bhl', 'קרן המעשרות, בית המדרש להלכה', S.coin === 'bhl')}${chip('machon', 'בית האוצר, מכון התורה והארץ', S.coin === 'machon')}</div></fieldset><p class="note">כל קרן קובעת את הנוסח שלה, ולכן הבחירה כאן מחליפה גם את הנוסח. מנויי קרן אחרת אומרים את נוסח החילול שקיבלו ממנה.</p>`);
      document.getElementById('fresh')?.addEventListener('click', () => { if (purse.has()) { const c = purse.get(); purse.set({ ...c, used: 0, log: [], before: { used: c.used, log: c.log, fresh: v === 'none' } }); } S.coin = 'own'; next(); });
      more.querySelectorAll('.chip').forEach(c => { c.onclick = () => { S.coin = c.dataset.v; if (P.method !== S.coin) { P.method = S.coin; S.picked = {}; } next(); }; });
    });
  },
  ready() { each('.facts .quiet', v => { change(v); if (v === 'when') { S.ask = true; S.picked = {}; } save(); go(v); }); },
};

/* ---------- where the answer is not a text ---------- */
const STOPS = {
  certified: ['כבר עישרו אותם', 'פירות שנמכרים בהשגחה של תעודת כשרות בתוקף כבר הופרשו מהם תרומות ומעשרות. אין צורך להפריש שוב.', 'מי שרוצה להחמיר יכול להפריש שוב, בלי ברכה.', 'להפריש שוב, בלי ברכה'],
  abroad: ['פירות חוץ לארץ פטורים', 'מה שגדל ונארז בחוץ לארץ פטור מתרומות ומעשרות.', 'אם הפירות הובאו בתפזורת ועובדו או נארזו בארץ, שואלים רב.'],
  hefker: ['פטורים מתרומות ומעשרות', 'פטריות אינן גדלות מן הקרקע, וצמחי בר שאין להם בעלים פטורים גם הם.', 'פירות מגינה או ממטע חייבים, גם אם הרשו לכם לקטוף מהם.'],
  nonjew: ['כאן צריך לשאול רב', 'הדין תלוי בשאלה מי גידל, מי עיבד ומתי הפירות נקנו. לכן האתר לא מציג נוסח.', 'עד שמקבלים תשובה לא אוכלים מהפירות.'],
  'age-orlah': ['הפירות אסורים', 'פירות של שלוש השנים הראשונות נקראים ״ערלה״. הם אסורים באכילה ובהנאה, גם לתת לאחרים או לבעלי חיים, והפרשה לא מתירה אותם.', 'העץ נקנה במשתלה, או שהספירה לא ברורה? ייתכן שהשנים נספרות כבר מהמשתלה. שואלים רב לפני שזורקים.'],
  'age-orlah-doubt': ['כאן צריך לשאול רב', 'בפפאיה ובפסיפלורה נחלקו הפוסקים אם יש איסור ערלה, האיסור על פירות שלוש השנים הראשונות. יש אוסרים ויש מתירים.', 'האתר לא מכריע במחלוקת. עד שמקבלים תשובה לא אוכלים מהפירות.'],
  'revai-split': ['כאן יש שני סדרים נפרדים', 'פירות השנה הרביעית נפדים, ושאר המינים מתעשרים. לכל אחד נוסח משלו, ולכן עושים אותם בזה אחר זה.', 'מפרידים את הפירות לשתי קבוצות, ובוחרים ממה להתחיל. אחר כך חוזרים לכאן עם הקבוצה השנייה.'],
  'age-unknown': ['קודם מבררים את גיל העץ', 'בשלוש השנים הראשונות הפירות אסורים, ובשנה הרביעית הם צריכים פדיון משלהם. בלי לדעת את הגיל אי אפשר לתת נוסח.', 'אפשר לשאול את מי ששתל, או רב שמכיר את הלכות ערלה. עד אז לא אוכלים מהפירות.'],
  shmita: ['יבול של שנת שמיטה', 'לפחות חלק מהפירות עשויים להיות יבול שמיטה, ויש להם דין אחר לגמרי: בדרך כלל לא מעשרים אותם, אבל יש כללים איך מותר להשתמש בהם.', 'שואלים רב מה לעשות בהם.'],
};
const stopReason = () => e.stopFor(S) || (STEPS.when.done() && verdict().status === 'shmita' ? 'shmita' : null);
const stopView = k => { const [title, a, b, act] = STOPS[k]; return head(title) + `<div class="sheet"><p>${a}</p><p>${b}</p></div><div class="foot">${k === 'revai-split' ? '<button type="button" class="cta" data-part="revai">קודם לפדות את פירות הרבעי</button><button type="button" class="cta" data-part="rest">קודם לעשר את השאר</button>' : ''}${act ? `<button type="button" class="cta" id="anyway">${act}</button>` : ''}<button type="button" class="quiet" id="again">לעשר משהו אחר</button></div>`; };
function bindStop() {
  panel.querySelectorAll('.foot [data-part]').forEach(b => { b.onclick = () => {
    const trees = b.dataset.part === 'revai';
    S.ids = S.ids.filter(id => e.hasOrlah(id) === trees); S.cats = S.cats.filter(c => S.ids.some(id => e.byId[id].cat === c)); S.picked = {};
    if (!trees) S.age = null;
    next();
  }; });
  document.getElementById('anyway')?.addEventListener('click', () => { S.source = 'shop'; next(); });
  document.getElementById('again').onclick = () => { visit.clear(); location.href = 'index.html'; };
}
addEventListener('hashchange', show);
addEventListener('pageshow', ev => { if (ev.persisted) location.reload(); });
// a tab left open overnight must not go on counting from an old date
document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== DAY) location.reload(); });
show();
