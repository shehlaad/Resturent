# Aurelia Chatbot Setup (additive)

This adds an AI chatbot to the existing Aurelia static site (no existing features changed).

## What was added

- `chatbot/` — floating widget (Vanilla JS + scoped CSS)
- `api/` — Vercel serverless functions (`chat`, `human-request`, `admin-reply`) + server-only helpers
- `supabase/chatbot-migration.sql` — **new tables only** (`chat_conversations`, `chat_messages`)
- `admin/chat-admin.js` — admin "Chat Support" section logic (loaded by owners portal)
- Minimal hooks only in existing files (see "Hook diffs" below)

## 1) Free AI provider (recommended: Google Gemini)

The server uses a provider-independent adapter (`api/_lib/provider.js`). Switch provider with one env var:

- `CHAT_PROVIDER=gemini` (default) or `CHAT_PROVIDER=groq`

### Option A — Gemini (recommended for multilingual)
Best for English, Urdu, Pashto, Arabic, Hindi, Roman Urdu/Roman Pashto, and mixed informal text.

1. Go to https://aistudio.google.com/
2. Sign in with a Google account.
3. Create an API key ("Get API key").
4. Put it in Vercel env var `GEMINI_API_KEY`.

Optional: `GEMINI_MODEL` (default: `gemini-3.5-flash-lite`).

**Free-tier model names (checked against Google's current model/pricing docs, Dec 2026):**
- `gemini-3.5-flash-lite` — stable, free tier, best default for this chatbot (fast, low-cost, good multilingual/translation quality).
- `gemini-3.6-flash` — stable, free tier, stronger but slower/costlier.
- `gemini-3.8-flash` — stable, free tier, most capable Flash.
- `gemini-4-hydrogen` — current free-tier Gemini 4 model.
- `gemini-2.5-flash-lite` — legacy, limited to accounts that used it before; not recommended for new projects.
- Do **not** use `gemini-2.0-flash` / `gemini-2.0-flash-lite` (shut down) or `gemini-2.5-flash` / `gemini-2.5-pro` (deprecated, auto-routed to newer models).

Set `GEMINI_MODEL` in Vercel to any model listed above to override the default without a code change.

**Free-tier limits (honest):** Gemini API free tier is rate/usage-limited and can change by model/region/account. Check your exact current quotas in AI Studio (quota/rate-limit dashboard). Do not expect unlimited usage. When limits are hit or AI is unavailable, the chatbot falls back to a basic FAQ answer from real restaurant data and labels it as not AI.

### Option B — Groq (free alternative)
1. Go to https://console.groq.com/
2. Create an API key.
3. Set `CHAT_PROVIDER=groq` and `GROQ_API_KEY`.

Optional: `GROQ_MODEL` (default: `llama-3.3-70b-versatile`).

**Free-tier limits (honest):** Groq free tier also has rate/token limits that can change. Check your Groq console for current limits. Multilingual quality is usually good but may be weaker than Gemini for some Roman Urdu/Pashto cases.

## 2) Required environment variables (Vercel Project Settings)

Set these in Vercel (Project -> Settings -> Environment Variables). **Never put service keys in frontend code.**

| Variable | Required | Value |
|---|---:|---|
| `SUPABASE_URL` | Yes | `https://mpmcyzlsyzbgpopoegoe.supabase.co` (same project as site) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key (server-only, secret) |
| `CHAT_PROVIDER` | No | `gemini` (default) or `groq` |
| `GEMINI_API_KEY` | Yes if Gemini | Your Google AI Studio API key |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` (default) |
| `GROQ_API_KEY` | Yes if Groq | Your Groq API key |
| `GROQ_MODEL` | No | `llama-3.3-70b-versatile` (default) |

Notes:
- The existing frontend still uses the public anon key in `js/supabase-config.js` (unchanged).
- `SUPABASE_SERVICE_ROLE_KEY` is used only by `/api/*` server functions.

## 3) Supabase SQL migration (new tables only)

1. Open Supabase Dashboard for the same project.
2. SQL Editor -> run `aurelia-website/supabase/chatbot-migration.sql`.
3. This creates only:
   - `public.chat_conversations`
   - `public.chat_messages`
   - indexes + update trigger + RLS policies (admin-only access)
4. No existing tables/data/RLS/auth are modified.

RLS summary:
- `chat_conversations` / `chat_messages`: RLS ON.
- Authenticated admins (`public.is_admin()`) can read/write for the admin dashboard.
- No anon/public policies. Customers cannot read other customers' conversations.
- Customer widget reads/writes through serverless `/api/*` endpoints using the service-role key.

## 4) Vercel deployment (preview first)

1. Push the `chatbot` branch to GitHub (only after you approve).
2. In Vercel, the branch will create a **Preview** deployment (do not merge to main).
3. Confirm Vercel project root is `aurelia-website` (the folder containing `vercel.json`).
4. Add the env vars above to the Vercel project (Preview + Production as needed).
5. Redeploy the preview after env vars are set.
6. Test the preview URL.

No `vercel.json` change was required:
- `/api/*` functions are same-origin.
- CSP already allows `connect-src 'self' ...supabase.co...` and scripts from `'self'`.
- Existing `/admin` rewrite remains unchanged.

## 5) How it works

- Widget: `/chatbot/aurelia-chat.js` + `/chatbot/aurelia-chat.css` (floating button, Aurelia-themed).
- Customer messages go to `POST /api/chat` (server-side). Server stores messages in Supabase, fetches real menu/hours/settings from Supabase/config, calls AI provider, returns reply.
- "Talk to a Human" calls `POST /api/human-request` (sets conversation to waiting/human, pauses AI).
- Admin dashboard "Chat Support" section (`admin/chat-admin.js`) lists conversations, shows history, allows takeover/reply/return-to-AI/resolve. Uses existing admin Supabase session + RLS.
- Admin replies are stored as `admin` messages; AI is paused while human takeover is active.

## 6) Verification checklist

- [ ] Branch is `chatbot` (not `main`).
- [ ] Migration run in Supabase (new tables exist; existing tables unchanged).
- [ ] Vercel env vars set (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, provider key).
- [ ] Widget appears bottom-right on customer pages; matches theme; mobile layout OK.
- [ ] Open/minimize/close works.
- [ ] English message gets English reply.
- [ ] Roman Urdu message gets Urdu/Roman-Urdu friendly reply (same language behavior).
- [ ] Urdu/Arabic/Pashto script messages render RTL and reply in same language.
- [ ] Menu/price answers match real Supabase menu data (no invented prices/dishes).
- [ ] Order status question with a real `AUR-...` number returns real status (or "not found").
- [ ] "Talk to a Human" sets conversation to waiting/human and pauses AI.
- [ ] Admin dashboard -> Chat Support shows conversation, unread/waiting indicator.
- [ ] Admin takeover + reply appears in customer chat.
- [ ] "Return to AI" resumes AI replies.
- [ ] AI and admin do not reply at the same time for a takeover conversation.
- [ ] AI-down/limit case shows clear fallback message labeled as not AI.
- [ ] Existing site pages still behave exactly as before.
- [ ] Existing admin dashboard sections still work.

## 7) Rollback

- Remove the one-line widget script tag from customer pages.
- Remove the 3 admin hook lines from `owners-portal/index.html`.
- Delete `chatbot/`, `api/` chatbot files, `admin/chat-admin.js`, and the migration file from the branch.
- (Optional) drop the two new tables if you no longer need chat data.
- No existing tables/data were changed.
