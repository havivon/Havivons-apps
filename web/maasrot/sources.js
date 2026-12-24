import * as e from './engine.js?v=6';
import { METHODS } from './texts.js?v=6';
import { chrome, today } from './ui.js?v=6';

chrome('mekorot.html');
const now = e.hebYear(today()), ORD = ['', 'ראשונה', 'שנייה', 'שלישית', 'רביעית', 'חמישית', 'שישית', 'שביעית'];
const KIND = { sheni: 'מעשר שני', ani: 'מעשר עני', shmita: 'שמיטה' };
document.getElementById('methods').innerHTML = Object.values(METHODS).map(m => `<a class="option" style="text-decoration:none" href="${m.url}" target="_blank" rel="noopener"><b>${m.name}</b><span>${m.about}</span></a>`).join('');
document.getElementById('years').innerHTML = Array.from({ length: 9 }, (_, i) => now - 2 + i).map(y => `<tr${y === now ? ' class="now"' : ''}><td>${e.gematria(y)}${y === now ? ' (השנה)' : ''}</td><td>${ORD[e.cycle(y)]}</td><td>${KIND[e.titheOf(y)]}</td></tr>`).join('');
const LINKS = [
  ['שנות המעשר, מכון התורה והארץ', 'https://www.toraland.org.il/%D7%93%D7%A4%D7%99-%D7%A0%D7%97%D7%99%D7%AA%D7%94/%D7%98%D7%91%D7%9C%D7%AA-%D7%A9%D7%A0%D7%95%D7%AA-%D7%9E%D7%A2%D7%A9%D7%A8/'],
  ['סדר פדיון נטע רבעי, בית המדרש להלכה בהתיישבות', 'https://bhl.org.il/%D7%A0%D7%95%D7%A1%D7%97-%D7%97%D7%99%D7%9C%D7%95%D7%9C-%D7%A8%D7%91%D7%A2%D7%99/'],
  ['קיצור דיני נטע רבעי, בית המדרש להלכה בהתיישבות', 'https://bhl.org.il/%D7%A7%D7%99%D7%A6%D7%95%D7%A8-%D7%93%D7%99%D7%A0%D7%99-%D7%A0%D7%98%D7%A2-%D7%A8%D7%91%D7%A2%D7%99-%D7%95%D7%A0%D7%95%D7%A1%D7%97-%D7%94%D7%97%D7%99%D7%9C%D7%95%D7%9C/'],
  ['חילול נטע רבעי, מכון התורה והארץ', 'https://www.toraland.org.il/25575'],
  ['נוסח נטע רבעי בסידור עדות המזרח, ספריא', 'https://www.sefaria.org.il/Siddur_Edot_HaMizrach%2C_Assorted_Blessings_and_Prayers%2C_Separating_Tithes'],
  ['חישוב שנות הערלה, פניני הלכה', 'https://ph.yhb.org.il/17-02-04/'],
  ['אילו צמחים חייבים בערלה, פניני הלכה', 'https://ph.yhb.org.il/17-02-08/'],
  ['לוח ערלה, בית המדרש להלכה בהתיישבות', 'https://bhl.org.il/%D7%9C%D7%95%D7%97-%D7%A2%D7%A8%D7%9C%D7%94-%D7%A7%D7%99%D7%A5-%D7%AA%D7%A9%D7%A4%D7%95/'],
  ['עציץ, בית, חממה וגידולי מים, פניני הלכה', 'https://ph.yhb.org.il/17-08-12/'],
  ['נוסח ושנות המעשר, כושרות', 'https://www.kosharot.co.il/index2.php?id=41606&lang=HEB'],
  ['מטבע לחילול מעשר שני, בית המדרש להלכה בהתיישבות', 'https://bhl.org.il/%D7%9E%D7%98%D7%91%D7%A2-%D7%9C%D7%97%D7%99%D7%9C%D7%95%D7%9C-%D7%9E%D7%A2%D7%A9%D7%A8-%D7%A9%D7%A0%D7%99/'],
  ['הדרכה לניהול מטבע מעשר שני, כושרות', 'https://www.kosharot.co.il/index2.php?id=415257&lang=HEB'],
  ['פינוי המטבע על סוכר, מכון התורה והארץ', 'https://www.toraland.org.il/24873'],
  ['פניני הלכה, כשרות א: מדיני הפדיון', 'https://ph.yhb.org.il/17-09-13/'],
  ['פרוטה חמורה, בית המדרש להלכה בהתיישבות', 'https://bhl.org.il/%D7%97%D7%99%D7%9C%D7%95%D7%9C-%D7%9E%D7%A2%D7%A9%D7%A8-%D7%A9%D7%A0%D7%99-%D7%95%D7%A4%D7%A8%D7%95%D7%98%D7%94-%D7%97%D7%9E%D7%95%D7%A8%D7%94/'],
  ['פירות הדר סביב ט״ו בשבט, עיתים לתורה', 'https://itim-latora.org/media/lessons_pdf/%D7%9E%D7%A2%D7%A9%D7%A8%D7%95%D7%AA-%D7%91%D7%A4%D7%99%D7%A8%D7%95%D7%AA-%D7%94%D7%93%D7%A8-%D7%A9%D7%A0%D7%A7%D7%98%D7%A4%D7%95-%D7%9C%D7%90%D7%97%D7%A8-%D7%98%D7%95-%D7%91%D7%A9%D7%91%D7%98.pdf'],
  ['פניני הלכה, כשרות א: חיוב, ודאי וספק', 'https://ph.yhb.org.il/17-08-13/'],
  ['קונטרס הפרשת תרומות ומעשרות, שורש', 'https://www.shoresh.org.il/usersfiles/pps/%D7%A7%D7%95%D7%A0%D7%98%D7%A8%D7%A1%20%D7%94%D7%A4%D7%A8%D7%A9%D7%AA%20%D7%AA%D7%A8%D7%95%D7%9E%D7%95%D7%AA%20%D7%95%D7%9E%D7%A2%D7%A9%D7%A8%D7%95%D7%AA.pdf'],
];
document.getElementById('links').innerHTML = LINKS.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a></li>`).join('');
