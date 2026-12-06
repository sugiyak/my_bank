# MyBank frontend

A React single-page app. [Vite](https://vite.dev) runs it during development and bundles it for release.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app at http://localhost:3000 and updates it as you edit |
| `npm run build` | Bundles the app into `dist/`, which `deploy.sh` uploads to S3 |
| `npm run preview` | Serves the built `dist/` folder to check it before deploying |

Settings come from `VITE_*` variables in `.env` (see the main README). Vite puts them into the
JavaScript that visitors download, so never put a secret in one.
