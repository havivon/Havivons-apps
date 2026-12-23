import * as e from './engine.js?v=5';
import { build, METHODS } from './texts.js?v=5';
import { diagram, birds, lucide } from './art.js?v=5';
import { visit, prefs, purse, today, chrome, roomFor } from './ui.js?v=5';

chrome('nusach.html');
const S = visit.get(), P = prefs.get(), DAY = today();
const box = document.querySelector('.reader');

const ok = S.ids.length && S.source && P.method && !e.stopFor(S);
const v = ok && e.decide({ ids: S.ids, source: S.source, method: P.method, picked: S.picked, today: DAY, revai: e.revaiOf(S) });
if (!ok || v.status === 'shmita' || (v.redeem && !S.coin)) location.replace('index.html'); else start();

function start() {
  const cats = new Set(S.ids.map(id => e.byId[id].cat));
  const only = [...cats].every(c => ['tree', 'citrus', 'vine', 'etrog'].includes(c)) ? 'fruit' : cats.size === 1 && cats.has('veg') ? 'veg' : 'mixed';
  const steps = build({ method: P.method, ...v, fund: S.coin === 'bhl', only, grape: S.ids.includes('grape') });
  const LAST = steps.length;
  let whole = false, at = -1;

  const KIND = { sheni: 'מעשר שני', ani: 'מעשר עני', both: 'ספק מעשר שני או עני', revai: 'פדיון רבעי' };
  const line = `${v.mixed ? 'מעשר שני ומעשר עני' : KIND[v.status]}${v.revai === 'doubt' ? ', ספק רבעי' : ''}, ${S.ids.some(id => e.byId[id].many) ? 'כמה מינים' : S.ids.length > 1 ? S.ids.length + ' מינים' : e.byId[S.ids[0]].name}, נוסח ${METHODS[P.method].short}`;
  const say = s => `<p class="say" lang="he">${s.say.map(p => typeof p === 'string' ? p : `<span class="gloss">${p.gloss}</span>`).join('')}</p>`;

  box.innerHTML = `<div class="readbar"><button type="button" id="back">${lucide('back')}חזרה</button><span id="count" aria-live="polite"></span><span class="dots" aria-hidden="true">${steps.map(() => '<i></i>').join('')}</span></div>
    <div class="arch first"><div class="art"></div><div class="card"></div>
    <div class="readfoot"><button type="button" class="cta" id="next"></button><div class="tools"><button type="button" class="quiet" id="mode"></button><button type="button" class="quiet" id="smaller" aria-label="הקטנת האותיות">א−</button><button type="button" class="quiet" id="bigger" aria-label="הגדלת האותיות">א+</button><button type="button" class="quiet" id="print" hidden>${lucide('printer')}הדפסה</button></div></div></div>`;
  const $ = s => box.querySelector(s), card = $('.card'), art = $('.art');
  art.innerHTML = diagram(steps[0].id, { upDown: P.method === 'machon' });
  const svg = art.firstElementChild;

  const zoom = d => { P.zoom = Math.min(1.5, Math.max(0.8, +(P.zoom + d).toFixed(1))); prefs.set({ ...prefs.get(), zoom: P.zoom }); box.style.setProperty('--zoom', P.zoom); };
  zoom(0);
  $('#smaller').onclick = () => zoom(-0.1); $('#bigger').onclick = () => zoom(0.1); $('#print').onclick = () => print();
  $('#mode').onclick = () => { whole = !whole; at = -1; show(); };
  $('#next').onclick = () => { location.hash = whole ? LAST + 1 : at + 2; };
  $('#back').onclick = () => { if (at === LAST && whole) location.hash = 1; else if (at > 0 && !whole) location.hash = at; else location.href = 'index.html#ready'; };

  function show() {
    const to = Math.min(LAST, Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1)), first = at < 0 && !whole, rev = to < at;
    at = to;
    const done = at === LAST, list = whole && !done;
    svg.dataset.part = done ? 'done' : steps[at].id;
    art.hidden = list || done;
    $('#count').textContent = done ? '' : list ? 'כל הנוסח' : `${at + 1} מתוך ${LAST}`;
    $('.dots').hidden = list || done;
    box.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i <= at));
    card.innerHTML = done ? finish() : list
      ? `<h1 tabindex="-1">${v.status === 'revai' ? 'נוסח הפדיון' : 'נוסח ההפרשה'}</h1><p>${line}</p><p>האותיות הגדולות הן הנוסח. ההסברים שמעליהן לא נאמרים.</p><div class="whole">${steps.map(s => `<div><h2>${s.title}</h2><p class="why">${s.note}</p>${say(s)}</div>`).join('')}</div>`
      : `<h1 tabindex="-1">${steps[at].title}</h1>${at === 0 ? `<p>${line}</p><p>קוראים קודם את ההסבר שמעל כל משפט, ואז אומרים את המשפט בפה. חשוב להבין מה אומרים: יש פוסקים שלדעתם אמירה בלי הבנה לא מועילה.</p>` : ''}<p class="note">${steps[at].note}</p>${say(steps[at])}`;
    $('#next').hidden = done; $('.tools').hidden = done;
    $('#next').textContent = list ? 'אמרתי הכול' : at === LAST - 1 ? 'אמרתי, סיימתי' : 'אמרתי, הלאה';
    $('#mode').textContent = whole ? 'משפט אחר משפט' : 'כל הנוסח ברצף';
    $('#print').hidden = !list;
    card.classList.remove('enter', 'rev'); void card.offsetWidth;
    if (!first) { card.classList.add('enter'); card.classList.toggle('rev', rev); scrollTo({ top: 0 }); $('h1').focus({ preventScroll: true }); }
    if (done) bindFinish();
  }

  function coinLine() {
    if (!v.redeem || S.coin !== 'own') return '';
    if (S.noted) return `<p class="note">החילול נרשם. ${roomFor(e.coinLeft(purse.get(), 1))}.</p>`;
    return purse.has() ? '<button type="button" class="cta" id="note">לרשום את החילול במטבע שלי</button>'
      : '<p class="note">רוצים שהאתר יספור את החילולים ויזהיר לפני שהמטבע מתמלא? <a href="matbea.html">להגדיר את המטבע שלי</a></p>';
  }
  function finish() {
    const revai = v.status === 'revai', ani = v.items.filter(i => i.status === 'ani').map(i => e.byId[i.id].name);
    const give = v.certain && !revai ? `<li><b>מעשר ראשון שייך ללוי${ani.length ? ', ומעשר עני לעניים' : ''}.</b> יש שנותנים בפועל בערך עשירית מהפירות ללוי${ani.length ? `, ובשנת מעשר עני עוד עשירית מהנשאר לנזקקים (${ani.join(', ')})` : ''}. מה נוהגים בגינה פרטית? שואלים רב.</li>` : '';
    return `${birds()}<h1 tabindex="-1">סיימנו, בתיאבון!</h1><p>${revai ? 'הפירות שנפדו מותרים באכילה. פירות שייקטפו בהמשך צריכים פדיון נוסף.' : 'הפירות מותרים באכילה. נשאר רק לסדר את מה שבצד.'}</p>
      <ul class="list" style="text-align:start">${revai ? '' : '<li><b>מה שהונח בצד אסור באכילה.</b> עוטפים אותו בשתי שקיות ומניחים בפח.</li>'}${v.redeem && S.coin === 'own' ? '<li>מחזירים את המטבע למקומו המסומן.</li>' : ''}${give}</ul>
      <div id="coin" style="width:100%">${coinLine()}</div><button type="button" class="quiet" id="again">לעשר עוד פירות</button>`;
  }
  function bindFinish() {
    $('#note')?.addEventListener('click', () => {
      const c = purse.get(), cost = e.redemptionCost(c.peruta, v.degrees);
      purse.set({ ...c, used: c.used + cost, log: [...c.log, cost] }); S.noted = true; visit.set(S); $('#coin').innerHTML = coinLine();
    });
    $('#again').onclick = () => { visit.clear(); location.href = 'index.html'; };
  }
  addEventListener('hashchange', show);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== DAY) location.href = 'index.html'; });
  show();
  // keep the screen on while the text is being said
  navigator.wakeLock?.request('screen').catch(() => {});
}
