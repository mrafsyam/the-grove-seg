# Ride Setia Eco Garden

A browser game: pick the father, on a Cyclone RT5 maxi scooter, or the son, on a three-wheeled kid scooter, then ride around The Grove in Setia Eco Garden, Gelang Patah, Johor.

- **Free ride** anywhere inside The Grove, out through the guardhouse (the only entrance), and down Persiaran Laman Setia to Mercanto
- A clock that runs from sunrise to night and that you can set, stop or speed up: the sky, lamps and windows follow it, and so do the neighbours, who each have a home and keep their own hours. By day most of them are out, along the road or in front of their house, where they stand about, walk through the gate and talk to whoever lives with them
- Four cats you can pick up and name: the name is on the tag at the cat's collar, and everybody who plays sees it
- Homes furnished in different ways: other sofas, living rooms and kitchens, in other colours and places, and each with its own curtains or blinds and its own colour of light
- Every car in The Grove can be driven, and the motorbikes ridden, by an adult: F to get in and out. The child is told it is too young. The three bicycles in the main park (`src/cycles.js`) are for everybody, the child too. It stays where you leave it until the page is reloaded. At night its lamps are on while you drive
- Basketball at the main park's court: a full game of four children and a grown-up from 5.30 to 7 pm, and from 7 am until then one or two of them now and then for half an hour. Two balls lie on the court, and one on the court of #313: pick one up (G) and shoot (X). They are the same balls for every player and for those who play there, so everybody sees who has one
- A delivery rider who now and then comes in through the guardhouse, stops in front of a house, sounds the horn and leaves; stand in the way and the rider waits a moment, then rides round you
- At night, three werewolves with glowing eyes that hide behind trees and parked cars, dash from one to the next and run from people, and one ghost, who stands still on a tree, a street lamp or a roof, or in the air, and is somewhere else after 15 to 30 minutes
- A stun blaster, on foot only: X or a click, the Laser button on a phone, RB on a gamepad. To aim, hold X, the right mouse button, the Laser button or the left trigger: the camera moves in over your shoulder, a crosshair and a thin beam show where the shot goes, and whoever you are on is framed with a name and distance. The mouse wheel zooms from 1.5 to 4 times. You can aim almost straight up, at the sky and the trees, and almost straight down, at a cat by your feet. Your hand is steadiest when you stand still. Every living thing that is hit cannot move for 60 seconds: neighbours, awake or in bed, players, the delivery rider, werewolves, cats, which topple over, and crows, which drop to the grass. The ghost can be hit too, from up to 90 metres: she hangs there stunned, and when it wears off she is gone
- Some street lights are broken for three to five nights at a time, and two or three in The Grove flicker
- Your own character: "Create your own" in the menu, beside Father and Son. Choose male or female, a figure, skin, face, beard, hair or headwear, clothes, colours, glasses and a backpack, and give it a name. It rides the RT5, walks and does all the moves, and other players see it with its name.
- One shared world: Start puts you in The Grove with everybody else who plays. The neighbours, cats, crows and night creatures are run by the game server, so all players see the same ones in the same place, under one clock. You choose a username (2 to 20 characters, nobody else can have it) and get a 6-digit password for your other devices. You can change character 3 times. You see each other ride, drive, walk, run and aim. Enter (or the Chat button) talks to players within 25 metres. A shot stuns another player for 10 seconds, and for 10 seconds after that shots go through them. Say hi to each other up close for a high five, play tag for three minutes, and use "Go to" to join a friend. Without the server (`VITE_GAME_SERVER`, see [server/README.md](server/README.md)) you play alone
- The kid has ten moves on the scooter, ten on foot and ten expressions: M or the smiley button opens the list, J jumps, Z crouches, and 1 to 0 change the face. Some start by themselves: running beside the scooter to set off, leaning in at speed, falling over after a hard knock, sitting down for a rest, stumbling, climbing at a wall, bending down for a cat and cheering at the finish
- The grown-up has 17 moves on foot and 11 expressions in the same list; the expressions also work on the scooter. He braces to aim, kneels when you stand still and zoom in to 3× or more, and leans in at speed
- Three cameras; keyboard, touch and gamepad controls. On a gamepad, press the right stick to name the cat you hold

Other roads are blocked off and other housing is only a backdrop.


The finished game is in `built/`: serve that folder with any web server, for example `python3 -m http.server --directory built`, and open the address it prints. `docs/grid-map.png` is the map of The Grove with lettered squares, and `review/` is the page for checking the map.

## Run it

