# saga-service

The orchestrator of a money transfer. It moves money in two steps (debit the sender, then credit the receiver) by sending commands to the accounts service over RabbitMQ, and refunds the sender if anything fails or does not answer in time.

It also keeps the money requests between users: one user asks another for money or offers to send some, and the transfer starts only when the other user approves.

## How a transfer runs

| Event                                  | Saga status                  | Next action                              |
| -------------------------------------- | ---------------------------- | ---------------------------------------- |
| `POST /api/saga`                       | `PENDING`                    | publish `DEBIT_COMMAND`                  |
| debit succeeded                        | `PROCESSING`                 | publish `CREDIT_COMMAND`                 |
| debit failed                           | `FAILED`                     | none                                     |
| credit succeeded                       | `COMPLETED`                  | none                                     |
| credit failed                          | `COMPENSATING`               | publish `REFUND_COMMAND`                 |
| refund succeeded                       | `FAILED`                     | none (the money is back with the sender) |
| refund refused with `ALREADY_CREDITED` | `COMPLETED`                  | none (the credit went through after all) |
| no progress for 10 seconds             | decided by the timeout check | see below                                |

Every status change is a compare-and-set in MongoDB, so a duplicate or late reply changes nothing. One exception: a repeated debit reply while the saga is still `PROCESSING` publishes the `CREDIT_COMMAND` again, because the first one may never have reached the broker. A repeated command is safe, since the accounts service runs each step once per saga.

### The timeout check

Every 3 seconds the saga looks for transfers that did not move for 10 seconds.

- `PENDING` or `PROCESSING`: it asks the accounts service what happened (`GET /:sagaId`). If the receiver was credited the saga becomes `COMPLETED`, if the sender was already refunded it becomes `FAILED`, otherwise it becomes `COMPENSATING` and a `REFUND_COMMAND` is sent. If the accounts service cannot be reached nothing changes and the check tries again, a refund is never sent blindly.
- `COMPENSATING`: a refund that got no answer for 10 seconds is sent again, at most 5 times (`MAX_REFUND_RESENDS`). After that the saga stays `COMPENSATING` (the money is not back, so it is not `FAILED`), gets `needsManualReview: true`, an error is logged once, and the refund is no longer resent. A refund reply that arrives later still closes the saga as usual.

A reply that cannot be processed is retried once and then dropped. The timeout check repairs the saga from the real state in the accounts service.

### Sagas that need manual review

These are transfers whose sender was debited but could not be refunded, for example because the sender's account is gone. Find them while compose is running (the same command in PowerShell and Bash):

```
docker exec db-saga-orchestrator mongosh bit-clone-saga --quiet --eval "db.sagas.find({ needsManualReview: true }, { _id: 0, sagaId: 1, senderId: 1, amount: 1, refundResends: 1 })"
```

Fix the cause first (the accounts service answers why in the `REFUND_RESPONSE`, which is logged). Then clear the mark, and the next check, within a few seconds, sends the refund again with 5 new resends.

PowerShell:

