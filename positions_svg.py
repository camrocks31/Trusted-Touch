"""Original illustrations for the cuddle positions guide. Two friendly, fully clothed figures in a simple style.
A = teal, B = coral. Views: 'front' (couch, facing you), 'side', 'top' (bed seen from above)."""
from math import cos, sin, radians

W, H = 240, 160
A = dict(shirt="#2F8F88", pants="#24423F", skin="#B8795A", hair="#2B1D16")
B = dict(shirt="#F2A07B", pants="#6B5B7B", skin="#F0C8A8", hair="#9A5A33")
BG = {1: "#EAF4F1", 2: "#FBF0E6", 3: "#F3EAF6"}
OUT = "#1F2A37"


def line(pts, color, w):
    d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'


def head(x, y, p, r=13, hair_dir=-1, face=None):
    # hair as a cap on the top side (hair_dir -1 = up, used after transforms by rotating the group instead)
    s = f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{p["skin"]}"/>'
    s += f'<path d="M{x - r:.1f},{y:.1f} A{r},{r} 0 0 1 {x + r:.1f},{y:.1f} Q{x},{y - r * 0.35:.1f} {x - r:.1f},{y:.1f}Z" fill="{p["hair"]}"/>'
    if face == "smile":
        s += f'<path d="M{x - 4:.1f},{y + 4:.1f} Q{x},{y + 7:.1f} {x + 4:.1f},{y + 4:.1f}" fill="none" stroke="{OUT}" stroke-width="1.6" stroke-linecap="round"/>'
        s += f'<circle cx="{x - 4.5:.1f}" cy="{y + 0.5:.1f}" r="1.4" fill="{OUT}"/><circle cx="{x + 4.5:.1f}" cy="{y + 0.5:.1f}" r="1.4" fill="{OUT}"/>'
    if face == "calm":
        s += f'<path d="M{x - 6:.1f},{y + 1:.1f} q2,2 4,0 M{x + 2:.1f},{y + 1:.1f} q2,2 4,0" fill="none" stroke="{OUT}" stroke-width="1.5" stroke-linecap="round"/>'
        s += f'<path d="M{x - 3:.1f},{y + 6:.1f} Q{x},{y + 8:.1f} {x + 3:.1f},{y + 6:.1f}" fill="none" stroke="{OUT}" stroke-width="1.5" stroke-linecap="round"/>'
    return s


def g(inner, x=0, y=0, rot=0, flip=False):
    t = f"translate({x},{y})"
    if rot:
        t += f" rotate({rot})"
    if flip:
        t += " scale(-1,1)"
    return f'<g transform="{t}">{inner}</g>'


# ---------- figure builders (local coordinates) ----------
def front_seated(p, arms=None, head_tilt=0, face="smile"):
    """Seated on a couch facing the viewer. Origin = seat centre."""
    arms = arms or [[(-17, -38), (-21, -8)], [(17, -38), (21, -8)]]
    s = line([(-8, 0), (-9, 30)], p["pants"], 13) + line([(8, 0), (9, 30)], p["pants"], 13)
    s += line([(0, -44), (0, -6)], p["shirt"], 30)
    hx, hy = 0, -62
    s += g(head(0, 0, p, face=face), hx, hy, head_tilt)
    for a in arms:
        s += line(a, p["shirt"], 10) + f'<circle cx="{a[-1][0]}" cy="{a[-1][1]}" r="5" fill="{p["skin"]}"/>'
    return s


def side_seated(p, arm=None, lean=0, face="smile"):
    """Seated, facing right. Origin = hip."""
    s = line([(0, 4), (30, 4), (32, 32)], p["pants"], 13)
    sx, sy = -3 + lean, -36
    s += line([(0, 0), (sx, sy)], p["shirt"], 26)
    s += head(sx + 3, sy - 16, p, face=face)
    a = arm or [(sx + 2, sy + 6), (sx + 16, sy + 24)]
    s += line(a, p["shirt"], 10) + f'<circle cx="{a[-1][0]}" cy="{a[-1][1]}" r="5" fill="{p["skin"]}"/>'
    return s


