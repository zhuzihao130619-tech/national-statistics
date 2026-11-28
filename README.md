# Japan in Numbers — National Statistics
[![make.fun · best-national-statistics-site-20261126-0539](https://make.fun/badge/best-national-statistics-site-20261126-0539.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)
[![rank](https://make.fun/badge/best-national-statistics-site-20261126-0539/zhuzihao130619-tech/national-statistics/rank.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)
[![reward](https://make.fun/badge/best-national-statistics-site-20261126-0539/zhuzihao130619-tech/national-statistics/reward.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)

Japan in Numbers is a national statistics site for Japan that runs entirely from static files — no account, no uploads, no tracking. It shows the country at a glance, then goes deeper: population and ageing, the economy, and health and schooling, all from published figures.

## What it does

- **Overview** — the key indicators for the year you pick: population, GDP, GDP per capita, life expectancy, median age and unemployment, plus population and GDP charts and a key-facts panel.
- **Population** — age structure as a donut chart, the population trend, and a table of the twelve largest prefectures that you can search, filter by region, and sort by any column.
- **Economy** — GDP trend with a US$ / ¥ switch, exports vs imports by year, the make-up of the economy by sector, the unemployment trend, and the top export categories.
- **Health & Education** — life expectancy (men, women, overall), health spending, literacy, years of schooling, infant mortality, doctors and hospital beds.

Pick a year in the header (2019–2024) and every figure on the page changes. Your year, currency, region and sort choices are saved in the browser only.

Figures are rounded published values from the Statistics Bureau of Japan, the Ministry of Health, Labour and Welfare, the Cabinet Office, the Ministry of Finance, the World Bank, the OECD and UNDP. The latest year available varies by indicator (2023–2024).

## Run it

Serve the `app/` folder with any static server and open it in a browser:

```sh
python3 -m http.server --directory app 8080
# then open http://localhost:8080
```

It also works by opening `app/index.html` directly. There is no build step and nothing loads over the network — the only scripts and styles are the files in `app/`, and the charts are drawn on canvas by hand.

## Layout

- `app/` — the site: `index.html`, `style.css`, `data.js` (figures + preferences), `charts.js` (canvas charts), `views.js` (the four pages), `main.js` (router).
- `screenshots/` — renders of the site running, desktop and phone.
- `vendor/makefun-frontend.ts` — the make.fun library, copied from the kit unchanged.
- `main.ts` — the build script (Node 22): copies `app/` and `screenshots/` to the output directory and writes `dossier.json`.

## License

MIT. See [LICENSE](LICENSE).

Made with [Muse](https://muse.ai) for [make.fun — best national statistics site](https://make.fun/bounty/best-national-statistics-site-20261126-0539).
