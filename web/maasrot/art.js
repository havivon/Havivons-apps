// Papercut illustrations. Fills use CSS variables, so both themes share one drawing.
const filter = (id, dy = 5, blur = 4) => `<defs><filter id="${id}" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="${dy}" stdDeviation="${blur}" flood-color="#06262B" flood-opacity=".42"/></filter></defs>`;

/* ---------- the tree: one half, drawn once and mirrored. Fruit and birds appear as questions are answered ---------- */
const half = side => `
<path class="branch" d="M195 246 C160 240 128 214 116 176 M176 236 C150 196 146 160 160 124 M132 204 C104 204 84 190 74 170" fill="none" stroke="var(--cut)" stroke-width="9" stroke-linecap="round"/>
<g fill="var(--cut)"><path d="M116 176 q-26 -8 -28 -38 q28 6 28 38Z"/><path d="M160 124 q-22 -16 -14 -44 q24 14 14 44Z"/><path d="M150 176 q22 -10 26 -36 q-26 4 -26 36Z"/><path d="M74 170 q-24 2 -38 -20 q26 -8 38 20Z"/><path d="M104 200 q-16 18 -40 10 q14 -22 40 -10Z"/></g>
<g class="grow" data-grow="${side ? 2 : 1}" style="transform-origin:128px 118px"><path d="M121 122 l-3 -12 7 5 4 -8 4 8 7 -5 -3 12Z" fill="var(--coral)"/><circle cx="128" cy="140" r="20" fill="var(--coral)"/><circle cx="128" cy="140" r="8" fill="var(--cut)"/></g>
<g class="grow" data-grow="${side ? 4 : 3}" style="transform-origin:52px 212px"><path d="M22 236 q18 -34 50 -26 q14 -14 26 -4 l12 4 -12 5 q-6 24 -34 26 l-6 14 -8 -14 q-14 -2 -28 -5Z" fill="var(--mustard)"/><path d="M44 226 q14 -10 28 -4 q-6 14 -28 4Z" fill="var(--deep)" opacity=".28"/><circle cx="90" cy="213" r="3" fill="var(--deep)"/></g>`;
const scallop = 'M0 272 ' + 'q16 -22 32 0 q16 -22 33 0 '.repeat(6) + 'V2600 H0Z';

export const scene = () => `<svg class="scene" viewBox="0 0 390 306" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${filter('cut')}
<rect x="-1400" y="-900" width="3190" height="3600" fill="var(--deep)"/>
<path filter="url(#cut)" fill="var(--layer1)" d="M-1400 -900 H1790 V2600 H362 V170 C362 74 290 26 195 26 C100 26 28 74 28 170 V2600 H-1400Z"/>
<path filter="url(#cut)" fill="var(--layer2)" d="M-1400 -900 H1790 V120 H390 C372 48 292 8 195 8 C98 8 18 48 0 120 H-1400Z"/>
<path filter="url(#cut)" fill="var(--layer2)" d="M-1400 300 H60 Q195 246 330 300 H1790 V2600 H-1400Z"/>
<g class="rise" filter="url(#cut)"><path d="M187 262 h16 l5 24 h-26Z" fill="var(--cut)"/><path d="M187 262 q6 -70 8 -150 q2 80 8 150Z" fill="var(--cut)"/>${half(0)}<g transform="translate(390 0) scale(-1 1)">${half(1)}</g>
<g class="grow" data-grow="0" style="transform-origin:195px 120px"><path d="M185 71 l-4 -15 9 6 5 -9 5 9 9 -6 -4 15Z" fill="var(--coral)"/><circle cx="195" cy="94" r="26" fill="var(--coral)"/><circle cx="195" cy="94" r="14" fill="var(--cut)"/><g fill="var(--brick)"><circle cx="190" cy="89" r="3.4"/><circle cx="200" cy="89" r="3.4"/><circle cx="195" cy="98" r="3.4"/></g></g></g>
<g class="edge" filter="url(#cut)" fill="var(--ground)">${[-4, -3, -2, -1, 0, 1, 2, 3, 4].map(i => `<path d="${scallop}" transform="translate(${i * 390} 0)"/>`).join('')}</g></svg>`;