def side_standing(p, arm_pts=None, face="smile"):
    """Standing, facing right. Origin = hips."""
    s = line([(-4, 0), (-5, 58)], p["pants"], 13) + line([(4, 0), (6, 58)], p["pants"], 13)
    s += line([(0, -40), (0, -2)], p["shirt"], 28)
    s += head(2, -58, p, face=face)
    for a in (arm_pts or []):
        s += line(a, p["shirt"], 10) + f'<circle cx="{a[-1][0]}" cy="{a[-1][1]}" r="5" fill="{p["skin"]}"/>'
    return s


def top_back(p, arms=None, legs=None, face="calm"):
    """Lying on the back, seen from above, head up (-y). Origin = hips."""
    legs = legs or [[(-7, 6), (-9, 50)], [(7, 6), (9, 50)]]
    arms = arms or [[(-16, -34), (-22, -2)], [(16, -34), (22, -2)]]
    s = "".join(line(l, p["pants"], 12) for l in legs)
    s += line([(0, -38), (0, 0)], p["shirt"], 30)
    for a in arms:
        s += line(a, p["shirt"], 10) + f'<circle cx="{a[-1][0]}" cy="{a[-1][1]}" r="5" fill="{p["skin"]}"/>'
    s += head(0, -56, p, face=face)
    return s


def top_side(p, arm=None, face="calm"):
    """Lying on the side, seen from above, head up (-y), facing +x (knees toward +x). Origin = hips."""
    s = line([(0, 4), (16, 24), (8, 48)], p["pants"], 13) + line([(-3, 6), (12, 28), (3, 50)], p["pants"], 12)
    s += line([(-1, -38), (0, 0)], p["shirt"], 26)
    a = arm or [(6, -32), (20, -14)]
    s += line(a, p["shirt"], 10) + f'<circle cx="{a[-1][0]}" cy="{a[-1][1]}" r="5" fill="{p["skin"]}"/>'
    s += head(0, -56, p, face=face)
    return s


# ---------- props ----------
def couch(x, y, w):
    return (f'<rect x="{x - 8}" y="{y - 58}" width="{w + 16}" height="62" rx="16" fill="#C9B79C"/>'
            f'<rect x="{x - 14}" y="{y - 22}" width="20" height="44" rx="9" fill="#B9A588"/>'
            f'<rect x="{x + w - 6}" y="{y - 22}" width="20" height="44" rx="9" fill="#B9A588"/>'
            f'<rect x="{x}" y="{y - 4}" width="{w}" height="22" rx="8" fill="#D8C8AE"/>'
            f'<rect x="{x - 4}" y="{y + 18}" width="8" height="10" fill="#8C7A60"/><rect x="{x + w - 4}" y="{y + 18}" width="8" height="10" fill="#8C7A60"/>')


def side_couch(x, y, w):
    return (f'<rect x="{x}" y="{y - 2}" width="{w}" height="22" rx="8" fill="#D8C8AE"/>'
            f'<rect x="{x - 6}" y="{y - 30}" width="18" height="50" rx="8" fill="#B9A588"/>'
            f'<rect x="{x + w - 12}" y="{y - 30}" width="18" height="50" rx="8" fill="#B9A588"/>'
            f'<rect x="{x + 6}" y="{y + 20}" width="8" height="10" fill="#8C7A60"/><rect x="{x + w - 14}" y="{y + 20}" width="8" height="10" fill="#8C7A60"/>')


def bed_top():
    return ('<rect x="14" y="12" width="212" height="136" rx="14" fill="#FFFFFF" stroke="#E5E1DB" stroke-width="2"/>'
            '<rect x="22" y="20" width="44" height="120" rx="12" fill="#EFEAF5"/>')


def floor():
    return '<rect x="0" y="128" width="240" height="32" fill="#E9E2D6"/>'


