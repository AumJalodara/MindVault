# MindVault

Run npm run dev and open http://127.0.0.1:3000. Use locally only. No authentication or rate limiting.

Copy .env.example to .env.local, enter your OpenAI API key there and restart. Requests can incur API charges.

Ask the first note what the model remembers. Then ask about something absent. Compare answers with the instructions in app/api/ask/route.ts. The browser passes context explicitly in app/page.tsx. No automatic retrieval or conversation history yet.

Notes live in localStorage for this browser and origin. Clearing site data removes them. Use one tab at a time.
