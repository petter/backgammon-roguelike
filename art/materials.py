"""What things in the pictures are made of."""

from nodes import material


def ivory(tone=(0.86, 0.76, 0.57), seed=0.0):
    """Old bone: warm, a little uneven, light sinking in at the edges."""

    def build(t):
        cloud = t.noise(1.7, t.coords(loc=(seed, seed, 0)), detail=4)
        stain = t.noise(6, t.coords(loc=(0, seed, seed)), detail=8, rough=0.7)
        base = t.ramp(cloud, [(0.3, tuple(c * 0.86 for c in tone)), (0.68, tone)])
        aged = t.mix(t.ramp(stain, [(0.55, 0.0), (0.8, 0.45)]), base, (0.52, 0.36, 0.19))
        return {
            "Base_Color": aged,
            "Roughness": t.ramp(stain, [(0.3, 0.22), (0.75, 0.42)]),
            "Normal": t.bump(t.noise(40, detail=3), 0.04, 0.02),
        }

    return material(
        "ivory",
        build,
        Subsurface_Weight=0.22,
        Subsurface_Radius=(1.0, 0.55, 0.3),
        Subsurface_Scale=0.07,
        Coat_Weight=0.35,
        Coat_Roughness=0.1,
    )


def ebony():
    def build(t):
        vein = t.noise(3, t.coords(scale=(1, 5, 5)), detail=8, warp=0.6)
        return {
            "Base_Color": t.ramp(vein, [(0.4, (0.008, 0.007, 0.01)), (0.7, (0.035, 0.03, 0.036))]),
            "Roughness": t.ramp(vein, [(0.3, 0.2), (0.8, 0.36)]),
        }

    return material("ebony", build, Coat_Weight=0.8, Coat_Roughness=0.08)


def lacquer(color, rough=0.25):
    return material("lacquer", Base_Color=color, Roughness=rough, Coat_Weight=1.0)


def gold(tone=(1.0, 0.61, 0.19), rough=0.2, worn=0.5):
    """Gold that has been handled: dull in the hollows, bright along the edges."""

    def build(t):
        smear = t.noise(5, detail=8, rough=0.65)
        grime = t.ramp(smear, [(0.35, 0.0), (0.75, worn)])
        base = t.mix(grime, tone, tuple(c * 0.55 for c in tone))
        lit = t.mix(t.edges(0.5, 0.58), base, (1.0, 0.8, 0.45))
        scratch = t.noise(9, t.coords(scale=(1, 14, 3), rot=(0.4, 0.3, 0.7)), detail=6)
        return {
            "Base_Color": lit,
            "Roughness": t.ramp(smear, [(0.3, rough * 0.7), (0.75, rough * 1.9)]),
            "Normal": t.bump(scratch, 0.05, 0.02),
        }

    return material("gold", build, Metallic=1.0)


def steel(tone=(0.62, 0.63, 0.65), rough=0.26, grain=(1, 30, 30)):
    def build(t):
        brushed = t.noise(6, t.coords(scale=grain), detail=6)
        smear = t.noise(4, detail=6)
        return {
            "Base_Color": t.mix(t.ramp(smear, [(0.4, 0.0), (0.8, 0.5)]), tone, (0.3, 0.29, 0.28)),
            "Roughness": t.ramp(smear, [(0.3, rough), (0.8, rough * 1.8)]),
            "Normal": t.bump(brushed, 0.09, 0.02),
        }

    return material("steel", build, Metallic=1.0)


def iron(tone=(0.075, 0.076, 0.085), rust=0.35, pits=0.5):
    """Cast or forged iron: pitted, rusting in patches, rubbed bright along its edges."""

    def build(t):
        lumps = t.noise(4.5, detail=10, rough=0.62)
        fine = t.noise(26, detail=6, rough=0.7)
        patch = t.ramp(t.noise(2.6, t.coords(loc=(4, 1, 7)), detail=10, rough=0.7),
                       [(0.52, 0.0), (0.7, rust)])
        body = t.mix(patch, tone, t.ramp(fine, [(0.3, (0.09, 0.03, 0.012)), (0.7, (0.3, 0.11, 0.035))]))
        worn = t.mix(t.edges(0.505, 0.57), body, (0.42, 0.42, 0.44))
        height = t.math("ADD", t.math("MULTIPLY", lumps, 0.7), t.math("MULTIPLY", fine, 0.3))
        return {
            "Base_Color": worn,
            "Metallic": t.math("SUBTRACT", 0.95, patch, clamp=True),
            "Roughness": t.ramp(fine, [(0.3, 0.36), (0.75, 0.62)]),
            "Normal": t.bump(height, pits, 0.06),
        }

    return material("iron", build)


