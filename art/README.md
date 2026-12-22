# Card art

The cards in the game are photographs of card stock that was never printed: Blender scripts
that model, light and shoot it. Nothing here ships. The results do, as WebP files:

- `src/ui/art/<card id>.webp`: the picture on each card, 624×384.
- `src/ui/stock/<rarity>.webp` and `back.webp`: the paper, 739×1043, without words.
  `src/ui/card.css` sets the words over it as text.
- `src/ui/stock/varnish.webp` and `linen.webp`: the finish, laid over paper, picture and words
  alike. Varnish is the lamp's reflection; linen is a small tile of the pressed threads.

## Drawing

Needs [Blender](https://www.blender.org) 5.3 or later. From the root of the repository, with
`blender` standing for wherever it is (on a Mac,
`/Applications/Blender.app/Contents/MacOS/Blender`):

```sh
blender -b --factory-startup -P art/render.py                                        # everything
blender -b --factory-startup -P art/render.py -- quake legendary                     # just these
blender -b --factory-startup -P art/render.py -- quake --draft --out /tmp/look       # a quick look
```

A draft takes a few seconds a picture, a finished one up to half a minute on a recent Mac.
The very first run is slower while Blender prepares the graphics card.

## Where things are

- `press.py`: the flat print. Ink, foil and relief for each rarity and the back, in the same em
  measures as `src/ui/card.css`. Move a panel in one and it has to move in the other.
- `stock.py`: that print as paper and foil under a lamp, and the varnish and linen by themselves.
- `scenes/`: one function for each card's picture, listed in `SCENES` at the foot of each file.
- `studio.py`: sky, lamps, camera, developing. `materials.py`, `pieces.py`, `nature.py`,
  `shapes.py` and `nodes.py`: what the scenes are built from.

The light comes from the upper left, as it does over the board.

## A new card

Add a function for its picture to a file in `scenes/`, list it in `SCENES` under the card's id,
and draw it. `tests/cardArt.test.ts` fails until every card has a picture.
