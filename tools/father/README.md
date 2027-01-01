# How Father is made

Father is built by these scripts, from nothing but measurements and one free base model. They write `src/man/father.js`, `father.webp`, `father-n.jpg` and `father-r.webp`. The game puts him together in `src/father.js`.

The target for the body is the set of sheets Raf sent on 1 January 2027: twelve angles and two close-ups. The target for the head is the picture of his head from twelve angles that came after them. No picture is kept here or read by any script. Every line and colour was measured on the pictures and written down as a number.

`likeness.npz` holds the last step of the head: how far each of its points still had to go, in hundredths of a millimetre, so that 478 places on the face and the outline agree with the picture in all twelve views at once, and the soft bumps that do the same for the outline of the hair. `head.py` and `hair.py` read it.

## To build him again

1. `pip install numpy scipy numba opencv-python-headless pillow xatlas fast-simplification meshoptimizer`
2. The base body, teeth and face movements come from MakeHuman, released as CC0. The Python package `anny` 0.6.2 carries them: `pip download anny==0.6.2 --no-deps`, unpack the wheel as you would a zip file, and point `ANNY` at the folder `anny/data` in it.
3. `ANNY=/path/to/anny/data sh tools/father/build.sh /tmp/father` takes about five minutes on four cores. Everything in between stays in the work folder. With `paint` as the last word, only the painting runs again.

## What each script does

| Script | What it makes |
| --- | --- |
| `body.py`, `teeth.py`, `head.py`, `lid.py` | his body, teeth, head and eyelids, pulled to the measured outline |
| `jeans2.py`, `collar.py`, `side.py`, `folds.py`, `drape.py` | the clothes on him. `jeans-drape.npz` and `shirt-drape.npz` are the cloth as it came to rest in one run each |
| `pack.py`, `straps.py`, `shoe.py` | the backpack, its straps and the shoes |
| `hair.py`, `comb.py`, `lines.py`, `lowhair.py` | the combed hair |
| `faces.py` | his twelve faces |
| `rig.py` | the bones, and what each point follows |
| `low.py`, `low2.py`, `lowarm.py`, `lowhead.py`, `lowstraps.py`, `slim.py`, `faceuv.py` | the light meshes the game gets, laid flat |
| `packuv.py`, `skin.py`, `paint.py`, `bake.py`, `bakehead.py`, `compose.py` | the painting: colour, relief, roughness and the light that reaches each place |
| `export.py` | the file for the game, with a lighter version for players further away |

`mh.py`, `scene.py`, `sdf.py` and `clip.py` are the tools the others share. The pictures `scene.save` writes as `.json` are only for looking at a step.
