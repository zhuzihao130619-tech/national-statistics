/* Japan in Numbers — pages.
 * Four hash-routed pages. Every control does something: the year picker in
 * the header re-renders all figures, the prefecture table searches, filters
 * by region and sorts, and the economy page switches GDP between US$ and ¥.
 * Preferences (year, currency, region, sort) persist in localStorage.
 */
'use strict';

(function () {
  var D = window.JapanStats;
  var C = window.JapanCharts;

  /* Prefecture table state (search is transient; region + sort persist). */
  var tableState = { q: '', region: D.prefs.region, sortKey: D.prefs.sortKey, sortDir: D.prefs.sortDir };

  /* Prefectures ticked for the head-to-head comparison (at most three).
   * Transient: it resets when the page is left, unlike region and sort. */
  var compareSet = [];

  /* One prefecture row, with its compare checkbox. Used by the first render
   * and by every table refresh so the ticks survive search and sort. */
  function prefRowHtml(r) {
    var inCmp = compareSet.indexOf(r.name) !== -1;
    var dis = (!inCmp && compareSet.length >= 3) ? ' disabled' : '';
    return '<tr><td><input type="checkbox" class="cmp-check" data-name="' + r.name + '"' +
      (inCmp ? ' checked' : '') + dis + ' aria-label="Compare ' + r.name + '"></td>' +
      '<td>' + r.name + '</td><td>' + r.region + '</td><td class="num">' + D.fmt(r.pop, 2) + '</td><td class="num">' + D.fmt(r.share, 1) + '%</td><td class="num">' + D.fmt(r.area) + '</td><td class="num">' + D.fmt(r.density) + '</td></tr>';
  }

  /* Year-on-year chip: arrow + percent vs the previous year. tone is
   * 'good' (green) / 'bad' (red) / 'neutral'; goodWhenDown inverts the
   * judgement (e.g. unemployment falling is good). */
  function yoyChip(year, key, opts) {
    opts = opts || {};
    /* Rates (e.g. inflation): compare in points, not percent — a fall from
     * 3.3% to 2.7% is 0.6 points, not 18%. */
    if (opts.delta) {
      var dd = D.delta(year, key);
      if (dd === null) return '<span class="yoy neutral">first year shown</span>';
      var ddir = dd > 0.005 ? 'up' : (dd < -0.005 ? 'down' : 'flat');
      var darrow = ddir === 'up' ? '▲' : (ddir === 'down' ? '▼' : '±');
      var dtone = 'neutral';
      if (ddir !== 'flat') {
        var dgood = opts.goodWhenDown ? ddir === 'down' : ddir === 'up';
        dtone = dgood ? 'good' : 'bad';
      }
      return '<span class="yoy ' + dtone + '">' + darrow + ' ' + D.fmt(Math.abs(dd), 1) + ' pts vs ' + D.prevYear(year) + '</span>';
    }
    var pct = D.yoyPct(year, key);
    if (pct === null) return '<span class="yoy neutral">first year shown</span>';
    var dir = pct > 0.05 ? 'up' : (pct < -0.05 ? 'down' : 'flat');
    var arrow = dir === 'up' ? '▲' : (dir === 'down' ? '▼' : '±');
    var tone = 'neutral';
    if (dir !== 'flat' && !opts.neutral) {
      var good = opts.goodWhenDown ? dir === 'down' : dir === 'up';
      tone = good ? 'good' : 'bad';
    }
    return '<span class="yoy ' + tone + '">' + arrow + ' ' + D.fmt(Math.abs(pct), 1) + '% vs ' + D.prevYear(year) + '</span>';
  }

  /* KPI card: big number + sparkline + YoY chip + absolute change +
   * per-card source footnote. sparkKey is a YEAR_DATA key for the
   * sparkline/YoY, or null for single-value indicators. indName names the
   * indicator for the top-bar search highlight; it defaults to the label. */
  function statCard(label, value, sub, sparkKey, source, yoyOpts, indName) {
    var spark = '';
    if (sparkKey) {
      spark = '<canvas class="spark" data-values="' + D.series(sparkKey).join(',') + '" data-color="#1e4e79" aria-hidden="true"></canvas>';
    }
    var src = source ? '<p class="src">Source: ' + source + '</p>' : '';
    var chip = sparkKey ? yoyChip(D.prefs.year, sparkKey, yoyOpts) : '';
    var subHtml = (chip ? chip + ' · ' : '') + sub;
    return '<div class="stat" data-ind="' + D.esc(indName || label) + '"><p class="label">' + label + '</p>' +
      '<p class="value">' + value + '</p>' + spark +
      '<p class="sub">' + subHtml + '</p>' + src + '</div>';
  }

  /* Dark navy strip of headline figures at the top of a sub-page: four
   * boxes, label over a big serif value over a one-line note. An item with
   * an ind name carries it as data-ind, so the top-bar search can jump
   * to it and highlight it like a KPI card. */
  function metricStrip(items) {
    return '<div class="metric-strip">' + items.map(function (it) {
      return '<div class="metric-box"' + (it.ind ? ' data-ind="' + D.esc(it.ind) + '"' : '') + '><p class="mb-label">' + it.label + '</p>' +
        '<p class="mb-value">' + it.value + '</p><p class="mb-note">' + it.note + '</p></div>';
    }).join('') + '</div>';
  }

  /* One glassy stat inside the overview hero band. */
  function heroStat(label, value, note) {
    return '<div class="hero-stat"><p class="hs-label">' + label + '</p>' +
      '<p class="hs-value">' + value + '</p><p class="hs-note">' + note + '</p></div>';
  }

  /* Draw every sparkline canvas inside a rendered page. */
  function drawSparklines(container) {
    container.querySelectorAll('canvas.spark').forEach(function (c) {
      var vals = c.dataset.values.split(',').map(Number);
      C.drawSparkline(c, vals, c.dataset.color || '#1e4e79');
    });
  }

  /* Row of year capsule buttons under a page title; the selected year is
   * filled. Clicks are handled by delegation in main.js. */
  function yearCapsules(year) {
    return '<div class="year-caps" role="group" aria-label="Choose a year">' +
      D.YEARS.map(function (y) {
        return '<button type="button" data-year="' + y + '"' +
          (y === year ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + y + '</button>';
      }).join('') + '</div>';
  }

  /* Plain-language reading of the page's figures, plus a methods line.
   * Written from the figures already on the page — no new data. */
  function insightsBox(text) {
    return '<section class="card insights"><h2>Insights from the data</h2><p>' + text + '</p>' +
      '<p class="muted small">Methods: figures are rounded published values; the latest year available varies by indicator (2023–2024). GDP in US$ is nominal and moves with the exchange rate as well as with growth.</p></section>';
  }

  function deltaText(year, key, unit, digits) {
    var d = D.delta(year, key);
    if (d === null) return 'first year shown';
    var sign = d > 0 ? '+' : (d < 0 ? '−' : '±');
    return sign + D.fmt(Math.abs(d), digits) + ' ' + unit + ' vs ' + D.prevYear(year);
  }

  function gdpValue(year) {
    return D.prefs.currency === 'yen'
      ? '¥' + D.fmt(D.yearData(year).gdpYen) + 'T'
      : '$' + D.fmt(D.yearData(year).gdpUsd, 1) + 'T';
  }

  function gdpUnit() { return D.prefs.currency === 'yen' ? '¥T' : '$T'; }

  function sourcesNote() {
    return '<p class="sources">Figures are rounded published values. Sources: ' + D.SOURCES + '.</p>';
  }

  /* ---------------- Overview ---------------- */
  function renderOverview(main, year) {
    var d = D.yearData(year);
    var popPoints = D.YEARS.map(function (y) { return { label: String(y), value: D.yearData(y).pop }; });
    var gdpBars = D.YEARS.map(function (y) {
      var yd = D.yearData(y);
      return {
        label: String(y),
        value: D.prefs.currency === 'yen' ? yd.gdpYen : yd.gdpUsd,
        color: y === year ? '#b42318' : '#1e4e79'
      };
    });
    var popNote = D.delta(year, 'pop') === null ? 'falling every year since 2008' : deltaText(year, 'pop', 'million', 1);
    main.innerHTML =
      '<section class="hero"><p class="eyebrow">National statistics · Japan · 2019–2024</p>' +
      '<h1>Japan in numbers,<br>plainly told.</h1>' +
      '<p class="dek">Population, the economy, health and schooling — from published figures for Japan, with the source and year on every number. Pick another year and the whole page changes.</p>' +
      '<div class="hero-stats">' +
      heroStat('Population', D.fmt(d.pop, 1) + 'M', popNote) +
      heroStat('GDP (nominal)', gdpValue(year), 'the fourth-largest economy in the world') +
      heroStat('Life expectancy', D.fmt(d.life, 1) + ' years', 'longest-lived large country') +
      heroStat('Median age', D.fmt(d.medianAge, 1) + ' years', 'oldest large population on earth') +
      '</div>' +
      '<p class="hero-updated">Figures updated November 2026 · Sources: Statistics Bureau of Japan, World Bank, MHLW, OECD, UNDP</p></section>' +
      yearCapsules(year) +
      '<section class="summary" aria-label="Key indicators">' +
      statCard('Population', D.fmt(d.pop, 1) + 'M', deltaText(year, 'pop', 'million', 1), 'pop', 'Statistics Bureau of Japan · ' + year) +
      statCard('GDP (nominal)', gdpValue(year), deltaText(year, D.prefs.currency === 'yen' ? 'gdpYen' : 'gdpUsd', gdpUnit(), 1), D.prefs.currency === 'yen' ? 'gdpYen' : 'gdpUsd', 'World Bank / Cabinet Office · ' + year) +
      statCard('GDP per capita', '$' + D.fmt(d.gdpPc), deltaText(year, 'gdpPc', '$', 0), 'gdpPc', 'World Bank · ' + year) +
      statCard('Inflation (CPI)', D.fmt(d.cpi, 1) + '%', 'consumer prices, annual average', 'cpi', 'Statistics Bureau of Japan · ' + year, { delta: true, goodWhenDown: true }) +
      statCard('Life expectancy', D.fmt(d.life, 1) + ' years', 'at birth', 'life', 'MHLW · ' + year) +
      statCard('Median age', D.fmt(d.medianAge, 1) + ' years', deltaText(year, 'medianAge', 'years', 1), 'medianAge', 'UN World Population Prospects · ' + year, { neutral: true }) +
      statCard('Unemployment', D.fmt(d.unemp, 1) + '%', deltaText(year, 'unemp', 'pts', 1), 'unemp', 'Statistics Bureau of Japan · ' + year, { goodWhenDown: true }) +
      statCard('HDI', D.fmt(D.HEALTH_EDU.hdi, 3), 'UNDP Human Development Index, ' + D.HEALTH_EDU.hdiYear, null, 'UNDP · ' + D.HEALTH_EDU.hdiYear) +
      '</section>' +
      '<div class="grid-2">' +
      '<section class="card chart-card"><h2>Population, 2019–' + year + '</h2>' +
      '<p class="muted small">Total population in millions. Japan\u2019s population has fallen every year since its 2008 peak of about 128 million.</p>' +
      '<canvas id="pop-line" role="img" aria-label="Line chart of Japan\u2019s population, 2019 to ' + year + '"></canvas>' +
      '<p class="small">In ' + year + ', about ' + D.fmt(D.AGE[year].senior, 1) + '% of people were aged 65 and over — one of the highest shares in the world.</p></section>' +
      '<section class="card chart-card"><h2>GDP, 2019–' + year + '</h2>' +
      '<p class="muted small">Nominal GDP in ' + (D.prefs.currency === 'yen' ? 'trillion yen' : 'trillion US dollars') + '. Switch the currency on the Economy page. The US$ figure moves with the yen as well as with growth.</p>' +
      '<canvas id="gdp-bars" role="img" aria-label="Bar chart of Japan\u2019s GDP, 2019 to ' + year + '"></canvas>' +
      '<p class="small">Japan is the world\u2019s fourth-largest economy. GDP per person in ' + year + ' was about $' + D.fmt(d.gdpPc) + '.</p></section>' +
      '</div>' +
      '<section class="card"><h2>Key facts — ' + year + '</h2>' +
      '<div class="fact-grid">' +
      '<div><p class="fact-label">Capital</p><p class="fact-value">Tokyo</p></div>' +
      '<div><p class="fact-label">Currency</p><p class="fact-value">Yen (¥)</p></div>' +
      '<div><p class="fact-label">Fertility rate</p><p class="fact-value">' + D.fmt(d.fertility, 2) + ' children per woman</p></div>' +
      '<div><p class="fact-label">Health spending</p><p class="fact-value">' + D.fmt(d.healthPct, 1) + '% of GDP</p></div>' +
      '<div><p class="fact-label">Exports</p><p class="fact-value">$' + D.fmt(d.exports) + 'B</p></div>' +
      '<div><p class="fact-label">Imports</p><p class="fact-value">$' + D.fmt(d.imports) + 'B</p></div>' +
      '</div>' +
      '<p class="muted small">Exports minus imports in ' + year + ' was a ' + (d.exports - d.imports >= 0 ? 'surplus' : 'deficit') + ' of about $' + D.fmt(Math.abs(d.exports - d.imports)) + 'B.</p>' +
      '</section>' +
      '<section class="card"><h2>Find an indicator</h2>' +
      '<p class="muted small">Every indicator on this site in one list — type a word like \u201cpopulation\u201d, \u201cGDP\u201d or \u201clife expectancy\u201d to filter it, then tap a row to jump to its page.</p>' +
      '<div class="field"><label for="ind-q">Search indicators</label>' +
      '<input id="ind-q" type="search" placeholder="e.g. GDP"></div>' +
      '<ul class="plain-list indicator-list" id="ind-list"></ul>' +
      '<p id="ind-count" class="small" aria-live="polite"></p></section>' +
      insightsBox('Japan\u2019s population fell every year from 2019 to 2024, from 126.6 million to 123.8 million — about 2.8 million fewer people. In yen the economy grew to a record \u00a5609 trillion in 2024, but in US dollars GDP fell to $4.2 trillion, because the yen weakened sharply after 2021. Almost three in ten people (' + D.fmt(D.AGE[year].senior, 1) + '%) are 65 or older, and the median age is ' + D.fmt(d.medianAge, 1) + ' — the oldest large population on earth.') +
      sourcesNote();

    C.drawLine(document.getElementById('pop-line'), popPoints, '', D.YEARS.indexOf(year), '#1e4e79');
    C.drawBars(document.getElementById('gdp-bars'), gdpBars, D.prefs.currency === 'yen' ? '¥' : '$');
    drawSparklines(main);

    function indicatorRows(q) {
      var query = (q || '').trim().toLowerCase();
      return D.INDICATORS.filter(function (ind) {
        return !query || ind.name.toLowerCase().indexOf(query) !== -1;
      });
    }
    function refreshIndicators() {
      var q = document.getElementById('ind-q').value;
      var rows = indicatorRows(q);
      document.getElementById('ind-list').innerHTML = rows.map(function (ind) {
        return '<li><a href="' + ind.page + '"><span>' + ind.name + '</span><span class="amt">' + ind.value(year) + ' · ' + year + '</span></a></li>';
      }).join('') || '<li><span>No indicators match \u201c' + D.esc(q) + '\u201d.</span><span></span></li>';
      document.getElementById('ind-count').textContent = rows.length + ' of ' + D.INDICATORS.length + ' indicators';
    }
    refreshIndicators();
    document.getElementById('ind-q').addEventListener('input', refreshIndicators);
  }

  /* ---------------- Population & Demographics ---------------- */
  function prefectureRows() {
    var q = tableState.q.trim().toLowerCase();
    var rows = D.PREFECTURES.filter(function (p) {
      if (tableState.region !== 'all' && p.region !== tableState.region) return false;
      if (q && p.name.toLowerCase().indexOf(q) === -1) return false;
      return true;
    }).map(function (p) {
      return { name: p.name, region: p.region, pop: p.pop, area: p.area, density: D.density(p), share: p.pop / D.NATIONAL_POP_2024 * 100 };
    });
    var key = tableState.sortKey, dir = tableState.sortDir;
    rows.sort(function (a, b) {
      var va = a[key], vb = b[key];
      if (typeof va === 'string') return va.localeCompare(vb) * dir;
      return (va - vb) * dir;
    });
    return rows;
  }

  function sortArrow(key) {
    if (tableState.sortKey !== key) return '';
    return tableState.sortDir === 1 ? ' ▲' : ' ▼';
  }

  /* Head-to-head comparison of the ticked prefectures. Two bar charts
   * (population, density) plus a table; ★ marks the largest value on each
   * row where larger is the point (population, share, density). */
  var CMP_COLORS = ['#1e4e79', '#b42318', '#2e7d4f'];

  function renderCompare() {
    var panel = document.getElementById('compare-panel');
    if (!panel) return;
    if (compareSet.length < 2) {
      panel.innerHTML = '<h2>Compare prefectures</h2>' +
        '<p class="muted small">Tick up to three prefectures in the table above to compare them side by side — population, density and share of Japan. ★ marks the largest value in each row.</p>';
      return;
    }
    var sel = compareSet.map(function (name) {
      return D.PREFECTURES.filter(function (p) { return p.name === name; })[0];
    }).filter(Boolean);
    var popBars = sel.map(function (p, i) {
      return { label: p.name, value: p.pop, color: CMP_COLORS[i % CMP_COLORS.length] };
    });
    var densityBars = sel.map(function (p, i) {
      return { label: p.name, value: D.density(p), color: CMP_COLORS[i % CMP_COLORS.length] };
    });
    var rows = [
      { label: 'Population (millions)', get: function (p) { return p.pop; }, fmt: function (v) { return D.fmt(v, 2); }, star: true },
      { label: 'Share of Japan', get: function (p) { return p.pop / D.NATIONAL_POP_2024 * 100; }, fmt: function (v) { return D.fmt(v, 1) + '%'; }, star: true },
      { label: 'Area (km²)', get: function (p) { return p.area; }, fmt: function (v) { return D.fmt(v); }, star: false },
      { label: 'Density (people per km²)', get: function (p) { return D.density(p); }, fmt: function (v) { return D.fmt(v); }, star: true }
    ];
    var head = '<tr><th></th>' + sel.map(function (p) { return '<th class="num">' + p.name + '</th>'; }).join('') + '</tr>';
    var body = rows.map(function (row) {
      var vals = sel.map(function (p) { return row.get(p); });
      var max = Math.max.apply(null, vals);
      var cells = vals.map(function (v) {
        var best = row.star && v === max;
        return '<td class="num' + (best ? ' best' : '') + '">' + row.fmt(v) + (best ? ' ★' : '') + '</td>';
      }).join('');
      return '<tr><td>' + row.label + '</td>' + cells + '</tr>';
    }).join('');
    panel.innerHTML = '<h2>Compare: ' + sel.map(function (p) { return p.name; }).join(' vs ') + '</h2>' +
      '<div class="compare-grid">' +
      '<section class="card chart-card"><h3>Population, 2024 (millions)</h3><canvas id="cmp-pop" role="img" aria-label="Bar chart comparing the population of the selected prefectures"></canvas></section>' +
      '<section class="card chart-card"><h3>Density (people per km²)</h3><canvas id="cmp-density" role="img" aria-label="Bar chart comparing the density of the selected prefectures"></canvas></section>' +
      '</div>' +
      '<div class="table-wrap"><table class="compare-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<p class="muted small">2024 estimates, Statistics Bureau of Japan. ★ marks the largest value in its row.</p>';
    C.drawBars(document.getElementById('cmp-pop'), popBars, '');
    C.drawBars(document.getElementById('cmp-density'), densityBars, '');
  }

  function renderPopulation(main, year) {
    var age = D.AGE[year];
    var slices = [
      { label: 'Aged 0–14', value: age.young, color: '#2e7d4f' },
      { label: 'Aged 15–64', value: age.working, color: '#1e4e79' },
      { label: 'Aged 65+', value: age.senior, color: '#b42318' }
    ];
    var popPoints = D.YEARS.map(function (y) { return { label: String(y), value: D.yearData(y).pop }; });
    var rows = prefectureRows();
    main.innerHTML =
      '<div class="page-head"><h1>Population &amp; demographics</h1>' +
      '<p>Japan is shrinking and ageing: the population falls by roughly half a million people a year, and almost three in ten are 65 or older. Figures for ' + year + '.</p>' +
      yearCapsules(year) + '</div>' +
      metricStrip([
        { label: 'Population · selected year', value: D.fmt(D.yearData(year).pop, 1) + 'M', note: '1 October estimate · Statistics Bureau', ind: 'Population' },
        { label: 'Annual change', value: (D.delta(year, 'pop') === null ? '—' : (D.delta(year, 'pop') > 0 ? '+' : '−') + D.fmt(Math.abs(D.delta(year, 'pop')), 1) + 'M'), note: 'Difference from the previous year' },
        { label: '65+ share', value: D.fmt(age.senior, 1) + '%', note: 'Age-structure snapshot · ' + year, ind: 'Aged 65+ share' },
        { label: 'Tokyo share', value: D.fmt(14.18 / D.NATIONAL_POP_2024 * 100, 1) + '%', note: '2024 · Statistics Bureau estimate' }
      ]) +
      '<div class="grid-2">' +
      '<section class="card"><h2>Age structure, ' + year + '</h2>' +
      '<div class="donut-wrap"><canvas id="age-donut" role="img" aria-label="Donut chart of Japan\u2019s age structure in ' + year + '"></canvas>' +
      '<ul class="legend">' +
      slices.map(function (s) {
        return '<li><span><span class="cat-dot" style="background:' + s.color + '"></span>' + s.label + '</span><span class="amt">' + D.fmt(s.value, 1) + '%</span></li>';
      }).join('') +
      '</ul></div>' +
      '<p class="small">Children (0–14) were ' + D.fmt(age.young, 1) + '% of the population in ' + year + '; the working-age share (15–64) was ' + D.fmt(age.working, 1) + '%. The 65+ share has risen every year since the 1970s.</p></section>' +
      '<section class="card chart-card"><h2>Population trend</h2>' +
      '<p class="muted small">Total population, millions, 2019–' + year + '. The red dot marks the year you picked.</p>' +
      '<canvas id="pop-line" role="img" aria-label="Line chart of Japan\u2019s population, 2019 to ' + year + '"></canvas>' +
      '<p class="small">Peak population was about 128.1 million in 2008. By ' + year + ' it was ' + D.fmt(D.yearData(year).pop, 1) + ' million.</p></section>' +
      '</div>' +
      '<section class="card"><h2>Largest prefectures</h2>' +
      '<p class="muted small">2024 estimates, Statistics Bureau of Japan. Search by name, filter by region, or click a column heading to sort. Tick up to three prefectures to compare them below. Share is each prefecture\u2019s population as a share of Japan\u2019s ' + D.fmt(D.NATIONAL_POP_2024, 1) + ' million people.</p>' +
      '<div class="filters">' +
      '<div class="field grow"><label for="pref-q">Search prefectures</label>' +
      '<input id="pref-q" type="search" placeholder="e.g. Osaka" value="' + D.esc(tableState.q) + '"></div>' +
      '<div class="field"><label for="pref-region">Region</label><select id="pref-region">' +
      '<option value="all"' + (tableState.region === 'all' ? ' selected' : '') + '>All regions</option>' +
      D.REGIONS.map(function (r) {
        return '<option value="' + r + '"' + (tableState.region === r ? ' selected' : '') + '>' + r + '</option>';
      }).join('') +
      '</select></div>' +
      '</div>' +
      '<p id="pref-count" class="small" aria-live="polite">' + rows.length + ' prefectures</p>' +
      '<div class="table-wrap"><table><thead><tr>' +
      '<th aria-label="Compare"></th>' +
      '<th><button class="th-btn" data-sort="name">Prefecture' + sortArrow('name') + '</button></th>' +
      '<th><button class="th-btn" data-sort="region">Region' + sortArrow('region') + '</button></th>' +
      '<th class="num"><button class="th-btn" data-sort="pop">Population (M)' + sortArrow('pop') + '</button></th>' +
      '<th class="num"><button class="th-btn" data-sort="share">Share of Japan' + sortArrow('share') + '</button></th>' +
      '<th class="num"><button class="th-btn" data-sort="area">Area (km²)' + sortArrow('area') + '</button></th>' +
      '<th class="num"><button class="th-btn" data-sort="density">Density (/km²)' + sortArrow('density') + '</button></th>' +
      '</tr></thead><tbody id="pref-body">' +
      rows.map(prefRowHtml).join('') +
      '</tbody></table></div>' +
      '<p class="muted small">Tokyo is the largest prefecture and also the densest, at about ' + D.fmt(D.density(D.PREFECTURES[0])) + ' people per km². Hokkaido is the largest by area and the least dense of the twelve, at about ' + D.fmt(D.density(D.PREFECTURES[7])) + ' per km².</p>' +
      '</section>' +
      '<section class="card" id="compare-panel" aria-live="polite"></section>' +
      insightsBox('The 65+ share rose from 28.4% in 2019 to ' + D.fmt(age.senior, 1) + '% in ' + year + ', while children (0–14) fell to ' + D.fmt(age.young, 1) + '%. Tokyo alone holds 14.18 million people — about 11% of everyone in Japan — at roughly 6,460 people per km². Hokkaido is the biggest prefecture by area but the least dense of the twelve, at about 61 people per km². The population has now fallen every year since its 2008 peak of about 128 million.') +
      sourcesNote();

    C.drawDonut(document.getElementById('age-donut'), slices, D.fmt(age.senior, 1) + '%', 'aged 65+');
    C.drawLine(document.getElementById('pop-line'), popPoints, '', D.YEARS.indexOf(year), '#1e4e79');
    renderCompare();

    var qInput = document.getElementById('pref-q');
    qInput.addEventListener('input', function () {
      tableState.q = qInput.value;
      refreshTable();
    });
    document.getElementById('pref-region').addEventListener('change', function (e) {
      tableState.region = e.target.value;
      D.prefs.region = tableState.region;
      D.savePrefs();
      refreshTable();
    });
    main.querySelectorAll('[data-sort]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.dataset.sort;
        if (tableState.sortKey === key) tableState.sortDir *= -1;
        else { tableState.sortKey = key; tableState.sortDir = key === 'name' || key === 'region' ? 1 : -1; }
        D.prefs.sortKey = tableState.sortKey;
        D.prefs.sortDir = tableState.sortDir;
        D.savePrefs();
        renderPopulation(main, year);
      });
    });

    /* Compare checkboxes: ticking re-renders the panel; a fourth tick is
     * refused (the remaining boxes are disabled once three are ticked). */
    document.getElementById('pref-body').addEventListener('change', function (e) {
      var cb = e.target && e.target.closest ? e.target.closest('.cmp-check') : null;
      if (!cb) return;
      var name = cb.dataset.name;
      var i = compareSet.indexOf(name);
      if (cb.checked) {
        if (i === -1) {
          if (compareSet.length >= 3) { cb.checked = false; return; }
          compareSet.push(name);
        }
      } else if (i !== -1) {
        compareSet.splice(i, 1);
      }
      refreshTable();
      renderCompare();
    });

    function refreshTable() {
      var rows = prefectureRows();
      document.getElementById('pref-body').innerHTML = rows.map(prefRowHtml).join('');
      document.getElementById('pref-count').textContent = rows.length + ' prefectures';
    }
  }

  /* ---------------- Economy ---------------- */
  function renderEconomy(main, year) {
    var d = D.yearData(year);
    var gdpBars = D.YEARS.map(function (y) {
      var yd = D.yearData(y);
      return {
        label: String(y),
        value: D.prefs.currency === 'yen' ? yd.gdpYen : yd.gdpUsd,
        color: y === year ? '#b42318' : '#1e4e79'
      };
    });
    var tradeGroups = D.YEARS.map(function (y) {
      var yd = D.yearData(y);
      return { label: String(y), a: yd.exports, b: yd.imports };
    });
    var growthBars = D.gdpGrowth();
    var unempCombo = D.YEARS.slice(1).map(function (y) { return { label: String(y), value: D.yearData(y).unemp }; });
    var cpiPoints = D.YEARS.map(function (y) { return { label: String(y), value: D.yearData(y).cpi }; });
    var balance = d.exports - d.imports;
    main.innerHTML =
      '<div class="page-head"><h1>Economy</h1>' +
      '<p>Japan\u2019s economy in ' + year + ': a nominal GDP of ' + gdpValue(year) + ', built on cars, machinery and electronics, with unemployment among the lowest in the developed world.</p>' +
      yearCapsules(year) + '</div>' +
      metricStrip([
        { label: 'Nominal GDP · selected year', value: gdpValue(year), note: 'World Bank · current prices', ind: 'GDP (nominal)' },
        { label: 'Exports · goods', value: '$' + D.fmt(d.exports) + 'B', note: 'Ministry of Finance · calendar year', ind: 'Exports' },
        { label: 'Imports · goods', value: '$' + D.fmt(d.imports) + 'B', note: 'Ministry of Finance · calendar year', ind: 'Imports' },
        { label: 'CPI inflation', value: D.fmt(d.cpi, 1) + '%', note: 'Annual average · Statistics Bureau', ind: 'Inflation (CPI)' }
      ]) +
      '<div class="card"><div class="toggle-row"><span class="toggle-label">GDP in</span>' +
      '<div class="seg" role="group" aria-label="GDP currency">' +
      '<button type="button" id="cur-usd" aria-pressed="' + (D.prefs.currency === 'usd') + '">US$</button>' +
      '<button type="button" id="cur-yen" aria-pressed="' + (D.prefs.currency === 'yen') + '">¥</button>' +
      '</div><span class="muted small">Switching changes every GDP figure on this page.</span></div></div>' +
      '<div class="grid-2">' +
      '<section class="card chart-card"><h2>GDP trend</h2>' +
      '<p class="muted small">Nominal GDP in ' + (D.prefs.currency === 'yen' ? 'trillion yen' : 'trillion US dollars') + ', 2019–' + year + '. The US$ series falls after 2021 mostly because the yen weakened, not because Japan shrank in yen terms.</p>' +
      '<canvas id="gdp-bars" role="img" aria-label="Bar chart of Japan\u2019s GDP, 2019 to ' + year + '"></canvas>' +
      '<p class="small">GDP per person in ' + year + ' was about $' + D.fmt(d.gdpPc) + '.</p></section>' +
      '<section class="card chart-card"><h2>Trade: exports vs imports</h2>' +
      '<p class="muted small">Goods trade in billion US dollars, 2019–' + year + '. Energy imports pushed the balance into deficit in 2022.</p>' +
      '<canvas id="trade-bars" role="img" aria-label="Grouped bar chart of Japan\u2019s exports and imports, 2019 to ' + year + '"></canvas>' +
      '<p class="small">In ' + year + ', exports were $' + D.fmt(d.exports) + 'B and imports $' + D.fmt(d.imports) + 'B — a ' + (balance >= 0 ? 'surplus' : 'deficit') + ' of about $' + D.fmt(Math.abs(balance)) + 'B.</p></section>' +
      '</div>' +
      '<div class="grid-2">' +
      '<section class="card"><h2>What Japan makes</h2>' +
      '<div class="donut-wrap"><canvas id="industry-donut" role="img" aria-label="Donut chart of Japan\u2019s economy by sector"></canvas>' +
      '<ul class="legend">' +
      D.INDUSTRY.map(function (s) {
        return '<li><span><span class="cat-dot" style="background:' + s.color + '"></span>' + s.label + '</span><span class="amt">about ' + s.value + '%</span></li>';
      }).join('') +
      '</ul></div>' +
      '<p class="small">Share of GDP, 2023, World Bank. Services dominate, as in every large developed economy; farming is about 0.9%.</p></section>' +
      '<section class="card chart-card"><h2>Growth &amp; jobs</h2>' +
      '<p class="muted small">Nominal GDP growth in yen, % per year (bars), against the unemployment rate, % (red line), 2020–' + year + '. The 2020 bar is red: the economy shrank 3.6% in the pandemic year, while unemployment rose to 2.8%.</p>' +
      '<canvas id="combo-chart" role="img" aria-label="Combo chart of Japan\u2019s GDP growth and unemployment rate, 2020 to ' + year + '"></canvas>' +
      '<p class="small">' + (year === 2019
        ? 'In 2019 unemployment was ' + D.fmt(d.unemp, 1) + '% — low by the standards of any large economy. Growth figures start in 2020, the first year with a previous year to compare against.'
        : 'In ' + year + ' GDP grew ' + D.fmt(growthBars[D.YEARS.indexOf(year) - 1].value, 1) + '% in yen and unemployment was ' + D.fmt(d.unemp, 1) + '% — low by the standards of any large economy.') + '</p></section>' +
      '</div>' +
      '<section class="card chart-card"><h2>Prices: consumer inflation</h2>' +
      '<p class="muted small">Consumer prices, % change on a year earlier, 2019–' + year + '. Inflation was near zero in 2020–2021, then rose to 3.3% in 2023 as energy and food prices climbed.</p>' +
      '<canvas id="cpi-line" role="img" aria-label="Line chart of Japan\u2019s consumer price inflation, 2019 to ' + year + '"></canvas>' +
      '<p class="small">In ' + year + ', consumer prices rose ' + D.fmt(d.cpi, 1) + '% on a year earlier.</p></section>' +
      '<section class="card"><h2>Top export categories</h2>' +
      '<p class="muted small">Approximate share of goods exports, 2023, Ministry of Finance / JETRO.</p>' +
      '<ul class="plain-list">' +
      D.EXPORTS.map(function (e) {
        return '<li><span>' + e.name + '</span><span class="amt">about ' + e.share + '%</span></li>';
      }).join('') +
      '</ul>' +
      '<p class="small">Japan\u2019s biggest export markets are the United States and China; its biggest import suppliers are China, the United States and Australia.</p>' +
      '</section>' +
      insightsBox('In yen, GDP grew in every year shown except 2020, when it fell 3.6% in the pandemic; the fastest growth was 5.7% in 2023. The US$ figure tells a different story — it fell after 2021 because the yen weakened, not because Japan shrank. Trade swung to a $156B deficit in 2022 as energy import costs surged, then narrowed to a $26B deficit in 2024. Unemployment never rose above 2.8% in any year shown. Consumer prices were almost flat in 2020–2021, then inflation reached 3.3% in 2023 before easing to 2.7% in 2024.') +
      sourcesNote();

    C.drawBars(document.getElementById('gdp-bars'), gdpBars, D.prefs.currency === 'yen' ? '¥' : '$');
    C.drawGroupedBars(document.getElementById('trade-bars'), tradeGroups, '$', 'Exports', 'Imports', '#1e4e79', '#b42318');
    C.drawDonut(document.getElementById('industry-donut'), D.INDUSTRY, '69.8%', 'SERVICES');
    C.drawCombo(document.getElementById('combo-chart'), growthBars, unempCombo, '%', 'GDP growth (bars)', 'Unemployment (line)');
    C.drawLine(document.getElementById('cpi-line'), cpiPoints, '', D.YEARS.indexOf(year), '#b42318');

    document.getElementById('cur-usd').addEventListener('click', function () {
      if (D.prefs.currency !== 'usd') { D.prefs.currency = 'usd'; D.savePrefs(); window.JapanApp.rerender(); }
    });
    document.getElementById('cur-yen').addEventListener('click', function () {
      if (D.prefs.currency !== 'yen') { D.prefs.currency = 'yen'; D.savePrefs(); window.JapanApp.rerender(); }
    });
  }

  /* ---------------- Health & Education ---------------- */
  function renderHealth(main, year) {
    var d = D.yearData(year);
    var h = D.HEALTH_EDU;
    var sexSeries = [
      { label: 'Women · MHLW', values: D.LIFE_SEX.female, color: '#b42318' },
      { label: 'Men · MHLW', values: D.LIFE_SEX.male, color: '#1e4e79' },
      { label: 'Both sexes · World Bank', values: D.YEARS.map(function (y) { return D.yearData(y).life; }), color: '#b45309' }
    ];
    var healthPoints = D.YEARS.map(function (y) { return { label: String(y), value: D.yearData(y).healthPct }; });
    main.innerHTML =
      '<div class="page-head"><h1>Health &amp; education</h1>' +
      '<p>Japan lives longer than any other large country — about ' + D.fmt(d.life, 1) + ' years at birth — and nearly everyone finishes school. Figures for ' + year + ' unless noted.</p>' +
      yearCapsules(year) + '</div>' +
      metricStrip([
        { label: 'Life expectancy · selected year', value: D.fmt(d.life, 1) + ' yrs', note: 'Both sexes · MHLW / World Bank', ind: 'Life expectancy' },
        { label: 'Healthcare spending', value: D.fmt(d.healthPct, 1) + '%', note: 'Of GDP · ' + year + ' / OECD', ind: 'Health spending' },
        { label: 'Infant mortality', value: D.fmt(h.infantMortality, 1) + ' / 1,000', note: 'Per 1,000 live births · ' + year, ind: 'Infant mortality' },
        { label: 'Human development', value: D.fmt(h.hdi, 3), note: 'HDI · ' + h.hdiYear + ' UNDP observation', ind: 'HDI' }
      ]) +
      '<section class="summary" aria-label="Health and education indicators">' +
      statCard('Life expectancy', D.fmt(d.life, 1) + ' yrs', 'men ' + D.fmt(h.lifeMale, 1) + ' · women ' + D.fmt(h.lifeFemale, 1) + ' (' + h.lifeYear + ')', 'life', 'MHLW · ' + year) +
      statCard('Health spending', D.fmt(d.healthPct, 1) + '% of GDP', deltaText(year, 'healthPct', 'pts', 1), 'healthPct', 'OECD · ' + year) +
      statCard('Literacy', D.fmt(h.literacy) + '%', 'adult literacy', null, 'UNESCO') +
      statCard('Schooling', D.fmt(h.meanSchooling, 1) + ' yrs', 'mean years, adults', null, 'UNDP', null, 'Mean schooling') +
      statCard('Expected schooling', D.fmt(h.expectedSchooling, 1) + ' yrs', 'for a child starting school', null, 'UNDP') +
      statCard('Infant mortality', D.fmt(h.infantMortality, 1) + ' / 1,000', 'per 1,000 live births', null, 'MHLW') +
      '</section>' +
      '<div class="grid-2">' +
      '<section class="card chart-card"><h2>Life expectancy by sex</h2>' +
      '<p class="muted small">Years at birth, 2019–2024. Women live about six years longer than men in every year shown; the total sits between the two.</p>' +
      '<canvas id="life-line" role="img" aria-label="Line chart of Japan\u2019s life expectancy for women, men and both sexes, 2019 to 2024"></canvas>' +
      '<p class="small">Women live about six years longer than men: ' + D.fmt(h.lifeFemale, 1) + ' years against ' + D.fmt(h.lifeMale, 1) + ' in ' + h.lifeYear + '.</p></section>' +
      '<section class="card chart-card"><h2>Health spending</h2>' +
      '<p class="muted small">Health spending as a share of GDP, %, 2019–' + year + '. Japan spends about a tenth of its economy on health, close to the OECD average.</p>' +
      '<canvas id="health-line" role="img" aria-label="Line chart of Japan\u2019s health spending share of GDP, 2019 to ' + year + '"></canvas>' +
      '<p class="small">In ' + year + ' the share was ' + D.fmt(d.healthPct, 1) + '% of GDP.</p></section>' +
      '</div>' +
      '<section class="card"><h2>Care and classrooms</h2>' +
      '<div class="fact-grid">' +
      '<div><p class="fact-label">Doctors</p><p class="fact-value">' + D.fmt(h.doctorsPer1000, 1) + ' per 1,000 people</p></div>' +
      '<div><p class="fact-label">Hospital beds</p><p class="fact-value">' + D.fmt(h.bedsPer1000, 1) + ' per 1,000 people</p></div>' +
      '<div><p class="fact-label">Compulsory schooling</p><p class="fact-value">9 years (ages 6–15)</p></div>' +
      '<div><p class="fact-label">University enrolment</p><p class="fact-value">about 6 in 10 school leavers</p></div>' +
      '</div>' +
      '<p class="muted small">Japan has more hospital beds per person than any other OECD country (' + D.fmt(h.bedsPer1000, 1) + ' per 1,000), and one of the world\u2019s lowest infant mortality rates (' + D.fmt(h.infantMortality, 1) + ' per 1,000 live births).</p>' +
      '</section>' +
      insightsBox('Life expectancy slipped from 84.6 years in 2019 to about 84.0 during the pandemic years and has held there since; women still live about six years longer than men. Health spending is about 11% of GDP, close to the OECD average. Japan has more hospital beds per person than any other OECD country and one of the world\u2019s lowest infant mortality rates — ' + D.fmt(h.infantMortality, 1) + ' per 1,000 live births.') +
      sourcesNote();

    C.drawMultiLine(document.getElementById('life-line'), D.YEARS.map(String), sexSeries, '', D.YEARS.indexOf(year));
    C.drawLine(document.getElementById('health-line'), healthPoints, '', D.YEARS.indexOf(year), '#b42318');
    drawSparklines(main);
  }

  window.JapanViews = {
    renderOverview: renderOverview,
    renderPopulation: renderPopulation,
    renderEconomy: renderEconomy,
    renderHealth: renderHealth
  };
})();
