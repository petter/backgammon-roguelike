# Card art

The cards in the game are photographs of card stock that was never printed: Blender scripts
that model, light and shoot it. Nothing here ships. The results do, as WebP files:

- `src/ui/art/<card id>.webp`: the picture on each card, 624×384. Modelled and lit in Blender,
  then painted over with brush strokes, as a printed card carries a painting.
- `src/ui/stock/<rarity>.webp` and `back.webp`: the paper, 739×1043, without words.
  `src/ui/card.css` sets the words over it as text.
- `src/ui/stock/varnish.webp`, `linen.webp`, `tooth.webp` and `cut.webp`: the finish, laid over
  paper, picture and words alike. Varnish is the lamp's reflection; linen is a small tile of the
  pressed threads, and tooth one of the paper that shows through ink, seen only up close. Cut is the
  light along the edge of the card, as uneven as a blade leaves it.
- `src/ui/stock/film.webp` and `sleeve.webp`: the clear side of a sleeve, over the cards that lie
  on the table and over one looked at up close. Not photographed but worked out, from how a thin
  sheet lies between its welds: what it mirrors and, up close, the shade in the gap round the card.
- `src/ui/stock/gleam.webp`, `glare.webp` and `prism.webp`: what foil mirrors. `gleam` is for
  silver and `glare` for gold, each with a room of its own to show, and `prism` for holographic
  foil, which splits the lamp into colours. `foil.webp`, `holo.webp` and `gilt.webp` are maps of
  where a card is foil, for Rare, Epic and Legendary. The game slides the light behind the map, so
  that no two cards shine alike and a tilted card flashes.

One piece of the stock is drawn by hand: `src/ui/stock/seal.svg`, the token behind a card's kind.

## Drawing

Needs [Blender](https://www.blender.org) 5.3 or later. From the root of the repository, with
`blender` standing for wherever it is (on a Mac,
`/Applications/Blender.app/Contents/MacOS/Blender`):

```sh
blender -b --factory-startup -P art/render.py                                        # everything
blender -b --factory-startup -P art/render.py -- quake legendary                     # just these
blender -b --factory-startup -P art/render.py -- quake --draft --out /tmp/look       # a quick look
```

A draft takes a few seconds a picture, a finished one half a minute or so on a recent Mac.
The very first run is slower while Blender prepares the graphics card.

## Where things are

- `press.py`: the flat print. Ink, foil and relief for each rarity and the back, in the same em
  measures as `src/ui/card.css`. Move a panel in one and it has to move in the other.
- `stock.py`: that print as paper and foil under a lamp, and the varnish, linen and light in the
  foil by themselves.
- `plastic.py`: the sleeve. Its rims are those of `.table-zoom-card` in `src/ui/table.css`.
- `scenes/`: one function for each card's picture, listed in `SCENES` at the foot of each file.
- `paint.py`: the painter. Broad strokes first, finer ones only where the picture needs them.
- `studio.py`: sky, lamps, camera, developing. `materials.py`, `pieces.py`, `nature.py`,
  `shapes.py` and `nodes.py`: what the scenes are built from.

The light comes from the upper left, as it does over the board.

## A new card

Add a function for its picture to a file in `scenes/`, list it in `SCENES` under the card's id,
and draw it. `tests/cardArt.test.ts` fails until every card has a picture.