```powershell
docker exec db-saga-orchestrator mongosh bit-clone-saga --quiet --eval "db.sagas.updateOne({ sagaId: '<sagaId>', status: 'COMPENSATING' }, { `$unset: { needsManualReview: '', refundResends: '' } })"
```

Bash:

```bash
docker exec db-saga-orchestrator mongosh bit-clone-saga --quiet --eval "db.sagas.updateOne({ sagaId: '<sagaId>', status: 'COMPENSATING' }, { \$unset: { needsManualReview: '', refundResends: '' } })"
```

## Messaging contract (what the accounts service must implement)

Queues are durable and messages are persistent. Every publish waits for the broker's confirmation.

Commands, sent to `debit_queue`, `credit_queue` and `refund_queue`:

```json
{
    "type": "DEBIT_COMMAND",
    "payload": {
        "sagaId": "...",
        "senderId": "111111111",
        "receiverId": "222222222",
        "amount": 50,
        "status": "PENDING"
    }
}
```

`type` is `DEBIT_COMMAND`, `CREDIT_COMMAND` or `REFUND_COMMAND`.

Replies, sent to `saga_response_queue`:

```json
{ "type": "DEBIT_RESPONSE", "payload": { "sagaId": "...", "success": true } }
```

`type` is `DEBIT_RESPONSE`, `CREDIT_RESPONSE` or `REFUND_RESPONSE`. On failure `success` is `false` and `error` may carry a reason.

State check: `GET {URL_ACCOUNTS}/sagas/{sagaId}` with the header `x-internal-key: <INTERNAL_API_KEY>`. It always answers `200` with `{ "debited": boolean, "credited": boolean, "refunded": boolean }` (all `false` when nothing happened for that saga, never `404`).

Rules for the accounts service, all per `sagaId`:

- Commands can arrive more than once and in any order. Process each saga once and answer a repeated command the way it was answered the first time.
- Save the state before replying, and acknowledge the command only after that.
- `DEBIT`: refuse if the saga was cancelled (a refund was recorded) or the funds are not enough.
- `CREDIT`: only after a debit and never after a refund. A frozen account refuses (this is how the refund flow is tested).
- `REFUND`: after a debit and before a credit it returns the money. For a saga that was never debited it records a cancellation and answers `success: true`, so a debit that arrives later is refused. A repeated refund answers `success: true` again. If the receiver was already credited it answers `success: false` with `error: "ALREADY_CREDITED"`. If the sender's account no longer exists it answers `success: false` with `error: "ACCOUNT_NOT_FOUND"` and records nothing, so the same refund works once the account is back.

## Authentication

Every route except `/health` needs the token that user-service issues at login. It is read from the `Authorization: Bearer <token>` header, or, when there is no such header, from the `token` cookie that login sets. A browser sends the cookie by itself when the client calls with `credentials: "include"` (CORS allows credentials from `URL_CLIENT` only). The token's `userId` is the user's 9-digit ID as a string, so an ID that starts with 0 keeps it.

## API

| Method | Path                | Auth  | Body                                | Success                                                                   |
| ------ | ------------------- | ----- | ----------------------------------- | ------------------------------------------------------------------------- |
| POST   | `/api/saga`         | token | `{ receiverId (9 digits), amount }` | `201` with the saga (`200` when repeated with the same `Idempotency-Key`) |
| GET    | `/api/saga/:sagaId` | token | none                                | `200` with the saga, to its sender or receiver; `404` to anyone else      |
| GET    | `/health`           | none  | none                                | `200`, or `503` when the database is down                                 |

`amount` is in agorot: a whole number from 1 to 100,000,000 (1,000,000 ₪). The client converts with `Math.round(shekels * 100)`. The sender is always the user in the token. A body with `senderId` or any other unknown field is rejected, and so is a transfer to yourself. Errors are JSON: `{ "error": "..." }`.

If the broker does not confirm the debit command, it is sent once more. Each attempt waits up to 5 seconds for the confirmation, so in that case the request can take about 10 seconds. If neither is confirmed the request still answers `201`: the saga is stored and the timeout check resolves it.

Send an `Idempotency-Key` header (a UUID, one per transfer the user means to make) to make retries safe: repeating the request with the same key returns the saga that was already created (`200`) instead of creating another. The same key with a different receiver or amount answers `422`.

### Requests

A request is between its creator and its target. Its `type` says who pays when the target approves:

| `type`    | Meaning                         | Pays (sender of the saga) | Gets (receiver of the saga) |
| --------- | ------------------------------- | ------------------------- | --------------------------- |
| `REQUEST` | the creator asks for money      | the target                | the creator                 |
| `SEND`    | the creator offers to send some | the creator               | the target                  |

| Method | Path                               | Body                                                          | Success                                                        |
| ------ | ---------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------- |
| POST   | `/api/requests`                    | `{ targetId, type, amount, description? }` (description ≤200) | `201` with the request                                         |
| GET    | `/api/requests`                    | query: `box`, `status`, `page`, `limit`                       | `200` with `{ items, page, limit, total }`, newest first       |
| GET    | `/api/requests/summary`            | none                                                          | `200` with `[{ userId, incomingPending, outgoingPending }]`    |
| GET    | `/api/requests/:requestId`         | none                                                          | `200` with the request, to its two sides; `404` to anyone else |
| POST   | `/api/requests/:requestId/approve` | none                                                          | `200` with the request; the transfer has started               |
| POST   | `/api/requests/:requestId/decline` | none                                                          | `200` with the request                                         |

- `box` is `incoming` (sent to me), `outgoing` (sent by me) or `all` (default). `limit` is 1 to 100 (default 20), `page` starts at 1.
- A request has `status` `PENDING` (waiting for the target), `DECLINED`, or, once approved, the status of its transfer: `PROCESSING` until the debit is confirmed, then `COMPLETED`, `FAILED` or `COMPENSATING`. `status` filters on the same values. The answer also carries `payerId`, `payeeId` and, once the transfer exists, `sagaId`.
- `summary` counts the pending requests with each other user: `incomingPending` waits for me, `outgoingPending` waits for them. The users page shows it next to each user.
- Only the target can approve or decline (`403` for the creator). Approving twice is safe and starts one transfer: the request ID is the transfer's `Idempotency-Key`. Declining an approved request, or approving a declined one, answers `409`. A request to yourself answers `400`.
- Creating a request and approving one count toward the same per-minute limit as `POST /api/saga`.
- If the service fails between storing an approval and starting its transfer, the timeout check starts the transfer about 10 seconds later, so an approval is never lost.

### Live updates (Socket.IO)

Connect with `io(url, { withCredentials: true })` to use the login cookie, or with `io(url, { auth: { token } })`. Each user receives:

- `saga:processing`, `saga:completed`, `saga:failed` and `saga:compensating` for every transfer they send or receive, with the saga as the payload. A saga marked for manual review sends no event of its own: its last event stays `saga:compensating`.
- `request:created` when someone sends them a request, and `request:declined` when the target declines a request they created, with the request as the payload. An approved request is followed through the `saga:*` events of its `sagaId`.

## Configuration

| Variable              | Meaning                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `PORT`                | port the service listens on                                                                                  |
| `NODE_ENV`            | `development`, `production` or `test`                                                                        |
| `MONGO_URI`           | MongoDB connection string                                                                                    |
| `RABBITMQ_URI`        | RabbitMQ connection string                                                                                   |
| `URL_ACCOUNTS`        | base URL of the accounts service                                                                             |
| `JWT_SECRET`          | signing secret, the same value in every service that verifies tokens                                         |
| `URL_CLIENT`          | allowed origin of the web client (required)                                                                  |
| `INTERNAL_API_KEY`    | shared secret for the internal account-service endpoint; at least 32 characters, same value in both services |
| `TRANSFER_RATE_LIMIT` | transfers a user may start per minute; more answer `429` (optional, default 10)                              |

The rate limit is counted in memory, so each running instance counts on its own. Running more than one instance needs a shared store (for example Redis).

If the connection to RabbitMQ is lost the service exits, so the container's restart policy starts it again.

## Run

Locally (needs MongoDB and RabbitMQ):

```
cp .env.example .env      # then edit the values
npm ci
npm run dev
```

Tests (no database or broker needed, except `saga.repository.test.ts`, which downloads a MongoDB binary on its first run):

```
npm run test:ci
```

Docker, from the `server` folder:

```
cp saga-service/.env.example saga-service/.env
cp saga-service/.env.docker.example saga-service/.env.docker
docker compose up --build
```

The RabbitMQ management UI is at `http://localhost:15672` (localhost only) with the credentials from `.env.docker`. Until the accounts service exists a transfer stays `PENDING`, because the saga cannot ask it what happened.

## Checks

`npm run lint`, `npm run typecheck`, `npm run test:ci`, `npm run build` (the same steps CI runs).
