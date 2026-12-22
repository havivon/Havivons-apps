// visits.html: the owner's view of the visit statistics. Uses loadApps, iconHtml, esc, icons from site.js.
const API = 'https://ixxrrqvfnwinmrngqgqp.supabase.co/rest/v1/rpc/';
const API_KEY = 'sb_publishable_z0zWXgNAh3yjLuEXWrSFaA_6dP-wCTr'; // public: reading needs the password's token
const TOKEN_KEY = 'hv-stats-token';
const OFF_KEY = 'hv-stats-off';

const PERIODS = [[1, 'היום'], [7, '7 ימים'], [30, '30 יום'], [90, '3 חודשים'], [365, 'שנה']];
const METRICS = {
  visits: 'כניסות לאתר',
  visitors: 'מבקרים שונים',
  pages: 'צפיות בדף האפליקציה',
  downloads: 'הורדות',
  opens: 'לחיצות "פתח באתר"',
};
const WORDS = {
  mobile: 'טלפון', tablet: 'טאבלט', desktop: 'מחשב',
  ios: 'iPhone / iPad', android: 'אנדרואיד', windows: 'Windows', macos: 'Mac', linux: 'Linux',
  chrome: 'Chrome', safari: 'Safari', firefox: 'Firefox', edge: 'Edge', samsung: 'Samsung Internet', opera: 'Opera', other: 'אחר',
};
const HOME = { id: 'home', name: 'דף הבית של האתר', open: './' };

const $ = (id) => document.getElementById(id);
const num = (n) => Number(n || 0).toLocaleString('he-IL');
let known = [HOME]; // home + the apps in the catalog
let report = null;
let metric = null; // the tile the owner picked; null = the natural one for the site shown
let sortBy = 'visits';

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} },
};

