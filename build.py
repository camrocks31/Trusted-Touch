#!/usr/bin/env python3
"""Build the Trusted Touch prototype into docs/ for GitHub Pages.

Content lives once in data/*.yml. Templates in templates/ read it.
Usage:  python3 build.py            (links prefixed with /Trusted-Touch for GitHub Pages)
        python3 build.py --local    (links from /, for previewing with a local server)
"""
import json, shutil, sys
from pathlib import Path
import yaml
from jinja2 import Environment, FileSystemLoader, StrictUndefined

ROOT = Path(__file__).parent
OUT = ROOT / "docs"
BASE = "" if "--local" in sys.argv else "/Trusted-Touch"

data = {p.stem: yaml.safe_load(p.read_text()) for p in sorted((ROOT / "data").glob("*.yml"))}
cities = {c["slug"]: c for c in data["cities"]}
for p in data["pros"]:
    p["city_obj"] = cities[p["city"]]

env = Environment(loader=FileSystemLoader(ROOT / "templates"), undefined=StrictUndefined,
                  trim_blocks=True, lstrip_blocks=True, autoescape=True)


def url(path):
    return BASE + path


env.globals.update(url=url, data=data, base=BASE)


def write(path, html):
    target = OUT / path.lstrip("/") / "index.html" if not path.endswith(".html") else OUT / path.lstrip("/")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html)


def render(template, path, **ctx):
    write(path, env.get_template(template).render(path=path, **ctx))


if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir()

# Static pages: templates/pages/a/b.html -> /a/b/ ; index.html -> its folder
pages = sorted((ROOT / "templates" / "pages").rglob("*.html"))
for f in pages:
    rel = f.relative_to(ROOT / "templates" / "pages").with_suffix("")
    parts = list(rel.parts)
    if parts[-1] == "index":
        parts = parts[:-1]
    path = "/" + "/".join(parts) + ("/" if parts else "")
    render(str(f.relative_to(ROOT / "templates")), path)

# Generated pages from data
for p in data["pros"]:
    render("pro.html", f"/pros/{p['slug']}/", pro=p)
for c in data["cities"]:
    render("city.html", f"/professional-cuddlers/{c['slug']}/", city=c,
           pros=[p for p in data["pros"] if p["city"] == c["slug"]])
render("404.html", "/404.html")

# Assets, plus the question bank and courses as JSON for the quiz
shutil.copytree(ROOT / "assets", OUT / "assets")
(OUT / "assets" / "data").mkdir(exist_ok=True)
for name in ("questions", "courses", "rules"):
    (OUT / "assets" / "data" / f"{name}.json").write_text(json.dumps(data[name], ensure_ascii=False))
(OUT / "robots.txt").write_text("User-agent: *\nDisallow: /\n")
(OUT / ".nojekyll").write_text("")

count = len(list(OUT.rglob("*.html")))
print(f"Built {count} pages into docs/ (base '{BASE or '/'}')")