def wood(light=(0.36, 0.17, 0.07), dark=(0.09, 0.035, 0.014), polish=0.2, along="X", seed=0.0, scale=1.0):
    """Long-grained timber. The grain runs along one of the object's own axes."""

    def stretch(run, cross):
        axes = {"X": (run, cross, cross), "Y": (cross, run, cross), "Z": (cross, cross, run)}
        return tuple(a * scale for a in axes[along])

    def build(t):
        shift = (seed * 3.1, seed * 1.7, seed * 2.3)
        rings = t.noise(1.0, t.coords(scale=stretch(0.35, 2.6), loc=shift), detail=4, warp=1.4)
        bands = t.math("FRACT", t.math("MULTIPLY", rings, 7.0))
        fibre = t.noise(1.0, t.coords(scale=stretch(1.6, 46), loc=shift), detail=10, rough=0.7)
        pores = t.noise(1.0, t.coords(scale=stretch(5, 130), loc=shift), detail=4, rough=0.6)
        grain = t.math("ADD", t.math("MULTIPLY", bands, 0.42), t.math("MULTIPLY", fibre, 0.62))
        body = t.ramp(grain, [(0.22, dark), (0.52, tuple((a + b) / 2 for a, b in zip(light, dark))), (0.82, light)])
        pored = t.mix(t.ramp(pores, [(0.6, 0.0), (0.72, 0.75)]), body, tuple(c * 0.35 for c in dark))
        worn = t.mix(t.math("MULTIPLY", t.edges(0.51, 0.6), 0.5), pored, tuple(min(1, c * 1.7) for c in light))
        height = t.math("SUBTRACT", fibre, t.math("MULTIPLY", t.ramp(pores, [(0.58, 0.0), (0.72, 1.0)]), 0.6))
        return {
            "Base_Color": worn,
            "Roughness": t.ramp(fibre, [(0.3, 0.62 - polish), (0.75, 0.8 - polish)]),
            "Normal": t.bump(height, 0.35, 0.03),
        }

    return material("wood", build, Coat_Weight=polish, Coat_Roughness=0.22)


def felt(color=(0.012, 0.09, 0.045), nap=1.0):
    """Baize: a deep matt nap that catches light at a glancing angle."""

    def build(t):
        mottle = t.noise(1.3, detail=5)
        fuzz = t.noise(120, detail=4, rough=0.8)
        strands = t.noise(1.0, t.coords(scale=(38, 160, 60), rot=(0, 0, 0.5)), detail=5, rough=0.75)
        height = t.math("ADD", t.math("MULTIPLY", fuzz, 0.5), t.math("MULTIPLY", strands, 0.5))
        tone = t.ramp(height, [(0.32, tuple(c * 0.4 for c in color)), (0.62, tuple(min(1, c * 1.55) for c in color))])
        return {
            "Base_Color": t.mix(t.ramp(mottle, [(0.35, 0.0), (0.7, 0.4)]), tone, tuple(c * 0.55 for c in color)),
            "Normal": t.bump(height, 0.75 * nap, 0.05),
        }

    return material("felt", build, Roughness=0.95, Sheen_Weight=0.35, Sheen_Roughness=0.4,
                    Sheen_Tint=tuple(min(1, c * 5 + 0.1) for c in color))


