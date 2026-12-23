import * as e from './engine.js?v=2';
import { EMPTY_COIN } from './texts.js?v=2';
import { coin } from './art.js?v=2';
import { purse, today, chrome, chip } from './ui.js?v=2';

chrome('matbea.html');
const page = document.querySelector('.page');
const COINS = [[50, '½ ש״ח'], [100, '1 ש״ח'], [200, '2 ש״ח'], [500, '5 ש״ח'], [1000, '10 ש״ח']];
let ask = false;

function show(focus) {
  const c = purse.get(), on = purse.has(), total = e.coinLeft({ ...c, used: 0 }), left = e.coinLeft(c), b = e.nextBiur(today());
  const old = today() - Math.floor(Date.parse(c.date) / 864e5) > 60;
  page.innerHTML = `<div class="head"><h1>המטבע שלי</h1><p>מונה אישי לחילולי מעשר שני ורבעי. נשמר רק במכשיר הזה, ולא נשלח לשום מקום.</p></div>
    <div class="coinbox">${coin(total, left)}<p class="count" aria-live="polite"><b>${left}</b>${left === 1 ? 'חילול נשאר' : 'חילולים נשארו'}</p></div>
    ${on && left === 0 ? '<p class="warn">המטבע מלא. לפני החילול הבא מפנים אותו או מייחדים מטבע אחר.</p>' : on && left <= 3 ? '<p class="warn">המטבע כמעט מלא. כדאי להכין את הפינוי.</p>' : ''}
    <div class="row"><button type="button" class="cta" id="add"${left ? '' : ' disabled'}>רישום חילול</button>${c.log.length ? '<button type="button" class="quiet" id="undo">ביטול הרישום האחרון</button>' : ''}${ask ? '' : '<button type="button" class="quiet" id="reset">איפוס המטבע</button>'}</div>
    ${ask ? `<div class="sheet" id="confirm" role="group" aria-labelledby="ask"><h2 id="ask" tabindex="-1">מה נעשה במטבע?</h2><p>האיפוס מתחיל את הספירה מחדש, אבל לא מפנה את המטבע עצמו. מאפסים רק אחרי שעשיתם אחד מאלה:</p>
      <div class="options"><button type="button" class="option" id="emptied"><b>פיניתי את המטבע</b><span>אותו מטבע. הקדושה עברה לסוכר, והוא חזר לשימוש.</span></button><button type="button" class="option" id="fresh"><b>ייחדתי מטבע חדש</b><span>מטבע אחר במקומו. הישן לא פונה ונשאר קדוש: לא קונים בו ולא מחללים עליו עוד.</span></button></div>
      <div class="row"><a class="quiet" href="#full">איך מפנים?</a><button type="button" class="quiet" id="no">ביטול</button></div></div>` : ''}
    ${c.before && !ask ? `<div class="sheet" id="msg" tabindex="-1" role="status"><p><b>המונה אופס.</b>${c.before.fresh ? ' אם שווי המטבע החדש שונה, מעדכנים אותו בהגדרות למטה.' : ''}</p><button type="button" class="quiet" id="restore">ביטול האיפוס</button></div>` : ''}
    <div class="sheet"><h2>הגדרות המטבע</h2>
      <fieldset class="field"><legend>שווי המטבע</legend><div class="seg">${COINS.map(([v, n]) => chip(v, n, c.value === v)).join('')}</div></fieldset>
      <div class="field"><label for="done">כמה חילולים כבר נעשו עליו?</label><input id="done" type="number" inputmode="numeric" min="0" max="500" value="${Math.round(c.used / e.redemptionCost(c.peruta))}"></div>
      <div class="field"><label for="peruta">שווי פרוטה, באגורות</label><input id="peruta" type="number" inputmode="decimal" min="1" max="500" step="0.1" value="${c.peruta}"><p>${old ? '<b>הערך לא עודכן יותר מחודשיים.</b> ' : ''}עודכן ב־${e.civilText(Math.floor(Date.parse(c.date) / 864e5))}. השווי משתנה עם מחיר הכסף. <a href="https://bhl.org.il/tools/%D7%A9%D7%95%D7%95%D7%94-%D7%A4%D7%A8%D7%95%D7%98%D7%94-%D7%9B%D7%99%D7%95%D7%9D/" target="_blank" rel="noopener">השווי היום, באתר בית המדרש להלכה</a></p></div>
      <p class="note">החישוב מחמיר: כל חילול תופס פרוטה ורבע לכל דרגת חיוב, ופרוטה אחת תמיד נשארת במטבע. כשמעשרים יחד ירקות ופירות, למשל, נרשמות שתי דרגות.</p></div>
    <div class="sheet" id="full"><h2>כשהמטבע מתמלא</h2><p>מחללים אותו על כמה כפות סוכר בשווי של כחצי שקל, ואומרים:</p><p class="say" style="font-size:26px">${EMPTY_COIN}</p><p>ממיסים את הסוכר במים חמים ושופכים לכיור, והמטבע חוזר לשימוש. כך בקונטרס ״שורש״. יש שהורו להשליך מטבע שהתמלא ולייחד חדש.</p>
      <div class="row"><button type="button" class="quiet" id="done-empty">פיניתי, לאפס את המונה</button></div></div>
    <div class="sheet"><h2>ביעור מעשרות</h2><p>בערב פסח של השנה הרביעית והשביעית מבערים את המעשר השני שבמטבע. הפעם הבאה: <b>ערב פסח ${e.gematria(b.y)}</b> (${e.civilText(b.day)}).</p></div>`;

  const $ = id => document.getElementById(id), put = (x, f) => { purse.set({ ...purse.get(), before: null, ...x }); show(f); };
  // the count before the reset is kept until the next change, so a slip can be taken back
  const reset = fresh => { ask = false; put({ used: 0, log: [], before: { used: c.used, log: c.log, fresh } }, 'msg'); };
  $('add').onclick = () => { const cost = e.redemptionCost(c.peruta); put({ used: c.used + cost, log: [...c.log, cost] }, 'add'); };
  if ($('undo')) $('undo').onclick = () => { const log = [...c.log], cost = log.pop(); put({ used: Math.max(0, c.used - cost), log }, 'add'); };
  page.querySelectorAll('.chip').forEach(b => { b.onclick = () => put({ value: +b.dataset.v }); });
  $('done').onchange = ev => put({ used: Math.max(0, Math.min(500, Math.floor(+ev.target.value || 0))) * e.redemptionCost(c.peruta), log: [] }, 'done');
  $('peruta').onchange = ev => { const p = +ev.target.value; if (p >= 1 && p <= 500) put({ peruta: p, date: new Date(today() * 864e5).toISOString().slice(0, 10) }, 'peruta'); else show('peruta'); };
  if ($('reset')) $('reset').onclick = () => { ask = true; show('ask'); };
  if ($('no')) $('no').onclick = () => { ask = false; show('reset'); };
  if ($('emptied')) { $('emptied').onclick = () => reset(false); $('fresh').onclick = () => reset(true); }
  $('done-empty').onclick = () => reset(false);
  if ($('restore')) $('restore').onclick = () => put({ used: c.before.used, log: c.before.log }, 'reset');
  if (focus) { $(focus)?.focus({ preventScroll: true }); if (['msg', 'ask'].includes(focus)) $(focus).scrollIntoView({ block: 'center' }); }
}
show();
