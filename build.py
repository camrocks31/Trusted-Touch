#!/usr/bin/env python3
"""Build the ClearCuddle prototype into docs/ for GitHub Pages.

Content lives once in data/*.yml. Templates in templates/ read it.
Usage:  python3 build.py            (links prefixed with /Trusted-Touch for GitHub Pages)
        python3 build.py --local    (links from /, for previewing with a local server)
"""
import hashlib
import json, re, shutil, sys
from datetime import date
from pathlib import Path
import yaml
from jinja2 import Environment, FileSystemLoader, StrictUndefined

ROOT = Path(__file__).parent
OUT = ROOT / "docs"
BASE = "" if "--local" in sys.argv else "/Trusted-Touch"

sys.path.insert(0, str(ROOT))
import avatar  # noqa: E402
import positions_svg  # noqa: E402


class NoDates(yaml.SafeLoader):
    """YAML loader that keeps dates as plain strings."""


NoDates.yaml_implicit_resolvers = {k: [r for r in v if r[0] != "tag:yaml.org,2002:timestamp"]
                                   for k, v in yaml.SafeLoader.yaml_implicit_resolvers.items()}

data = {p.stem: yaml.load(p.read_text(), Loader=NoDates) for p in sorted((ROOT / "data").glob("*.yml"))}
P = data["policy"]
P["dormant_days"] = round(P["dormant_months"] * 365 / 12)
def fill(o):
    """Replace {policy_key} in every string with the value from data/policy.yml."""
    if isinstance(o, str): return re.sub(r"\{(\w+)\}", lambda m: str(P[m.group(1)]) if m.group(1) in P else m.group(0), o)
    if isinstance(o, list): return [fill(x) for x in o]
    if isinstance(o, dict): return {k: fill(v) for k, v in o.items()}
    return o
for k in ("rules", "faq", "questions", "courses", "paths", "nav"):
    if k in data: data[k] = fill(data[k])
cities = {c["slug"]: c for c in data["cities"]}
TODAY = date.today()


def ago(d):
    days = (TODAY - date.fromisoformat(d)).days
    if days <= 0: return "today"
    if days == 1: return "yesterday"
    if days < 14: return f"{days} days ago"
    if days < 60: return f"{days // 7} weeks ago"
    if days < 365: return f"{days // 30} months ago"
    return "over a year ago"


def reply_label(h):
    if h is None: return "New: no replies yet"
    if h < 1.5: return "Usually replies within an hour"
    if h < 24: return f"Usually replies within {round(h)} hours"
    if h < 48: return "Usually replies within a day"
    return f"Usually replies within {round(h / 24)} days"


POS = {p["slug"]: p for p in data["positions"]}
POS_ORDER = {p["slug"]: i for i, p in enumerate(data["positions"])}
for p in data["positions"]:
    p["img"] = f"/assets/img/positions/{p['slug']}.svg"
for m in data["members"]:
    for c in m.get("comfort", []):
        assert c[0] in POS and c[1] in ("fine", "ask_first", "hard_no"), (m["slug"], c)
    m["city_obj"] = cities[m["city"]]
    acct = m["account"]
    m["days_inactive"] = (TODAY - date.fromisoformat(acct["last_active"])).days
    m["dormant"] = m["days_inactive"] >= P["dormant_days"]
    if m["dormant"] and acct["status"] == "active":
        acct["status"] = "dormant"
    m["last_active_label"] = "Active " + ago(acct["last_active"])
    if "reply_time" in m:
        m["reply_label"] = reply_label(m["reply_time"])
        m["is_new"] = m["reply_time"] is None
        m["slow"] = m.get("reply_rate") is not None and m["reply_rate"] < 50 and m["reply_time"] is not None
    m["comfort"] = [{"slug": c[0], "name": POS[c[0]]["name"], "level": c[1], "ok": c[1] == "fine"}
                    for c in sorted(m.get("comfort", []), key=lambda c: POS_ORDER[c[0]])]
    m["avatar_url"] = BASE + f"/assets/img/avatars/{m['slug']}.svg"
    m["joined"] = m["account"].get("joined")
    # Demo-only community numbers (forum opens after launch); fixed per member so builds don't change.
    _h = int(hashlib.sha256(m["slug"].encode()).hexdigest(), 16)
    m["forum_posts"] = _h % 40
    m["forum_helpful"] = (m["forum_posts"] * (2 + _h % 3)) if m["forum_posts"] else 0
    m["listed"] = m["account"]["status"] == "active" and m["account"]["verified"]
