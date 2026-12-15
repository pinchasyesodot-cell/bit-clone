# account-service

Holds user accounts and balances, and executes the DEBIT / CREDIT / REFUND commands of the transfer saga.

## API

| Method | Path                      | Auth                                                               | Success                                      |
| ------ | ------------------------- | ------------------------------------------------------------------ | -------------------------------------------- |
| GET    | `/api/accounts/me`        | token                                                              | `200` with the user's account, else `404`    |
| GET    | `/api/accounts/sagas/:id` | `x-internal-key` (saga-service only; nginx blocks it from outside) | `200` with `{ debited, credited, refunded }` |
| GET    | `/health`                 | none                                                               | `200`, or `503` when the database is down    |

The token is the one user-service issues at login, read from the `Authorization: Bearer <token>` header or, without that header, from the `token` cookie. Its `userId` is a 9-digit string. CORS allows credentials from `URL_CLIENT` only.

An account is opened when user-service publishes `USER_CREATED`. It starts with `OPENING_BALANCE` agorot (optional, a whole number, default `0`). Keep it `0` in production; in development set it (for example `1000000`, 10,000 ₪) so transfers can be tried without editing the database.

## Manual testing

### Freeze an account (to fail a credit on purpose)

There is no API for changing an account's status. To test the refund flow, freeze the receiver directly in the database.

PowerShell:

```powershell
docker exec db-account mongosh bit-clone-account --quiet --eval "db.accounts.updateOne({ userId: '123456789' }, { `$set: { status: 'FROZEN' } })"
```

Bash:

```bash
docker exec db-account mongosh bit-clone-account --quiet --eval "db.accounts.updateOne({ userId: '123456789' }, { \$set: { status: 'FROZEN' } })"
```

To unfreeze it, run the same command with `status: 'ACTIVE'`.
