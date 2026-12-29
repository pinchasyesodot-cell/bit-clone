FROM node:26-alpine AS build

WORKDIR /src/app

COPY package*.json ./

RUN npm ci

COPY . .

# Defaults for docker compose on this machine; another setup can pass --build-arg to change them.
ARG API_URL=http://nginx
ARG NEXT_PUBLIC_SOCKET_URL=http://localhost
ENV API_URL=$API_URL
ENV NEXT_PUBLIC_SOCKET_URL=$NEXT_PUBLIC_SOCKET_URL

RUN npm run build


FROM node:26-alpine AS production

WORKDIR /src/app

ENV NODE_ENV=production
ENV PORT=3000
# Listen on every interface, not only inside the container.
ENV HOSTNAME=0.0.0.0

# The standalone server, plus the files it serves.
COPY --from=build --chown=node:node /src/app/.next/standalone ./
COPY --from=build --chown=node:node /src/app/.next/static ./.next/static
COPY --from=build --chown=node:node /src/app/public ./public

USER node

EXPOSE 3000

CMD ["node", "server.js"]
