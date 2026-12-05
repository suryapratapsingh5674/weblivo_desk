# Weblivo Desk

Internal agency CRM for **Weblivo Studio** — built with the MERN stack (MongoDB, Express, React, Node.js) for managing outreach leads, pipeline stages, daily follow-ups, client delivery projects, and payment tracking.

## Architecture

- `server/` — Express API with Mongoose models (`User`, `Lead`, `Activity`, `FollowUp`, `Project`, `Payment`), Zod request validation, JWT `httpOnly` cookie auth, ownership-scoped queries, and centralized error handling.
- `client/` — React + Vite + Tailwind CSS + TanStack Query + React Hook Form + Zod + Radix UI primitives + dnd-kit Kanban board.

## Setup

1. **Install dependencies**
   ```bash
   npm run install:all
   ```

2. **Configure environment**
   Copy `server/.env.example` to `server/.env` and set `MONGODB_URI`, a strong `JWT_SECRET` (minimum 24 characters), and your initial admin credentials (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`).

3. **Seed initial admin user**
   ```bash
   npm run seed:admin
   ```
   *(There is no public registration endpoint by design. Accounts are provisioned privately via the seed script.)*

4. **Run in development**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173` (proxies `/api` to `http://localhost:5000`)
   - API Server: `http://localhost:5000`

## Testing & Build

- Run backend integration tests:
  ```bash
  npm run test:server
  ```
- Build frontend for production:
  ```bash
  npm run build
  ```

## Deploying to Render

### Backend (Render Web Service)
- **Root Directory**: `server`
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- **Health Check Path**: `/health`
- **Environment Variables**: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (comma-separated if needed, e.g. `https://your-frontend.onrender.com`), plus `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` if running `npm run seed:admin` in Render Shell.

### Frontend (Render Static Site or Vercel)
- **Root Directory**: `client`
- **Build Command**: `npm install && npm run build`
- **Publish Directory**: `dist`
- **Environment Variables**: `VITE_API_URL=https://your-render-api.onrender.com`

