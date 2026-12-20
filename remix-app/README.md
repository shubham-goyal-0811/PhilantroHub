# PhilantroHub frontend

The PhilantroHub web app, built with React Router 7 and TypeScript. It gets its data from the Express
API in `../server-side/server`.

## Development

Start the API on port 8000 first, then:

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck
```

In development, `/api` requests are proxied to `http://127.0.0.1:8000` (see `vite.config.ts`).

## Production on Render

`../render.yaml` sets up the API and this app as two free services.

1. Create a MongoDB Atlas cluster and a database user, and allow access from anywhere (`0.0.0.0/0`),
   since free Render services have no fixed address.
2. In Render, choose New > Blueprint, pick this repo and branch, and fill in `MONGODB_URL` (with its
   final slash) and the three Cloudinary values.
3. From your own machine, create the admin in the new database:
   `cd server-side/server && MONGODB_URL="<same value>" npm run create-admin -- --email <real inbox> --username <name> --password <password> --mobileNo <number>`

Free services sleep when idle, so the first visit after a quiet spell is slow.

## Production elsewhere

```bash
npm run build
API_URL=https://your-api-address npm start
```

- `API_URL`: where `/api` requests are forwarded (`app/routes/api-proxy.ts`), so the browser only sees
  one origin and the login cookies work. The site must be served over HTTPS.
- `SITE_URL`: the site's public address, for canonical links, sharing tags and the sitemap. On Render it
  defaults to the `onrender.com` address, so set it only for a custom domain.
- `MONGODB_URL`: only needed by `/health`.
- Create the first admin before launch (`npm run create-admin` in the server folder). Donors' offers of
  help are emailed to that account's address, which is visible on the site, so use a real inbox.
