<!--
Copyright (c) 2025 Richard Devera. All rights reserved.
This file is part of kiroween-2026, a proprietary software product.
Unauthorized copying, distribution, or modification is strictly prohibited.
-->

# NORAD Zombie Defense

A Pi-hole companion that shows your home network's blocked DNS queries as a WarGames-style big board. Blocked queries launch as zombies from their tracker company's home country toward your house. Shoot them down.

## Install

**Prerequisites**

- Node.js 20 or later
- npm 10 or later
- A Pi-hole v6 instance (optional — the app runs in demo mode without one)

**Steps**

```bash
git clone <repo-url>
cd kiroween-2026
npm install
```

## Run (local, against a real Pi-hole)

1. Copy the example environment file and fill in your Pi-hole details:

   ```bash
   cp .env.example .env
   ```

2. Edit `.env`:

   | Variable | Description |
   |---|---|
   | `PIHOLE_URL` | Base URL of your Pi-hole v6 instance, no trailing slash (e.g. `http://pi.hole` or `http://192.168.1.2`) |
   | `PIHOLE_PASSWORD` | App password from Pi-hole **Settings → API → App password** |
   | `DEMO_MODE` | Leave as `false` |
   | `PORT` | Backend port (default `3000`) |

3. Start the backend and frontend in two terminals:

   ```bash
   # Terminal 1 — backend
   npm run dev:server

   # Terminal 2 — frontend
   npm run dev:client
   ```

4. Open the URL printed by the frontend dev server (typically `http://localhost:5173`).

The backend authenticates with Pi-hole using your app password. The password is never sent to the browser.

## Run (demo mode)

No Pi-hole required. The app replays bundled synthetic data and labels the display **DEMO**.

```bash
cp .env.example .env
# DEMO_MODE is already set to false in .env.example;
# either set it to true or leave PIHOLE_URL and PIHOLE_PASSWORD blank.
```

Then start both processes:

```bash
# Terminal 1 — backend
npm run dev:server

# Terminal 2 — frontend
npm run dev:client
```

Open `http://localhost:5173`. Demo mode starts automatically when `DEMO_MODE=true` or when no Pi-hole credentials are configured.

## License

MIT — see [LICENSE](LICENSE).