async function call(fn, args = {}) {
  const r = await fetch(API + fn, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: API_KEY },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${fn}: ${r.status}`);
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

// ---------- what is shown, kept in the address so "back" works ----------
function place() {
  const p = new URLSearchParams(location.hash.slice(1));
  const days = Number(p.get('days'));
  return { app: p.get('app') || '', days: PERIODS.some(([d]) => d === days) ? days : 30 };
}
function go(next) {
  const p = { ...place(), ...next };
  location.hash = new URLSearchParams({ ...(p.app && { app: p.app }), days: p.days });
}

// ---------- password ----------
async function showGate(note = '') {
  $('board').hidden = true;
  let state = 'login';
  try { state = await call('stats_state'); } catch (e) { note = 'אין חיבור לשרת. נסו לרענן.'; }
  const setup = state === 'setup';
  $('gate-title').textContent = setup ? 'בחירת סיסמה' : 'סטטיסטיקות';
  $('gate-text').textContent = setup ? 'פעם ראשונה כאן: בחרו סיסמה של 8 תווים לפחות. רק מי שיודע אותה יראה את הנתונים.'
    : state === 'closed' ? 'עוד לא נבחרה סיסמה, והזמן לבחור אותה עבר. צריך לפתוח מחדש את הבחירה בשרת.' : 'הדף מוגן בסיסמה.';
  $('gate-form').hidden = state === 'closed';
  $('pass2').hidden = !setup;
  $('pass2').required = setup;
  $('pass').autocomplete = setup ? 'new-password' : 'current-password';
  $('gate-go').textContent = setup ? 'שמירה וכניסה' : 'כניסה';
  $('gate-form').dataset.setup = setup ? '1' : '';
  $('gate-err').textContent = note;
  $('gate').hidden = false;
}

$('gate-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const setup = !!e.target.dataset.setup;
  const pass = $('pass').value;
  const say = (t) => { $('gate-err').textContent = t; };
  if (setup && pass.length < 8) return say('הסיסמה קצרה מדי: צריך 8 תווים לפחות.');
  if (setup && pass !== $('pass2').value) return say('שתי הסיסמאות לא זהות.');
  say('');
  $('gate-go').disabled = true;
  try {
    const r = await call(setup ? 'stats_setup' : 'stats_login', { p_pass: pass });
    if (!r.ok) {
      say({ wrong: 'הסיסמה לא נכונה.', wait: 'יותר מדי ניסיונות. נסו שוב בעוד רבע שעה.', length: 'הסיסמה צריכה להיות באורך 8 עד 72 תווים (בעברית: עד 36).', closed: 'אי אפשר לבחור סיסמה עכשיו.' }[r.reason] || 'לא הצליח.');
      return;
    }
    store.set(TOKEN_KEY, r.token);
    e.target.reset();
    $('gate').hidden = true;
    load();
  } catch (err) {
    say('אין חיבור לשרת. נסו שוב.');
  } finally {
    $('gate-go').disabled = false;
  }
});

$('logout').addEventListener('click', () => {
  call('stats_logout', { p_token: store.get(TOKEN_KEY) }).catch(() => {});
  store.set(TOKEN_KEY, null);
  report = null;
  showGate();
});

$('skip-me').checked = store.get(OFF_KEY) === '1';
$('skip-me').addEventListener('change', (e) => store.set(OFF_KEY, e.target.checked ? '1' : null));

// ---------- loading ----------
let turn = 0;
async function load() {
  const token = store.get(TOKEN_KEY);
  if (!token) return showGate();
  const mine = ++turn;
  const { app, days } = place();
  $('board').hidden = false;
  $('report').classList.add('busy');
  if (!report) $('report').innerHTML = '<p class="muted">טוען…</p>';
  try {
    const r = await call('stats_report', { p_token: token, p_app: app || null, p_days: days });
    if (mine !== turn) return;
    if (!r.ok) { store.set(TOKEN_KEY, null); return showGate('צריך להיכנס מחדש.'); }
    report = { ...r, app };
    draw();
  } catch (e) {
    if (mine !== turn) return;
    $('report').innerHTML = '<p>לא הצלחתי לטעון את הנתונים.</p><button type="button" class="btn btn-primary" data-retry>לנסות שוב</button>';
  }
  $('report').classList.remove('busy');
}

// ---------- drawing ----------
// every site: the catalog's, then any other that has data (CHKOBBA is not listed on the apps site)
function sites() {
  const extra = (report?.apps || []).filter((a) => !known.some((k) => k.id === a.app))
    .map((a) => ({ id: a.app, name: a.app === 'chkobba' ? 'CHKOBBA' : a.app, open: true }));
  const { app } = place();
  if (app && !known.concat(extra).some((k) => k.id === app)) extra.push({ id: app, name: app === 'chkobba' ? 'CHKOBBA' : app, open: true });
  return known.concat(extra);
}
const siteOf = (id) => sites().find((s) => s.id === id) || { id, name: id, open: true };

function draw() {
  const { app, days } = place();
  const list = sites();
  $('which').innerHTML = `<option value="">כל האתרים יחד</option>${list.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}`;
  $('which').value = app;
  $('periods').innerHTML = PERIODS.map(([d, t]) => `<button type="button" class="chip" data-days="${d}" aria-pressed="${d === days}">${t}</button>`).join('');
  if (!report || report.app !== app) return icons();

  const site = app ? siteOf(app) : null;
  // an Android app has no site of its own; the home page and CHKOBBA have no page on the apps site
  const shown = Object.keys(METRICS).filter((m) => !site
    || (m === 'visitors') || (m === 'visits' && site.open)
    || (['pages', 'downloads', 'opens'].includes(m) && site.id !== 'home' && known.includes(site)
        && (m !== 'opens' || site.open) && (m !== 'downloads' || site.download || site.store || site.apk)));
  const m = shown.includes(metric) ? metric : shown.includes('visits') ? 'visits' : 'pages';
  // the comparison is fair only when the whole previous period was already being counted
  const compare = report.first_at && new Date(report.first_at) <= new Date(report.prev_since);

  $('report').innerHTML = `
    ${site ? `<div class="title">${site.id === 'home' || !site.icon ? '' : iconHtml(site, 48)}<h1>${esc(site.name)}</h1></div>` : ''}
    <div class="tiles">${shown.map((k) => `
      <button type="button" class="tile surface" data-metric="${k}" aria-pressed="${k === m}">
        <small>${METRICS[k]}</small><b>${num(report.total[k])}</b>
        <small>${compare ? change(report.total[k], report.prev[k]) : '&nbsp;'}</small>
      </button>`).join('')}</div>
    <section class="panel surface"><h2>${METRICS[m]} ${{ hour: 'לפי שעה', day: 'לפי יום', week: 'לפי שבוע', month: 'לפי חודש' }[report.unit]}</h2>${chart(m)}</section>
    ${site ? '' : `<section class="panel surface"><h2>לפי אתר</h2>${appsTable()}</section>`}
    <div class="cards">
      ${breakdown('מאיפה הגיעו', 'ref', (k) => k ?? 'ישירות / לא ידוע')}
      ${breakdown('מכשיר', 'device', word)}
      ${breakdown('מערכת', 'os', word)}
      ${breakdown('דפדפן', 'browser', word)}
      ${breakdown('מדינה', 'country', country)}
      ${site && report.by.path.length > 1 ? breakdown('דפים (מספר טעינות)', 'path', (k) => (k === '/' || !k ? 'דף ראשי' : k === '/app' ? 'דפי אפליקציות' : k)) : ''}
    </div>`;
  wireChart(m);
  icons();
}

const word = (k) => WORDS[k] || 'לא ידוע';
function country(k) {
  if (!k) return 'לא ידוע';
  try { return new Intl.DisplayNames(['he'], { type: 'region' }).of(k); } catch (e) { return k; }
}

function change(now, before) {
  if (!before) return now ? 'חדש בתקופה הזו' : '&nbsp;';
  const p = Math.round(((now - before) / before) * 100);
  return p === 0 ? 'כמו בתקופה הקודמת' : `${p > 0 ? '▲' : '▼'} ${Math.abs(p)}% מהתקופה הקודמת`;
}

function breakdown(title, key, label) {
  const rows = report.by[key];
  const top = Math.max(1, ...rows.map((r) => r[1]));
  return `<section class="panel surface"><h2>${title}</h2>${rows.length
    ? rows.map(([k, n]) => `<div class="row" style="--w:${(n / top) * 100}%"><span title="${esc(label(k))}">${esc(label(k))}</span><b>${num(n)}</b></div>`).join('')
    : '<p class="muted">עוד אין נתונים</p>'}</section>`;
}

function appsTable() {
  const cols = ['visits', 'visitors', 'pages', 'downloads', 'opens'];
  const heads = { visits: 'כניסות', visitors: 'מבקרים', pages: 'צפיות בדף', downloads: 'הורדות', opens: 'פתיחות' };
  const by = Object.fromEntries(report.apps.map((a) => [a.app, a]));
  const rows = sites().map((s) => ({ s, d: by[s.id] || {} })).sort((a, b) => (b.d[sortBy] || 0) - (a.d[sortBy] || 0));
  const has = (s, c) => c === 'visitors' || (c === 'visits' ? s.open : s.id !== 'home' && known.includes(s) && (c !== 'opens' || s.open) && (c !== 'downloads' || s.download || s.store || s.apk));
  return `<div class="scroll"><table>
    <thead><tr><th>אתר</th>${cols.map((c) => `<th${c === sortBy ? ' aria-sort="descending"' : ''}><button type="button" data-sort="${c}">${heads[c]}${c === sortBy ? ' ↓' : ''}</button></th>`).join('')}<th>פעילות אחרונה</th></tr></thead>
    <tbody>${rows.map(({ s, d }) => `<tr data-go="${esc(s.id)}">
      <td><span class="who">${iconHtml(s, 28)}<a href="#app=${encodeURIComponent(s.id)}&days=${place().days}">${esc(s.name)}</a></span></td>
      ${cols.map((c) => `<td>${has(s, c) ? num(d[c]) : '<span class="muted">–</span>'}</td>`).join('')}
      <td class="muted">${d.last_at ? when(d.last_at) : '–'}</td></tr>`).join('')}</tbody></table></div>`;
}

function when(iso) {
  return new Date(iso).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// ---------- the chart ----------
function bucketName(at, long) {
  const d = new Date(at);
  if (report.unit === 'hour') return at.slice(11, 16);
  if (report.unit === 'month') return d.toLocaleDateString('he-IL', long ? { month: 'long', year: 'numeric' } : { month: 'short' });
  const day = d.toLocaleDateString('he-IL', long ? { weekday: 'long', day: 'numeric', month: 'numeric' } : { day: 'numeric', month: 'numeric' });
  return long && report.unit === 'week' ? `השבוע שהתחיל ב-${d.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })}` : day;
}

function niceTop(max) {
  if (max <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 6, 8, 10].map((k) => k * p).find((v) => v >= max && v % 2 === 0) || 10 * p;
}

function chart(m) {
  const s = report.series;
  const top = niceTop(Math.max(...s.map((x) => x[m])));
  const step = Math.ceil(s.length / 7);
  return `
    <div class="plot" id="plot" tabindex="0" role="img" aria-label="${esc(METRICS[m])}: ${num(report.total[m])} בסך הכול. הנתונים המלאים בטבלה שמתחת.">
      ${[0, 0.5, 1].map((f) => `<div class="grid-line" style="bottom:${f * 100}%"><span>${num(top * f)}</span></div>`).join('')}
      <div class="cols">${s.map((x) => `<div class="col"><i style="height:${(x[m] / top) * 100}%"></i></div>`).join('')}</div>
      <div class="tip" id="tip" hidden></div>
    </div>
    <div class="xs">${s.map((x, i) => (i % step ? '' : `<span style="left:${((i + 0.5) / s.length) * 100}%">${bucketName(x.at)}</span>`)).join('')}</div>
    <details><summary>הנתונים בטבלה</summary><div class="scroll"><table><thead><tr><th>זמן</th><th>${METRICS[m]}</th></tr></thead>
      <tbody>${s.map((x) => `<tr><td>${bucketName(x.at, true)}</td><td>${num(x[m])}</td></tr>`).reverse().join('')}</tbody></table></div></details>`;
}

function wireChart(m) {
  const plot = $('plot');
  const cols = [...plot.querySelectorAll('.col')];
  const tip = $('tip');
  let at = -1;
  const show = (i) => {
    cols[at]?.classList.remove('on');
    at = i;
    tip.hidden = i < 0;
    if (i < 0) return;
    cols[i].classList.add('on');
    const x = report.series[i];
    tip.innerHTML = `<b>${num(x[m])}</b> ${METRICS[m]}<br>${bucketName(x.at, true)}`;
    const box = plot.getBoundingClientRect();
    const c = cols[i].getBoundingClientRect();
    const half = tip.offsetWidth / 2;
    tip.style.left = `${Math.min(Math.max(c.left - box.left + c.width / 2, half), box.width - half)}px`;
  };
  const from = (e) => {
    const a = cols[0].getBoundingClientRect().left;
    const b = cols[cols.length - 1].getBoundingClientRect().right;
    show(Math.min(cols.length - 1, Math.max(0, Math.floor(((e.clientX - a) / (b - a)) * cols.length))));
  };
  plot.addEventListener('pointermove', from);
  plot.addEventListener('pointerdown', from);
  plot.addEventListener('pointerleave', () => show(-1));
  plot.addEventListener('blur', () => show(-1));
  plot.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    show(at < 0 ? cols.length - 1 : Math.min(cols.length - 1, Math.max(0, at + d)));
  });
}

// ---------- controls ----------
$('which').addEventListener('change', (e) => { metric = null; go({ app: e.target.value }); });
function stepSite(d) {
  const ids = ['', ...sites().map((s) => s.id)];
  metric = null;
  go({ app: ids[(ids.indexOf(place().app) + d + ids.length) % ids.length] });
}
$('before').addEventListener('click', () => stepSite(-1));
$('after').addEventListener('click', () => stepSite(1));
$('periods').addEventListener('click', (e) => {
  const b = e.target.closest('[data-days]');
  if (b) go({ days: Number(b.dataset.days) });
});
$('report').addEventListener('click', (e) => {
  const t = e.target.closest('[data-metric],[data-sort],[data-go],[data-retry]');
  if (!t) return;
  if (t.dataset.metric) { metric = t.dataset.metric; draw(); }
  else if (t.dataset.sort) { sortBy = t.dataset.sort; draw(); }
  else if (t.dataset.go) { if (!e.target.closest('a')) go({ app: t.dataset.go }); }
  else load();
});
window.addEventListener('hashchange', () => { if (store.get(TOKEN_KEY)) { draw(); load(); window.scrollTo(0, 0); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && report && store.get(TOKEN_KEY)) load(); });

loadApps((apps) => { known = [HOME, ...apps]; if (report) draw(); });
load();
