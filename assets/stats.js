// Anonymous visit counter for all of Havivon's sites. The numbers are shown only in the owner's
// private app, not on the site.
//
// Every site loads this file with data-app="<id>" (sync.py adds the tag to web/<id>/). Sent: a random id
// kept in this browser, the app, the page's file name, device type, browser, system and the referring host.
// Never the query or the #fragment (SeeYouLater links carry a key there), never what the user typed.
(function () {
  var HOSTS = ['havivon.github.io', 'kama-zman-avar.onrender.com'];
  var URL_ = 'https://ixxrrqvfnwinmrngqgqp.supabase.co/rest/v1/rpc/stats_hit';
  // a publishable key: it may only call the stats_* functions that are open to everyone
  var KEY = 'sb_publishable_z0zWXgNAh3yjLuEXWrSFaA_6dP-wCTr';
  var tag = document.currentScript;

  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  // ?hv-count=off leaves this browser out of the numbers, ?hv-count=on counts it again (links in the owner's app)
  var choice = /[?&]hv-count=(on|off)\b/.exec(location.search);
  if (choice) {
    try {
      if (choice[1] === 'off') localStorage.setItem('hv-stats-off', '1'); else localStorage.removeItem('hv-stats-off');
      setTimeout(function () { alert(choice[1] === 'off' ? 'הכניסות מהדפדפן הזה לא ייספרו יותר.' : 'הכניסות מהדפדפן הזה נספרות שוב.'); }, 300);
    } catch (e) {}
  }

  function visitor() {
    var id = read('hv-visitor');
    if (id && /^[0-9a-f-]{36}$/.test(id)) return id;
    id = crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, function (c) {
      return (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16);
    });
    try { localStorage.setItem('hv-visitor', id); } catch (e) {}
    return id;
  }

  // "/Havivons-apps/web/pdf/index.html" -> "/"; only names of .html files are kept, inner routes may hold ids
  function page() {
    var p = location.pathname;
    if (location.hostname === 'havivon.github.io') p = p.replace(/^\/(Havivons-apps\/web\/[^/]+|[^/]+)(?=\/)/, '');
    p = p.replace(/index\.html$/, '');
    return /^\/([A-Za-z0-9._~/-]{0,58}\.html)?$/.test(p) ? p : '/';
  }

  function agent() {
    var ua = navigator.userAgent;
    var ipad = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    var tablet = ipad || /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua));
    return {
      device: tablet ? 'tablet' : /Mobi|iPhone|iPod|Android/.test(ua) ? 'mobile' : 'desktop',
      os: ipad || /iPhone|iPad|iPod/.test(ua) ? 'ios' : /Android/.test(ua) ? 'android' : /Windows/.test(ua) ? 'windows'
        : /Macintosh/.test(ua) ? 'macos' : /Linux|CrOS/.test(ua) ? 'linux' : 'other',
      browser: /SamsungBrowser/.test(ua) ? 'samsung' : /OPR\//.test(ua) ? 'opera' : /Edg(e|A|iOS)?\//.test(ua) ? 'edge'
        : /Firefox|FxiOS/.test(ua) ? 'firefox' : /Chrome|CriOS/.test(ua) ? 'chrome' : /Safari/.test(ua) ? 'safari' : 'other',
    };
  }

  function referrer() {
    try {
      var h = new URL(document.referrer).hostname.toLowerCase();
      return h && h !== location.hostname ? h : null;
    } catch (e) { return null; }
  }

  // kind: visit | page | download | open. Silent: a failed report never shows, retries or delays anything.
  function hit(app, kind) {
    try {
      // a downloaded copy, a local run, an automated browser, or a device its owner left out: nothing is sent
      if (HOSTS.indexOf(location.hostname) < 0 || navigator.webdriver || read('hv-stats-off') === '1') return;
      var a = agent();
      fetch(URL_, {
        method: 'POST',
        keepalive: true,
        headers: { 'content-type': 'application/json', apikey: KEY },
        body: JSON.stringify({
          p_visitor: visitor(), p_app: app, p_kind: kind, p_path: kind === 'visit' ? page() : null,
          p_device: a.device, p_os: a.os, p_browser: a.browser, p_ref: referrer(),
        }),
      }).catch(function () {});
    } catch (e) {}
  }

  window.hvHit = hit;
  if (tag && tag.dataset.app) hit(tag.dataset.app, 'visit');
})();
