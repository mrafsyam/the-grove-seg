# Built from the folder above this one (see compose.yaml), because the server runs the same neighbours as the game.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev
COPY src/*.js src/skies.json ./src/
COPY src/crowd/index.js ./src/crowd/
COPY data/world.json data/spots.json data/house-numbers.json ./data/
COPY data/stories/*.json ./data/stories/
COPY server/*.mjs ./server/
RUN mkdir /data && chown node:node /data
ENV DATA=/data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["node", "server/server.mjs"]
