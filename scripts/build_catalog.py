#!/usr/bin/env python3
"""Build the site's catalogue (data/*.json) from IMDb's official daily datasets.

Titles, ratings and cast: https://datasets.imdbws.com (personal, non-commercial use)
Original languages:       https://query.wikidata.org (IMDb's datasets don't include them)

Usage: python3 scripts/build_catalog.py [--cache DIR]
"""
import argparse
import collections
import datetime
import gzip
import json
import pathlib
import shutil
import time
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data"
AGENT = {"User-Agent": "movie-night-catalogue/1.0"}

# site section -> (IMDb title types, votes needed to be in the fast-loading "core" file)
SECTIONS = {
    "movie": (("movie",), 1000),
    "series": (("tvSeries",), 500),
    "mini": (("tvMiniSeries",), 500),
    "short": (("short", "tvShort"), 200),
    "tvmovie": (("tvMovie",), 500),
    "special": (("tvSpecial", "video"), 500),
}
# Smaller audiences on IMDb, so a lower bar: Indian-language titles and recent releases.
LOW_BAR = 100

GENRES = [
    "Action", "Adventure", "Animation", "Biography", "Comedy", "Crime", "Documentary",
    "Drama", "Family", "Fantasy", "Film-Noir", "Game-Show", "History", "Horror", "Music",
    "Musical", "Mystery", "News", "Reality-TV", "Romance", "Sci-Fi", "Short", "Sport",
    "Talk-Show", "Thriller", "War", "Western",
]
# (code, name, Wikidata items). The order is the order shown on the site.
LANGUAGES = [
    ("te", "Telugu", ["Q8097"]), ("hi", "Hindi", ["Q1568"]), ("en", "English", ["Q1860"]),
    ("ta", "Tamil", ["Q5885"]), ("ml", "Malayalam", ["Q36236"]), ("kn", "Kannada", ["Q33673"]),
    ("mr", "Marathi", ["Q1571"]), ("bn", "Bengali", ["Q9610"]), ("pa", "Punjabi", ["Q58635"]),
    ("ko", "Korean", ["Q9176"]), ("ja", "Japanese", ["Q5287"]),
    ("zh", "Chinese", ["Q7850", "Q9192", "Q9186"]), ("es", "Spanish", ["Q1321"]),
    ("fr", "French", ["Q150"]), ("de", "German", ["Q188"]), ("it", "Italian", ["Q652"]),
    ("tr", "Turkish", ["Q256"]),
]
INDIAN = {"te", "hi", "ta", "ml", "kn", "mr", "bn", "pa"}


def fetch(request, attempts=4):
    for n in range(attempts):
        try:
            return urllib.request.urlopen(request, timeout=120)
        except OSError as error:
            if n == attempts - 1:
                raise
            print(f"  retrying after: {error}")
            time.sleep(15 * (n + 1))


def rows(name, cache):
    path = cache / f"{name}.tsv.gz"
    if not path.exists():
        print(f"downloading {name}")
        part = path.with_suffix(".part")
        url = f"https://datasets.imdbws.com/{name}.tsv.gz"
        with fetch(urllib.request.Request(url, headers=AGENT)) as src, open(part, "wb") as dst:
            shutil.copyfileobj(src, dst, 1 << 20)
        part.rename(path)
    with gzip.open(path, "rt", encoding="utf-8", newline="\n") as lines:
        next(lines)
        for line in lines:
            yield line.rstrip("\n").split("\t")


def wikidata(query):
    body = urllib.parse.urlencode({"query": query, "format": "json"}).encode()
    for attempt in range(4):
        try:
            request = urllib.request.Request("https://query.wikidata.org/sparql", data=body, headers=AGENT)
            with fetch(request) as response:
                return [row["id"]["value"] for row in json.load(response)["results"]["bindings"]]
        except ValueError:  # Wikidata cuts the reply short when a query times out
            if attempt == 3:
                raise
            time.sleep(20)


def load_marvel():
    """IMDb ids of everything tagged as part of the Marvel Cinematic Universe (Q642878)."""
    found = wikidata("SELECT DISTINCT ?id WHERE "
                     "{ ?f wdt:P8345|wdt:P1434|wdt:P179 wd:Q642878; wdt:P345 ?id }")
    return {int(i[2:]) for i in found if i[:2] == "tt" and i[2:].isdigit()}