/* ---------- category icons ---------- */
const ICON = {
  pomegranate: ['var(--coral)', '<circle cx="30" cy="35" r="19"/><path d="M23 18 l-3 -12 7 5 3 -8 3 8 7 -5 -3 12Z"/><path class="hole" d="M30 24 q11 4 8 17 q-3 7 -8 8 q-5 -1 -8 -8 q-3 -13 8 -17Z"/><circle cx="27" cy="33" r="2.6"/><circle cx="33" cy="33" r="2.6"/><circle cx="30" cy="40" r="2.6"/>'],
  carrot: ['var(--orange)', '<path d="M19 23 h22 l-11 35Z"/><path d="M30 23 q-15 -5 -13 -19 q13 4 13 19Z M30 23 q15 -5 13 -19 q-13 4 -13 19Z M30 22 q-6 -11 0 -20 q6 9 0 20Z" fill="var(--leaf)"/><path class="hole" d="M22 30 h9 v2.6 h-8.2Z M29 39 h8 l-.8 2.6 h-7.2Z M26 47 h6 v2.4 h-5.2Z"/>'],
  orange: ['var(--orange)', '<circle cx="30" cy="32" r="23"/><path class="hole" d="M30 14 l-6.5 12.5 h13Z M14 25 l12 5.4 -10 8.8Z M46 25 l-12 5.4 10 8.8Z M20 47 l8 -11 v14.5Z M40 47 l-8 -11 v14.5Z"/>'],
  grapes: ['var(--plum)', '<circle cx="18" cy="23" r="8"/><circle cx="35" cy="21" r="8"/><circle cx="26" cy="37" r="8"/><circle cx="43" cy="36" r="8"/><circle cx="34" cy="51" r="7.5"/><path d="M28 14 q2 -12 16 -11 q-2 12 -16 11Z" fill="var(--leaf)"/><g class="hole"><circle cx="15.5" cy="20.5" r="2.2"/><circle cx="32.5" cy="18.5" r="2.2"/><circle cx="23.5" cy="34.5" r="2.2"/><circle cx="40.5" cy="33.5" r="2.2"/></g>'],
  wheat: ['var(--mustard-ink)', '<path d="M30 2 q8 9 0 18 q-8 -9 0 -18Z M28 24 q-12 0 -14 -12 q12 0 14 12Z M32 24 q12 0 14 -12 q-12 0 -14 12Z M28 38 q-12 0 -14 -12 q12 0 14 12Z M32 38 q12 0 14 -12 q-12 0 -14 12Z M28 51 q-11 0 -13 -11 q11 0 13 11Z M32 51 q11 0 13 -11 q-11 0 -13 11Z M28.5 24 h3 v35 h-3Z"/>'],
  etrog: ['var(--mustard-ink)', '<path d="M27 3 h6 v7 q15 5 14 21 q-1 9 -6 14 q-3 10 -11 13 q-8 -3 -11 -13 q-5 -5 -6 -14 q-1 -16 14 -21Z"/><path class="hole" d="M23 24 q-3 8 0 15 q4 -7 0 -15Z M37 24 q3 8 0 15 q-4 -7 0 -15Z M30 20 q-3 12 0 28 q3 -16 0 -28Z"/>'],
};
export const icon = name => `<svg class="cut-icon" viewBox="0 0 60 60" aria-hidden="true" style="--c:${ICON[name][0]}">${ICON[name][1]}</svg>`;

/* ---------- the fruit diagram: shows on the fruit itself what each sentence is about ----------
   The svg's data-part picks what is lit: aside, tevel, truma, rishon, trumatMaaser, second, redeem, done */
