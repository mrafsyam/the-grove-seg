# The Grove's game server

A small Node program that lets players in the same private room see each other, chat, shoot, and play tag. Players' names, chat and positions are passed on and forgotten. The only thing it keeps is the names of the four cats, which are the same for everybody who plays, also alone. They are in the Docker volume `names` (`cats.json`) and stay there when you update or restart. The game itself stays on Vercel.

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
5. In Vercel, open the project, then Settings, Environment Variables, and add `VITE_GAME_SERVER` with the value `wss://play.example.com`. Redeploy. "Play together" now shows in the menu.

## Update it

```
git pull && docker compose up -d --build
```
Add `game` at the end if you use your own web server. Players come back into their room by themselves.

## Settings

Put these in `.env` or in `compose.yaml` under `environment`.

| Name | What it does | If you leave it out |
|---|---|---|
| `ORIGINS` | Which websites may connect, with commas in between | `https://the-grove-seg.vercel.app` |
| `MOST` | Players in one room | 12 |
| `PORT` | The port inside the container | 8080 |
| `DATA` | The folder where the cats' names are kept | `/data` in Docker; without it they last until the server stops |
| `BEHIND_PROXY` | `1` when a web server sits in front, so that it counts players by their real address | off; on in `compose.yaml` |
