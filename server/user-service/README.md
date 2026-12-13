# user-service

Registers users, logs them in and issues the JWT that the other services trust.

## API

| Method | Path                 | Auth  | Body or query                                                           | Success                                                                                   |
| ------ | -------------------- | ----- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| POST   | `/api/users`         | none  | `{ userId (9 digits, a string), userName, password (6-72 characters) }` | `201` with the user                                                                       |
| POST   | `/api/users/login`   | none  | `{ userId, password }`                                                  | `200` with `{ userId, userName }`, the `token` cookie and `Authorization: Bearer <token>` |
| POST   | `/api/users/logout`  | none  | none                                                                    | `204`, and the `token` cookie is cleared                                                  |
| GET    | `/api/users`         | token | query: `search`, `ids`, `limit`                                         | `200` with `[{ userId, userName }]`                                                       |
| GET    | `/api/users/profile` | token | none                                                                    | `200` with the user                                                                       |
| GET    | `/health`            | none  | none                                                                    | `200`, or `503` when the database is down                                                 |

`userId` is the 9 digits of an ID card as a string, so `"012345678"` keeps its leading 0. A number is rejected.

### Login

The token is valid for 1 hour. Login sets it in an `httpOnly` cookie named `token` (`SameSite=Lax`, `Secure` when `COOKIE_SECURE=true`), so the browser sends it to every service on the same site and no script can read it. It is also returned in the `Authorization` header for API clients such as Postman. Every service reads the header first and the cookie when there is no header. The client must call with `credentials: "include"` (CORS allows credentials from `URL_CLIENT` only).

Failed logins are limited to `LOGIN_RATE_LIMIT` (default 5) per address and user ID in 15 minutes; after that the login answers `429`. A successful login, or a request that fails validation, is not counted.

### Search

For the users page and for choosing who to send a request to:

- `search` (1-50 characters) finds users whose name contains the text, in any case, or whose ID starts with it. Regex characters are plain text.
- `ids` is up to 100 IDs separated by commas, to show names next to IDs (for example in a list of requests).
- `limit` is 1 to 50 (default 20). Results are sorted by name and never include the user who searches.

The client should wait until the user stops typing (debounce, about 300 ms) before it calls the search.

Errors are always JSON: `{ "error": "..." }`.

## Events

After a user is saved, user-service publishes to `user_created_queue` (persistent, confirmed by the broker):

```json
{ "type": "USER_CREATED", "payload": { "userId": "123456789" } }
```

account-service opens the user's account (with `OPENING_BALANCE`, 0 by default) when it gets it. If the broker does not confirm the event, the user is removed again and the signup answers `500`, so it can simply be retried.

Known gap: if user-service stops between saving the user and publishing, the user stays without an account. Closing it needs a transactional outbox (save the event with the user in one transaction, and publish it from there).

## Configuration

| Variable           | Meaning                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `PORT`             | port the service listens on                                                                                                    |
| `NODE_ENV`         | `development`, `production` or `test`                                                                                          |
| `MONGO_URI`        | MongoDB connection string                                                                                                      |
| `JWT_SECRET`       | signing secret, must be the same in every service that verifies tokens                                                         |
| `URL_CLIENT`       | allowed browser origin (browsers are blocked when it is missing)                                                               |
| `RABBITMQ_URI`     | RabbitMQ connection string, with the user and password from `server/rabbitmq/.env`                                             |
| `COOKIE_SECURE`    | `true` to send the login cookie over HTTPS only (optional, default `false`; turn it on wherever the site is served over HTTPS) |
| `LOGIN_RATE_LIMIT` | failed logins allowed per address and user ID in 15 minutes (optional, default 5)                                              |

The limit is counted in memory, so each running instance counts on its own.

Existing users from before user IDs became strings were stored as numbers. Start from an empty database (`docker compose down -v`) after updating.

## Run

Locally (needs MongoDB at `MONGO_URI` and RabbitMQ at `RABBITMQ_URI`):

```
cp .env.example .env      # then edit the values
npm ci
npm run dev
```

Tests (no database or broker needed: MongoDB runs in memory, RabbitMQ is faked):

```
npm run test:ci
```

Docker, from the `server` folder:

```
cp user-service/.env.example user-service/.env
cp user-service/.env.docker.example user-service/.env.docker
cp rabbitmq/.env.example rabbitmq/.env
docker compose up --build
```

The API is then available through nginx at `http://localhost/api/users`. MongoDB is published on `127.0.0.1:27018` only.

## Checks

`npm run lint`, `npm run typecheck`, `npm run test:ci`, `npm run build` (the same steps CI runs).
