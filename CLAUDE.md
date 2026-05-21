# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Capture Point is a Next.js web app for an outdoor game where teams capture real-world locations by scanning QR codes on-site. Players join a team via a team QR code (sets a session cookie), then scan point QR codes to capture them. Scores are calculated by hold duration.

Code and comments must be in English. Czech is used only for user-facing UI strings.

## Commands

```bash
# Development
npm run dev

# Build (runs prisma generate first)
npm run build

# Lint
npm run lint

# Seed database (demo game, teams, points)
npm run db:seed

# Create a new migration
npx prisma migrate dev --name <migration-name>

# Deploy to production (rsync + pm2 on pugna.cz)
./deploy.sh
```

## Architecture

### Tech stack
- **Next.js 14 App Router** with TypeScript
- **Prisma + SQLite** — database file stored outside the source directory in production
- **Leaflet / react-leaflet** — map with `dynamic()` import (SSR disabled)
- No auth framework — custom session cookie (`capture_session`) with a random token

### Data model (key relationships)
- `Game` → `Team[]`, `CapturePoint[]`, `Capture[]`, `PointTriplet[]`, `ScoringMoment[]`
- `CapturePoint.code` is unique per game (`@@unique([gameId, code])`), not globally
- `Capture` records every point capture event (latest capture per point determines ownership)
- `PointTriplet` groups exactly 3 points; holding all 3 adds `bonusPerMinute` to the owning team
- `ScoringMoment` is a scheduled snapshot award triggered lazily on the next `getGameState` call

### Game state flow
`src/lib/game-state.ts` is the central read path:
1. `triggerPendingMoments()` — fires any overdue scoring moments before returning state
2. `fetchGameState()` — heavy Prisma query assembled into a typed state object
3. `getCachedGameState` — wraps fetch with `unstable_cache` (2-second TTL)
4. `getGameState()` — exported function used by pages and the state API route; appends the calling device's current team

The state object is returned directly by `GET /api/games/[slug]/state` and also passed as `initialState` to the `LiveGame` client component, which polls the API every few seconds.

### Capture flows
There are two parallel capture implementations:
- **Game-scoped** (`/games/[slug]/capture/[pointCode]` + `/api/games/[slug]/capture/[pointCode]`): looks up the point by `(gameId, code)` pair
- **Global** (`/capture/[pointCode]` + `/api/capture/[pointCode]`): derives the game from the session cookie, then looks up the point; designed for QR codes that work across game slugs

`CaptureClient` (`src/components/CaptureClient.tsx`) is the shared client component for the capture UI; it calls the global API endpoint.

### Scoring (`src/lib/scoring.ts`)
Three components:
1. **Hold duration** — `(owned_seconds / 60) * point.value` for each contiguous ownership window
2. **Triplet bonus** — `(owned_seconds / 60) * triplet.bonusPerMinute` when one team holds all 3 points in a triplet simultaneously
3. **Moment awards** — flat point grants from triggered `ScoringMoment` records

### Session management
- `src/lib/session.ts` — cookie name and `randomToken()` helper
- Team join: `GET /games/[slug]/join/[teamToken]` sets the cookie and redirects to the game page
- Session is validated in every capture API route against the correct game

### Admin
`/admin` and `/admin/games/[slug]` are plain server-rendered pages with inline form actions. The admin game page handles editing game settings, teams, points, triplets, scoring moments, and QR code generation.

### Environment variables
| Variable | Description |
|---|---|
| `DATABASE_URL` | Prisma SQLite path, e.g. `file:../../prod.db` |
| `NEXT_PUBLIC_APP_URL` | Public HTTPS base URL (used in QR code generation) |

### Production deployment
Files are rsynced to `pugna.cz:/var/www/webs/capture_point/source` via `deploy.sh`. The `.env` and `prod.db` live one directory above `source` and must not be overwritten. The app runs under pm2 as `capture-point`.