```
npm install
npm run dev      # play locally
npm test         # handling, world, people, homes and route checks
npm run deploy   # build and publish to Cloudflare (asks you to log in the first time)
```

## Correct the map

Local fixes live in `data/corrections.json`: roads to add or remove, street names, parks, The Grove's fence and guardhouse, which roads are open, and Mercanto. After editing it:

```
npm run map:fetch   # only the first time, downloads the map
npm run map:build && npm run map:review
```

`review/index.html` is a zoomable map for marking mistakes. Its grid (A1, B1, ...) is fixed to the ground, so a cell keeps its name when the map changes; `node tools/cell.mjs F7` gives a cell's position.

Every home has a reference number, drawn on `docs/house-numbers.png`. Homes that are changed one by one are described by that number in `data/custom.json`; `node tools/customize.mjs` puts them into the world, together with what all corner lots and road corners share: open porches, mesh fences, stop signs, cabinets and the like. The world build runs it as its last step.

## How it fits together

| File | Job |
|---|---|
| `tools/build-world.mjs` | Turns map data into `data/world.json`: roads, houses, shops, trees, lamps, route |
| `src/ride.js` | Scooter, car and walking handling, and collisions |
| `src/world.js`, `src/models.js` | Ground, buildings, sky and light |
| `src/surfaces.js` | Loads the scanned materials: colour, bumps and roughness |
| `src/noise.js` | Procedural noise in the shaders: grass, dirt, tarmac, water, walls, leaves |
| `src/maps.js` | Generated normal and roughness maps |
| `src/streettree.js` | The Grove's young street trees, with stakes and mulch |
| `data/grove.json` | The Grove from its site plan: home rows, streets, parks, canal, fence |
| `src/park.js` | The small park: shelters, flower beds, bins, benches and bollards |
| `src/mound.js` | The raised main park: its height anywhere, its banks |
| `src/particles.js` | Dust, grass clippings, puddle spray, tyre smoke, floating specks, falling leaves, fireflies |
| `src/sculpt.js` | Turns soft shapes described by distance functions into smooth meshes |
| `src/motion.js` | Recorded movements for the grown-up: standing, walking, jogging, running and the moves, for men and women. Checked by `tests/motion.test.js` |
| `src/man.js`, `src/man/` | The grown-up: shaped by `tools/sculpt-man.mjs`, painted by `tools/paint-man.py`, seated at the grips or walking |
| `src/bottoms.js`, `src/leg.js`, `tools/sculpt-shoes.mjs` | Bottoms and shoes of your own character. The cloth is made in the browser from one pair of trousers, cut and widened for each style; the shoes are made by `node tools/sculpt-shoes.mjs` (`src/man/shoes.js`) |
| `tools/hairs.mjs`, `src/man/hair/` | The haircuts and hats a player can choose: made by `node tools/sculpt-man.mjs hairs [names]`, one file each, fetched when somebody wears it |
| `src/her.js`, `tools/woman/` | The woman of the character maker: her head with twelve faces, skin, eyes, the hair in a bun, and the T-shirt and arms every top is cut from (`src/man/her.js`, `her*.webp`). `tools/woman/README.md` tells how she is built |
| `tools/pack-woman.py`, `src/man/hair/long.js` | The long haircut, from a CC0 model that is not in the repository |
| `src/garments.js` | The tops a player can choose, 20 for men and 25 for women: cut and sewn from the T-shirt that the figure already has when somebody puts one on, so nothing more is fetched, and the patterns drawn on them. The child's (`src/youngrider.js`) are made from the son's shirt with the same patterns. Which are offered to whom is in `RACKS` in `src/look.js` |
| `src/look.js`, `src/wardrobe.js`, `src/maker.js` | Your own character: what can be chosen and how it is written down in a few numbers, how the grown-up is reshaped and dressed as it, and the maker in the menu. `tools/sculpt-man.mjs` also makes the haircuts and clothes (`src/man/wardrobe.js`, fetched only when needed); `tools/shoot-samples.mjs` takes the small pictures. A list in `look.js` only grows at its end, so that saved characters keep their meaning |
| `src/kidlike.js` | Father's moves on the body of the kid, so that every character has the same moves menu. Checked by `tests/kid.test.js` |
| `src/manmoves.js` | His moves on foot, such as jumping, sniping and sleeping, and the face that goes with each. Checked by `tests/manmoves.test.js` |
| `src/neighbour.js`, `src/company.js` | The neighbour who strolls near you: her looks and walk, and where she goes |
| `src/day.js` | The clock: light, sun and lit windows for each hour |
| `src/residents.js` | Who lives where, when they go out, work or sleep, and how they leave and come home |
| `src/sleep.js` | Asleep: the three postures, and the blanket that falls over them |
| `src/gait.js` | The paces: walking, jogging (1.5 times as fast) and running (3 times); how people walk, and the wave |
| `src/greet.js`, `src/bubbles.js` | Who smiles, waves, says hi or calls out to you, and the speech bubbles |
| `src/faces.js`, `src/faces.webp` | Straight-on pictures of the crowd's faces, moved into a smile by `src/person.js`; made by `tools/pack-faces.py` from `tools/mouths.json` |
| `src/walkers.js`, `src/passersby.js`, `src/crowd/`, `src/walkers/` | The 32 other neighbours: their bodies and walk, and the streets they follow |
| `src/cars.js`, `src/carpark.js`, `src/cars/` | Which porches and kerbs have a car, and drawing them: detailed close by, light far off |
| `src/drive.js`, `src/car.js` | Driving the cars of The Grove: getting in, where each one is left, corners and walls, and people stepping out of the way; the car you drive and its lamps. How it handles is `CAR` in `src/ride.js`; checked by `tests/drive.test.js` |
| `src/aim.js`, `src/crosshair.js` | Aiming the stun blaster: the view over your shoulder, zoom, a steady hand and help in following somebody; the crosshair and the frame round whoever you are on. Checked by `tests/aim.test.js` |
| `src/overhead.js` | What a shot meets above the ground: it passes over roofs and ends at the trunk or the crown of a tree. Checked by `tests/overhead.test.js` |
| `src/blaster.js`, `src/laser.js`, `src/stormgun.js` | The stun blaster: whom a shot meets and how long they are stunned; the gun in your hand, built in code from Raf's six-view picture, its lightning, the bolts and the sparks, each charge in a random colour. Checked by `tests/blaster.test.js` and `tests/stormgun.test.js` |
| `src/person.js` | Shared by all: turns a packed model into a person with bones |
| `tools/rig.py` | Shared by the newer packing scripts: reads a model, gives it bones, and draws eyes and other parts of a face on its picture |
| `src/youngrider.js` | The kid, on the scooter or on foot: the body, its bones, and how a pose finds them |
| `src/kidmoves.js` | The kid's ten moves on the scooter and his own ones on foot, each a few points through time. Checked by `tests/kid.test.js` |
| `src/kidface.js` | The kid's face: the expressions that move its skin, eyeballs, teeth, tongue and tears. Checked by `tests/kid.test.js` |
| `src/kidhair.js` | The kid's hair: curved cards with see-through tips, laid over the head. Checked by `tests/kid.test.js` |
| `src/kid/` | The kid's head and its skin (colour, bumps, shade and roughness), made by `tools/sculpt-kid-head.py` from a CC0 face model that is not in the repository, and the painted locks of hair, made by `tools/paint-kid-hair.py` |
| `src/girl.js`, `tools/sculpt-girl.mjs`, `tools/paint-girl.py` | What only the girl Kid has: the shape of her face, her plaits and her pinafore dress (`src/kid/girl.js`, fetched when needed) and her painted skin (`src/kid/girl.webp`). Which choices are for girls only is in `GIRLS` in `src/look.js` |
| `src/moves.js` | Moves for everybody you can be: easing from one pose into the next, and which move starts by itself |
| `src/input.js` | Thumb stick, looking around, gamepad feel |
| `src/parked.js` | Getting off a scooter or out of a car, the scooter you leave behind, getting back on |
| `src/crows.js` | The ten house crows of the main park: where they fly and sit, and what they look like |
| `src/cats.js`, `src/cats/` | The cats that wander about The Grove: CC0 models given bones by `tools/pack-cats.py` |
| `src/catcare.js`, `src/collar.js` | Picking a cat up, carrying it and naming it; its collar and name tag |
| `src/catnames.js` | Where the names are kept: the page's shared store when it runs as a Claude artifact, otherwise this device |
| `src/nametags.js` | The faint names over the neighbours and the cats |
| `src/run.js` | How you, the neighbours and the basketball players jog and run (all but the neighbour in `src/neighbour.js`): planted feet, push-off, heel kick, knee drive, and the arms and shoulders against them. Those whose arms do not swing, such as the sweeper with the broom, lean less |
| `src/plans.js` | The three floor plans (Maple, Pine A, Pine B): rooms, walls, doors, stairs, furniture |
| `src/homes.js` | Homes you can enter, built from those plans: gates, doors, stairs, light switches |
| `src/fittings.js` | What stands in each home: sofa, living room and kitchen, their colours, and one of three ways to set out the living room. The same home always gets the same; checked by `tests/fittings.test.js` |
| `src/pieces.js`, `src/house/` | The 44 pieces of furniture and kitchen things, packed by `tools/pack-house.py` and fetched when the first home opens |
| `src/windows.js` | Curtains or blinds, how far they are drawn, and the colour and strength of the bulbs in each home. `src/build.js` draws them on the plain copies, `src/homes.js` hangs them as cloth in the homes you can enter; checked by `tests/windows.test.js` |
| `src/court.js` | The basketball: who comes to the court and when, and the game itself, with passes, shots and rebounds; checked by `tests/court.test.js` |
| `src/balls.js`, `src/hoop.js` | The three basketballs: who has which, shared through the game server, and the flight of a shot; checked by `tests/balls.test.js` and `tests/hoop.test.js` |
| `src/jumpshot.js` | The jump shot of the players: what every joint does in each phase, and both hands kept on the ball till it goes; checked by `tests/jumpshot.test.js` |
| `src/players.js`, `src/court/` | The players and the ball, packed by `tools/pack-court.py`. The four children share one body, with another face, skin, hair, vest and pair of shoes each |
| `src/wolves.js` | The werewolves, from 8 pm to 5.30 am: what they hide behind, when they dash on, four times as fast as you walk and off the road where they can, how they flee, and when they howl |
| `src/streetlights.js` | Which street lights are out or flicker on which night |
| `src/storygame.js`, `src/storyplay.js`, `src/storycast.js`, `data/stories/`, `admin.html` | Story games: an evening in which the neighbours play a part, run by the game server and set up on the admin page. See [docs/story-games.md](docs/story-games.md). Checked by `tests/storygame.test.js` and `tests/stories.test.js`. The 110 recorded lines of the Rain story (`public/voices/rain/`) were made by Raf with Kokoro-82M, an open-source voice model |
| `src/story/`, `tools/officer/` | Officer Bakar, made in Blender from two AI-generated sheets |
| `server/` | The game server: the one world, its clock and the players (`server.mjs`), usernames (`accounts.mjs`), cat names (`cats.mjs`), chat, shots, tag and high fives (`play.mjs`) |
| `src/village.js`, `src/wire.js` | Everybody who lives here, as the server runs them, and how that is sent. `src/shared.js` shows it in the game |
| `src/account.js`, `src/username.js` | The username window, and the rules for usernames and character changes |
| `src/friends.js`, `src/online.js`, `src/others.js`, `src/mates.js`, `src/together.js` | Playing together in the game: what is sent about you, the connection, drawing the others, what you do to each other, and the panel in the menu |
| `src/ghosts.js` | The ghost, from about 7.35 pm to 6 am: where she stands, and how she fades away or drifts to another place after 15 to 30 real minutes |
| `src/delivery.js` | The delivery rider, from 8.30 am to 11 pm: the way in, the stop at a house, going round you if you stand in the way, and the way out |
| `src/creatures.js`, `src/night/`, `src/rider/` | The bodies of the werewolves, the ghost and the delivery rider, and how they move; packed by `tools/pack-night.py`, `tools/pack-crowd.py` (the ghost) and `tools/pack-rider.py`. `tests/night.test.js` checks what they do |
| `src/extras.js` | Puts the players, the delivery rider, the werewolves and the ghost into the game: loads them one by one after the start, and draws those near you |
| `src/glow.js` | Subsurface scattering: sun through leaves and grass, soft light in skin |
| `data/river.json`, `src/river.js`, `src/riverside.js` | The almost dry river: its shape below the level ground, what grows in it, its fences and the corner beside home 132 |
| `src/hills.js` | Forested hills, from outlines in `data/corrections.json` |
| `src/scatter.js` | Grass, flowers and stones that the graphics card places by itself around the rider |
| `src/sky.js`, `src/sky/`, `src/skies.json` | HDRI skies, and the light they give |
| `src/fx.js` | Soft shadows, ambient occlusion, planar reflection and the final picture (ACES Filmic tone mapping; its exposure for each time of day is `GRADE` in `src/world.js`) |
| `tools/pack-sky.py` | Packs .hdr skies into small images (needs numpy and Pillow) |
| `src/lobby.js`, `src/rifle.js`, `src/plaza.js`, `src/axes.js`, `src/menu.css` | The start screen: father (with a scoped rifle, for show only) and son posed live in a garden square that follows the game's clock, the views, the pictures on the two buttons, and the look of the panel |
| `src/rt5.js`, `src/kidscooter.js` | The two detailed scooters |
| `src/kit.js` | Curved panels, tubes and materials used by those models |
| `src/scooter.js` | The scooter you ride: a lighter copy of the lobby model, animated |
| `src/main.js` | Controls, cameras, map and menus |

