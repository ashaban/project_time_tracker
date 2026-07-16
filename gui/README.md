# Project Time Tracking

Vue 3 + Vuetify 3 frontend, built with Vite.

## Project setup

```
npm install
```

### Development

```
npm run dev
```

Starts the Vite dev server; API calls to `/api` are proxied to the backend
on `http://localhost:3003` (see `vite.config.js`), so run the backend first:

```
cd ../backend && npm start
```

### Production build

```
npm run build
```

Builds straight into `../backend/gui`, which the backend serves statically —
the app and the API share the same origin, no environment variables needed.
