#!/usr/bin/env python3
"""Builds the three landing-page Lottie icons (src/lottie/*.json) from plain Python.
Run: python3 tools/make-lottie.py   (no dependencies). Colours follow DESIGN.md."""
import json, os

NAVY = [0.106, 0.2, 0.314, 1]
RED = [0.941, 0.227, 0.165, 1]
CREAM = [0.941, 0.91, 0.847, 1]
PAPER = [0.973, 0.953, 0.91, 1]
GREY = [0.46, 0.53, 0.6, 1]
FR, W, H = 30, 120, 120

def val(v): return {"a": 0, "k": v}

def anim(points, ease=(0.2, 1, 0.4, 0)):
    """points: [(frame, value), ...] -> animated property with an ease-out feel."""
    ix, iy, ox, oy = ease
    ks = []
    for i, (t, v) in enumerate(points):
        v = v if isinstance(v, list) else [v]
        k = {"t": t, "s": v}
        if i < len(points) - 1:
            k["i"] = {"x": ix, "y": iy}
            k["o"] = {"x": ox, "y": oy}
        ks.append(k)
    return {"a": 1, "k": ks}

def tr():
    return {"ty": "tr", "p": val([0, 0]), "a": val([0, 0]), "s": val([100, 100]), "r": val(0), "o": val(100), "sk": val(0), "sa": val(0)}

def fill(c): return {"ty": "fl", "c": val(c), "o": val(100), "r": 1}
def stroke(c, w): return {"ty": "st", "c": val(c), "o": val(100), "w": val(w), "lc": 2, "lj": 2}
def rect(w, h, r, pos=(0, 0)): return {"ty": "rc", "d": 1, "s": val([w, h]), "p": val(list(pos)), "r": val(r)}
def circle(d, pos=(0, 0)): return {"ty": "el", "d": 1, "s": val([d, d]), "p": val(list(pos))}
def path(pts, closed=False):
    return {"ty": "sh", "ks": val({"i": [[0, 0]] * len(pts), "o": [[0, 0]] * len(pts), "v": [list(p) for p in pts], "c": closed})}
def trim(t0, t1):
    return {"ty": "tm", "s": val(0), "e": anim([(t0, 0), (t1, 100)], (0.3, 1, 0.5, 0)), "o": val(0), "m": 1}
def group(items): return {"ty": "gr", "it": items + [tr()]}

def layer(ind, name, pos, shapes, scale=None, op=90, rot=0):
    s = scale if scale else val([100, 100, 100])
    p = pos if isinstance(pos, dict) else val(list(pos) + [0])
    return {"ddd": 0, "ind": ind, "ty": 4, "nm": name, "sr": 1,
            "ks": {"o": val(100), "r": val(rot), "p": p, "a": val([0, 0, 0]), "s": s},
            "ao": 0, "shapes": list(reversed(shapes)), "ip": 0, "op": op, "st": 0, "bm": 0}

def pop(t0, t1=None, overshoot=108):
    t1 = t1 or t0 + 10
    return anim([(t0, [0, 0, 100]), (t1, [overshoot, overshoot, 100]), (t1 + 6, [100, 100, 100])], (0.25, 1, 0.45, 0))

def line_layer(ind, name, pos, pts, colour, width, t0, t1, op):
    return layer(ind, name, pos, [group([path(pts), stroke(colour, width), trim(t0, t1)])], op=op)

def build(name, layers, op):
    # lottie draws the first layer (and the first shape in a layer) on top, so we write bottom-to-top and reverse
    return {"v": "5.7.0", "fr": FR, "ip": 0, "op": op, "w": W, "h": H, "nm": name, "ddd": 0, "assets": [], "layers": list(reversed(layers))}

def business():
    op = 70
    L = [
        layer(1, "card", (60, 60), [group([rect(84, 60, 8), fill(PAPER)]), group([rect(84, 60, 8), stroke(NAVY, 2.5)])], pop(0, 12), op),
        layer(2, "logo", (36, 50), [group([circle(22), fill(NAVY)]), group([rect(8, 9, 1.5), fill(CREAM)])], pop(10, 20, 115), op),
        line_layer(3, "line1", (54, 45), [(0, 0), (34, 0)], NAVY, 3.5, 22, 38, op),
        line_layer(4, "line2", (54, 56), [(0, 0), (26, 0)], GREY, 3.5, 30, 44, op),
        line_layer(5, "red", (54, 69), [(0, 0), (16, 0)], RED, 4, 38, 50, op),
    ]
    return build("business", L, op)

def write():
    op = 80
    L = [
        layer(1, "doc", (60, 60), [group([rect(64, 82, 6), fill(PAPER)]), group([rect(64, 82, 6), stroke(NAVY, 2.5)])], pop(0, 12), op),
        line_layer(2, "head", (60, 36), [(-22, 0), (6, 0)], NAVY, 4, 14, 24, op),
        line_layer(3, "r1", (60, 50), [(-22, 0), (22, 0)], GREY, 3, 22, 32, op),
        line_layer(4, "r2", (60, 61), [(-22, 0), (22, 0)], GREY, 3, 30, 40, op),
        line_layer(5, "r3", (60, 72), [(-22, 0), (14, 0)], GREY, 3, 38, 48, op),
        line_layer(6, "total", (60, 86), [(-2, 0), (22, 0)], RED, 5, 50, 62, op),
    ]
    return build("write", L, op)

