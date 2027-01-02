# Story games

A story game is an evening in The Grove in which the neighbours play a part. The game server runs it, so everybody who plays is in the same story and shares the same evidence. The first one is "The House That Kept the Rain" (`data/stories/rain.json`).

Without a story the game is as it always was.

## For the admin

Open `/admin.html` on the address of the game and give the admin password. It is `ADMIN_KEY` in `server/.env` on the game server.

| On the page | What it does |
| --- | --- |
| On and off | Only a story that is on can start. Switching it off stops it for everybody |
| Start now | The clock runs to the evening of the story in 20 seconds, and the neighbours gather |
| Planned start | Once, every day or every week. It waits up to half an hour for enough players |
| Skip, give all the evidence, stop | While it is played, for trying it out or helping players along |
| Settings, neighbours and lines | How long it lasts, how many talks are needed, what everybody says |
| Whole story | The file itself, to download, change or replace |
| Make a new story from this one | A copy with a name of its own, which is how the next story begins |

Mistakes are told in plain words before anything is saved. Changes are kept on the server. The version that came with the game stays, and can be brought back.

## How a story is written

One JSON file. `src/storycheck.js` checks it.

- `title`, and `credit` for the voices.
- `settings`: the numbers and switches of the Settings page, and `voices`, the folder of the recordings under `public/`.
- `scenario`: `worldStart` and `worldEnd` on the clock of The Grove, the `officer`, the `victim` (kept out of sight until the end), `extras` who only stand somewhere, the `opening`, and the `timeline`. What can happen in the timeline: `gather`, `routes`, `lights`, `say`, `note`. With `if` it only happens once that track is solved.
- `places`: a name for a spot, either `court: [right, forward]` in metres from the middle of the basketball court, or `x` and `z`. `house 14 gate` always works, with the numbers of `docs/house-numbers.png`.
- `neighbors`: `name` is a neighbour's name in the game. `plays` is the neighbour who takes the part when the name differs. `look` makes somebody new, as a code of the character maker. Each has `dialogue`, a `route` and perhaps a `clue`.
- `puzzle`: the `clues`, and the `tracks` that need them. A track with an `answer` is a number that the players tell the officer. `finale` is the house, the ghost's lines and the ending. `timeUp` is said when nobody solves it.
- `rumorStages`: what people whisper, which changes as evidence comes in.

Every spoken line is a text, or `{ "text": "...", "voice": "L004" }` with the name of its recording. A line without a recording is shown as text only.

## How it works

| File | Job |
| --- | --- |
| `src/storygame.js`, `src/storypaths.js` | The story being played: clock, parts, ways, clues, finale. No rendering |
| `server/stories.mjs` | Which stories there are, the admin's password, plans, and what is kept in `stories.json` |
| `src/storyplay.js`, `src/storyplay.css` | What the player sees: notice, talking, voices, evidence board, map marks, ending |
| `src/storycast.js`, `src/story/`, `tools/officer/` | The people who are only there during a story |
| `admin.html`, `src/admin.js`, `src/admin.css` | The admin page |

A game that was going on continues after a restart of the server, if that took less than three hours.
