/* ---------------------------------------------------------------------------
   29DNS interface translations.

   The site ships its own translation dictionary (js/i18n-data.js) and applies
   it in the browser, so switching language works without any third-party
   service, CDN or network request. Only the wording of the interface is
   translated; DNS addresses, provider names, cities and similar data stay as
   they are published.
--------------------------------------------------------------------------- */
(function (window, document) {
  'use strict';

  var DATA = window.I18N_DATA || {};
  var STORE = 'site_lang';
  var FALLBACK = 'en';

  var META = [
    { code: 'en', name: 'English', tag: 'en' },
    { code: 'zh-CN', name: '简体中文', tag: 'zh-CN' },
    { code: 'zh-TW', name: '繁體中文', tag: 'zh-TW' },
    { code: 'ja', name: '日本語', tag: 'ja' },
    { code: 'ko', name: '한국어', tag: 'ko' },
    { code: 'es', name: 'Español', tag: 'es' },
    { code: 'fr', name: 'Français', tag: 'fr' },
    { code: 'de', name: 'Deutsch', tag: 'de' },
    { code: 'ru', name: 'Русский', tag: 'ru' }
  ];

  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, CODE: 1, PRE: 1, TEXTAREA: 1, SVG: 1, IFRAME: 1, CANVAS: 1 };
  var SKIP_SELECTOR = '.ignore,.lang-switch,[data-no-i18n]';

  var RULES = [
    [/^(.{1,80}?) DNS Servers$/, 'dnsServers'],
    [/^(.{1,80}?) DNS list$/, 'dnsList'],
    [/^(.{1,80}?) DNS - 29DNS$/, 'dnsTitle'],
    [/^([\d,]+) servers? verified$/, 'serversVerified'],
    [/^([\d,]+) servers?$/, 'servers'],
    [/^All ([\d,]+) countries$/, 'allCountries'],
    [/^([\d,]+) countries$/, 'countries'],
    [/^Public resolvers serving (.+?) — IPv4 and IPv6, with ASN, city, reliability and live latency\.$/, 'countryIntro'],
    [/^Public resolvers across (.+?) — ([\d,]+) countries and regions, IPv4 and IPv6, live latency in your browser\.$/, 'continentIntro'],
    [/^([\d,]+) verified resolvers across ([\d,]+) countries and regions — pick a country, or start from a continent\.$/, 'resolversLong'],
    [/^([\d,]+) verified resolvers across ([\d,]+) countries and regions\.$/, 'resolvers'],
    [/^Failed to obtain[：:]\s*(.*)$/, 'failedIp']
  ];

  var languages = META.filter(function (l) {
    return l.code === FALLBACK || !!DATA[l.code];
  });

  var current = (function () {
    try {
      var v = window.localStorage.getItem(STORE);
      if (v && v !== FALLBACK && window.I18N_DATA && window.I18N_DATA[v]) return v;
    } catch (e) { /* private mode */ }
    return FALLBACK;
  })();
  var dict = null;
  var tpl = null;
  var observer = null;
  var processed = typeof WeakMap === 'function' ? new WeakMap() : null;

  /* ---- helpers ---------------------------------------------------------- */

  function readStored() {
    try {
      var v = window.localStorage.getItem(STORE);
      if (v && v !== FALLBACK && DATA[v]) return v;
    } catch (e) { /* private mode */ }
    return FALLBACK;
  }

  function langMeta(code) {
    for (var i = 0; i < META.length; i++) { if (META[i].code === code) return META[i]; }
    return META[0];
  }

  function buildIndex(code) {
    if (code === FALLBACK || !DATA[code]) { dict = null; tpl = null; return; }
    dict = DATA[code];
    tpl = dict.__tpl || null;
  }

  /* translate one trimmed string, or return null when it is not interface text */
  function translate(text) {
    if (!dict || !text) return null;
    if (Object.prototype.hasOwnProperty.call(dict, text)) return dict[text];
    if (!tpl) return null;

    for (var i = 0; i < RULES.length; i++) {
      var m = RULES[i][0].exec(text);
      if (!m) continue;
      var out = tpl[RULES[i][1]];
      if (!out) return null;
      for (var g = m.length - 1; g >= 1; g--) {
        var val = m[g];
        if (dict[val]) val = dict[val];      /* e.g. China -> 中国 */
        out = out.split('{' + (g - 1) + '}').join(val);
      }
      return out;
    }
    return null;
  }

  function isSkipped(node) {
    var el = node.parentNode;
    if (!el || SKIP_TAGS[el.nodeName]) return true;
    if (el.closest && el.closest(SKIP_SELECTOR)) return true;
    return false;
  }

  /* ---- DOM translation -------------------------------------------------- */

  function applyToText(node) {
    var raw = node.nodeValue;
    if (!raw || !/\S/.test(raw)) return;
    if (processed && processed.get(node) === raw) return;

    var lead = raw.match(/^\s*/)[0];
    var tail = raw.match(/\s*$/)[0];
    var core = raw.slice(lead.length, raw.length - tail.length);
    if (!core) return;

    var out = translate(core);
    if (out === null || out === core) {
      if (processed) processed.set(node, raw);
      return;
    }
    node.nodeValue = lead + out + tail;
    if (processed) processed.set(node, node.nodeValue);
  }

  function applyToAttributes(root) {
    if (!root.querySelectorAll) return;
    var els = root.querySelectorAll('[aria-label],[title],[placeholder],[data-label]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var attrs = ['aria-label', 'title', 'placeholder', 'data-label'];
      for (var a = 0; a < attrs.length; a++) {
        var v = el.getAttribute(attrs[a]);
        if (!v) continue;
        var out = translate(v.trim());
        if (out === null) continue;
        el.setAttribute(attrs[a], out);
      }
    }
  }

  function applyToTitle() {
    var out = translate((document.title || '').trim());
    if (out) document.title = out;
  }

  function apply(root) {
    root = root || document.body;
    if (!root || !dict) return;

    if (root.nodeType === 3) {
      if (!isSkipped(root)) applyToText(root);
      return;
    }

    applyToAttributes(root);

    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !/\S/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        return isSkipped(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    }, false);

    var node, batch = [];
    while ((node = walker.nextNode())) batch.push(node);
    for (var i = 0; i < batch.length; i++) applyToText(batch[i]);
  }

  /* ---- dynamic content -------------------------------------------------- */

  function watch() {
    if (observer || typeof window.MutationObserver !== 'function') return;
    var queue = [];
    var scheduled = false;

    function flush() {
      scheduled = false;
      var roots = queue;
      queue = [];
      for (var i = 0; i < roots.length; i++) {
        try { apply(roots[i]); } catch (e) { /* detached node */ }
      }
    }

    observer = new window.MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        if (r.type === 'characterData') { queue.push(r.target); continue; }
        for (var j = 0; j < r.addedNodes.length; j++) {
          var n = r.addedNodes[j];
          if (n.nodeType === 1 || n.nodeType === 3) queue.push(n);
        }
      }
      if (!queue.length || scheduled) return;
      scheduled = true;
      window.setTimeout(flush, 60);
    });

    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  /* ---- boot ------------------------------------------------------------- */

  function boot() {
    current = readStored();
    buildIndex(current);

    var meta = langMeta(current);
    document.documentElement.setAttribute('lang', meta.tag || current);
    document.documentElement.setAttribute('data-lang', current);

    if (current === FALLBACK) { watch(); return; }

    applyToTitle();
    apply(document.body);
    watch();

    /* second pass for markup that settles slightly later */
    window.setTimeout(function () { apply(document.body); }, 400);
  }

  var I18N = {
    languages: function () { return languages.slice(); },
    current: function () { return current; },
    name: function (code) { return langMeta(code || current).name; },
    translate: translate,
    apply: apply,
    set: function (code) {
      if (!code) return;
      if (code !== FALLBACK && !DATA[code]) return;
      try { window.localStorage.setItem(STORE, code); } catch (e) { /* ignore */ }
      /* reload so the page is rendered again from the original English markup */
      window.location.reload();
    }
  };

  window.I18N = I18N;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window, document);