data["pros"] = sorted([m for m in data["members"] if m["role"] == "pro"], key=lambda m: (-(m["reply_rate"] if m.get("reply_time") is not None else 60), m["km"]))
data["peers"] = sorted([m for m in data["members"] if m["role"] == "peer"], key=lambda m: (-(m["reply_rate"] if m.get("reply_time") is not None else 60), m["km"]))
data["pros_public"] = [{k: p[k] for k in ("slug", "username", "reply_label", "rates")} for p in data["pros"] if p["listed"]]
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
(OUT / "assets" / "img" / "avatars" / "new-member.svg").write_text(
    avatar.svg({"skin": 3, "hair": "buzz", "hair_color": "#5B6472", "shirt": "#B5D8D2", "bg": "#E6F2F0", "extras": []}))
(OUT / "assets" / "img" / "positions").mkdir(parents=True, exist_ok=True)
for p in data["positions"]:
    (OUT / "assets" / "img" / "positions" / f"{p['slug']}.svg").write_text(positions_svg.svg(p["slug"], p["closeness"], p["name"]))
# Placeholder "where we'll cuddle" photos (line drawings) for the demo Pro.
SPACE = {
    "entrance": '<rect x="90" y="40" width="140" height="160" rx="4" fill="#F7F5F2" stroke="#1F2A37" stroke-width="3"/><rect x="130" y="80" width="60" height="120" fill="#E6F2F0" stroke="#1F2A37" stroke-width="3"/><circle cx="178" cy="142" r="4" fill="#1F2A37"/><rect x="200" y="96" width="14" height="10" fill="#1D6F6A"/>',
    "couch": '<rect x="50" y="110" width="220" height="60" rx="14" fill="#B5D8D2" stroke="#1F2A37" stroke-width="3"/><rect x="66" y="80" width="188" height="44" rx="12" fill="#CFE5E1" stroke="#1F2A37" stroke-width="3"/><rect x="40" y="100" width="26" height="70" rx="10" fill="#B5D8D2" stroke="#1F2A37" stroke-width="3"/><rect x="254" y="100" width="26" height="70" rx="10" fill="#B5D8D2" stroke="#1F2A37" stroke-width="3"/><line x1="70" y1="170" x2="70" y2="186" stroke="#1F2A37" stroke-width="3"/><line x1="250" y1="170" x2="250" y2="186" stroke="#1F2A37" stroke-width="3"/>',
    "bed": '<rect x="40" y="70" width="30" height="110" rx="6" fill="#F4B860" stroke="#1F2A37" stroke-width="3"/><rect x="66" y="120" width="214" height="44" rx="8" fill="#FFFFFF" stroke="#1F2A37" stroke-width="3"/><rect x="66" y="132" width="214" height="32" rx="6" fill="#B5D8D2" stroke="#1F2A37" stroke-width="3"/><rect x="78" y="104" width="54" height="22" rx="8" fill="#F7F5F2" stroke="#1F2A37" stroke-width="3"/><line x1="76" y1="164" x2="76" y2="186" stroke="#1F2A37" stroke-width="3"/><line x1="272" y1="164" x2="272" y2="186" stroke="#1F2A37" stroke-width="3"/>',
}
(OUT / "assets" / "img" / "space").mkdir(parents=True, exist_ok=True)
for k, body in SPACE.items():
    (OUT / "assets" / "img" / "space" / f"{k}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220"><rect width="320" height="220" fill="#FFFFFF"/>{body}</svg>')
(OUT / "assets" / "data").mkdir(exist_ok=True)
(OUT / "assets" / "data" / "members.json").write_text(json.dumps(
    [{k: m.get(k) for k in ("slug", "username", "name", "first", "role", "avatar_url", "reply_rate", "reply_label",
                          "last_active_label", "bio", "city", "comfort", "rates", "where", "open_to", "photo", "dormant",
                          "settings", "space_photos", "requirements", "joined", "reviews", "sessions", "slow")}
     | {"city_name": m["city_obj"]["name"], "status": m["account"]["status"],
        "verified_on": str(m["account"]["joined"]) if m["account"].get("verified") else None}
     for m in data["members"]], ensure_ascii=False))
data["courses"]["modules"]["cuddle"]["cards"] = [{"title": f"{s['letter']} · {s['word']}: {s['lead']}", "rules": [{"text": i} for i in s["items"]]} for s in data["cuddle"]]
for name in ("questions", "courses", "rules", "messages", "policy", "positions"):
    (OUT / "assets" / "data" / f"{name}.json").write_text(json.dumps(data[name], ensure_ascii=False))
(OUT / "robots.txt").write_text("User-agent: *\nDisallow: /\n")
(OUT / ".nojekyll").write_text("")

count = len(list(OUT.rglob("*.html")))
print(f"Built {count} pages into docs/ (base '{BASE or '/'}')")
