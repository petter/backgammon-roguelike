"""
The clear plastic a card on the table is kept in, and what it mirrors. Nothing is photographed
here: a sheet of film is so simple a thing that its shape and the light can be worked out.
"""

import math

import numpy as np
from studio import shrink

LAMPLIGHT = (1, 0.945, 0.855)


def waves(rng, shape, down, over):
    """A sheet that does not lie flat, smooth and without a pattern: about so many waves down it, and across."""
    a, b, c = np.array([(*rng.normal(size=2), rng.uniform()) for _ in range(26)]).T
    y, x = ((np.arange(n) + 0.5) / n for n in shape)
    turn = 2j * np.pi
    return (np.exp(turn * (np.outer(y, a * down) + c)) @ np.exp(turn * np.outer(b * over, x))).real / 3.6


def within(at, start, end, soft):
    """One from `start` to `end` and nothing beyond them, with an edge so soft."""
    return 1 / ((1 + np.exp(np.clip((start - at) / soft, -40, 40))) * (1 + np.exp(np.clip((at - end) / soft, -40, 40))))


def film(tall=564, wide=400, seed=29):
    """
    What the clear sheet of a sleeve mirrors, as the see-through part of a picture in the lamp's own
    colour. The sheet lies loose on the card, is drawn down to the welds at its sides and gathered
    in folds there, and gapes a little at the mouth. So the lamp looks bent in it, and comes apart
    beside the welds. All of it is measured in widths of the card.
    """
    rng = np.random.default_rng(seed)
    h, w = tall * 2, wide * 2
    y, x = (np.mgrid[0:h, 0:w] + 0.5) / w

    def slack(down, over):
        return waves(rng, (h, w), down, over)

    weld = np.minimum(x, 1 - x)
    height = 0.010 * slack(1.1, 0.8)
    folds, creases = 0.0024 * slack(6, 1) * np.exp(-weld / 0.13), 0.0005 * slack(15, 1.6) * np.exp(-weld / 0.045)
    height += np.clip(0.55 + 0.6 * slack(1.6, 0.3), 0, 1.6) * (folds + creases)
    height += 0.004 * np.exp(-y / 0.05) * (1 + 0.5 * slack(0.3, 2.2)) - 0.010 * np.exp(-weld / 0.012)
    # Each bit of it looks at another place in the room: so far across the lamp, and so far along it.
    down, over = np.gradient(height, 1 / w)
    y, x = y + 1.9 * down, x + 1.9 * over
    c, s = math.cos(math.radians(24)), math.sin(math.radians(24))
    across, along = x * c + y * s, y * c - x * s
    # The lamp, which ends before the words do begin; its glow; the wall under it; and a window.
    light = 0.52 * within(across, 0.965, 1.135, 0.010) * within(along, -0.3, 0.43, 0.022)
    light += 0.24 * within(across, 0.77, 1.27, 0.085) * within(along, -0.3, 0.52, 0.085)
    light += 0.16 * within(across, 0.995, 1.145, 0.012) * within(along, 0.47, 1.62, 0.012)
    light += 0.24 * within(across, 1.257, 1.303, 0.009) * within(along, -0.3, 1.32, 0.009)
    shine = shrink(0.38 * np.minimum(light, 1)[..., None], 2)
    # In steps too small to see, or it would not pack.
    shine = np.round(shine * 255 / 2) * 2 / 255
    return np.concatenate([np.ones((tall, wide, 3)) * LAMPLIGHT, shine], axis=-1).astype(np.float32)


# How far a sleeve reaches past the card in it, in ems of the card: at the sides, at the foot, where
# the card has slid down to the weld, and at the mouth, where the clear sheet ends a hair before
# the other. `.table-zoom-card` in `table.css` has the same.
SIDE, FOOT, HEAD, MOUTH = 0.24, 0.16, 0.44, 0.36


