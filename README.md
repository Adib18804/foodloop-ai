# Foodloop

Foodloop is a local MVP for coordinating surplus food donations, NGO acceptance, rider handoffs, and administration. It includes persistent account sign-in, role-scoped donation queues, and server-side ownership checks.

## Requirements

- Node.js 18 or newer
- PostgreSQL 14 or newer

## 1. Create the database and schema

From the `foodloop-app` directory, create the database (skip if it already exists):

```bash
psql -U postgres -c "CREATE DATABASE foodloop;"
```

Apply the schema to a new/empty `foodloop` database:

```bash
psql -U postgres -d foodloop -f server/schema.sql
```

## 2. Configure and seed the API

```bash
cd server
```

Copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`; macOS/Linux: `cp .env.example .env`) and set `DB_USER`, `DB_HOST`, `DB_NAME`, `DB_PASSWORD`, and `DB_PORT` for your PostgreSQL server. `PORT` defaults to `4000`.

```bash
npm install
npm run seed
npm run dev
```

The seed script is safe to rerun: it creates the four sample accounts, adds login hashes and session storage, and inserts sample donations only when the database has none. It preserves existing donations. API base URL: `http://localhost:4000`.

## 3. Start the React app

Open another terminal at `foodloop-app`:

```bash
cd client
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). Vite proxies `/api` to the Express server on port 4000; set `VITE_API_BASE` only when using a different deployment setup.

## Deploy to Vercel

The repository contains two Vercel projects: the React frontend (`client`) and the Express API (`server`). They can both be imported from this same GitHub repository. The hosted app also needs a hosted PostgreSQL database; the PostgreSQL service on your computer is not reachable by Vercel.

1. Create a hosted PostgreSQL database using a Vercel Marketplace provider such as Neon, or another PostgreSQL provider. Copy its SSL-enabled connection string and run `server/schema.sql` and `server/seed.js` against that database. For example, with `psql` and a connection string in `$env:DATABASE_URL`:

   ```powershell
   $env:DATABASE_URL = "YOUR_HOSTED_POSTGRES_CONNECTION_STRING"
   psql $env:DATABASE_URL -f server/schema.sql
   cd server
   npm install
   npm run seed
   ```

2. In Vercel, import `Adib18804/foodloop-ai` and set the **Root Directory** to `server` for the API project. Vercel detects the Express app from `index.js`. Add these Production environment variables to the API project:

   - `DATABASE_URL`: the hosted PostgreSQL SSL connection string
   - `CLIENT_ORIGIN`: the deployed frontend URL, such as `https://foodloop-client.vercel.app` (no trailing slash)

   Deploy the API, then copy its production URL. Verify it by opening `<API_URL>/api/health` and checking for `{"status":"ok","database":"connected"}`.

3. Create another Vercel project from the same repository and set its **Root Directory** to `client`. Vercel uses `npm run build` and `dist` for the Vite app. Add the Production environment variable `VITE_API_BASE` with the API origin from step 2, for example `https://foodloop-api.vercel.app` (no trailing slash), then deploy.

4. If Vercel assigned a different frontend URL, update `CLIENT_ORIGIN` in the API project's Production environment and redeploy the API. When code changes are pushed to `main`, Vercel will build connected projects from the updated commit.

The demo credentials in this repository are public and are only suitable for a demo database. Do not put real user data or production credentials in the seeded demo accounts.

## Sign in

The seed accounts all use `foodloop-demo` as the local password:

| Role | Email |
| --- | --- |
| Donor | `eventa@foodloop.com` |
| NGO | `prochesta@foodloop.com` |
| Rider | `karim@foodloop.com` |
| Admin | `admin@foodloop.com` |

## Workflows

- Donors publish offers and manage their own donations.
- NGO partners see unclaimed offers, accept one, and can see their assigned work.
- Administrators can assign an NGO and rider, update delivery status, and manage all donations.
- Riders see their assigned deliveries and confirm pickup and delivery.
- Delivery records show partner assignment and current handoff progress.
- Business & Impact provides database-backed impact metrics, the proposed BDT 500/month donor tier, route sponsorship model, volunteer recognition model, and an editable pilot cost-per-meal calculator. Rider funding is explicitly an estimate; payment processing and subscription billing are not implemented.
- Sessions expire after seven days; sign out revokes the current session.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| POST | `/api/auth/login` | Sign in and create a session |
| GET | `/api/auth/session` | Validate current session |
| POST | `/api/auth/logout` | Revoke current session |
| GET | `/api/impact` | Return aggregate delivery and partner metrics |
| GET | `/api/users` | List users (admin only) |
| GET | `/api/donations` | List donations visible to the signed-in role |
| GET | `/api/donations/:id` | Get an authorized donation record |
| POST | `/api/donations` | Create a Pending donation |
| PUT | `/api/donations/:id` | Update donation fields |
| PATCH | `/api/donations/:id/status` | Set status to Pending, Matched, Picked Up, or Delivered |
| DELETE | `/api/donations/:id` | Delete a donation |

## Production notes

Seed credentials are for local evaluation only. Before a public deployment, provision individual passwords, use HTTPS, configure production CORS, add login rate limiting and account recovery, and review session storage and operational security.
