/* Japan in Numbers — app shell.
 * Hash router (overview / population / economy / health), the year picker
 * in the header, and the __shotReady flag screenshots wait for.
 */
'use strict';

(function () {
  var D = window.JapanStats;
  var V = window.JapanViews;
  var main = document.getElementById('main');
  var yearSelect = document.getElementById('yearSelect');

  window.__shotReady = false;

  /* An indicator the top-bar search asked to highlight after the next
   * render: the card (or metric-strip box) whose data-ind matches it gets
   * a .flash ring and is scrolled into view. */
  var pendingHighlight = null;

  function currentYear() { return D.prefs.year; }

  function fillYearSelect() {
    var years = D.YEARS;
    if (D.YEARS.indexOf(currentYear()) === -1) D.prefs.year = years[years.length - 1];
    yearSelect.innerHTML = years.map(function (y) {
      return '<option value="' + y + '"' + (y === currentYear() ? ' selected' : '') + '>' + y + '</option>';
    }).join('');
  }

  function routeName() {
    var hash = (window.location.hash || '#/').replace(/^#\/?/, '');
    if (hash === 'population') return 'population';
    if (hash === 'economy') return 'economy';
    if (hash === 'health') return 'health';
    return 'overview';
  }

  function render() {
    window.__shotReady = false;
    fillYearSelect();
    var route = routeName();
    var year = currentYear();
    document.querySelectorAll('.topbar nav a').forEach(function (a) {
      var on = a.dataset.nav === route;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    try {
      if (route === 'population') V.renderPopulation(main, year);
      else if (route === 'economy') V.renderEconomy(main, year);
      else if (route === 'health') V.renderHealth(main, year);
      else V.renderOverview(main, year);
    } catch (err) {
      main.innerHTML = '<div class="page-head"><h1>Something went wrong</h1>' +
        '<p>Please reload the page.</p></div>';
      throw err;
    }
    window.scrollTo(0, 0);
    if (pendingHighlight) {
      var target = main.querySelector('[data-ind="' + pendingHighlight.replace(/"/g, '') + '"]');
      pendingHighlight = null;
      if (target) {
        target.classList.add('flash');
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        setTimeout(function () { target.classList.remove('flash'); }, 2600);
      }
    }
    window.__shotReady = true;
  }

  yearSelect.addEventListener('change', function () {
    D.prefs.year = parseInt(yearSelect.value, 10);
    D.savePrefs();
    render();
  });

  /* Top-bar metric search: a dropdown over every indicator. Picking one
   * jumps to its page and flashes the card (or metric-strip box) for it. */
  var searchBox = document.getElementById('metricSearch');
  var searchInput = document.getElementById('metricSearchInput');
  var searchResults = document.getElementById('metricSearchResults');
  var PAGE_LABELS = { '#/': 'Overview', '#/population': 'Population', '#/economy': 'Economy', '#/health': 'Health & Education' };

  function closeSearch() {
    searchResults.hidden = true;
    searchInput.setAttribute('aria-expanded', 'false');
  }

  function searchMatches(q) {
    var query = (q || '').trim().toLowerCase();
    if (!query) return [];
    return D.INDICATORS.filter(function (ind) {
      return ind.name.toLowerCase().indexOf(query) !== -1;
    });
  }

  function renderSearchResults() {
    var rows = searchMatches(searchInput.value).slice(0, 8);
    if (!rows.length) {
      searchResults.innerHTML = '<li class="metric-none">No indicator matches &ldquo;' + D.esc(searchInput.value.trim()) + '&rdquo;.</li>';
    } else {
      searchResults.innerHTML = rows.map(function (ind) {
        return '<li><button type="button" role="option" data-page="' + ind.page + '" data-ind="' + D.esc(ind.name) + '">' +
          '<span class="mr-name">' + D.esc(ind.name) + '</span>' +
          '<span class="mr-page">' + PAGE_LABELS[ind.page] + ' · ' + D.esc(ind.value(currentYear())) + '</span>' +
          '</button></li>';
      }).join('');
    }
    searchResults.hidden = false;
    searchInput.setAttribute('aria-expanded', 'true');
  }

  function jumpToIndicator(page, name) {
    closeSearch();
    searchInput.value = '';
    pendingHighlight = name;
    if (window.location.hash === page || (page === '#/' && (window.location.hash === '' || window.location.hash === '#/'))) {
      render();
    } else {
      window.location.hash = page;
    }
  }

  searchInput.addEventListener('input', renderSearchResults);
  searchInput.addEventListener('focus', function () {
    if (searchInput.value.trim()) renderSearchResults();
  });
  searchInput.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeSearch(); searchInput.blur(); }
    if (e.key === 'Enter') {
      var first = searchMatches(searchInput.value)[0];
      if (first) jumpToIndicator(first.page, first.name);
    }
  });
  searchResults.addEventListener('mousedown', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('button[data-ind]') : null;
    if (!btn) return;
    e.preventDefault();
    jumpToIndicator(btn.dataset.page, btn.dataset.ind);
  });
  document.addEventListener('click', function (e) {
    if (searchBox && !searchBox.contains(e.target)) closeSearch();
  });

  /* Year capsule buttons (rendered inside each page) do the same job as
   * the header select. Delegated on <main> because pages re-render. */
  main.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('.year-caps button') : null;
    if (!btn) return;
    var y = parseInt(btn.dataset.year, 10);
    if (y !== D.prefs.year && D.YEARS.indexOf(y) !== -1) {
      D.prefs.year = y;
      D.savePrefs();
      render();
    }
  });

  window.addEventListener('hashchange', render);

  window.JapanApp = {
    rerender: render,
    getYear: currentYear
  };

  render();
})();
