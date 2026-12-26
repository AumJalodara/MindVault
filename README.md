# MindVault

A single-user local Next.js notebook. Use Node 24, run npm ci, copy .env.example to .env.local if needed, set GROQ_API_KEY and run npm run dev. Open http://127.0.0.1:3000. Restart after changing environment settings. Never commit .env.local.

## Follow a question through the app

1. In app/page.tsx, Ask sends one note, the question and a focus flag to /api/ask. Notes stay in browser localStorage until you clear site data. Previous answers are excluded.
2. In app/api/ask/route.ts, retrieve splits the note at blank lines and every 1,200 characters. Focus ranks passages by matching question terms and keeps three. Ties favor earlier passages. With focus off, all passages are included.
3. The server hashes the model, instructions, passages and question for a cache lookup. A hit skips Groq. A miss sends system instructions and user data as separate messages. Model citations such as [2] refer to passage numbers and can be wrong.
4. The SDK receives token fragments. The route forwards text as it arrives. Only a completed answer is cached for ten minutes. Token limits count model units, not characters.
5. Set REDIS_URL to your Redis connection string to share answers across server restarts. Use a private instance because answer text may contain note content. For local Docker use docker run --rm -p 127.0.0.1:6379:6379 redis:7-alpine and uncomment REDIS_URL in .env.local. Otherwise a per-process memory cache holds up to 100 entries. A restart clears memory.

## Experiment

Ask the same question twice. Watch miss change to hit. Edit the relevant passage and ask again. Try focus with four paragraphs and a keyword in the last one. Compare the passage numbers.

Run node --test ask.test.mjs for simulated Groq tests. Run npm run build for production checks. Keep this app local. It has no authentication, user isolation or rate limits. Focus uses keyword retrieval within one note. Cross-note vector search and conversation memory are future work.

## Phase 3 — local cache and cost control

On this Windows installation, npm run dev and npm start check the local Memurai Developer server before launching Next.js. It runs independently on 127.0.0.1:6379 with disk persistence off. The executable and local configuration under .redis-local are excluded from Git. A fresh clone can use any local Redis server and REDIS_URL=redis://127.0.0.1:6379 in .env.local.

The first uncached request opens a 60-second window shared by this single-user app. INCR counts attempts, including provider failures. EXPIRE sets the timer only on the first attempt. One Lua script keeps these operations atomic. Requests above 10 receive HTTP 429 with Retry-After. Hits skip the counter. This protects model usage, not all HTTP traffic. During outages the memory counter is separate per worker and switching backends can give a fresh budget.

Run node redis-check.mjs against local test database 14. This uses real Redis and simulated model responses. Test answers expire after 10 minutes.

## Phase 4 — enable Supabase

Apply supabase/migrations/202612260001_notes.sql once in a fresh Supabase project. Allow http://127.0.0.1:3000 as a redirect URL under Authentication. Add these two settings in .env.local, then restart npm run dev.

    NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY

Use a publishable key only. Never put a secret or service role key in the browser. Register, confirm your email if prompted, then sign in. Click Save to persist cloud edits. Previous browser-only notes stay in local storage. With neither setting configured the app opens the local notebook and production Ask is disabled.

Supabase Auth manages users and refreshes sessions. The browser sends its access token to PostgREST and /api/ask. Row-level security checks owner_id against auth.uid() for each operation. Ask verifies the token with getUser before selecting a per-user Redis budget and answer cache. Test isolation using two accounts in separate browser profiles. Each should see only its own saved notes.
