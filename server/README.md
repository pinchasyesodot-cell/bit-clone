# server

The back end of bit-clone: three services behind one nginx gateway, talking over RabbitMQ.

| Service           | What it does                                                   | Through nginx                               |
| ----------------- | -------------------------------------------------------------- | ------------------------------------------- |
| `user-service`    | signup, login (cookie), user search                            | `/api/users`                                |
| `saga-service`    | transfers (the saga orchestrator), money requests, Socket.IO   | `/api/saga`, `/api/requests`, `/socket.io/` |
| `account-service` | accounts and balances; runs the debit, credit and refund steps | `/api/accounts`                             |

Each service has its own README with its API and settings.

## Run everything

From this folder:

```
cp .env.example .env                                         # then fill in the four secrets
cp user-service/.env.docker.example user-service/.env.docker
cp saga-service/.env.docker.example saga-service/.env.docker
cp account-service/.env.docker.example account-service/.env.docker
docker compose up -d --build
```

The API is at `http://localhost`, the RabbitMQ management UI at `http://localhost:15672` (localhost only). Every new account starts with 10,000 ₪ (`OPENING_BALANCE`, set in `account-service/.env.docker`).

After changing `nginx/default.conf`, reload it: `docker compose exec nginx nginx -s reload`.

User IDs are 9-digit strings. Users saved before that change have a numeric ID and cannot log in; to start from empty databases run `docker compose down -v` (this deletes all local data).

## Seed data

```
node scripts/seed.mjs
```

Signs up 12 users through the API (so each gets an account, as a real signup does) and opens 5 requests between them. All of them have the password `Test1234!`. Running it again changes nothing.

## End-to-end check

```
node scripts/e2e.mjs
```

Runs against the stack through nginx, with new random users each time: signup and login with the cookie, search, opening balance, a request approved and completed, a request declined, a double approve that moves the money once, a direct transfer with an Idempotency-Key, a refund when the receiver's account is frozen, Socket.IO events on both sides, the failed-login limit and logout. It needs `npm ci` in `saga-service` (for `socket.io-client`) and the `db-account` container (to freeze an account).

## Code shared between the services

A few small files are copied into every service that needs them (token reading, `validateToken`, `wrapAsync`, the logger, error helpers and more). The list is in `scripts/check-shared.mjs`, which fails when a copy differs:

```
node scripts/check-shared.mjs                      # check (CI runs this too)
node scripts/check-shared.mjs --fix saga-service   # copy saga-service's version to the others
```

Copies were chosen over a shared npm package for now: each service is built as its own Docker image from its own folder, and a package would need workspaces and a build context at the `server` level. The check keeps the copies from drifting until that is worth it.

A change to a shared file goes in one PR that updates every copy, the one exception to one service per PR.
