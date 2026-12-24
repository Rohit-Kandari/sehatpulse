/* -----------------------------------------------------------------
   SehatPulse API Configuration
   Path: D:\Project\config.js

   Production (Vercel + OpenRouter):
   - Uses the /api/chat serverless endpoint so OPENROUTER_API_KEY stays
     safely in Vercel Environment Variables (never in client code).

   Local FreeLLM fallback (optional, do NOT commit keys):
   - Set PROVIDER: "freellm", BASE_URL: "http://127.0.0.1:31415/v1",
     and API_KEY to your local FreeLLM key.
   ----------------------------------------------------------------- */

window.SEHAT_CONFIG = {
  PROVIDER: "openrouter",
  API_ENDPOINT: "/api/chat",
  MODEL: "openrouter/auto"
};