def sleeve(wide=640, seed=26):
    """
    The clear sheet as it is seen up close, to be laid over a card and the coloured sheet it lies on:
    the light it mirrors and the shade under it, in one see-through picture. It lies slack on the
    card, bends over its edges and runs down to the welds, and gathers in folds along them. What
    leans to the left mirrors what is to the left. So the light breaks off sharp where the sheet
    does, and a line of it runs down the edges that are turned to the lamp. Measured in ems of the card.
    """
    rng = np.random.default_rng(seed)
    long, high = 11.54 + 2 * SIDE, HEAD + 16.3 + FOOT
    dots = wide * 2 / long
    h, w = round(high * dots / 2) * 2, wide * 2
    y, x = (np.mgrid[0:h, 0:w] + 0.5) / dots

    def slack(down, over):
        return waves(rng, (h, w), down, over)

    # How far it is out from the card, whose corners are round; from the nearest weld; from the lip.
    over, down = abs(x - long / 2) - 11.54 / 2 + 0.58, abs(y - HEAD - 16.3 / 2) - 16.3 / 2 + 0.58
    out = np.hypot(np.maximum(over, 0), np.maximum(down, 0)) + np.minimum(np.maximum(over, down), 0) - 0.58
    side = np.minimum(x, long - x)
    weld, lip = np.minimum(side, high - y), y - HEAD + MOUTH
    height = -0.055 * np.minimum(0.045 * np.logaddexp(0, out / 0.045) / SIDE, 1) * (lip > 0)
    height += 0.034 * slack(1.15, 0.8) + 0.03 * np.exp(-np.maximum(lip, 0) / 0.55) * (0.6 + 0.6 * slack(0.3, 2.4))
    folds = 0.024 * slack(6.5, 1) * np.exp(-side / 1.5) + 0.0052 * slack(16, 1.6) * np.exp(-side / 0.5)
    height += np.clip(0.5 + 0.7 * slack(1.7, 0.3), 0, 1.7) * folds
    down, over = np.gradient(height, 1 / dots)
    u, v = x - 22 * over, y - 22 * down
    c, s = math.cos(math.radians(24)), math.sin(math.radians(24))
    across, along = u * c + v * s, v * c - u * s
    # The lamp, in one long sweep that runs off the sheet at both ends: brightest at the top, and
    # dim before it gets to the words. A glow about it, and a window. Then what only the slopes
    # see, off to the left and above.
    fall = np.clip((along - 1) / 7, 0, 1)
    light = within(across, 11.7, 13.4, 0.045) * (0.34 - 0.24 * fall * fall * (3 - 2 * fall))
    light += 0.05 * within(across, 10.5, 14.6, 0.45) + 0.14 * within(across, 15.6, 16.05, 0.045)
    light += 0.55 * within(u, -4.6, -0.7, 0.07) * within(v, 1.0, 10.5, 0.3)
    light += 0.42 * within(v, -5.0, -0.7, 0.07) * within(u, 1.0, 9.0, 0.3)
    light *= 0.86 + 0.14 * slack(5, 3)

    def line(at, wide):
        return np.exp(-((at / wide) ** 2))

    # Along the welds runs a groove with a ridge beside it. They and the cut edges glint here and there.
    ridges = np.maximum(0.30 * line(weld - 0.105, 0.012), 0.22 * line(weld - 0.012, 0.014)) * (0.55 + 0.45 * np.tanh(slack(3, 3)))
    # And a little of the whole room, everywhere: under plastic, black is never quite black.
    light = np.maximum(light + 0.04, ridges) * within(lip, 0, 99, 0.012)
    light = np.maximum(light, 0.5 * line(lip, 0.022) * (0.55 + 0.45 * np.tanh(1.5 * slack(0.5, 5))))
    # The gap round the card is dark, darkest against it and on the side away from the lamp.
    away = np.clip(0.8 * x / long + 0.6 * y / high - 0.2, 0, 1)
    shade = (out > 0) * np.maximum(0.10 + 0.20 * away, 0.78 * np.exp(-out / (0.045 + 0.03 * away)))
    shade = np.maximum(shade, 0.42 * line(weld - 0.075, 0.014) * (lip > 0))
    shade = np.maximum(shade, 0.5 * np.exp(lip / 0.05) * (lip < 0))
    # The light lies over the shade.
    light = np.clip(light, 0, 1)
    both = light + shade * (1 - light)
    lit = shrink(np.stack([light, both], axis=-1), 2)
    colour = np.divide(lit[..., :1], lit[..., 1:], out=np.zeros_like(lit[..., :1]), where=lit[..., 1:] > 1e-4)
    return np.concatenate([colour * LAMPLIGHT, lit[..., 1:]], axis=-1).astype(np.float32)
