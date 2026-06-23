/**
 * Flask app from `vedant_project/BE_project_bot/api_server.py` (default port 5000).
 * API surface used by the dashboard AI (AiChatFab):
 * - GET /api/health
 * - POST /api/chat — body `{ message: string }`; SSE (text/event-stream)
 * Set in `.env.local`: BARE_ACTS_BOT_URL=http://127.0.0.1:5000
 */
export function getBareActsBotUrl(): string {
  const raw =
    process.env.BARE_ACTS_BOT_URL ??
    process.env.NEXT_PUBLIC_BARE_ACTS_BOT_URL ??
    "http://127.0.0.1:5000"
  return raw.replace(/\/$/, "")
}
