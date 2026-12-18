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

## Production

```bash
npm run build
npm start
```

`npm start` does not proxy `/api`. Put the app and the API behind one origin with a reverse proxy, so
the login cookies keep working.

`/health` connects to the database directly and needs `MONGODB_URL` in this app's environment.