const fruit = 'M206 36 a78 78 0 1 0 .1 0Z';
const seeds = [[180, 98], [206, 90], [232, 98], [168, 118], [193, 114], [219, 114], [244, 118], [180, 134], [206, 138], [232, 134]];
export const diagram = (part, { upDown = false } = {}) => `<svg class="diagram" data-part="${part}" viewBox="0 0 320 210" aria-hidden="true">${filter('cutd', 4, 3)}
<defs><clipPath id="fruit"><path d="${fruit}"/></clipPath></defs>
<g filter="url(#cutd)"><path d="M192 42 l-8 -30 15 10 7 -17 7 17 15 -10 -8 30Z" fill="var(--brick)"/><path d="${fruit}" fill="var(--coral)"/></g>
<path d="M206 72 q40 0 52 40 q-10 36 -52 42 q-42 -6 -52 -42 q12 -40 52 -40Z" fill="var(--rind)"/>
<g fill="var(--brick)">${seeds.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8"/>`).join('')}</g>
<g clip-path="url(#fruit)"><g class="band north"><rect x="120" y="30" width="172" height="43"/><path d="M120 73 h172" class="stitch"/></g><g class="band south"><rect x="120" y="155" width="172" height="43"/><path d="M120 155 h172" class="stitch"/></g></g>
<text class="tag north" x="206" y="62">${upDown ? 'הצד העליון' : 'צפון'}</text><text class="tag south" x="206" y="177">${upDown ? 'הצד התחתון' : 'דרום'}</text>
<g class="aside"><path d="M118 134 q-14 14 -26 18" class="path"/>
<g filter="url(#cutd)"><path class="one" d="M26 176 a38 38 0 0 1 64 -20 l-26 32 q-20 2 -38 -12Z"/><path class="extra" d="M92 158 a38 38 0 0 1 10 14 l-34 16Z"/></g>
<text class="lab one" x="56" y="176">1%</text><text class="lab extra" x="104" y="196">העודף</text></g>
<g class="coin"><path class="path" d="M136 172 q-20 -52 -62 -76"/><g filter="url(#cutd)"><circle cx="52" cy="76" r="30" fill="var(--mustard)"/></g><circle cx="52" cy="76" r="23" fill="none" stroke="var(--deep)" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round"/><path d="M52 64 q9 3 6 13 q-2 5 -6 6 q-4 -1 -6 -6 q-3 -10 6 -13Z M47 64 l-1 -6 4 3 2 -5 2 5 4 -3 -1 6Z" fill="var(--deep)"/></g></svg>`;

/* ---------- the personal coin: every notch on its rim is one redemption ---------- */
export function coin(total, left) {
  const n = Math.max(1, Math.min(total, 60)), used = Math.round((total - left) / Math.max(1, total) * n), gap = n > 1 ? Math.min(3, 90 / n) : 0;
  const at = (r, a) => `${(110 + r * Math.sin(a * Math.PI / 180)).toFixed(2)} ${(110 - r * Math.cos(a * Math.PI / 180)).toFixed(2)}`;
  const seg = i => { const a = i * 360 / n + gap / 2, b = (i + 1) * 360 / n - gap / 2 - (n === 1 ? 0.1 : 0), big = b - a > 180 ? 1 : 0; return `<path class="${i < used ? 'used' : 'free'}" style="--i:${i}" d="M${at(98, a)} A98 98 0 ${big} 1 ${at(98, b)} L${at(80, b)} A80 80 0 ${big} 0 ${at(80, a)}Z"/>`; };
  return `<svg class="coin-art" viewBox="0 0 220 220" role="img" aria-label="${total - left} מתוך ${total} חילולים נוצלו">${filter('cutc')}
<circle cx="110" cy="110" r="104" fill="var(--mustard)" filter="url(#cutc)"/><g class="segs">${Array.from({ length: n }, (_, i) => seg(i)).join('')}</g>
<circle cx="110" cy="110" r="72" fill="var(--paper)" filter="url(#cutc)"/></svg>`;
}

/* ---------- small pieces ---------- */
export const birds = () => `<svg class="birds" viewBox="0 0 260 120" aria-hidden="true">${filter('cutb', 4, 3)}<g filter="url(#cutb)">
<path d="M130 112 C126 80 122 60 130 34 C138 60 134 80 130 112Z M130 78 q-26 -4 -34 -28 q28 0 34 28Z M130 78 q26 -4 34 -28 q-28 0 -34 28Z M130 100 q-30 4 -44 -14 q28 -10 44 14Z M130 100 q30 4 44 -14 q-28 -10 -44 14Z" fill="var(--leaf)"/>
<circle cx="130" cy="28" r="17" fill="var(--coral)"/><path d="M124 14 l-3 -11 6 4 3 -7 3 7 6 -4 -3 11Z" fill="var(--coral)"/><circle cx="130" cy="28" r="7" fill="var(--rind)"/>
${[0, 1].map(m => `<g ${m ? 'transform="translate(260 0) scale(-1 1)"' : ''}><path class="bird" d="M14 78 q18 -34 50 -26 q14 -14 26 -4 l12 4 -12 5 q-6 24 -34 26 l-6 14 -8 -14 q-14 -2 -28 -5Z" fill="var(--mustard)"/><circle cx="82" cy="55" r="3" fill="var(--deep)"/></g>`).join('')}</g></svg>`;

// Lucide icons (ISC licence)
const L = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-17.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  back: '<path d="m9 18 6-6-6-6"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 9V3h12v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
};
export const lucide = name => `<svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${L[name]}</svg>`;
