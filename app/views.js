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

  /* Year-on-year chip: arrow + percent vs the previous year. tone is
   * 'good' (green) / 'bad' (red) / 'neutral'; goodWhenDown inverts the
   * judgement (e.g. unemployment falling is good). */
  function yoyChip(year, key, opts) {
    opts = opts || {};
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
   * sparkline/YoY, or null for single-value indicators. */
  function statCard(label, value, sub, sparkKey, source, yoyOpts) {
    var spark = '';
    if (sparkKey) {
      spark = '<canvas class="spark" data-values="' + D.series(sparkKey).join(',') + '" data-color="#1e4e79" aria-hidden="true"></canvas>';
    }
    var src = source ? '<p class="src">Source: ' + source + '</p>' : '';
    var chip = sparkKey ? yoyChip(D.prefs.year, sparkKey, yoyOpts) : '';
    var subHtml = (chip ? chip + ' · ' : '') + sub;
    return '<div class="stat"><p class="label">' + label + '</p>' +
      '<p class="value">' + value + '</p>' + spark +
      '<p class="sub">' + subHtml + '</p>' + src + '</div>';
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
      '<p class="muted small">Methods: figures are rounded published values; the latest year available varies by indicator (2023–2024). Life expectancy for 2024 carries the 2023 figure. GDP in US$ is nominal and moves with the exchange rate as well as with growth.</p></section>';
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
    main.innerHTML =
      '<div class="page-head"><h1>Japan at a glance</h1>' +
      '<p>National statistics for Japan in ' + year + ' — population, the economy, health and schooling, from the country\u2019s published figures. Pick another year and every number on the page changes.</p>' +
      yearCapsules(year) + '</div>' +
      '<section class="summary" aria-label="Key indicators">' +
      statCard('Population', D.fmt(d.pop, 1) + 'M', deltaText(year, 'pop', 'million', 1), 'pop', 'Statistics Bureau of Japan · ' + year) +
      statCard('GDP (nominal)', gdpValue(year), deltaText(year, D.prefs.currency === 'yen' ? 'gdpYen' : 'gdpUsd', gdpUnit(), 1), D.prefs.currency === 'yen' ? 'gdpYen' : 'gdpUsd', 'World Bank / Cabinet Office · ' + year) +
      statCard('GDP per capita', '$' + D.fmt(d.gdpPc), deltaText(year, 'gdpPc', '$', 0), 'gdpPc', 'World Bank · ' + year) +
      statCard('Life expectancy', D.fmt(d.life, 1) + ' years', 'at birth' + (year === 2024 ? ' (2023, latest)' : ''), 'life', 'MHLW · ' + (year === 2024 ? 2023 : year)) +
      statCard('Median age', D.fmt(d.medianAge, 1) + ' years', deltaText(year, 'medianAge', 'years', 1), 'medianAge', 'UN World Population Prospects · ' + year, { neutral: true }) +
      statCard('Unemployment', D.fmt(d.unemp, 1) + '%', deltaText(year, 'unemp', 'pts', 1), 'unemp', 'Statistics Bureau of Japan · ' + year, { goodWhenDown: true }) +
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
      insightsBox('Japan\u2019s population fell every year from 2019 to 2024, from 126.2 million to 124.1 million — about 2.1 million fewer people. In yen the economy grew to a record \u00a5609 trillion in ' + year + ', but in US dollars GDP fell to $4.0 trillion, because the yen weakened sharply after 2021. Almost three in ten people (' + D.fmt(D.AGE[year].senior, 1) + '%) are 65 or older, and the median age is ' + D.fmt(d.medianAge, 1) + ' — the oldest large population on earth.') +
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
      '<p class="muted small">2024 estimates, Statistics Bureau of Japan. Search by name, filter by region, or click a column heading to sort. Share is each prefecture\u2019s population as a share of Japan\u2019s ' + D.fmt(D.NATIONAL_POP_2024, 1) + ' million people.</p>' +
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
      '<th><button class="th-btn" data-sort="name">Prefecture' + sortArrow('name') + '</button></th>' +
      '<th><button class="th-btn" data-sort="region">Region' + sortArrow('region') + '</button></th>' +
      '<th class="num"><button class="th-btn" data-sort="pop">Population (M)' + sortArrow('pop') + '</button></th>' +
      '<th class="num"><button class="th-btn" data-sort="share">Share of Japan' + sortArrow('share') + '</button></th>' +
      '<th class="num"><button class="th-btn" data-sort="area">Area (km²)' + sortArrow('area') + '</button></th>' +
      '<th class="num"><button class="th-btn" data-sort="density">Density (/km²)' + sortArrow('density') + '</button></th>' +
      '</tr></thead><tbody id="pref-body">' +
      rows.map(function (r) {
        return '<tr><td>' + r.name + '</td><td>' + r.region + '</td><td class="num">' + D.fmt(r.pop, 2) + '</td><td class="num">' + D.fmt(r.share, 1) + '%</td><td class="num">' + D.fmt(r.area) + '</td><td class="num">' + D.fmt(r.density) + '</td></tr>';
      }).join('') +
      '</tbody></table></div>' +
      '<p class="muted small">Tokyo is the largest prefecture and also the densest, at about ' + D.fmt(D.density(D.PREFECTURES[0])) + ' people per km². Hokkaido is the largest by area and the least dense of the twelve, at about ' + D.fmt(D.density(D.PREFECTURES[7])) + ' per km².</p>' +
      '</section>' +
      insightsBox('The 65+ share rose from 28.4% in 2019 to ' + D.fmt(age.senior, 1) + '% in ' + year + ', while children (0–14) fell to ' + D.fmt(age.young, 1) + '%. Tokyo alone holds 14.18 million people — about 11% of everyone in Japan — at roughly 6,460 people per km². Hokkaido is the biggest prefecture by area but the least dense of the twelve, at about 61 people per km². The population has now fallen every year since its 2008 peak of about 128 million.') +
      sourcesNote();

    C.drawDonut(document.getElementById('age-donut'), slices, D.fmt(age.senior, 1) + '%', 'aged 65+');
    C.drawLine(document.getElementById('pop-line'), popPoints, '', D.YEARS.indexOf(year), '#1e4e79');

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

    function refreshTable() {
      var rows = prefectureRows();
      document.getElementById('pref-body').innerHTML = rows.map(function (r) {
        return '<tr><td>' + r.name + '</td><td>' + r.region + '</td><td class="num">' + D.fmt(r.pop, 2) + '</td><td class="num">' + D.fmt(r.share, 1) + '%</td><td class="num">' + D.fmt(r.area) + '</td><td class="num">' + D.fmt(r.density) + '</td></tr>';
      }).join('');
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
    var balance = d.exports - d.imports;
    main.innerHTML =
      '<div class="page-head"><h1>Economy</h1>' +
      '<p>Japan\u2019s economy in ' + year + ': a nominal GDP of ' + gdpValue(year) + ', built on cars, machinery and electronics, with unemployment among the lowest in the developed world.</p>' +
      yearCapsules(year) + '</div>' +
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
      '<p class="small">Share of GDP, 2023, World Bank. Services dominate, as in every large developed economy; farming is about 1%.</p></section>' +
      '<section class="card chart-card"><h2>Growth &amp; jobs</h2>' +
      '<p class="muted small">Nominal GDP growth in yen, % per year (bars), against the unemployment rate, % (red line), 2020–' + year + '. The 2020 bar is red: the economy shrank 3.6% in the pandemic year, while unemployment rose to 2.8%.</p>' +
      '<canvas id="combo-chart" role="img" aria-label="Combo chart of Japan\u2019s GDP growth and unemployment rate, 2020 to ' + year + '"></canvas>' +
      '<p class="small">' + (year === 2019
        ? 'In 2019 unemployment was ' + D.fmt(d.unemp, 1) + '% — low by the standards of any large economy. Growth figures start in 2020, the first year with a previous year to compare against.'
        : 'In ' + year + ' GDP grew ' + D.fmt(growthBars[D.YEARS.indexOf(year) - 1].value, 1) + '% in yen and unemployment was ' + D.fmt(d.unemp, 1) + '% — low by the standards of any large economy.') + '</p></section>' +
      '</div>' +
      '<section class="card"><h2>Top export categories</h2>' +
      '<p class="muted small">Approximate share of goods exports, 2023, Ministry of Finance / JETRO.</p>' +
      '<ul class="plain-list">' +
      D.EXPORTS.map(function (e) {
        return '<li><span>' + e.name + '</span><span class="amt">about ' + e.share + '%</span></li>';
      }).join('') +
      '</ul>' +
      '<p class="small">Japan\u2019s biggest export markets are the United States and China; its biggest import suppliers are China, the United States and Australia.</p>' +
      '</section>' +
      insightsBox('In yen, GDP grew in every year shown except 2020, when it fell 3.6% in the pandemic; the fastest growth was 5.7% in 2023. The US$ figure tells a different story — it fell after 2021 because the yen weakened, not because Japan shrank. Trade swung to a $156B deficit in 2022 as energy import costs surged, then narrowed to a $26B deficit in ' + year + '. Unemployment never rose above 2.8% in any year shown.') +
      sourcesNote();

    C.drawBars(document.getElementById('gdp-bars'), gdpBars, D.prefs.currency === 'yen' ? '¥' : '$');
    C.drawGroupedBars(document.getElementById('trade-bars'), tradeGroups, '$', 'Exports', 'Imports', '#1e4e79', '#b42318');
    C.drawDonut(document.getElementById('industry-donut'), D.INDUSTRY, '70%', 'services share');
    C.drawCombo(document.getElementById('combo-chart'), growthBars, unempCombo, '%', 'GDP growth (bars)', 'Unemployment (line)');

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
    var lifePoints = D.YEARS.filter(function (y) { return y <= 2023; }).map(function (y) {
      return { label: String(y), value: D.yearData(y).life };
    });
    var healthPoints = D.YEARS.map(function (y) { return { label: String(y), value: D.yearData(y).healthPct }; });
    main.innerHTML =
      '<div class="page-head"><h1>Health &amp; education</h1>' +
      '<p>Japan lives longer than any other large country — about ' + D.fmt(d.life, 1) + ' years at birth — and nearly everyone finishes school. Figures for ' + year + ' unless noted.</p>' +
      yearCapsules(year) + '</div>' +
      '<section class="summary" aria-label="Health and education indicators">' +
      statCard('Life expectancy', D.fmt(d.life, 1) + ' yrs', 'men ' + D.fmt(h.lifeMale, 1) + ' · women ' + D.fmt(h.lifeFemale, 1) + ' (' + h.lifeYear + ')', 'life', 'MHLW · ' + (year === 2024 ? 2023 : year)) +
      statCard('Health spending', D.fmt(d.healthPct, 1) + '% of GDP', deltaText(year, 'healthPct', 'pts', 1), 'healthPct', 'OECD · ' + year) +
      statCard('Literacy', D.fmt(h.literacy) + '%', 'adult literacy', null, 'UNESCO') +
      statCard('Schooling', D.fmt(h.meanSchooling, 1) + ' yrs', 'mean years, adults', null, 'UNDP') +
      statCard('Expected schooling', D.fmt(h.expectedSchooling, 1) + ' yrs', 'for a child starting school', null, 'UNDP') +
      statCard('Infant mortality', D.fmt(h.infantMortality, 1) + ' / 1,000', 'per 1,000 live births', null, 'MHLW') +
      '</section>' +
      '<div class="grid-2">' +
      '<section class="card chart-card"><h2>Life expectancy</h2>' +
      '<p class="muted small">Years at birth, 2019–2023 (latest published). It slipped from 84.6 in 2019 to about 84.0 during the pandemic years and has held there since.</p>' +
      '<canvas id="life-line" role="img" aria-label="Line chart of Japan\u2019s life expectancy, 2019 to 2023"></canvas>' +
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

    C.drawLine(document.getElementById('life-line'), lifePoints, '', lifePoints.length - 1, '#1e4e79');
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
