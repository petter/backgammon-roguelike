"""
Paints a finished render over: thousands of brush strokes, broad ones first and finer ones only
where the picture still asks for them. Cards are printed from paintings, and a bare render on
one looks like a screen set into the paper.
"""

import numpy as np

GREY = np.array([0.3, 0.59, 0.11], dtype=np.float32)

# Each pass: how wide the brush is, in pixels of the finished picture; how far off the canvas
# must be before it touches it again; and how unevenly the paint on it is mixed.
PASSES = ((15, 0.0, 0.07), (7.5, 0.045, 0.06), (3.8, 0.075, 0.05), (2.0, 0.105, 0.03))


def soft(a, radius):
    """A Gaussian blur, for one channel or several."""
    r = max(1, int(3 * radius))
    x = np.arange(-r, r + 1)
    k = np.exp(-(x * x) / (2 * radius * radius)).astype(np.float32)
    k /= k.sum()
    p = np.pad(a, ((r, r), (r, r)) + ((0, 0),) * (a.ndim - 2), mode="edge")
    size = p.shape[:2]
    spot = np.zeros(size, dtype=np.float32)
    spot[: 2 * r + 1, : 2 * r + 1] = np.outer(k, k)
    lens = np.fft.rfft2(np.roll(spot, (-r, -r), (0, 1)))
    seen = np.fft.rfft2(p, axes=(0, 1)) * (lens[..., None] if a.ndim == 3 else lens)
    return np.fft.irfft2(seen, s=size, axes=(0, 1))[r:-r, r:-r].astype(np.float32)


def flow(a, wide, times, lean=0.3):
    """
    Which way the brush runs at every spot, in radians: along the edges near it, along those
    further off where there are none, and in one calm slant over an empty sky.
    """
    dy, dx = np.gradient(soft(a @ GREY, 0.75 * times) * times)
    edges = np.stack([dx * dx, dx * dy, dy * dy], axis=-1)
    calm = np.array([np.sin(lean) ** 2, -np.sin(lean) * np.cos(lean), np.cos(lean) ** 2]) * 8e-6
    xx, xy, yy = np.moveaxis(soft(edges, wide * 0.8) + 0.06 * soft(edges, wide * 5.6) + calm, -1, 0)
    return 0.5 * np.arctan2(2 * xy, xx - yy) + np.pi / 2


def trail(x, y, way, want, canvas, reach, most):
    """The path of one stroke: it follows the flow, and stops where its colour is not wanted."""
    h, w = way.shape
    own = want[int(y), int(x)]
    path, dx, dy = [(x, y)], 0.0, 0.0
    for _ in range(most):
        turn = way[int(y), int(x)]
        ax, ay = np.cos(turn), np.sin(turn)
        if ax * dx + ay * dy < 0:
            ax, ay = -ax, -ay
        dx, dy = 0.6 * ax + 0.4 * dx, 0.6 * ay + 0.4 * dy
        long = np.hypot(dx, dy) + 1e-6
        dx, dy = dx / long, dy / long
        x, y = x + dx * reach, y + dy * reach
        if not (0 <= x < w and 0 <= y < h):
            break
        here = want[int(y), int(x)]
        if np.abs(here - own).sum() > np.abs(here - canvas[int(y), int(x)]).sum() + 0.03:
            break
        path.append((x, y))
    if len(path) == 1:
        path.append((path[0][0] + dx * reach * 0.6, path[0][1] + dy * reach * 0.6))
    return np.array(path, dtype=np.float32)


def stroke(canvas, relief, path, half, color, hairs, grain):
    """
    Lays one stroke down, a thick line whose colour varies a little from hair to hair. `relief`
    keeps how thick the paint stands, for the light to catch.
    """
    h, w, _ = canvas.shape
    x0, y0 = np.maximum(path.min(axis=0) - half - 2, 0).astype(int)
    x1, y1 = np.minimum(path.max(axis=0) + half + 3, (w, h)).astype(int)
    if x1 <= x0 or y1 <= y0:
        return
    y, x = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    far, side = np.full(x.shape, 1e9, dtype=np.float32), np.zeros(x.shape, dtype=np.float32)
    for (ax, ay), (bx, by) in zip(path[:-1], path[1:]):
        ex, ey = bx - ax, by - ay
        t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey + 1e-6), 0, 1)
        ox, oy = x - ax - t * ex, y - ay - t * ey
        off = np.hypot(ox, oy)
        closer = off < far
        far = np.where(closer, off, far)
        side = np.where(closer, np.sign(ex * oy - ey * ox) * off, side)
    cover = np.clip((half - far) / max(0.8, half * 0.3), 0, 1) * 0.92
    at = np.clip((side / half + 1) * (len(hairs) - 1) / 2, 0, len(hairs) - 1.001)
    low = at.astype(int)
    hair = hairs[low] * (1 - at + low) + hairs[low + 1] * (at - low)
    canvas[y0:y1, x0:x1] += cover[..., None] * (color * (1 + grain * hair[..., None]) - canvas[y0:y1, x0:x1])
    ridge = 0.5 + 0.3 * hair + 0.6 * np.clip(far / half, 0, 1) ** 4
    relief[y0:y1, x0:x1] += cover * (ridge - relief[y0:y1, x0:x1])


def painted(a, times=2, grain=0.035, thick=0.05, seed=1):
    """
    `a` is a render `times` the finished size. `grain` is how far the hairs of the brush part,
    `thick` how much the paint stands out.
    """
    rng = np.random.default_rng(seed)
    h, w, _ = a.shape
    canvas, relief = soft(a, 15 * times), np.zeros((h, w), dtype=np.float32)
    for brush, slack, waver in PASSES:
        wide = brush * times
        want, way = soft(a, max(0.6, wide * 0.3)), flow(a, wide, times)
        step = max(2, round(wide * 0.68))
        y, x = np.mgrid[step // 2 : h : step, step // 2 : w : step]
        spots = np.stack([x.ravel(), y.ravel()], axis=1) + rng.uniform(-step / 2, step / 2, (x.size, 2))
        spots = np.clip(spots, 0, (w - 1, h - 1))
        off = soft(np.sqrt(((want - canvas) ** 2).sum(axis=-1)), step * 0.5)
        spots = spots[off[spots[:, 1].astype(int), spots[:, 0].astype(int)] >= slack]
        rng.shuffle(spots)
        for sx, sy in spots:
            # Lighter or darker, warmer or cooler than asked for: no brushful is quite the same.
            warm = rng.normal(0, waver * 0.4) * np.array([1.0, 0.1, -1.0])
            color = want[int(sy), int(sx)] * (1 + rng.normal(0, waver) + warm)
            path = trail(sx, sy, way, want, canvas, wide * 0.9, rng.integers(3, 7))
            stroke(canvas, relief, path, wide * rng.uniform(0.38, 0.56), color, rng.standard_normal(9), grain)
    # Lit from the upper left, like everything else on the card.
    dy, dx = np.gradient(soft(relief, 0.4 * times))
    lit = 1 + thick * np.clip((dx + dy) * 4 * times, -1, 1)
    return np.clip(canvas * lit[..., None], 0, 1)
