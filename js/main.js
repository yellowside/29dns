(function () {
  'use strict';

  function ready(fn) {
    if (document.readyState !== 'loading') { fn(); }
    else { document.addEventListener('DOMContentLoaded', fn); }
  }

  function closeAllDropdowns() {
    document.querySelectorAll('.dropdown.open').forEach(function (d) {
      d.classList.remove('open');
      var t = d.querySelector('.dropdown-toggle');
      if (t) { t.setAttribute('aria-expanded', 'false'); }
    });
  }

  function initHeader() {
    var toggle = document.getElementById('menuToggle');
    var menu = document.getElementById('mobileMenu');

    document.querySelectorAll('.dropdown > .dropdown-toggle').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var parent = btn.closest('.dropdown');
        var willOpen = !parent.classList.contains('open');
        closeAllDropdowns();
        if (willOpen) {
          parent.classList.add('open');
          btn.setAttribute('aria-expanded', 'true');
        }
      });
    });

    document.querySelectorAll('.mobile-dropdown-toggle').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var parent = btn.closest('.mobile-dropdown');
        var open = parent.classList.toggle('open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    });

    if (toggle && menu) {
      toggle.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = menu.classList.toggle('show');
        toggle.classList.toggle('active', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    document.addEventListener('click', function (e) {
      if (!e.target.closest('.dropdown')) { closeAllDropdowns(); }
      if (menu && !e.target.closest('#menuToggle') && !e.target.closest('#mobileMenu')) {
        menu.classList.remove('show');
        if (toggle) {
          toggle.classList.remove('active');
          toggle.setAttribute('aria-expanded', 'false');
        }
        document.querySelectorAll('.mobile-dropdown.open').forEach(function (d) { d.classList.remove('open'); });
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeAllDropdowns();
        if (menu) { menu.classList.remove('show'); }
        if (toggle) { toggle.classList.remove('active'); }
      }
    });
  }

  function initYear() {
    var y = document.getElementById('year');
    if (y) { y.textContent = new Date().getFullYear(); }
  }

  function initScrollTop() {
    var top = document.getElementById('scrollTop');
    if (!top) { return; }
    top.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    var onScroll = function () {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      top.classList.toggle('show', y > 240);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* Measure round-trip latency to every listed DNS server, on demand
     as rows scroll into view (keeps the page light on long lists). */
  function initLatency() {
    var rows = Array.prototype.slice.call(document.querySelectorAll('tr[data-dns]'));
    if (!rows.length) { return; }
    var proto = window.location.protocol === 'https:' ? 'https://' : 'http://';

    function probe(row) {
      if (row.dataset.tested) { return; }
      row.dataset.tested = '1';
      var ip = row.getAttribute('data-dns');
      var cell = row.querySelector('.speed');
      if (!ip || !cell) { return; }
      var host = ip.indexOf(':') > -1 ? '[' + ip + ']' : ip;
      var start = performance.now();
      var done = false;
      cell.textContent = '…';
      cell.classList.remove('speed-ok', 'speed-failed');

      var timer = setTimeout(function () {
        if (done) { return; }
        done = true;
        cell.textContent = 'Timeout';
        cell.classList.add('speed-failed');
      }, 4000);

      var img = new Image();
      img.onload = img.onerror = function () {
        if (done) { return; }
        done = true;
        clearTimeout(timer);
        cell.textContent = Math.round(performance.now() - start) + ' ms';
        cell.classList.add('speed-ok');
      };
      img.src = proto + host + '/favicon.ico?r=' + Math.random();
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            probe(entry.target);
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: '300px' });
      rows.forEach(function (row) { io.observe(row); });
    } else {
      rows.slice(0, 20).forEach(probe);
    }
  }

  /* ---- Language switcher (translate.js) -------------------------------
     translate.js renders its own <select class="translateSelectLanguage">
     inside #translate; we hide that select and mirror its options into the
     header dropdown, so the language list always matches the library. */
  var LANG_FIRST = ['english', 'chinese_simplified', 'chinese_traditional', 'japanese',
    'korean', 'russian', 'spanish', 'french', 'deutsch', 'portuguese', 'arabic', 'hindi'];

  /* translate.js is started inline at the end of every page (it has to run
     while the document is still parsing, otherwise its first pass never
     lands). Here we only mirror its language <select> into our dropdown. */
  function initTranslate() {
    buildLangMenu();
  }

  function langSelect() {
    return document.querySelector('#translate select') ||
      document.querySelector('.translateSelectLanguage');
  }

  function buildLangMenu() {
    var host = document.getElementById('translate');
    var menu = document.getElementById('langMenu');
    var btn = document.getElementById('langBtn');
    var label = document.getElementById('langCurrent');
    if (!host || !menu || !btn || !label) { return; }

    var tries = 0;
    var timer = setInterval(function () {
      var sel = langSelect();
      if (sel && sel.options.length) {
        clearInterval(timer);
        render(sel);
      } else if (++tries > 40) {
        clearInterval(timer);
        btn.classList.add('lang-dead');          /* script blocked → hide the pill */
        host.classList.add('lang-unavailable');
      }
    }, 150);

    function setLabel(sel) {
      var opt = sel.options[sel.selectedIndex];
      label.textContent = (opt && opt.textContent.trim()) || 'English';
    }

    function render(sel) {
      var all = Array.prototype.slice.call(sel.options).map(function (o) {
        return { key: o.value, name: o.textContent.trim() };
      });
      var first = [];
      LANG_FIRST.forEach(function (key) {
        var hit = all.filter(function (o) { return o.key === key; })[0];
        if (hit) { first.push(hit); }
      });
      var rest = all.filter(function (o) { return LANG_FIRST.indexOf(o.key) === -1; })
        .sort(function (a, b) { return a.name.localeCompare(b.name); });

      var html = '';
      var add = function (list) {
        list.forEach(function (o) {
          html += '<button class="lang-item" type="button" role="option" data-lang="' +
            o.key.replace(/"/g, '') + '">' + o.name.replace(/</g, '&lt;') + '</button>';
        });
      };
      add(first);
      if (first.length && rest.length) { html += '<div class="lang-sep"></div>'; }
      add(rest);

      menu.innerHTML = html;
      setLabel(sel);

      var items = Array.prototype.slice.call(menu.querySelectorAll('.lang-item'));
      var mark = function () {
        items.forEach(function (it) {
          var on = it.getAttribute('data-lang') === sel.value;
          it.classList.toggle('active', on);
          it.setAttribute('aria-selected', on ? 'true' : 'false');
        });
      };
      mark();

      items.forEach(function (it) {
        it.addEventListener('click', function () {
          var key = it.getAttribute('data-lang');
          if (sel.value === key) { close(); return; }
          sel.value = key;
          var done = false;
          /* Prefer the documented API; fall back to the library's own select
             for builds where changeLanguage is missing. */
          if (typeof translate !== 'undefined' && typeof translate.changeLanguage === 'function') {
            try { translate.changeLanguage(key); done = true; } catch (err) {}
          }
          if (!done) { sel.dispatchEvent(new Event('change', { bubbles: true })); }
          setLabel(sel);
          mark();
          close();
        });
      });

      sel.addEventListener('change', function () { setLabel(sel); mark(); });

      function close() {
        host.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }

      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = host.classList.toggle('open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) { menu.scrollTop = 0; }
      });

      document.addEventListener('click', function (e) {
        if (!e.target.closest('.lang-switch')) { close(); }
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { close(); }
      });
    }
  }

  ready(function () {
    initHeader();
    initTranslate();
    initYear();
    initScrollTop();
    initLatency();
    initCopy();
  });
})();

(function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
    })(window, document, "clarity", "script", "s4r0rdowbk");