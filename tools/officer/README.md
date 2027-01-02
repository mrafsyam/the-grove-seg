# How Officer Bakar is made

Officer Bakar, of the Rain story, is built in Blender 5.3.1 from two AI-generated sheets that Raf sent on 2 January 2027: his body from six angles and his head from six angles. The sheets are not kept here. The scripts write `src/story/officer.js` and its three pictures. `src/storycast.js` puts him together in the game.

The badges, ribbons and crest are drawn by `pics.py`. They are made up, and no real police crest is used.

## To build him again

1. `pip install bpy==5.3.1 numpy scipy opencv-python-headless pillow`, and `mediapipe==0.10.18` in an environment of its own.
2. The base body comes from MakeHuman (CC0). `pip download anny==0.6.2 --no-deps`, unpack the wheel like a zip file, and point `ANNY` at the folder `anny/data` in it.
3. Put the two sheets in a work folder as `body.png` and `head.png`, go into that folder, and set `OFFICER_WORK` to it.
4. Run, in this order: `mpd.py`, `fit.py`, `headtex.py`, `pics.py`, `garments.py`, `build.py`, `export.py`.

| Script | What it makes |
| --- | --- |
| `base.py` | his build, from the MakeHuman body |
| `mpd.py`, `fit.py` | the points of the face in each view of the sheet, and the head pulled to them |
| `head.py`, `headtex.py` | the head with its light mesh, and the sheet laid on it as its picture |
| `pics.py` | badges, ribbons and the name tag |
| `garments.py` | shirt, trousers, beret, belt, shoes and watch |
| `build.py` | everything put together in Blender, laid flat and painted. It saves `officer.blend` |
| `export.py` | the bones, what each point follows, and the files for the game |
| `rend.py` | quick pictures of a step |
