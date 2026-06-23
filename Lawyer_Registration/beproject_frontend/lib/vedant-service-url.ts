/**
 * Base URL for the Vakalatnama JSON API (default port 3001).
 * Use `vedant_project/temlet_filler-new_branch`: `npm run dev:backend` (FastAPI / python-pdf-service).
 * Same routes as the older Node backend: `/api/extract`, `/api/clarify`, etc.
 * Set in `.env.local`: VEDANT_SERVICE_URL=http://127.0.0.1:3001
 */
export function getVedantServiceUrl(): string {
  const raw =
    process.env.VEDANT_SERVICE_URL ??
    process.env.NEXT_PUBLIC_VEDANT_SERVICE_URL ??
    "http://127.0.0.1:3001"
  return raw.replace(/\/$/, "")
}
