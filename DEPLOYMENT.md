# Deployment checklist

1. Run `backend/migrations/001_series_sources.sql` once in the Supabase SQL editor.
2. Configure the backend environment:
   - `SUPABASE_URL` and `SUPABASE_ROLE_KEY`
   - `REFRESH_SECRET` (a long random value used only by GitHub Actions)
   - `ALLOWED_ORIGINS` (comma-separated deployed frontend origins)
   - Optional: `ASURA_HOSTS`, `REFRESH_HOURS`, `REFRESH_WORKERS`, and `SCRAPER_TIMEOUT_SECONDS`
3. Deploy the backend from `backend` using `uvicorn main:app --host 0.0.0.0 --port $PORT`.
4. Set GitHub Actions secrets:
   - `BACKEND_URL`, for example `https://manga-tracking-app.onrender.com`
   - `REFRESH_SECRET`, matching the backend value
5. Run the **Daily chapter refresh** workflow manually once and verify a successful JSON result.
6. Set `VITE_API_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY` for the frontend build.
7. If deployment URLs change, update `extension/config.js` and the matching host permission before packaging the extension.

The scheduled workflow runs daily at 09:17 UTC. Its initial `series_sources` query provides external Supabase activity even when no series is stale.
