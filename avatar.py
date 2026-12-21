"""Draws illustrated profile portraits as SVG, in the Trusted Touch illustration style.
No real people: every portrait is generated from the avatar settings in data/members.yml."""

SKIN = {1: "#F6D7C3", 2: "#EBC0A0", 3: "#D9A37E", 4: "#B97F56", 5: "#8D5A3B", 6: "#5E3B27"}
INK = "#1F2A37"


def _hair_back(style, c):
    if style in ("long", "wavy"):
        return f'<path d="M66 128c-6 46 0 86 14 112h96c14-26 20-66 14-112-4-40-28-62-62-62s-58 22-62 62z" fill="{c}"/>'
    if style == "braid":
        return f'<path d="M150 140c18 20 22 60 14 100l-20-2c6-34 4-66-10-86z" fill="{c}"/>'
    if style == "afro":
        return f'<circle cx="128" cy="104" r="70" fill="{c}"/>'
    if style == "locs":
        return "".join(f'<rect x="{x}" y="96" width="14" height="{h}" rx="7" fill="{c}"/>' for x, h in
                       [(68, 110), (84, 126), (162, 126), (176, 110)])
    if style == "hijab":
        return f'<path d="M62 132c0-46 28-76 66-76s66 30 66 76v40c0 22-14 40-30 48h-72c-16-8-30-26-30-48z" fill="{c}"/>'
    if style == "ponytail":
        return f'<path d="M170 96c26 6 34 40 22 74-8-18-18-30-30-38z" fill="{c}"/>'
    return ""


def _hair_front(style, c):
    top = "M78 112c0-34 22-56 50-56s50 22 50 56"
    if style in ("short", "short-grey"):
        return f'<path d="{top}c-8-10-22-18-40-18-14 0-22 6-34 6-12 0-18-4-26 12z" fill="{c}"/>'
    if style == "buzz":
        return f'<path d="M80 110c0-30 20-50 48-50s48 20 48 50c-14-12-30-16-48-16s-34 4-48 16z" fill="{c}" opacity=".85"/>'
    if style == "curly":
        return "".join(f'<circle cx="{x}" cy="{y}" r="14" fill="{c}"/>' for x, y in
                       [(86, 98), (102, 80), (122, 72), (142, 74), (160, 84), (172, 100), (94, 112), (166, 114)])
    if style in ("long", "wavy", "bob", "braid", "ponytail"):
        return f'<path d="{top}c-14-6-30-26-46-30-10 14-30 24-54 28z" fill="{c}"/>'
    if style == "bun":
        return f'<circle cx="128" cy="54" r="18" fill="{c}"/><path d="{top}c-20-10-34-14-50-14s-30 4-50 14z" fill="{c}"/>'
    if style == "afro":
        return ""
    if style == "locs":
        return f'<path d="{top}c-16-8-32-12-50-12s-34 4-50 12z" fill="{c}"/>'
    if style == "mohawk":
        return f'<path d="M116 104c0-30 4-52 12-60 8 8 12 30 12 60z" fill="{c}"/>'
    if style == "hijab":
        return f'<path d="M78 120c4-34 24-52 50-52s46 18 50 52c-10-14-28-22-50-22s-40 8-50 22z" fill="{c}"/>'
    return ""


def svg(av):
    skin = SKIN[av["skin"]]
    hair = av.get("hair", "short")
    hc = av.get("hair_color", "#2B1A10")
    shirt = av.get("shirt", "#1D6F6A")
    bg = av.get("bg", "#F7F5F2")
    extras = av.get("extras", [])
    bob = ""
    if hair == "bob":
        bob = f'<path d="M72 126c0-40 24-64 56-64s56 24 56 64v34h-22v-30h-68v30H72z" fill="{hc}"/>'
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img">',
        f'<rect width="256" height="256" fill="{bg}"/>',
        _hair_back(hair, hc), bob,
        f'<path d="M36 256c4-52 40-82 92-82s88 30 92 82z" fill="{shirt}" stroke="{INK}" stroke-width="3"/>',
        f'<path d="M110 150h36v34c-10 8-26 8-36 0z" fill="{skin}" stroke="{INK}" stroke-width="3"/>',
        f'<ellipse cx="128" cy="122" rx="48" ry="54" fill="{skin}" stroke="{INK}" stroke-width="3"/>',
    ]
    if hair == "hijab":
        parts.append(f'<path d="M80 150c6 22 24 36 48 36s42-14 48-36v34c-12 14-28 22-48 22s-36-8-48-22z" fill="{hc}"/>')
    if "beard" in extras:
        parts.append(f'<path d="M84 132c4 30 22 46 44 46s40-16 44-46c-8 10-20 14-44 14s-36-4-44-14z" fill="{hc}" opacity=".9"/>')
    parts += [
        f'<circle cx="110" cy="122" r="4.5" fill="{INK}"/><circle cx="146" cy="122" r="4.5" fill="{INK}"/>',
        f'<path d="M114 146c8 7 20 7 28 0" fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>',
        f'<circle cx="100" cy="138" r="7" fill="#E89C86" opacity=".35"/><circle cx="156" cy="138" r="7" fill="#E89C86" opacity=".35"/>',
    ]
    if "glasses" in extras:
        parts.append(f'<g fill="none" stroke="{INK}" stroke-width="3"><circle cx="110" cy="122" r="13"/><circle cx="146" cy="122" r="13"/><path d="M123 122h10"/></g>')
    if "earrings" in extras and hair != "hijab":
        parts.append(f'<circle cx="80" cy="140" r="5" fill="#F4B860" stroke="{INK}" stroke-width="2"/><circle cx="176" cy="140" r="5" fill="#F4B860" stroke="{INK}" stroke-width="2"/>')
    parts.append(_hair_front(hair, hc))
    parts.append("</svg>")
    return "".join(p for p in parts if p)
