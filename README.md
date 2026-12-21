# Trusted Touch — clickable prototype

Static site for GitHub Pages, built from central data files. Sample data only; the sign-in is fake (stored in the browser).

## Where content lives (edit once, used everywhere)

| File | Used by |
| --- | --- |
| `data/rules.yml` | Code of conduct, How it works, Onboarding course, booking confirmation |
| `data/questions.yml` | Onboarding quizzes (drawn at random per course) |
| `data/courses.yml` | Which modules each course uses, how many questions, pass marks |
| `data/faq.yml` | Help page, homepage FAQ links |
| `data/nav.yml` | Header and footer navigation |
| `data/members.yml` | Every member (Pros, Peers, clients, admin): profiles, search, city pages, admin, portraits |
| `data/paths.yml` | The three "which one are you?" paths |
| `data/reports.yml` | Sample safety reports and admin audit log |
| `data/cities.yml` | City pages, city lists in the footer and Find |

## Run locally

```
python3 build.py --local && python3 -m http.server -d docs
```

Search engines are blocked by `robots.txt` and a `noindex` tag on every page.

## This repo uses a Python build, not Jekyll

Edit `data/*.yml` or `templates/`, then run `python3 build.py` (needs `pip install jinja2 pyyaml`).
The built site goes to `docs/`, which GitHub Pages serves (Settings → Pages → main branch, /docs folder).
`python3 build.py --local` builds with links from `/` for previewing with `python3 -m http.server -d docs`.

## Portraits

`avatar.py` draws every profile portrait from the `avatar:` settings in `data/members.yml`. No real photos of people are used.

## Demo sign-in

Sign in → pick God admin, a Pro, a Peer or a client. As admin, open any member and press Impersonate (read-only) to see the site as them.
