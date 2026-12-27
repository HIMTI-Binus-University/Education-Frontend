# HIMTI Education

The public study site of HIMTI BINUS. Computer Science students use it to read
Responsi summaries before exams, find Study Club and Responsi sessions, and watch
recordings. Nobody signs in. All content comes from the HIMTI backend, so start
that first.

| | Address | Updated by |
| --- | --- | --- |
| Local | http://localhost:3003 | you |
| Test | https://dev-education.himtibinus.or.id | pushing to `dev` |
| Live | https://education.himtibinus.or.id | pushing to `main` |

## What it does

| Page | What it is for |
| --- | --- |
| `/` | Drag around the courses and pick one, or search courses and summaries |
| `/courses` | All courses, with search and a content type filter |
| `/courses/:courseId` | Summaries, sessions and videos of one course |
| `/responsi` | Courses that have summaries, with search and a course filter |
| `/responsi/:summaryId` | One summary with formulas, code, tables, an outline and a PDF download |
| `/study-clubs` | Calendar of Study Club and Responsi sessions, filtered by type, region and course |
| `/study-clubs/:eventId` | One session: time, place, and its meeting, registration and recording links |
| `/videos` | Course videos and session recordings from YouTube |

An announcement set in the backend appears as a popup and on the home page. Search
and filters are kept in the address, so a filtered page can be shared.

## How it fits together

```text
Internal Tools (editors write)     Education (this repo, students read)
              \                          /
               +---- HTTPS, /api -------+
                            |
             backend (Express) -> PostgreSQL
```

This is a React app built with Vite. It has no server code and no database. It calls
two addresses, both without sign-in:

| Request | What it returns |
| --- | --- |
| `GET /api/public/catalog` | Every public course, summary title, session, video and region, plus the announcement |
| `GET /api/public/summaries/:id` | The full text of one summary, loaded when it is opened |

**Things that surprise newcomers:**

- **There is no sample content.** When the backend is off, pages show an error with a
  **Try again** button. When it is empty, pages say so. Made-up records exist only in
  `src/test/fixtures`.
- **One bad record stops the whole catalog.** `src/api/education/client.ts` checks
  every response. A wrong field shows the same error as a backend that is off.
- **Locally, requests go through the dev server.** The browser asks port 3003 for
  `/api/public` and Vite passes it to the backend on port 8000. The test and live
  sites call the backend's own address, which is fixed when the site is built.
