# The Grove's game server

A small Node program that runs the one world everybody plays in. It decides where every neighbour, cat, crow, basketball player, werewolf and the ghost is and what they do, who has which basketball and whether a shot goes in, keeps the one clock, and passes on what the players do: moving, chat, shots, tag.

Positions and chat are passed on and forgotten. Two files are kept, in the Docker volume `names`, and stay there when you update or restart:

- `cats.json`: the names of the four cats, the same for everybody.
- `players.json`: the usernames, how often each has changed character, and a salted hash of each 6-digit password. Nobody can read a password back from it. Nothing makes a backup of this file by itself. If it is damaged the server does not start, so that no username is given away twice.
- `stories.json`: which story games are on, when they start, what the admin changed in them, and how far the one being played has come.

The game itself stays on Vercel. A player who cannot reach the server plays alone.

## What you need

- A server with Docker, reachable from the internet.
- A subdomain, for example `play.example.com`, with a DNS **A record** that points to the server's IP address.

## Set it up

1. On the server, get the code and go to this folder:
   ```
   git clone https://github.com/mrafsyam/the-grove-seg.git
   cd the-grove-seg/server
   ```
2. Write your subdomain in a file called `.env`:
   ```
   echo "GAME_DOMAIN=play.example.com" > .env
   ```
3. Start it.
   - **Nothing else uses ports 80 and 443:** `docker compose up -d --build`. Caddy gets the https certificate by itself. Open ports 80 and 443 in the firewall.
   - **You already have a web server** (nginx, Traefik, Caddy, a panel): `docker compose up -d --build game`, and let your web server pass the subdomain on to `127.0.0.1:8080`. For nginx:
     ```
     location / {
       proxy_pass http://127.0.0.1:8080;
       proxy_http_version 1.1;
       proxy_set_header Upgrade $http_upgrade;
       proxy_set_header Connection "upgrade";
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_read_timeout 90s;
     }
     ```
4. Open `https://play.example.com/health` in a browser. It should say `"ok":true`.
5. In Vercel, open the project, then Settings, Environment Variables, and add `VITE_GAME_SERVER` with the value `wss://play.example.com`. Redeploy. Start now joins the shared world.

## Update it

```
git pull && docker compose up -d --build
```
Add `game` at the end if you use your own web server. Players come back by themselves. Update the server before the game when both change: an older game is told to load the page again.

The image is built from the folder above this one, because the server uses the same rules for the neighbours as the game. `data/spots.json` (where crows and the ghost can be) is made by `tools/pack-spots.mjs`; run it again when houses, trees or roads change.

## Settings

Put these in `.env` or in `compose.yaml` under `environment`.

| Name | What it does | If you leave it out |
|---|---|---|
| `ORIGINS` | Which websites may connect, with commas in between | `https://the-grove-seg.vercel.app` |
| `MOST` | Players at the same time | 40 |
| `PORT` | The port inside the container | 8080 |
| `DATA` | The folder where `cats.json`, `players.json` and `stories.json` are kept | `/data` in Docker; without it they last until the server stops |
| `ADMIN_KEY` | The password of the admin page for story games (`/admin.html` on the address of the game), at least 12 characters. Put it in `server/.env`, never in the repository. Without it nobody can change or start a story | none |
| `BEHIND_PROXY` | `1` when a web server sits in front, so that it counts players by their real address | off; on in `compose.yaml` |