def send():
    op = 75
    bubble = [group([rect(76, 54, 14), fill(NAVY)]), group([path([(-30, 20), (-12, 26), (-32, 40)], True), fill(NAVY)])]
    L = [
        layer(1, "bubble", (60, 50), bubble, pop(0, 12, 110), op),
        layer(2, "doc", (45, 48), [group([rect(18, 24, 2.5), fill(CREAM)]), group([path([(-5, -4), (5, -4)]), stroke(NAVY, 2)]), group([path([(-5, 2), (2, 2)]), stroke(RED, 2.4)])], pop(12, 22, 112), op),
        layer(3, "tick1", (62, 50), [group([path([(0, 0), (5, 5), (13, -5)]), stroke(CREAM, 3.2), trim(30, 40)])], op=op),
        layer(4, "tick2", (70, 50), [group([path([(0, 0), (5, 5), (13, -5)]), stroke(CREAM, 3.2), trim(38, 48)])], op=op),
    ]
    return build("send", L, op)

def brand():
    op = 75
    page = lambda: [group([rect(56, 72, 6), fill(PAPER)]), group([rect(56, 72, 6), stroke(NAVY, 2.5)])]
    L = [
        layer(1, "back", (52, 62), page(), pop(0, 12), op, rot=-9),
        layer(2, "front", (66, 60), page(), pop(6, 18), op, rot=5),
        layer(3, "logo", (54, 40), [group([circle(18), fill(NAVY)]), group([rect(6, 7, 1.2), fill(CREAM)])], pop(18, 28, 118), op),
        line_layer(4, "l1", (66, 46), [(0, 0), (20, 0)], NAVY, 3, 28, 40, op),
        line_layer(5, "l2", (46, 66), [(0, 0), (40, 0)], GREY, 3, 34, 46, op),
        line_layer(6, "red", (46, 78), [(0, 0), (18, 0)], RED, 4, 42, 54, op),
    ]
    return build("brand", L, op)

def sign():
    op = 85
    squiggle = [(-28, 8), (-22, -6), (-16, 10), (-10, -8), (-4, 10), (2, -2), (8, 8), (14, -6), (20, 6), (28, -2)]
    L = [
        layer(1, "doc", (60, 60), [group([rect(84, 62, 8), fill(PAPER)]), group([rect(84, 62, 8), stroke(NAVY, 2.5)])], pop(0, 12), op),
        line_layer(2, "label", (60, 40), [(-30, 0), (-8, 0)], GREY, 3, 12, 22, op),
        line_layer(3, "base", (60, 78), [(-30, 0), (30, 0)], GREY, 2.5, 18, 30, op),
        layer(4, "ink", (60, 66), [group([path(squiggle), stroke(NAVY, 3.4), trim(28, 62)])], op=op),
        layer(5, "ok", (86, 38), [group([circle(14), fill(RED)]), group([path([(-3.5, 0), (-1, 3), (4, -3)]), stroke(CREAM, 2.2), trim(62, 70)])], pop(60, 70, 120), op),
    ]
    return build("sign", L, op)

def number():
    op = 80
    def card(i, h, x, t):
        top = 88 - h
        return layer(i, f"c{i}", (x, 88 - h / 2), [group([rect(26, h, 5), fill(PAPER)]), group([rect(26, h, 5), stroke(NAVY, 2.4)]),
                     group([path([(-7, -h / 2 + 10), (7, -h / 2 + 10)]), stroke(NAVY, 3)])], anim([(t, [0, 0, 100]), (t + 9, [100, 108, 100]), (t + 15, [100, 100, 100])], (0.25, 1, 0.45, 0)), op)
    L = [card(1, 34, 28, 0), card(2, 48, 60, 10), card(3, 62, 92, 20),
         line_layer(4, "up", (92, 24), [(-9, 0), (9, 0)], RED, 4.5, 36, 48, op)]
    return build("number", L, op)

def guest():
    op = 80
    L = [
        layer(1, "body", (42, 72), [group([path([(-24, 20), (-22, 2), (-12, -6), (12, -6), (22, 2), (24, 20)], True), fill(NAVY)])], pop(0, 12), op),
        layer(2, "head", (42, 44), [group([circle(24), fill(NAVY)])], pop(6, 16, 112), op),
        layer(3, "doc", anim([(18, [118, 70, 0]), (34, [86, 70, 0])], (0.2, 1, 0.4, 0)),
              [group([rect(30, 38, 4), fill(PAPER)]), group([rect(30, 38, 4), stroke(NAVY, 2.4)]), group([path([(-8, -8), (8, -8)]), stroke(GREY, 2.6)]), group([path([(-8, 0), (4, 0)]), stroke(GREY, 2.6)]), group([path([(-8, 9), (2, 9)]), stroke(RED, 3)])], op=op),
        layer(4, "ok", (92, 38), [group([circle(22), fill(RED)]), group([path([(-5, 0), (-1.5, 4), (6, -5)]), stroke(CREAM, 3), trim(46, 58)])], pop(44, 54, 118), op),
    ]
    return build("guest", L, op)

out = os.path.join(os.path.dirname(__file__), "..", "src", "lottie")
os.makedirs(out, exist_ok=True)
for name, fn in [("business", business), ("write", write), ("send", send), ("brand", brand), ("sign", sign), ("number", number), ("guest", guest)]:
    with open(os.path.join(out, f"{name}.json"), "w") as f:
        json.dump(fn(), f, separators=(",", ":"))
    print("wrote", name, os.path.getsize(os.path.join(out, f"{name}.json")), "bytes")