def blanket(path):
    return (f'<path d="{path}" fill="#C9B8E8" stroke="#A996D6" stroke-width="2"/>'
            f'<path d="{path}" fill="none" stroke="#FFFFFF" stroke-width="1.2" stroke-dasharray="3 6" opacity=".7"/>')


def heart(x, y, s=1, c="#E8687A"):
    return f'<path transform="translate({x},{y}) scale({s})" d="M0,4 C-6,-4 -12,2 0,10 C12,2 6,-4 0,4Z" fill="{c}"/>'


def mug(x, y, c):
    return (f'<rect x="{x}" y="{y}" width="12" height="13" rx="3" fill="{c}"/><path d="M{x + 12},{y + 3} q6,0 6,4 q0,4 -6,4" fill="none" stroke="{c}" stroke-width="2.5"/>'
            f'<path d="M{x + 3},{y - 4} q2,-3 0,-6 M{x + 8},{y - 4} q2,-3 0,-6" stroke="#B8B2A8" stroke-width="1.5" fill="none" stroke-linecap="round"/>')


# ---------- poses ----------
def pose(key):
    if key == "side-by-side":
        return couch(50, 112, 140) + g(front_seated(A), 96, 112) + g(front_seated(B), 142, 112)
    if key == "holding-hands":
        a = front_seated(A, arms=[[(-17, -38), (-21, -8)], [(17, -38), (24, -14), (22, -6)]])
        b = front_seated(B, arms=[[(-17, -38), (-26, -14), (-24, -6)], [(17, -38), (21, -8)]])
        return couch(44, 112, 152) + g(a, 90, 112) + g(b, 150, 112) + heart(120, 84, .8)
    if key == "head-on-shoulder":
        b = front_seated(B, head_tilt=-28, face="calm")
        return couch(50, 112, 140) + g(front_seated(A), 100, 112) + g(b, 132, 112)
    if key == "sidekick":
        a = front_seated(A, arms=[[(-17, -38), (-21, -8)], [(17, -40), (40, -46), (58, -38)]])
        return couch(50, 112, 140) + g(front_seated(B, face="calm"), 146, 112) + g(a, 96, 112)
    if key == "koala":
        b = front_seated(B, face="calm", head_tilt=-14, arms=[[(-17, -38), (-34, -28), (-30, -16)], [(17, -38), (2, -20), (-26, -22)]])
        return couch(50, 112, 140) + g(front_seated(A), 100, 112) + g(b, 140, 112)
    if key == "tea-cozy":
        a = front_seated(A, arms=[[(-17, -38), (-21, -8)], [(17, -38), (12, -24)]])
        b = front_seated(B, arms=[[(-17, -38), (-12, -24)], [(17, -38), (21, -8)]])
        return (couch(50, 112, 140) + g(a, 98, 112) + g(b, 142, 112)
                + blanket("M64,98 Q120,70 176,98 L182,142 Q120,152 58,142Z") + mug(103, 76, "#E8687A") + mug(131, 76, "#2F8F88"))
    if key == "back-to-back":
        a = side_seated(A, arm=[(-1, -30), (12, -16), (22, -12)])
        b = side_seated(B, arm=[(-1, -30), (12, -16), (22, -12)], face="calm")
        return floor() + g(a, 104, 118, flip=True) + g(b, 136, 118)
    if key == "bear-hug":
        a = side_standing(A, arm_pts=[[(4, -34), (26, -30), (40, -22)]])
        b = side_standing(B, arm_pts=[[(2, -34), (30, -32), (52, -26)]])
        return floor() + g(b, 140, 84, flip=True) + g(a, 104, 84) + heart(122, 30, 1)
    if key == "head-on-lap":
        a = side_seated(A, arm=[(-2, -30), (14, -12), (30, -6)])
        lying = (line([(-44, 0), (2, 0)], B["shirt"], 26) + line([(4, 0), (52, -2)], B["pants"], 12)
                 + head(-60, -2, B, face="calm"))
        return side_couch(22, 118, 200) + g(a, 52, 104) + g(lying, 150, 96)
    if key == "footrest":
        a = side_seated(A, arm=[(-2, -30), (12, -12), (26, -8)])
        lying = (head(-50, -4, B, face="smile") + line([(-34, 0), (4, 0)], B["shirt"], 26) + line([(6, 0), (60, -10)], B["pants"], 12)
                 + f'<ellipse cx="62" cy="-12" rx="7" ry="5" fill="{B["pants"]}"/>')
        return side_couch(22, 118, 200) + g(lying, 80, 104) + g(a, 160, 104, flip=True)
    if key == "armchair":
        a = side_seated(A, arm=[(-4, -28), (22, -18), (40, -18)])
        b = side_seated(B, lean=-14, face="calm", arm=[(-12, -30), (6, -14), (14, -10)])
        return floor() + '<rect x="40" y="58" width="16" height="72" rx="6" fill="#C9B79C"/>' + g(a, 70, 118) + g(b, 106, 122)
    if key == "big-spoon" or key == "little-spoon":
        a = top_side(A, arm=[(6, -30), (26, -20), (44, -18)])
        b = top_side(B)
        hl = ' <ellipse cx="{}" cy="{}" rx="34" ry="64" fill="none" stroke="#1D6F6A" stroke-width="3" stroke-dasharray="6 5" transform="rotate(-90 {} {})"/>'
        mark = hl.format(130, 102, 130, 102) if key == "big-spoon" else hl.format(130, 74, 130, 74)
        return bed_top() + g(a, 126, 104, -90) + g(b, 126, 76, -90) + g(line([(6, -30), (26, -20), (44, -18)], A["shirt"], 10), 126, 104, -90) + mark
    if key == "spaghetti":
        a = top_back(A, legs=[[(-7, 6), (-6, 50)], [(7, 6), (22, 40), (30, 52)]], arms=[[(-16, -34), (-22, -2)], [(16, -34), (24, -6)]])
        b = top_back(B, legs=[[(7, 6), (6, 50)], [(-7, 6), (-22, 40), (-30, 52)]], arms=[[(-16, -34), (-24, -6)], [(16, -34), (22, -2)]])
        return bed_top() + g(a, 128, 104, -90) + g(b, 128, 72, -90)
    if key == "starfish":
        a = top_back(A, arms=[[(-16, -34), (-28, -40)], [(16, -34), (26, -42)]], legs=[[(-7, 6), (-16, 46)], [(7, 6), (16, 46)]])
        b = top_back(B, arms=[[(-16, -34), (-26, -42)], [(16, -34), (28, -40)]], legs=[[(-7, 6), (-16, 46)], [(7, 6), (16, 46)]])
        return bed_top() + g(a, 132, 112, -90) + g(b, 132, 52, -90) + heart(160, 76, .7)
    if key == "heartbeat":
        a = top_back(A, arms=[[(-16, -34), (-22, -2)], [(16, -34), (30, -40), (40, -50)]])
        b = top_side(B, arm=[(-6, -30), (-24, -12)])
        return bed_top() + g(a, 132, 110, -90) + g(b, 172, 94, -90) + heart(206, 44, .8)
    if key == "burrito":
        wrap = (blanket("M-20,-44 Q0,-58 20,-44 L22,52 Q0,62 -22,52Z") + head(0, -58, B, face="smile"))
        a = top_side(A, arm=[(6, -30), (26, -22), (40, -14)])
        return bed_top() + g(a, 128, 112, -90) + g(wrap, 128, 72, -90) + g(line([(6, -30), (26, -22), (40, -14)], A["shirt"], 10), 128, 112, -90)
    raise KeyError(key)


def svg(key, closeness, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" role="img" aria-label="{title}">'
            f'<rect width="{W}" height="{H}" fill="{BG[closeness]}"/>{pose(key)}</svg>')
