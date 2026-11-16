<p align="center">
  <img src="docs/banner.svg" alt="Dotos: todos that float in the void" width="100%">
</p>

# \* dotos

**English** | [한국어](README.ko.md)

> A members-only todo list where every task is a small planet drifting through space.

Dotos is a Next.js migration of a React todo app. Todos are stored per user in Supabase, pages are rendered on the server, and the interface is a single black void.

| | |
|---|---|
| **Live site** | [ch02-nextjs-todo-list-giie.vercel.app](https://ch02-nextjs-todo-list-giie.vercel.app) |
| **Stack** | Next.js 16 (App Router), React 19, TypeScript, Supabase (Auth + Postgres), Zustand, Tailwind CSS 4 |

## 🪐 What you can do

- **Planets.** Each todo floats as a planet. Click `R`, `O`, or `D` on it to set Ready, Ongoing, or Done.
- **Tabs.** `All`, `Ready`, `Ongoing`, `Done`, `Likes`. A tab pulls its planets to the center for 2 seconds.
- **Poof.** A finished todo vanishes in a burst. The `Done` tab summons it back for a moment.
- **Open, like, delete.** Click a planet to enlarge it. The heart pins it to `Likes`.
- **The alien.** It walks along the bottom and opens sign in, register, or log out.

## 🛰️ How the backend is built

There is no separate backend server. The backend is **Supabase** (database and accounts) plus **server-side code inside Next.js**.

```mermaid
flowchart LR
    B[Browser] -->|every request| M[middleware.ts]
    M -->|signed out| S[/sign_in/]
    M -->|signed in| P[Server components]
    P -->|queries| DB[(Supabase Postgres)]
    B -->|forms and clicks| A[Server actions]
    A -->|insert / update| DB
    M -. checks session .-> AU[Supabase Auth]
    A -. sign in / up / out .-> AU
```

**Accounts and sessions.** Sign up, sign in, and log out are server actions that call Supabase Auth. The session is kept in cookies by `@supabase/ssr`. `middleware.ts` verifies the user on every request and redirects signed-out visitors to `/sign_in`.

**Database.** Two Postgres tables:

| Table | Columns |
|---|---|
| `profiles` | `id` (the Auth user id), `name`, `created_at`, `updated_at`, `deleted_at` |
| `todos` | `id`, `user_id`, `user_name`, `status` (`READY`, `PROGRESS`, `DONE`), `title`, `content`, `created_at`, `updated_at`, `deleted_at` |

Deleting is a soft delete: it sets `deleted_at`, and every query skips those rows. Row level security on `todos` limits each user to rows where `user_id = auth.uid()`.

**Reading.** Queries in `domains/*/queries` run only on the server and always filter by the signed-in user. `getCurrentUser` is wrapped in React `cache`, so one request checks the session once.

**Writing.** Server actions in `domains/*/actions` (`addTodoAction`, `changeTodoStatus`, `deleteTodoAction`) check the user again, validate the input, write to Supabase, and revalidate the page.

## 🌌 Rendering choices

**Rule: fetch on the server, interact in the browser.**

| Piece | Runs as | Why |
|---|---|---|
| `page.tsx`, `TodoDetails`, `AlienHost` | Server component | They read the session and the database, and send ready HTML. |
| `TodoDashBoard`, `TodoPlanet`, `Alien`, `StarField` | Client component | They need state, pointer events, and animation frames. |

- **Streaming.** The layout has two `Suspense` boundaries. Stars appear at once, while the alien and the page stream in.
- **Optimistic updates.** Status changes use `useOptimistic`, so a click feels instant and rolls back if the save fails.
- **Animation outside state.** Planet positions live in a `ref` and move in one `requestAnimationFrame` loop, which is stopped in the effect cleanup.
- **Four list states.** Loading, error (`error.tsx`), empty, and the planets.

## 🧭 Routes

| Route | Purpose |
|---|---|
| `/` | The board |
| `/todo/[id]/view` | One todo as an enlarged planet (dynamic route) |
| `/todo/new` | Standalone new todo form |
| `/todo/pin` | Redirects to `/?tab=likes` |
| `/sign_in`, `/sign_up` | The alien's sign in and register panel |

Code is grouped by feature under `domains/`, with one rule: **queries read, actions write, components draw.**

## 🚀 Run it

```bash
npm install
```

Create `.env.local` with your Supabase values (never commit it):

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

```bash
npm run dev
```

Open http://localhost:3000 and click the alien to sign in.
