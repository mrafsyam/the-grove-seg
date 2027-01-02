# How the woman of the character maker is made

These scripts write `src/man/her.js`, `her.webp`, `her-r.webp` and `her-hair.webp`. The game puts her together in `src/her.js`; the clothes still come from `src/garments.js` and the haircuts from the wardrobe.

The target is the pair of sheets Raf sent on 2 January 2027: one of her whole figure and one of her head, six views each. No picture is kept here or read by any script. What was measured on them is written down as numbers, in the scripts, in `points.npz` (places on the face) and in `head.npz` (the shape of her head, in hundredths of a millimetre).

## To build her again

1. `pip install numpy scipy numba pillow meshoptimizer scikit-image`
2. The base body, teeth and face movements come from MakeHuman, released as CC0, through the Python package `anny` 0.6.2: see `tools/father/README.md`.
3. `ANNY=/path/to/anny/data sh tools/woman/build.sh /tmp/woman` takes about two minutes. Everything in between stays in the work folder.

## What each script does

| Script | What it makes |
| --- | --- |
| `measure.mjs` | her joints and trousers, from the wardrobe of the game |
| `her.py`, `head2.py`, `lid.py` | the base body, her head and the lids on her eyes |
| `faces.py` | her twelve faces |
| `hair.py` | the hair combed back into a bun, and its strands |
| `skin.py`, `bakeher.py` | the painting: colour, brows, roots of the hair, roughness, and the light that reaches each place |
| `torso.py`, `limbs.py` | her body, the T-shirt that hangs on it, her arms, and the bones they follow |
| `inverse.mjs` | takes shirt and arms to the figure that `src/wardrobe.js` reshapes into all builds |
| `charts.py`, `mesh.py`, `pack.py` | the head laid flat, the light meshes, and the file for the game |

`ren.py` draws a mesh, to look at a step. `mh.py`, `body.py`, `clip.py`, `scene.py`, `sdf.py` and `teeth.py` are Father's, in `tools/father`.
