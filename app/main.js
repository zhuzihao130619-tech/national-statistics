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
    window.__shotReady = true;
  }

  yearSelect.addEventListener('change', function () {
    D.prefs.year = parseInt(yearSelect.value, 10);
    D.savePrefs();
    render();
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
