/* Theme toggle, search modal, copy buttons, platform key, mini-map tracking.
   Plain JS, no build step. The token scope + theme live on
   <html class="vg light|dark">; the no-flash script in Head set it already. */

(function () {
  var html = document.documentElement;

  /* ---- theme ---- */
  document.querySelectorAll('[data-toggle-theme]').forEach(function (b) {
    b.addEventListener('click', function () {
      var dark = html.classList.contains('dark');
      html.classList.remove('light', 'dark');
      html.classList.add(dark ? 'light' : 'dark');
      try {
        localStorage.setItem('jr-theme', dark ? 'light' : 'dark');
      } catch (e) {}
    });
  });

  /* ---- search modal ---- */
  var modal = document.querySelector('[data-modal]');
  var input = document.querySelector('[data-search-input]');

  function openSearch() {
    if (!modal) return;
    modal.hidden = false;
    if (input) input.focus();
  }
  function closeSearch() {
    if (modal) modal.hidden = true;
  }

  document.querySelectorAll('[data-open-search]').forEach(function (b) {
    b.addEventListener('click', openSearch);
  });
  if (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeSearch();
    });
  }
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSearch();
    if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      openSearch();
    }
    if (modal && modal.hidden) return;

    var hits = Array.prototype.slice.call(document.querySelectorAll('.hit'));
    if (!hits.length) return;
    var i = hits.findIndex(function (h) {
      return h.getAttribute('aria-selected') === 'true';
    });
    if (i < 0) i = 0;

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      hits[i].removeAttribute('aria-selected');
      i = e.key === 'ArrowDown' ? Math.min(hits.length - 1, i + 1) : Math.max(0, i - 1);
      hits[i].setAttribute('aria-selected', 'true');
    }
    if (e.key === 'Enter') hits[i].click();
  });

  /* ---- platform key label ---- */
  var key = document.querySelector('[data-search-key]');
  if (key && !/(Mac|iPhone|iPod|iPad)/i.test(navigator.platform)) {
    key.textContent = 'Ctrl K';
  }

  /* ---- copy: code frames ---- */
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var pre = btn.closest('.code') && btn.closest('.code').querySelector('pre');
      if (!pre) return;
      navigator.clipboard.writeText(pre.textContent || '').then(function () {
        btn.textContent = 'Copied';
        btn.setAttribute('data-copied', '');
        setTimeout(function () {
          btn.textContent = 'Copy';
          btn.removeAttribute('data-copied');
        }, 1600);
      }).catch(function () {});
    });
  });

  /* ---- copy: anything with explicit text (home install line) ---- */
  document.querySelectorAll('[data-copy-text]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var label = btn.textContent;
      navigator.clipboard.writeText(btn.getAttribute('data-copy-text') || '').then(function () {
        btn.textContent = 'Copied';
        setTimeout(function () {
          btn.textContent = label;
        }, 1600);
      }).catch(function () {});
    });
  });

  /* ---- external links open in a new tab ---- */
  document.querySelectorAll('a[href^="http"]').forEach(function (a) {
    if (!a.hostname || a.hostname === location.hostname) return;
    a.target = '_blank';
    a.rel = a.rel ? a.rel + ' noopener' : 'noopener';
  });

  /* ---- mobile spine toggle (collapsed by default on phones) ---- */
  document.querySelectorAll('[data-spine-toggle]').forEach(function (btn) {
    var wrap = btn.closest('[data-spine]');
    var cta = btn.querySelector('.spine-toggle-cta');
    if (!wrap) return;
    btn.addEventListener('click', function () {
      var open = wrap.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (cta) cta.textContent = open ? 'Close' : 'Menu';
    });
  });

  /* ---- mini-map tracking ---- */
  var links = Array.prototype.slice.call(document.querySelectorAll('.mm-link'));
  if (!links.length) return;

  var entries = links
    .map(function (a) {
      var el = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      return el ? { link: a, item: a.closest('.mm-item'), el: el } : null;
    })
    .filter(Boolean);
  if (!entries.length) return;

  var pinned = null;
  var pinTimer = 0;

  function mark() {
    if (pinned) return;

    var max = document.documentElement.scrollHeight - window.innerHeight;
    var remaining = Math.max(0, max - window.scrollY);
    var line = 140;
    if (remaining < window.innerHeight) {
      var ratio = 1 - remaining / window.innerHeight;
      line = 140 + ratio * (window.innerHeight - 140);
    }

    var seenIdx = 0;
    entries.forEach(function (t, i) {
      if (t.el.offsetParent === null) return;
      if (t.el.getBoundingClientRect().top <= line) seenIdx = i;
    });
    entries.forEach(function (t, i) {
      t.item.classList.toggle('cur', i === seenIdx);
      t.item.classList.toggle('passed', i < seenIdx);
    });
  }

  entries.forEach(function (t) {
    t.link.addEventListener('click', function () {
      pinned = t;
      var idx = entries.indexOf(t);
      entries.forEach(function (o, i) {
        o.item.classList.toggle('cur', i === idx);
        o.item.classList.toggle('passed', i < idx);
      });
      clearTimeout(pinTimer);
      pinTimer = setTimeout(function () {
        pinned = null;
        mark();
      }, 700);
    });
  });

  mark();
  window.addEventListener('scroll', mark, { passive: true });
  window.addEventListener('resize', mark, { passive: true });
})();