def points(cloth=(0.006, 0.066, 0.03), pale=(0.4, 0.27, 0.1), red=(0.13, 0.006, 0.008), pitch=1.3, near=-3.4, far=2.5):
    """The baize of the board, with its long points let into it by turns pale and red, tips away from us."""

    def build(t):
        fuzz = t.noise(120, detail=4, rough=0.8)
        strands = t.noise(1.0, t.coords(scale=(38, 160, 60), rot=(0, 0, 0.5)), detail=5, rough=0.75)
        height = t.math("ADD", t.math("MULTIPLY", fuzz, 0.5), t.math("MULTIPLY", strands, 0.5))
        place = t.math("ADD", t.math("DIVIDE", t.axis("X"), pitch), 100.5)
        aside = t.math("MULTIPLY", t.math("ABSOLUTE", t.math("SUBTRACT", t.math("FRACT", place), 0.5)), pitch)
        half = t.math("MULTIPLY", t.math("DIVIDE", t.math("SUBTRACT", far, t.axis("Y")), far - near), pitch * 0.47)
        odd = t.math("GREATER_THAN", t.math("MODULO", t.math("FLOOR", place), 2.0), 0.5)
        base = t.mix(t.math("LESS_THAN", aside, half), cloth, t.mix(odd, pale, red))
        return {"Base_Color": t.mix(1.0, base, t.ramp(height, [(0.32, 0.42), (0.62, 1.0)]), "MULTIPLY"),
                "Normal": t.bump(height, 0.7, 0.05)}

    return material("points", build, Roughness=0.95, Sheen_Weight=0.05, Sheen_Roughness=0.4, Specular_IOR_Level=0.1)


def cloth(color, sheen=1.0, folds=0.0, gloss=0.5):
    def build(t):
        weave = t.noise(90, detail=3)
        return {
            "Base_Color": t.ramp(t.noise(3, detail=5), [(0.35, tuple(c * 0.6 for c in color)), (0.7, color)]),
            "Normal": t.bump(weave, 0.3, 0.02),
        }

    return material("cloth", build, Roughness=0.85, Specular_IOR_Level=gloss, Sheen_Weight=sheen, Sheen_Roughness=0.35,
                    Sheen_Tint=tuple(min(1, c * 2.4 + 0.12) for c in color))


def leather(color, gloss=0.4, scale=16):
    def build(t):
        cells = t.voronoi(scale, t.coords(), feature="DISTANCE_TO_EDGE")
        crease = t.noise(4, detail=8, rough=0.65)
        body = t.ramp(crease, [(0.3, tuple(c * 0.55 for c in color)), (0.7, color)])
        worn = t.mix(t.math("MULTIPLY", t.edges(0.505, 0.58), 0.6), body, tuple(min(1, c * 2.4 + 0.05) for c in color))
        height = t.math("ADD", t.math("MULTIPLY", t.ramp(cells, [(0.0, 0.0), (0.12, 1.0)]), 0.35), crease)
        return {
            "Base_Color": worn,
            "Roughness": t.ramp(crease, [(0.3, 0.62 - gloss * 0.5), (0.8, 0.8 - gloss * 0.5)]),
            "Normal": t.bump(height, 0.28, 0.05),
        }

    return material("leather", build, Coat_Weight=gloss * 0.6, Coat_Roughness=0.3)


def earth(color, rough=0.95, lumps=0.8, scale=3.0):
    def build(t):
        big = t.noise(scale, detail=12, rough=0.65)
        fine = t.noise(scale * 14, detail=6, rough=0.75)
        height = t.math("ADD", t.math("MULTIPLY", big, 0.75), t.math("MULTIPLY", fine, 0.25))
        return {
            "Base_Color": t.ramp(height, [(0.34, tuple(c * 0.38 for c in color)), (0.66, color)]),
            "Normal": t.bump(height, lumps, 0.12),
        }

    return material("earth", build, Roughness=rough)


def ice(tint=(0.62, 0.88, 1.0)):
    def build(t):
        crack = t.noise(3.2, detail=10, rough=0.7, warp=1.5)
        return {
            "Roughness": t.ramp(crack, [(0.4, 0.02), (0.72, 0.4)]),
            "Normal": t.bump(crack, 0.35, 0.08),
        }

    return material("ice", build, Base_Color=tint, IOR=1.31, Transmission_Weight=1.0)
