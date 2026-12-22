"""
Draws the cards with Blender. Run from the root of the repository:

  blender -b --factory-startup -P art/render.py -- [names...] [--draft] [--out folder]

A name is a card's id, a rarity, `back`, `varnish` or `linen`; without any, everything is
drawn. The pictures go straight into src/ui. `--draft` makes quick, rough ones, and `--out`
puts them somewhere else.
"""

import importlib
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
# No compiled copies left lying in the repository.
sys.dont_write_bytecode = True

import press
import stock
import studio

BOOKS = ("scenes.dice", "scenes.board", "scenes.hexes", "scenes.gambits")


def picture(scene, draft):
    studio.reset()
    look = scene() or {}
    samples, after = look.pop("samples", 112), look.pop("after", None)
    times = 1 if draft else 2
    shot = studio.shoot(40 if draft else samples, times)
    if after:
        shot = after(shot)
    return studio.printed(studio.shrink(studio.develop(shot, **look), times))


def paper(name, draft):
    samples, times = (40, 1) if draft else (96, 2)
    if name == "linen":
        return stock.linen()
    if name == "varnish":
        shot = stock.varnish(samples, times)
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
    papers = [*press.STYLES, "back", "varnish", "linen"]
    for name in [a for a in given if a != "--draft"] or [*papers, *scenes]:
        start = time.time()
        folder = os.path.join(out, "stock" if name in papers else "art")
        os.makedirs(folder, exist_ok=True)
        shot = paper(name, draft) if name in papers else picture(scenes[name], draft)
        studio.save(shot, os.path.join(folder, f"{name}.webp"))
        print(f"[{name}] {time.time() - start:.1f}s", flush=True)


main()
