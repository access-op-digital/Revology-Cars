/* Revology — Restomods for Sale: client-side filter / sort / count, menu, form.
   Cards are server-rendered (SEO); this script only shows/hides and re-orders them. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- Off-canvas menu + header search ---------- */
  var menuBtn = $('#menu-toggle'), panel = $('#menu-panel'), scrim = $('.menu-scrim');
  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    panel.setAttribute('aria-hidden', String(!open));
    if (open) { panel.removeAttribute('inert'); $('.menu-panel__close').focus(); }
    else { panel.setAttribute('inert', ''); menuBtn.focus(); }
  }
  menuBtn.addEventListener('click', function () { setMenu(true); });
  $('.menu-panel__close').addEventListener('click', function () { setMenu(false); });
  scrim.addEventListener('click', function () { setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (document.body.classList.contains('menu-open')) setMenu(false);
      var hs = $('#header-search'); if (hs.classList.contains('is-open')) toggleSearch(false);
    }
  });
  function toggleSearch(open) {
    var hs = $('#header-search'), btn = $('#search-toggle');
    if (open === undefined) open = !hs.classList.contains('is-open');
    hs.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    if (open) $('input', hs).focus();
  }
  $('#search-toggle').addEventListener('click', function () { toggleSearch(); });

  /* ---------- Side CONTACT / BUILD tabs: full labels over the hero, icon-only once the hero has scrolled away ---------- */
  var side = $('.side-ctas'), hero = $('.page-hero');
  if (side && hero) {
    var setSide = function () { side.classList.toggle('is-compact', hero.getBoundingClientRect().bottom < 300); };
    window.addEventListener('scroll', setSide, { passive: true });
    window.addEventListener('resize', setSide);
    setSide();
  }

  /* ---------- Collection filters ---------- */
  /* Staging aid: ?demo=sold-out opens the server-rendered sold-out preview (built by build.py --sold-out). */
  if (new URLSearchParams(location.search).get('demo') === 'sold-out' && !/demo-sold-out/.test(location.pathname)) {
    location.replace(location.pathname.replace(/[^\/]*$/, '') + 'demo-sold-out.html' + location.hash);
    return;
  }
  var grid = $('#car-grid');
  if (!grid) return;
  var cards = $$('.car', grid);
  var original = cards.slice();
  var controls = { model: $('#f-model'), year: $('#f-year'), body: $('#f-body'), status: $('#f-status') };
  Object.keys(controls).forEach(function (k) { if (!controls[k]) delete controls[k]; }); /* fastback page has no body filter */
  var noun = grid.dataset.noun || 'restomod';
  var sortSel = $('#f-sort'), sortTop = $('#f-sort-top'), sideClear = $('#side-clear');
  var countEl = $('#result-count'), emptyF = $('#empty-filtered'), emptyA = $('#empty-all'), chips = $('#active-filters');
  var TOTAL = cards.length;
  var labels = { model: 'Model', year: 'Year', body: 'Body', status: 'Status' };
  /* Phone: the filters sit behind one "Filter & sort" button. */
  var filterBtn = $('#filter-toggle'), filterN = $('#filter-n'), filterPanel = $('#filter-panel');
  function setPanel(open) {
    filterPanel.classList.toggle('is-open', open);
    filterBtn.setAttribute('aria-expanded', String(open));
  }
  if (filterBtn && filterPanel) {
    filterBtn.addEventListener('click', function () {
      var open = filterBtn.getAttribute('aria-expanded') !== 'true';
      setPanel(open);
      if (open) {
        var top = filterPanel.getBoundingClientRect().top;
        if (top < 0 || top > window.innerHeight * 0.6) $('#available').scrollIntoView({ block: 'start' });
        controls_first().focus({ preventScroll: true });
      }
    });
    $('#filter-done').addEventListener('click', function () { setPanel(false); $('#h-available').focus(); });
  }
  function controls_first() { return $('#f-model'); }

  function state() {
    var s = {};
    Object.keys(controls).forEach(function (k) { s[k] = controls[k].value; });
    s.sort = sortSel.value;
    return s;
  }
  function matches(card, s, skip) {
    return Object.keys(controls).every(function (k) {
      return k === skip || !s[k] || card.dataset[k] === s[k];
    });
  }
  /* Show how many cars each option would return, given the other filters. */
  function refreshOptionCounts(s) {
    Object.keys(controls).forEach(function (k) {
      $$('option', controls[k]).forEach(function (o) {
        if (!o.value) return;
        var n = cards.filter(function (c) { return matches(c, s, k) && c.dataset[k] === o.value; }).length;
        o.textContent = o.dataset.label + ' (' + n + ')';
        o.disabled = n === 0 && controls[k].value !== o.value;
      });
    });
  }
  function apply(push) {
    var s = state(), shown = 0;
    cards.forEach(function (c) {
      var ok = matches(c, s);
      c.hidden = !ok;
      if (ok) shown++;
    });
    var order = original.slice();
    var num = function (c, k) { return parseFloat(c.dataset[k]); };
    if (s.sort === 'price-asc') order.sort(function (a, b) { return num(a, 'price') - num(b, 'price'); });
    if (s.sort === 'price-desc') order.sort(function (a, b) { return num(b, 'price') - num(a, 'price'); });
    if (s.sort === 'year-asc') order.sort(function (a, b) { return num(a, 'year') - num(b, 'year') || num(a, 'price') - num(b, 'price'); });
    if (s.sort === 'year-desc') order.sort(function (a, b) { return num(b, 'year') - num(a, 'year') || num(b, 'price') - num(a, 'price'); });
    order.forEach(function (c) { grid.appendChild(c); });
    var endTile = $('#end-tile');
    if (endTile) { grid.appendChild(endTile); fitEndTile(); }
    var eb = $('#empty-build');
    if (eb) {
      var builds = JSON.parse(eb.dataset.builds || '{}');
      var cand = (builds[s.model] || []).filter(function (b) { return !s.year || b[0] === s.year; });
      if (s.model && cand.length === 1) { eb.textContent = 'Build a ' + cand[0][1]; eb.href = cand[0][2]; }
      else if (s.model && cand.length) { eb.textContent = 'See ' + controls.model.selectedOptions[0].dataset.label + ' models to build'; eb.href = '#build'; }
      else { eb.textContent = 'See models to build'; eb.href = '#build'; }
    }

    var filtered = Object.keys(controls).some(function (k) { return s[k]; });
    var pending = cards.filter(function (c) { return !c.hidden && c.dataset.status === 'pending'; }).length;
    var pendTail = pending ? '<span class="count-extra"><span class="sep"> · </span>' + pending + ' sale pending</span>' : '';
    var prices = cards.filter(function (c) { return !c.hidden; }).map(function (c) { return parseFloat(c.dataset.price); });
    var money = function (n) { return '$' + n.toLocaleString('en-US', n % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 }); };
    var lo = Math.min.apply(null, prices), hi = Math.max.apply(null, prices);
    var rng = shown ? '<span class="count-range"><span class="sep"> · </span>' + (lo === hi ? money(lo) : money(lo) + '–' + money(hi)) + '</span>' : '';
    var place = '<span class="count-place"><span class="sep"> · </span>Orlando, FL factory</span>';
    if (filtered) countEl.innerHTML = '<strong>' + shown + '</strong> of ' + TOTAL + ' ' + noun + 's match' + pendTail + rng + place;
    else { var av = shown - pending; countEl.innerHTML = '<strong>' + av + '</strong> ' + (av === 1 ? noun : noun + 's') + ' available' + pendTail + rng + place; }
    emptyA.hidden = TOTAL !== 0;
    emptyF.hidden = !(TOTAL > 0 && shown === 0);
    grid.hidden = shown === 0;
    refreshOptionCounts(s);

    chips.innerHTML = '';
    var any = false;
    Object.keys(controls).forEach(function (k) {
      if (!s[k]) return;
      any = true;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip';
      var opt = controls[k].selectedOptions[0];
      b.innerHTML = labels[k] + ': ' + opt.dataset.label + ' <i class="fa-solid fa-xmark" aria-hidden="true"></i>';
      b.setAttribute('aria-label', 'Remove filter ' + labels[k] + ': ' + opt.dataset.label);
      b.addEventListener('click', function () { controls[k].value = ''; apply(true); $('#h-available').focus(); });
      chips.appendChild(b);
    });
    if (any && shown) {
      var clr = document.createElement('button');
      clr.type = 'button'; clr.className = 'clear-all'; clr.textContent = 'Clear filters';
      clr.addEventListener('click', clearAll);
      chips.appendChild(clr);
    }
    var nActive = Object.keys(controls).filter(function (k) { return s[k]; }).length;
    if (filterN) { filterN.hidden = !nActive; filterN.textContent = nActive; }
    if (sideClear) sideClear.hidden = !nActive;
    if (sortTop) sortTop.value = s.sort;
    var done = $('#filter-done');
    if (done) done.textContent = shown ? 'Show ' + shown + (shown === 1 ? ' car' : ' cars') : 'Show results';
    if (filterBtn) filterBtn.setAttribute('aria-label', 'Filter and sort' + (nActive ? ', ' + nActive + ' active' : ''));
    if (push) syncUrl(s);
  }
  /* End tile fills the rest of the last row, whatever the column count (1 column: always shown as a closing CTA) */
  function fitEndTile() {
    var endTile = $('#end-tile');
    if (!endTile) return;
    var shown = cards.filter(function (c) { return !c.hidden; }).length;
    var cols = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
    var rem = shown % cols;
    endTile.hidden = shown === 0 || (cols > 1 && rem === 0);
    endTile.style.gridColumn = cols > 1 && rem ? 'span ' + (cols - rem) : '';
  }
  window.addEventListener('resize', fitEndTile);
  function clearAll() {
    Object.keys(controls).forEach(function (k) { controls[k].value = ''; });
    apply(true);
    $('#h-available').focus();
  }
  function syncUrl(s) {
    var p = new URLSearchParams();
    Object.keys(s).forEach(function (k) { if (s[k] && !(k === 'sort' && s[k] === 'featured')) p.set(k, s[k]); });
    var q = p.toString();
    history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
  }
  function readUrl() {
    var p = new URLSearchParams(location.search);
    Object.keys(controls).forEach(function (k) {
      var v = p.get(k);
      if (v && $$('option', controls[k]).some(function (o) { return o.value === v; })) controls[k].value = v;
    });
    var so = p.get('sort');
    if (so && $$('option', sortSel).some(function (o) { return o.value === so; })) sortSel.value = so;
  }
  Object.keys(controls).forEach(function (k) { controls[k].addEventListener('change', function () { apply(true); }); });
  sortSel.addEventListener('change', function () { apply(true); });
  if (sortTop) sortTop.addEventListener('change', function () { sortSel.value = sortTop.value; apply(true); });
  $$('[data-clear-filters]').forEach(function (b) { b.addEventListener('click', clearAll); });
  readUrl();
  apply(false);

  /* ---------- Enquiry form (staging: validate, never send) ---------- */
  var form = $('#enquiry');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstBad = null;
      $$('[required]', form).forEach(function (f) {
        var wrap = f.closest('.fld');
        var bad = !f.value.trim() || (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim()));
        wrap.classList.toggle('invalid', bad);
        f.setAttribute('aria-invalid', String(bad));
        if (bad && !firstBad) firstBad = f;
      });
      var status = $('#form-status');
      if (firstBad) {
        status.className = 'form-status';
        status.textContent = 'Please complete the highlighted fields, then press Send inquiry again.';
        firstBad.focus();
        return;
      }
      status.className = 'form-status ok';
      status.textContent = 'Staging preview: your details were checked but not sent. On revologycars.com this is the existing Elementor contact form.';
    });
    $$('[required]', form).forEach(function (f) {
      f.addEventListener(f.tagName === 'SELECT' ? 'change' : 'input', function () { var w = f.closest('.fld'); if (w.classList.contains('invalid') && f.value.trim()) { w.classList.remove('invalid'); f.removeAttribute('aria-invalid'); } });
    });
    var askChange = $('#asking-change');
    if (askChange) askChange.addEventListener('click', function () {
      $('#asking').hidden = true;
      $('#fm-model').value = '';
      $('#fm-message').value = '';
      $('#fm-model').focus();
    });
    /* "Enquire" links on cards preset the model + message. */
    $$('[data-enquire]').forEach(function (a) {
      a.addEventListener('click', function () {
        var m = $('#fm-model'), msg = $('#fm-message');
        var want = a.dataset.model;
        if (want && $$('option', m).some(function (o) { return o.value === want; })) m.value = want;
        if (a.dataset.enquire) {
          msg.value = 'Please check availability of the ' + a.dataset.enquire + '.';
          $('#asking-car').textContent = a.dataset.enquire;
          $('#asking').hidden = false;
        }
        setTimeout(function () { $('#h-enquire').focus({ preventScroll: true }); }, 0);
      });
    });
  }
})();
