# Deployment checklist

1. Run the SQL files in `backend/migrations` in numeric order in the Supabase SQL editor.
2. Create a Northflank combined service from this repository using:
   - Build type: Dockerfile
   - Build context: `/backend`
   - Dockerfile: `/backend/Dockerfile`
   - Public HTTP port: `8000`
   - Readiness check: `GET /`
3. Configure the Northflank runtime environment:
   - `SUPABASE_URL` and `SUPABASE_ROLE_KEY`
   - `REFRESH_SECRET` (a long random value used only by GitHub Actions)
   - `ALLOWED_ORIGINS=https://chapterly.site,https://www.chapterly.site`
   - Optional: `ASURA_HOSTS`, `REFRESH_HOURS`, `REFRESH_WORKERS`, and `SCRAPER_TIMEOUT_SECONDS`
4. Verify the generated Northflank URL returns `{"status":"ok"}` at `/` and exposes the expected routes at `/openapi.json`.
5. Set GitHub Actions secrets:
   - `BACKEND_URL`, set to the Northflank origin without `/api`
   - `REFRESH_SECRET`, matching the Northflank runtime value
6. Run the **Daily chapter refresh** workflow manually and verify a successful JSON result.
7. Configure and redeploy the Vercel frontend with:
   - `VITE_API_URL`, set to the Northflank URL ending in `/api/`
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY`
   - Optional: `VITE_EXTENSION_DOWNLOAD_URL`, set to a Chrome Web Store page or packaged extension ZIP
8. Update `extension/config.js` and its matching `host_permissions` entry whenever the backend hostname changes, then reload or repackage the extension.

The scheduled workflow runs daily at 09:17 UTC. Its initial `series_sources` query provides external Supabase activity even when no series is stale.
