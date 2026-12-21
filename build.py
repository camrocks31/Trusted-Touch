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

sys.path.insert(0, str(ROOT))
import avatar  # noqa: E402


class NoDates(yaml.SafeLoader):
    """YAML loader that keeps dates as plain strings."""


NoDates.yaml_implicit_resolvers = {k: [r for r in v if r[0] != "tag:yaml.org,2002:timestamp"]
                                   for k, v in yaml.SafeLoader.yaml_implicit_resolvers.items()}

data = {p.stem: yaml.load(p.read_text(), Loader=NoDates) for p in sorted((ROOT / "data").glob("*.yml"))}
cities = {c["slug"]: c for c in data["cities"]}
for m in data["members"]:
    m["city_obj"] = cities[m["city"]]
    m["comfort"] = [{"name": c[0], "ok": c[1]} for c in m.get("comfort", [])]
    m["avatar_url"] = BASE + f"/assets/img/avatars/{m['slug']}.svg"
    m["listed"] = m["account"]["status"] == "active" and m["account"]["verified"]
data["pros"] = [m for m in data["members"] if m["role"] == "pro"]
data["peers"] = [m for m in data["members"] if m["role"] == "peer"]
data["pros_public"] = [{k: p[k] for k in ("slug", "username", "reply", "rates")} for p in data["pros"] if p["listed"]]
for c in data["cities"]:
    c["pros"] = [p for p in data["pros"] if p["city"] == c["slug"] and p["listed"]]
    c["peers"] = [p for p in data["peers"] if p["city"] == c["slug"] and p["listed"]]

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
for p in data["peers"]:
    render("peer.html", f"/peers/{p['slug']}/", peer=p)
for m in data["members"]:
    render("admin-member.html", f"/admin/members/{m['slug']}/", member=m)
for c in data["cities"]:
    render("city.html", f"/professional-cuddlers/{c['slug']}/", city=c, pros=c["pros"])
render("404.html", "/404.html")

# Assets, plus the question bank and courses as JSON for the quiz
shutil.copytree(ROOT / "assets", OUT / "assets")
(OUT / "assets" / "img" / "avatars").mkdir(parents=True, exist_ok=True)
for m in data["members"]:
    (OUT / "assets" / "img" / "avatars" / f"{m['slug']}.svg").write_text(avatar.svg(m["avatar"]))
(OUT / "assets" / "data").mkdir(exist_ok=True)
(OUT / "assets" / "data" / "members.json").write_text(json.dumps(
    [{k: m.get(k) for k in ("slug", "username", "name", "first", "role", "avatar_url", "reply_rate")} | {"city": m["city_obj"]["name"], "status": m["account"]["status"]}
     for m in data["members"]], ensure_ascii=False))
for name in ("questions", "courses", "rules"):
    (OUT / "assets" / "data" / f"{name}.json").write_text(json.dumps(data[name], ensure_ascii=False))
(OUT / "robots.txt").write_text("User-agent: *\nDisallow: /\n")
(OUT / ".nojekyll").write_text("")

count = len(list(OUT.rglob("*.html")))
print(f"Built {count} pages into docs/ (base '{BASE or '/'}')")