## What is real and what isn't

- **From OpenStreetMap:** most roads, Mercanto's lanes, water, and Tenby's position.
- **Drawn by eye from a satellite picture:** three short streets in The Grove, its parks and cleared land, and the line of its fence.
- **Modelled on photos:** The Grove's houses and corner lots.
- **From the developer's plans:** which rows are Maple, Pine A or Pine B, and their rooms: three bathrooms each, one downstairs and two upstairs, one of those in the master bedroom. Furniture is made up, and so is which homes have a gate to the tarred back lane.
- **Guessed:** the guardhouse design, Mercanto's buildings and sign, other houses, shops, trees and lamps.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL.
Not affiliated with Cyclone, SP Setia or any school or business.

## Surfaces

The grown-up's body is [A-Pose Male Character](https://mint.gg/free-3d-models/a-pose-male-character) by Mint, released as CC0 and cut into shirt, skin and trousers by `tools/pack-man-body.py`. The face, hair, beard and ears come from two heads that Raf sent (`tools/pack-head.py`: both halves of the face are evened out, and eyes, brows and skin are painted here; the original files are not in this repository). His shoes and backpack are made for this game. Standing, walking, running, jumping and a dozen of the moves are recordings by Mesh2Motion that came with that model and with Anime Gamer Girl (both CC0), turned for his bones by `tools/pack-moves.mjs`. The neighbour is [Malay Woman in Baju Kurung](https://mint.gg/free-3d-models/malay-woman-in-baju-kurung) from the same library, also CC0.

