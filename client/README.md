# Bit Clone — client

The web client for Bit Clone: sign in, see your balance, find users, send and request money, and approve or decline requests, with the transfer's progress shown live as the saga runs.

Built with Next.js 16 (App Router), React 19 and TypeScript. The UI is in Hebrew (right to left) by default, with English as a second language.

## Running it

### With Docker (the whole system)

From the `server` folder:

```bash
docker compose up -d --build
```

Open http://localhost:3000. To fill the databases with test users, see the [server README](../server/README.md).

### For development

The services still run in Docker; only the client runs on your machine, with hot reload.

```bash
cd server && docker compose up -d && docker compose stop next-app   # port 3000 is for npm run dev
cd ../client
cp .env.example .env.local
npm install
npm run dev
```

### Environment

| Variable                 | Read by                                                     | When                                                                            | Value                                                            |
| ------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `API_URL`                | The Next.js server only (Server Components, Server Actions) | At run time, and at build time because `src/config/config.ts` checks it on load | nginx: `http://127.0.0.1` locally, `http://nginx` inside compose |
| `NEXT_PUBLIC_SOCKET_URL` | The browser (Socket.IO)                                     | At build time: `next build` writes it into the browser's JavaScript             | `http://localhost`                                               |

Both are checked when the server starts (`src/instrumentation.ts`), so a missing or bad value stops it at once rather than in the middle of a request.

### Scripts

| Script                                    | What it does                     |
| ----------------------------------------- | -------------------------------- |
| `npm run dev`                             | Development server on port 3000  |
| `npm run build` / `npm start`             | Production build, and running it |
| `npm run lint`                            | ESLint                           |
| `npm run typecheck`                       | TypeScript, without emitting     |
| `npm run format` / `npm run format:check` | Prettier                         |

## Structure

```
src/
  app/                  Routes (App Router)
    (app)/              Signed-in pages, under one layout: account, users, requests
    login/              Sign-in page and its Server Action
    signup/             Sign-up page and its Server Action
    session-expired/    Clears the cookie after a 401, then goes to /login
    health/             For Docker's healthcheck
  api/                  Server-only calls to the services through nginx
  auth/                 The session user, and logout
  components/           Shared UI, one folder per component, each with its SCSS module
  store/                Redux Toolkit: the balance and the transfer progress
  i18n/                 next-i18next setup and the he / en translations
  config/               Environment variables, checked on load
  utils/                Money formatting, initials
  styles/               SCSS variables
  proxy.ts              Guards pages: no token goes to /login, a signed-in user skips /login
```

## How it works

**Signing up.** The signup Server Action creates the user through the user service, which opens their account, and sends them to the sign-in page with a note that the account is ready.

**Signing in.** The login Server Action calls the user service, takes the JWT from the response and stores it in an `httpOnly` cookie, so browser JavaScript can never read it. The Next.js server reads the cookie and sends `Authorization: Bearer …` to the services. A `401` from any service ends the session at `/session-expired`.

**Reading data.** Pages are Server Components: they call the services on the server, so the HTML arrives with the data in it. Search text and the requests tab and page live in the URL (`nuqs`), so they survive a refresh and can be shared.

**Changing data.** Creating, approving and declining requests are Server Actions. After each one, `revalidatePath` renders the affected pages again with fresh data.

**Live updates.** The browser opens a Socket.IO connection to the saga service; each user is in a room named by their ID. A new or declined request calls `router.refresh()`. Saga events (`processing`, `completed`, `compensating`, `failed`) also go to the Redux store, which drives the step-by-step progress banner.

**When a service is down.** The layout needs the balance only for the top bar, so if the account service doesn't answer it shows "—" and the rest of the app keeps working. Pages that can't work without a service show an error card with a retry button.

**Accessibility.** Colors come from Radix Colors and meet WCAG AA contrast. Forms say what is wrong next to the field, dialogs use the native `<dialog>`, and icon-only buttons have text for screen readers. Lighthouse Accessibility: 100.

## State management: Redux Toolkit, not Recoil

The assignment names Recoil. The client uses Redux Toolkit instead, a change approved by the mentor.

### Why not Recoil

- Meta archived the Recoil repository on 1 January 2025. The last release, 0.7.7, is from 2023.
- It does not work with React 19, which Next.js 16 requires. Recoil reads React internals that React 19 removed; in a test app it crashed on load with `Cannot destructure property 'ReactCurrentDispatcher'`.
- The community fork, `recoil-community` 0.8.0, ships no ES module build, and in the same test it rendered nothing.

### The options compared

|                | Recoil                                     | Jotai                                   | Redux Toolkit                                                         |
| -------------- | ------------------------------------------ | --------------------------------------- | --------------------------------------------------------------------- |
| Model          | Atoms and selectors, spread across the app | Atoms and derived atoms, like Recoil    | One store, split into slices; changes go through actions and reducers |
| React 19       | Broken                                     | Works                                   | Works                                                                 |
| Maintained     | No (archived)                              | Yes                                     | Yes (the official Redux toolset)                                      |
| Code needed    | Little                                     | Little                                  | More: a slice, actions and typed hooks                                |
| Debugging      | Basic                                      | Basic, with an add-on                   | Redux DevTools: every action, the state before and after, time travel |
| SSR in Next.js | —                                          | A Provider per request                  | A store per request, made in a client Provider                        |
| Fits best      | —                                          | Many small, independent pieces of state | State changed by events, where the order of changes matters           |

### Why Redux Toolkit fits this app

The state that has to be shared on the client is small: the balance, and the progress of the current transfer. The progress is driven by events that arrive from the server in their own order, sometimes before the client even knows the transfer's ID. In Redux each socket event becomes an action, and one reducer decides what it means (see `heard` in `src/store/sagaSlice.ts`). Every step is visible in Redux DevTools. Jotai would work too, and with less code, but Redux Toolkit gives this event-driven state a clear and traceable path, and it is the most common choice in production codebases.

### What is not in Redux

Most of the app's state does not need a client store, and keeping it out keeps the store small:

| State                                             | Where it lives                            |
| ------------------------------------------------- | ----------------------------------------- |
| Data from the services (users, requests, account) | Server Components, fetched on each render |
| Search text, tab, page number                     | The URL (`nuqs`)                          |
| Form input and errors                             | The form itself and `useActionState`      |
| Language                                          | A cookie, read by next-i18next            |