- **Content is managed elsewhere.** Editors use the Education section of
  [Internal Tools](https://github.com/HIMTI-Binus-University/HIMTI-Internal-Frontend).
- **Summaries are Tiptap documents**, not HTML or Markdown. See
  [docs/TIPTAP.md](docs/TIPTAP.md).
- **Times are always shown in WIB** (Asia/Jakarta), wherever the visitor is.

## Before you start

- Git
- **The [HIMTI backend](https://github.com/HIMTI-Binus-University/HIMTI-Internal-Backend),
  running at http://localhost:8000.** Follow its README first, including the step that
  adds the starting data.
- **Without Docker:** Node.js 22.12 or newer in the 22 series, with the npm it
  includes. Releases use Node.js 22.22.2 and npm 10.9.7.
- **With Docker:** Docker Desktop, or Docker with Compose v2.

Check the backend before you continue. On Windows PowerShell, type `curl.exe` where
these steps say `curl`.

```bash
curl http://localhost:8000/api/public/catalog
```

The answer should start with `{"courses":[`.

## Quick start without Docker

1. Get the code and its packages:

   ```bash
   git clone -b dev https://github.com/HIMTI-Binus-University/Education-Frontend.git
   cd Education-Frontend
   npm ci
   ```

2. Start the site. It updates when you save a file:

   ```bash
   npm run dev
   ```

3. Open http://localhost:3003. The home page shows the number of courses and a circle
   for each one. If it says **Resources could not be loaded**, see
   [Common problems](#common-problems).

No settings file is needed. Stop the site with `Ctrl+C`.

## Quick start with Docker

1. Get the code and start the site:

   ```bash
   git clone -b dev https://github.com/HIMTI-Binus-University/Education-Frontend.git
   cd Education-Frontend
   docker compose up --build -d
   ```

2. Open http://localhost:3003. You should see the courses, as above.

The container uses the files in this folder and reaches the backend on your computer
through `host.docker.internal`.

```bash
docker compose logs -f frontend   # read the logs
docker compose down               # stop
```

After `package.json` changes, run `docker compose down -v` and then
`docker compose up --build -d`. The `-v` clears the old packages; there is no other
data to lose.

## Environment variables

Everything is optional. To change the first one, run `cp .env.example .env`, edit
`.env` and restart. Never commit `.env`.

| Name | Required? | Default | What it does | Without it |
| --- | --- | --- | --- | --- |
| `VITE_PUBLIC_API_BASE_URL` | No | `/api/public` | Where the browser finds the public API. It becomes part of the built site | Uses the default. That works locally, but a site hosted apart from the backend needs the full address, such as `https://dev-api.himtibinus.or.id/api/public` |
| `PUBLIC_API_PROXY_TARGET` | No | `http://localhost:8000` | Backend that `npm run dev` and `npm run preview` pass `/api/public` to. Compose sets it to `http://host.docker.internal:8000` | Uses the default |

`PUBLIC_API_PROXY_TARGET` is not read from `.env`. Set it in the terminal:

```bash
PUBLIC_API_PROXY_TARGET=http://localhost:8001 npm run dev
```

```powershell
$env:PUBLIC_API_PROXY_TARGET = "http://localhost:8001"; npm run dev
```

There are no secrets. Anything starting with `VITE_` can be read by every visitor, so
never put one there.

## Signing in locally

This site has no sign-in. To see more than courses, add content as an editor:

1. Start [Internal Tools](https://github.com/HIMTI-Binus-University/HIMTI-Internal-Frontend)
   and sign in. The backend README explains the local development login.
2. Open http://localhost:3000/education.
3. Add a summary, session, video or announcement. Only published summaries and videos,
   and sessions marked public, reach this site.
4. Reload this site. Data counts as fresh for one minute, then updates when you return
   to the tab.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the site at http://localhost:3003 |
| `npm run lint` | Check the code style rules |
| `npm test` | Run all tests. They need no backend |
| `npx vitest run src/App.test.tsx` | Run one test file |
| `npm run build` | Check types and build into `dist/` |
| `npm run preview` | Serve the built site at http://localhost:3003. Run the build first |
| `npm audit` | List packages with known problems |

To use another port, add it at the end: `npm run dev -- --port 3004`.

## Where things live

| Folder or file | What is in it |
| --- | --- |
| `src/App.tsx` | The list of pages and their addresses |
| `src/pages/` | One folder per page. `responsi/pdf.ts` makes the PDF |
| `src/components/` | Shared parts: site layout, summary reader, search, loading and error states |
| `src/api/education/` | Requests to the backend and checks on the answers |
| `src/data/education.ts` | Data types, search and link helpers |
| `src/config/react-query.ts` | Default request settings |
| `src/index.css` | Styles for the whole site. The home page adds `src/pages/home/launcher.css` |
| `src/test/` | Test setup and made-up test records |
| `public/` | Logo, icon and fonts |
| `docs/` | Longer notes |

**To add a page:** create `src/pages/<name>/index.tsx`, wrap its content in
`DataBoundary` to get the loaded data, and add a `Route` in `src/App.tsx`. For a menu
item, add it to `links` in `src/components/layout/site-layout.tsx`.

**To use a new backend field:** add it to the types in `src/data/education.ts`, check
it in `src/api/education/client.ts`, and add a case to `client.test.ts`. Release the
backend first.

More to read: [the API contract](API-CONTRACT.md) (in Indonesian),
[product rules](PRODUCT.md), [design rules](DESIGN.md),
[home page behaviour](docs/HOME-LAUNCHER.md) and [images](docs/ASSETS.md).

## Branches and releases

Start your own branch from `dev` and open a pull request into `dev`.

| Push to | Deploys to | Uses the backend at |
| --- | --- | --- |
| `dev` | https://dev-education.himtibinus.or.id | https://dev-api.himtibinus.or.id |
| `main` | https://education.himtibinus.or.id | https://api.himtibinus.or.id |

GitHub Actions runs the tests and lint, builds the image, then replaces the running
site. If a check or the build fails, the running site stays. Checks run only after a
push to `dev` or `main`, so run `npm run lint`, `npm test` and `npm run build` before
opening a pull request.

To undo a release, revert the change and push again. Server setup is in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Common problems

| What you see | What to do |
| --- | --- |
| **Resources could not be loaded** | Open http://localhost:8000/api/public/catalog. If it does not load, start the backend. If it does, the answer may not match what this version expects: update both repos |
| The same message, only with Docker on Linux | `host.docker.internal` exists only in Docker Desktop. Use the quick start without Docker |
| **No courses available yet** | The backend has no courses. Add its starting data; its README explains how |
| A course, summary, session or video is missing | A course must be active and have a code. Summaries and videos must be published, and sessions marked public. See [Signing in locally](#signing-in-locally) |
| A CORS error in the browser | `VITE_PUBLIC_API_BASE_URL` points straight at a backend. Locally keep `/api/public` and use `PUBLIC_API_PROXY_TARGET` instead |
| `Port 3003 is in use, trying another one...` | Something else uses 3003. Stop it, or open the address Vite prints |
| `port is already allocated` with Docker | Something else uses 3003. Stop it first |
| Edits do not show up with Docker on Windows | The container does not notice saved files. Run `docker compose restart frontend`, or use the quick start without Docker |
| `Failed to resolve import` with Docker after an update | The container has old packages. Run `docker compose down -v`, then `docker compose up --build -d` |
| The PDF download fails | A picture in the summary comes from a site that blocks downloads. Host the picture somewhere that allows them |
