# Capture Point

A web tool for an outdoor game where teams capture real-world points using QR codes.

The project documentation and code should be written in English. Czech should be used only for user-facing interface text.

## Technology

- Next.js App Router
- Prisma
- SQLite
- Leaflet / OpenStreetMap

## Current features

- Game with fixed start time, end time, and status
- Device joins a team through a QR URL
- Device session stored in an HTTP-only cookie
- Map with all capture points and current owners
- Capture point flow through an on-site QR URL
- Server-side GPS distance validation
- Test mode that disables GPS checks when capturing points
- Czech 24-hour time formatting in the user interface
- Basic scoring by hold duration: `held minutes * point value`
- Admin page for listing games, creating games, editing games/teams/points, and generating QR codes

## Local development

```bash
cd /home/thran/projects/capture_point
npm install
npx prisma migrate dev --name init
npm run db:seed
npm run dev
```

Open:

- Public map: <http://localhost:3000/games/demo>
- Game list and new game creation: <http://localhost:3000/admin>
- Demo game administration: <http://localhost:3000/admin/games/demo>
- Join the red team: <http://localhost:3000/games/demo/join/red-demo-token>
- Join the blue team: <http://localhost:3000/games/demo/join/blue-demo-token>

## Server deployment without Git

Recommended server structure:

```text
/var/www/webs/capture_point/
├── .env
├── prod.db
└── source/
    ├── package.json
    ├── prisma/
    ├── src/
    └── ...
```

The production `.env` file is stored in the parent directory:

```env
DATABASE_URL="file:../../prod.db"
NEXT_PUBLIC_APP_URL="https://your-domain.example"
```

The `source` directory should contain a symlink to this file:

```bash
cd /var/www/webs/capture_point/source
ln -s ../.env .env
```

Initial deployment:

```bash
cd /var/www/webs/capture_point/source
npm ci
npx prisma migrate deploy
npm run build
pm2 start npm --name capture-point --cwd /var/www/webs/capture_point/source -- start
pm2 save
```

If `npm ci` fails because of the lockfile, use:

```bash
npm install
```

## Updating the server without Git

Do not copy over or delete production files in `/var/www/webs/capture_point/`, especially:

- `/var/www/webs/capture_point/.env`
- `/var/www/webs/capture_point/prod.db`

Only update source files in:

```text
/var/www/webs/capture_point/source
```

Recommended update process:

1. Prepare the new application version on your local machine.
2. Copy it to the server into `/var/www/webs/capture_point/source`.
3. Run on the server:

```bash
cd /var/www/webs/capture_point/source
npm
npx prisma migrate deploy
npm run build
pm2 restart capture-point
```

If `npm ci` fails:

```bash
npm install
npx prisma migrate deploy
npm run build
pm2 restart capture-point
```

Check the running application:

```bash
pm2 status
pm2 logs capture-point
curl http://127.0.0.1:3000
```

After changing `NEXT_PUBLIC_APP_URL` in `.env`, rebuild and restart the app:

```bash
cd /var/www/webs/capture_point/source
npm run build
pm2 restart capture-point
```

## QR codes

The admin page generates QR codes for:

- joining a team
- capturing a point

For real deployment, set `NEXT_PUBLIC_APP_URL` to the public HTTPS address. Browser geolocation outside localhost usually requires HTTPS.

## Notes

- Capture validation is performed on the backend.
- Newly created QR codes use random tokens.
- Browser GPS can be spoofed, so the current version is intended mainly for casual/event games.
