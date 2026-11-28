/* Japan in Numbers — data layer.
 * Owns the published figures, the user's preferences in localStorage, and
 * the small helpers every page uses. Nothing here touches the network.
 * All figures are rounded published values; the source and year are noted
 * wherever a figure appears. Latest year available varies by indicator.
 */
'use strict';

(function () {
  var STORAGE_KEY = 'japan-in-numbers-prefs-v1';

  var YEARS = [2019, 2020, 2021, 2022, 2023, 2024];

  /* Yearly indicators. Sources: Statistics Bureau of Japan (population,
   * unemployment, CPI), World Bank (GDP, GDP per capita, WDI), MHLW (life
   * expectancy, fertility), OECD (health spending), Ministry of Finance
   * (trade). Population is the 1 October estimate, millions. GDP in US$ is
   * nominal, World Bank WDI, current US$; yen figures are the Cabinet
   * Office's nominal GDP, trillion yen. Life expectancy is the MHLW
   * abridged life table, total at birth. CPI is the annual-average
   * consumer price index, % change on a year earlier (Statistics Bureau
   * of Japan / World Bank). */
  var YEAR_DATA = {
    2019: { pop: 126.6, gdpUsd: 5.246, gdpYen: 557, gdpPc: 41425, life: 84.6, medianAge: 48.4, unemp: 2.4, cpi: 0.5, fertility: 1.36, healthPct: 10.7, exports: 706, imports: 721 },
    2020: { pop: 126.1, gdpUsd: 5.189, gdpYen: 537, gdpPc: 41099, life: 84.6, medianAge: 48.6, unemp: 2.8, cpi: 0.0, fertility: 1.33, healthPct: 11.0, exports: 641, imports: 635 },
    2021: { pop: 125.5, gdpUsd: 5.226, gdpYen: 552, gdpPc: 41581, life: 84.4, medianAge: 48.8, unemp: 2.8, cpi: -0.2, fertility: 1.30, healthPct: 11.2, exports: 756, imports: 769 },
    2022: { pop: 124.9, gdpUsd: 4.448, gdpYen: 560, gdpPc: 35548, life: 84.0, medianAge: 49.0, unemp: 2.6, cpi: 2.5, fertility: 1.26, healthPct: 11.0, exports: 746, imports: 902 },
    2023: { pop: 124.4, gdpUsd: 4.385, gdpYen: 592, gdpPc: 35215, life: 84.0, medianAge: 49.1, unemp: 2.6, cpi: 3.3, fertility: 1.20, healthPct: 10.9, exports: 717, imports: 785 },
    2024: { pop: 123.8, gdpUsd: 4.190, gdpYen: 609, gdpPc: 33797, life: 84.0, medianAge: 49.1, unemp: 2.5, cpi: 2.7, fertility: 1.15, healthPct: 10.9, exports: 711, imports: 737 }
  };

  /* Life expectancy at birth by sex, years. MHLW abridged life tables.
   * Women live about six years longer than men in every year shown. */
  var LIFE_SEX = {
    male: [81.4, 81.6, 81.5, 81.1, 81.1, 81.1],
    female: [87.5, 87.7, 87.6, 87.1, 87.1, 87.1]
  };

  /* Age structure, percent of population. Statistics Bureau of Japan. */
  var AGE = {
    2019: { young: 12.1, working: 59.5, senior: 28.4 },
    2020: { young: 11.9, working: 59.5, senior: 28.6 },
    2021: { young: 11.7, working: 59.3, senior: 29.0 },
    2022: { young: 11.5, working: 59.2, senior: 29.3 },
    2023: { young: 11.4, working: 59.5, senior: 29.1 },
    2024: { young: 11.2, working: 59.5, senior: 29.3 }
  };

  /* Prefectures, 2024 estimate (millions) and area (km2). Statistics Bureau
   * of Japan. Density is computed from these two numbers. */
  var PREFECTURES = [
    { name: 'Tokyo', region: 'Kanto', pop: 14.18, area: 2194 },
    { name: 'Kanagawa', region: 'Kanto', pop: 9.24, area: 2416 },
    { name: 'Osaka', region: 'Kansai', pop: 8.77, area: 1905 },
    { name: 'Aichi', region: 'Chubu', pop: 7.48, area: 5173 },
    { name: 'Saitama', region: 'Kanto', pop: 7.34, area: 3798 },
    { name: 'Chiba', region: 'Kanto', pop: 6.29, area: 5157 },
    { name: 'Hyogo', region: 'Kansai', pop: 5.37, area: 8401 },
    { name: 'Hokkaido', region: 'Hokkaido', pop: 5.09, area: 83424 },
    { name: 'Fukuoka', region: 'Kyushu', pop: 5.10, area: 4986 },
    { name: 'Shizuoka', region: 'Chubu', pop: 3.54, area: 7777 },
    { name: 'Ibaraki', region: 'Kanto', pop: 2.83, area: 6097 },
    { name: 'Hiroshima', region: 'Chugoku', pop: 2.72, area: 8479 }
  ];

  var REGIONS = ['Kanto', 'Kansai', 'Chubu', 'Hokkaido', 'Kyushu', 'Chugoku'];

  /* Share of GDP, 2023. World Bank: services 69.8%, industry 28.6%,
   * agriculture 0.9% (rounded here to one decimal). */
  var INDUSTRY = [
    { label: 'Services', value: 69.8, color: '#1e4e79' },
    { label: 'Industry', value: 28.6, color: '#b42318' },
    { label: 'Agriculture', value: 0.9, color: '#7a6a2f' }
  ];

  /* Major export categories, approximate share of exports, 2023.
   * Ministry of Finance / JETRO. */
  var EXPORTS = [
    { name: 'Machinery and equipment', share: 20 },
    { name: 'Transport equipment (cars, parts)', share: 20 },
    { name: 'Electrical machinery', share: 17 },
    { name: 'Chemicals', share: 12 },
    { name: 'Manufactured goods (steel, metals)', share: 11 },
    { name: 'Food and other goods', share: 20 }
  ];

  /* Health and education, latest published. MHLW, OECD, UNDP, UNESCO.
   * HDI is the UNDP Human Development Index (0–1), 2023. */
  var HEALTH_EDU = {
    lifeMale: 81.1, lifeFemale: 87.1, lifeYear: 2023,
    infantMortality: 1.8, doctorsPer1000: 2.6, bedsPer1000: 12.6,
    literacy: 99, meanSchooling: 12.8, expectedSchooling: 15.2,
    hdi: 0.925, hdiYear: 2023
  };

  var SOURCES = 'Statistics Bureau of Japan · Ministry of Health, Labour and Welfare · Cabinet Office · Ministry of Finance · World Bank · OECD · UNDP';

  /* --- preferences (localStorage, user prefs only) --- */
  var prefs = { year: 2024, currency: 'usd', region: 'all', sortKey: 'pop', sortDir: -1 };
  try {
    var raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var saved = JSON.parse(raw);
      if (saved && YEARS.indexOf(saved.year) !== -1) prefs.year = saved.year;
      if (saved && (saved.currency === 'usd' || saved.currency === 'yen')) prefs.currency = saved.currency;
      if (saved && (saved.region === 'all' || REGIONS.indexOf(saved.region) !== -1)) prefs.region = saved.region;
      if (saved && typeof saved.sortKey === 'string') prefs.sortKey = saved.sortKey;
      if (saved && (saved.sortDir === 1 || saved.sortDir === -1)) prefs.sortDir = saved.sortDir;
    }
  } catch (e) { /* private mode: prefs just do not persist */ }

  function savePrefs() {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
  }

  /* --- helpers --- */
  function fmt(n, digits) {
    return Number(n).toLocaleString('en-US', {
      minimumFractionDigits: digits || 0,
      maximumFractionDigits: digits || 0
    });
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function yearData(year) { return YEAR_DATA[year]; }

  function prevYear(year) {
    var i = YEARS.indexOf(year);
    return i > 0 ? YEARS[i - 1] : null;
  }

  /* Change from the previous year, in the same units as the value. */
  function delta(year, key) {
    var p = prevYear(year);
    if (p === null) return null;
    return YEAR_DATA[year][key] - YEAR_DATA[p][key];
  }

  function density(p) { return Math.round((p.pop * 1000000) / p.area); }

  /* Percent change from the previous year, or null for the first year. */
  function yoyPct(year, key) {
    var p = prevYear(year);
    if (p === null) return null;
    var prev = YEAR_DATA[p][key];
    if (!prev) return null;
    return (YEAR_DATA[year][key] - prev) / Math.abs(prev) * 100;
  }

  /* One value per year for a YEAR_DATA key, for sparklines. */
  function series(key) {
    return YEARS.map(function (y) { return YEAR_DATA[y][key]; });
  }

  /* Nominal GDP growth in yen, % per year (2020–2024; 2019 has no prior
   * year). Computed from the Cabinet Office yen figures already in
   * YEAR_DATA — no new data. */
  function gdpGrowth() {
    var out = [];
    for (var i = 1; i < YEARS.length; i++) {
      var y = YEARS[i], p = YEARS[i - 1];
      out.push({ label: String(y), value: (YEAR_DATA[y].gdpYen - YEAR_DATA[p].gdpYen) / YEAR_DATA[p].gdpYen * 100 });
    }
    return out;
  }

  /* Total population, 2024 (millions), for prefecture shares. Statistics
   * Bureau of Japan, 1 October 2024 estimate. */
  var NATIONAL_POP_2024 = 123.8;

  /* Every indicator on the site, for the search box. value(year) returns
   * the display string for the selected year; currency follows the user's
   * GDP currency choice. */
  function gdpDisplay(year) {
    return prefs.currency === 'yen'
      ? '¥' + fmt(YEAR_DATA[year].gdpYen) + 'T'
      : '$' + fmt(YEAR_DATA[year].gdpUsd, 1) + 'T';
  }

  var INDICATORS = [
    { name: 'Population', page: '#/population', value: function (y) { return fmt(YEAR_DATA[y].pop, 1) + 'M'; } },
    { name: 'GDP (nominal)', page: '#/economy', value: function (y) { return gdpDisplay(y); } },
    { name: 'GDP per capita', page: '#/economy', value: function (y) { return '$' + fmt(YEAR_DATA[y].gdpPc); } },
    { name: 'Life expectancy', page: '#/health', value: function (y) { return fmt(YEAR_DATA[y].life, 1) + ' years'; } },
    { name: 'Median age', page: '#/population', value: function (y) { return fmt(YEAR_DATA[y].medianAge, 1) + ' years'; } },
    { name: 'Unemployment', page: '#/economy', value: function (y) { return fmt(YEAR_DATA[y].unemp, 1) + '%'; } },
    { name: 'Inflation (CPI)', page: '#/economy', value: function (y) { return fmt(YEAR_DATA[y].cpi, 1) + '%'; } },
    { name: 'Fertility rate', page: '#/population', value: function (y) { return fmt(YEAR_DATA[y].fertility, 2) + ' children per woman'; } },
    { name: 'Health spending', page: '#/health', value: function (y) { return fmt(YEAR_DATA[y].healthPct, 1) + '% of GDP'; } },
    { name: 'Exports', page: '#/economy', value: function (y) { return '$' + fmt(YEAR_DATA[y].exports) + 'B'; } },
    { name: 'Imports', page: '#/economy', value: function (y) { return '$' + fmt(YEAR_DATA[y].imports) + 'B'; } },
    { name: 'Trade balance', page: '#/economy', value: function (y) {
      var b = YEAR_DATA[y].exports - YEAR_DATA[y].imports;
      return (b >= 0 ? '+' : '−') + '$' + fmt(Math.abs(b)) + 'B' + (b >= 0 ? ' surplus' : ' deficit');
    } },
    { name: 'Aged 65+ share', page: '#/population', value: function (y) { return fmt(AGE[y].senior, 1) + '%'; } },
    { name: 'Children (0–14) share', page: '#/population', value: function (y) { return fmt(AGE[y].young, 1) + '%'; } },
    { name: 'Working-age (15–64) share', page: '#/population', value: function (y) { return fmt(AGE[y].working, 1) + '%'; } },
    { name: 'Doctors per 1,000 people', page: '#/health', value: function () { return fmt(HEALTH_EDU.doctorsPer1000, 1); } },
    { name: 'Hospital beds per 1,000 people', page: '#/health', value: function () { return fmt(HEALTH_EDU.bedsPer1000, 1); } },
    { name: 'Literacy', page: '#/health', value: function () { return fmt(HEALTH_EDU.literacy) + '%'; } },
    { name: 'HDI', page: '#/health', value: function () { return fmt(HEALTH_EDU.hdi, 3); } },
    { name: 'Mean schooling', page: '#/health', value: function () { return fmt(HEALTH_EDU.meanSchooling, 1) + ' years'; } },
    { name: 'Expected schooling', page: '#/health', value: function () { return fmt(HEALTH_EDU.expectedSchooling, 1) + ' years'; } },
    { name: 'Infant mortality', page: '#/health', value: function () { return fmt(HEALTH_EDU.infantMortality, 1) + ' per 1,000 births'; } }
  ];

  window.JapanStats = {
    YEARS: YEARS,
    yearData: yearData,
    prevYear: prevYear,
    delta: delta,
    yoyPct: yoyPct,
    series: series,
    gdpGrowth: gdpGrowth,
    NATIONAL_POP_2024: NATIONAL_POP_2024,
    INDICATORS: INDICATORS,
    AGE: AGE,
    LIFE_SEX: LIFE_SEX,
    PREFECTURES: PREFECTURES,
    REGIONS: REGIONS,
    INDUSTRY: INDUSTRY,
    EXPORTS: EXPORTS,
    HEALTH_EDU: HEALTH_EDU,
    SOURCES: SOURCES,
    density: density,
    fmt: fmt,
    esc: esc,
    prefs: prefs,
    savePrefs: savePrefs
  };
})();
