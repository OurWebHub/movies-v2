# Movie night v2

A movie-night picker covering IMDb's rated movies, series, mini-series, short films, TV movies and specials. No movies or posters are stored in this repo.

- **Catalogue:** `scripts/build_catalog.py` turns [IMDb's official datasets](https://developer.imdb.com/non-commercial-datasets/) into `data/*.json`. A GitHub Action runs it daily and deploys the site, so new releases appear on their own once they have ratings. Original languages come from Wikidata, since IMDb's datasets leave them out.
- **Posters and search:** `imdb.js` asks IMDb's autocomplete service live, from the visitor's browser. This service is undocumented; if it changes, cards fall back to showing titles.
- **Likes, shortlist, lists and tickets:** kept in the browser's `localStorage`, so each device has its own.

## Run it locally

```sh
python3 scripts/build_catalog.py   # downloads about 1.1 GB the first time
python3 -m http.server 8000
```

Then open <http://localhost:8000>. You can also just double-click `index.html`; the catalogue then comes from the live site, so it needs no build. On a Mac, if Python reports a certificate error, put `SSL_CERT_FILE=/etc/ssl/cert.pem` in front of the first command. Delete `.cache/` to fetch fresh IMDb data.

## Licence note

IMDb's datasets are for personal, non-commercial use only. Keep the credit in the footer and don't run ads on the site.