The other neighbours are from that library too, all CC0, given bones by `tools/pack-walkers.py` and `tools/pack-crowd.py`; the file names are listed at the top of those scripts. The newest four are Anime Woman Character, Teenage Girl Character, Woman in Maxi Dress and Girl in Dress; the eyes of the last two are drawn anew with `tools/rig.py`.

The woman a player can make starts from the base body of [MakeHuman](http://www.makehumancommunity.org), CC0, shaped after two sheets that Raf sent, which are not in this repository. Her long haircut is that of [Woman in Cardigan](https://mint.gg/free-3d-models/woman-in-cardigan) from that library, CC0. The girl Kid is made from the kid, after two drawn sheets that Raf sent; they are not in this repository.

The kid's face starts from a generic adult face model (realistic-human-face.glb, CC0), reshaped to a made-up child's by `tools/sculpt-kid-head.py`; the rest of his head, his hair and his expressions are made for this game.

The basketball players are Kid Basketball Player and Basketball Player Character, the werewolf is Werewolf Creature, the ghost is Ghost Woman in White Dress and the delivery rider is Delivery Rider on Scooter, all CC0 from [the same library](https://mint.gg/free-3d-models).

The furniture and kitchen things are from there too, all CC0. Most homes have the Wicker Patio Sofa; the names of the others are listed at the top of `tools/pack-house.py`.

The way people run was studied from Anime Boy Running Pose, from the same library. That model is not in the game.

The stun blaster is built in code (`src/stormgun.js`), no model file.

The cars are CC0 models from the same library, packed by `tools/pack-cars.py`. The police car is our own, made in Blender from a picture Raf gave: `tools/police/paint.py` paints it, `tools/police/model.py` builds it, and `tools/police/export.py` and `tools/police/pictures.py` write `src/cars/police*`.

The cats are from there too, all CC0: Abyssinian Cat, Bengal Cat, Tuxedo Cat and Calico Cat.

Scanned materials, all released as CC0. From [Poly Haven](https://polyhaven.com): Asphalt Pit Lane (Dimitrios Savva), Concrete Floor 03 (Rob Tuytel, Matterfield), Red Dirt Mud 01 (Rob Tuytel), Painted Plaster Wall (Amal Kumar) and Grey Roof Tiles 02 (Rob Tuytel). From [ambientCG](https://ambientcg.com): Grass 004. Packed with `tools/pack-surfaces.py`.

## Skies

From [Poly Haven](https://polyhaven.com), released as CC0: Sunflowers (Sergej Majboroda, Jarod Guest) by day, chosen because it is closest to a humid Malaysian afternoon, Belfast Sunset at dusk and Qwantani Moon Noon at night, all in their Pure Sky versions.
