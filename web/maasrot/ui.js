// Shared by every page: saved choices, theme, top bar and footer.
import { lucide } from './art.js?v=2';
import { PERUTA } from './engine.js?v=2';

const box = (area, key, empty) => ({
  get() { try { return { ...empty, ...JSON.parse(area.getItem(key) || '{}') }; } catch { return { ...empty }; } },
  set(v) { try { area.setItem(key, JSON.stringify(v)); } catch { /* private mode: the choices last until the page closes */ } return v; },
  has() { try { return area.getItem(key) !== null; } catch { return false; } },
  clear() { try { area.removeItem(key); } catch { /* nothing stored */ } },
});
/** This visit's answers. */
export const visit = box(sessionStorage, 'maasrot-visit', { cats: [], ids: [], picked: {} });
/** Kept on this device: custom, text, letter size, theme. */
export const prefs = box(localStorage, 'maasrot-prefs', { zoom: 1 });
/** The personal coin, in agorot. log holds the cost of each redemption, for undo. */
export const purse = box(localStorage, 'maasrot-coin', { value: 500, used: 0, peruta: PERUTA.agorot, date: PERUTA.date, log: [] });

/** Today in Israel, as a day number. */
export function today() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(x => [x.type, +x.value]));
  return Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 864e5);
}

const root = document.documentElement;
const isDark = () => root.dataset.theme === 'dark';
function paintTheme(btn) {
  btn.innerHTML = lucide(isDark() ? 'sun' : 'moon');
  btn.setAttribute('aria-label', isDark() ? 'מעבר למצב בהיר' : 'מעבר למצב כהה');
  document.querySelector('meta[name=theme-color]').content = isDark() ? '#0A262B' : '#14474E';
}

export function chrome(here) {
  const link = (href, name) => `<a href="${href}"${here === href ? ' aria-current="page"' : ''}>${name}</a>`;
  document.querySelector('.bar').innerHTML = `<a class="brand" href="index.html">מעשרים</a><nav aria-label="דפי האתר">${link('matbea.html', 'המטבע שלי')}${link('mekorot.html', 'מקורות')}</nav><button class="iconbtn" type="button" id="theme"></button>`;
  document.querySelector('.end').innerHTML = `<p>האתר אוסף נוסחים וכללים ממקורות שפורסמו, ואינו פוסק הלכה. בכל ספק שואלים רב.</p><p><strong>Created By Havivon</strong></p>`;
  const btn = document.getElementById('theme');
  paintTheme(btn);
  btn.onclick = () => { root.dataset.theme = isDark() ? 'light' : 'dark'; prefs.set({ ...prefs.get(), theme: root.dataset.theme }); paintTheme(btn); };
}

/** Room left in the coin, in words. */
export const roomFor = n => n === 0 ? 'אין יותר מקום במטבע' : `במטבע נשאר מקום ל${n === 1 ? 'חילול אחד' : `־${n} חילולים`}`;

export const option = (value, title, text = '', on = false) => `<button type="button" class="option" data-v="${value}" aria-pressed="${on}"><b>${title}</b>${text ? `<span>${text}</span>` : ''}</button>`;
export const chip = (value, name, on = false) => `<button type="button" class="chip" data-v="${value}" aria-pressed="${on}">${name}</button>`;
export const press = (scope, btn) => scope.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b === btn));
