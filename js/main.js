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

  /* ---- Copy a DNS address to the clipboard ---------------------------
     Clicking an address cell copies its first IP; the CSS ::after shows
     the "copied" confirmation. */
  function initCopy() {
    var cells = document.querySelectorAll('td.ip');
    if (!cells.length) { return; }

    function flash(cell, ok) {
      cell.classList.add('copied');
      cell.setAttribute('data-copied', ok ? 'Copied' : 'Press Ctrl+C');
      setTimeout(function () { cell.classList.remove('copied'); }, 1200);
    }

    Array.prototype.forEach.call(cells, function (cell) {
      cell.addEventListener('click', function () {
        var addr = (cell.textContent || '').split(/\s+/)[0].trim();
        if (!addr) { return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(addr).then(function () {
            flash(cell, true);
          }).catch(function () { flash(cell, false); });
        } else {
          var range = document.createRange();
          range.selectNodeContents(cell);
          var sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
          try { flash(cell, document.execCommand('copy')); } catch (e) { flash(cell, false); }
          sel.removeAllRanges();
        }
      });
    });
  }

  /* ---- Language switcher ----------------------------------------------
     The translations themselves live in js/i18n-data.js and are applied by
     js/i18n.js; this dropdown only picks a language and stores it. The list
     comes from the dictionary, so an option can never be dead. */

  function initLangSwitch() {
    var host = document.getElementById('langSwitch');
    var menu = document.getElementById('langMenu');
    var btn = document.getElementById('langBtn');
    var label = document.getElementById('langCurrent');
    if (!host || !menu || !btn || !label) { return; }

    var i18n = window.I18N;
    if (!i18n) {
      host.classList.add('lang-unavailable');
      return;
    }

    var langs = i18n.languages();
    var current = i18n.current();
    var html = '';

    langs.forEach(function (l) {
      html += '<button class="lang-item' + (l.code === current ? ' active' : '') +
        '" type="button" role="option" data-lang="' + l.code + '" aria-selected="' +
        (l.code === current) + '">' + l.name + '</button>';
    });
    menu.innerHTML = html;
    label.textContent = i18n.name(current);

    function close() {
      host.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
    }

    Array.prototype.forEach.call(menu.querySelectorAll('.lang-item'), function (item) {
      item.addEventListener('click', function () {
        var code = item.getAttribute('data-lang');
        close();
        if (code === current) { return; }
        i18n.set(code);
      });
    });

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = host.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        menu.scrollTop = 0;
        var active = menu.querySelector('.lang-item.active');
        if (active && active.scrollIntoView) {
          active.scrollIntoView({ block: 'center' });
        }
      }
    });

    document.addEventListener('click', function (e) {
      if (!e.target.closest('.lang-switch')) { close(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); }
    });
  }
  ready(function () {
    initHeader();
    initLangSwitch();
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