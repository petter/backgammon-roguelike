"""
Draws the cards with Blender. Run from the root of the repository:

  blender -b --factory-startup -P art/render.py -- [names...] [--draft] [--out folder]

A name is a card's id, a rarity, `back`, `varnish`, `linen`, `tooth`, `film`, `sleeve`, `gleam`,
`glare`, `prism`, `foil` or `gilt`; without any, everything is drawn. The pictures go straight into src/ui.
`--draft` makes quick, rough ones, and `--out` puts them somewhere else.
"""

import importlib
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
# No compiled copies left lying in the repository.
sys.dont_write_bytecode = True

import paint
import plastic
import press
import stock
import studio

BOOKS = ("scenes.dice", "scenes.board", "scenes.hexes", "scenes.gambits")
# Which rarity each map of foil is taken from. Rare and Epic are stamped alike.
FOILED = {"foil": "rare", "holo": "epic", "gilt": "legendary"}


def picture(scene, draft):
    studio.reset()
    look = scene() or {}
    samples, after = look.pop("samples", 112), look.pop("after", None)
    times = 1 if draft else 2
    shot = studio.shoot(40 if draft else samples, times)
    if after:
        shot = after(shot)
    canvas = paint.painted(studio.develop(shot, **look), times)
    return studio.printed(studio.shrink(canvas, times))


def paper(name, draft):
    samples, times = (40, 1) if draft else (96, 2)
    if name == "linen":
        return stock.linen()
    if name == "tooth":
        return stock.specks()
    if name == "cut":
        return stock.cut()
    if name in ("film", "sleeve"):
        return getattr(plastic, name)()
    if name in FOILED:
        return stock.foiled(FOILED[name])
    if name in ("varnish", "gleam", "glare", "prism"):
        shot = getattr(stock, name)(samples, times)
    else:
        shot = stock.lit(press.back() if name == "back" else press.front(name), samples, times)
    return studio.shrink(shot, times)


def main():
    given = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    out = os.path.join(HERE, "..", "src", "ui")
    if "--out" in given:
        at = given.index("--out")
        out = given[at + 1]
        del given[at : at + 2]
    draft = "--draft" in given
    scenes = {}
    for book in BOOKS:
        scenes.update(importlib.import_module(book).SCENES)
    papers = [*press.STYLES, "back", "varnish", "linen", "tooth", "cut", "film", "sleeve", "gleam", "glare", "prism", *FOILED]
    for name in [a for a in given if a != "--draft"] or [*papers, *scenes]:
        start = time.time()
        folder = os.path.join(out, "stock" if name in papers else "art")
        os.makedirs(folder, exist_ok=True)
        shot = paper(name, draft) if name in papers else picture(scenes[name], draft)
        # Threads are seen so faintly that they can be packed small, and light in foil nearly so.
        quality = {"linen": 60, "gleam": 60, "glare": 60, "prism": 60, "sleeve": 80}.get(name, 91)
        studio.save(shot, os.path.join(folder, f"{name}.webp"), quality)
        print(f"[{name}] {time.time() - start:.1f}s", flush=True)


main()