def load_languages():
    masks = collections.defaultdict(int)
    for bit, (_, name, items) in enumerate(LANGUAGES):
        count = 0
        for item in items:
            found = wikidata(f"SELECT ?id WHERE {{ ?f wdt:P364 wd:{item}; wdt:P345 ?id }}")
            for title in found:
                masks[title] |= 1 << bit
            count += len(found)
            time.sleep(1)
        print(f"  {name}: {count}")
        if not count:
            raise SystemExit(f"No {name} titles from Wikidata; not publishing a broken catalogue")
    return masks


def number(value):
    return 0 if value == "\\N" else int(value)


def write(name, value):
    path = OUT / name
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  {name}: {path.stat().st_size / 1e6:.1f} MB")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=pathlib.Path, default=ROOT / ".cache")
    cache = parser.parse_args().cache
    cache.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(exist_ok=True)

    print("languages")
    langs = load_languages()
    indian = sum(1 << i for i, (code, *_) in enumerate(LANGUAGES) if code in INDIAN)
    genre_bit = {g: 1 << i for i, g in enumerate(GENRES)}
    section_of = {t: s for s, (types, _) in SECTIONS.items() for t in types}
    this_year = datetime.date.today().year

    ratings = {a[0]: (round(float(a[1]) * 10), int(a[2])) for a in rows("title.ratings", cache)}

    core = collections.defaultdict(list)
    more = collections.defaultdict(list)
    for tconst, kind, title, _, adult, year, _, minutes, genres in rows("title.basics", cache):
        section = section_of.get(kind)
        if not section or adult == "1" or tconst not in ratings or "Adult" in genres:
            continue
        rating, votes = ratings[tconst]
        year, lang = number(year), langs.get(tconst, 0)
        mask = sum(genre_bit.get(g, 0) for g in genres.split(","))
        row = (int(tconst[2:]), title, year, rating, votes, number(minutes), mask, lang)
        low = lang & indian or year >= this_year - 1
        bar = LOW_BAR if low else SECTIONS[section][1]
        (core if votes >= bar else more)[section].append(row)

    if len(core["movie"]) < 30000 or len(core["series"]) < 5000:
        raise SystemExit("Far fewer titles than expected; not publishing a broken catalogue")

    print("cast and directors")
    wanted = {row[0] for section in core.values() for row in section}
    people, cast_count = collections.defaultdict(list), collections.Counter()
    for tconst, _, nconst, category, *_ in rows("title.principals", cache):
        if category not in ("actor", "actress", "director"):
            continue
        title = int(tconst[2:])
        if title not in wanted:
            continue
        if category != "director":
            if cast_count[title] == 3:
                continue
            cast_count[title] += 1
        if nconst not in people[title]:
            people[title].append(nconst)
    # Someone with a single title can't link two titles, so only repeat names are kept,
    # renumbered so the busiest people get the shortest ids.
    seen = collections.Counter(p for names in people.values() for p in names)
    short_id = {p: i for i, (p, n) in enumerate(seen.most_common()) if n > 1}

    print("writing")
    columns = ("id", "t", "y", "r", "v", "m", "g", "l")
    counts = {}
    for section in SECTIONS:
        for tier, source in (("core", core), ("more", more)):
            ordered = sorted(source[section], key=lambda row: -row[4])
            write(f"{section}-{tier}.json",
                  {c: [row[i] for row in ordered] for i, c in enumerate(columns)})
            if tier == "core":
                write(f"{section}-people.json",
                      [[short_id[p] for p in people[row[0]] if p in short_id] for row in ordered])
        counts[section] = [len(core[section]), len(more[section])]
    write("marvel.json", sorted(load_marvel() & wanted))
    write("meta.json", {
        "updated": datetime.date.today().isoformat(),
        "genres": GENRES,
        "languages": [[code, name] for code, name, _ in LANGUAGES],
        "counts": counts,
    })
    print(counts)


if __name__ == "__main__":
    main()
