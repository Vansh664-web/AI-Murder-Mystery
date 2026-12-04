# AI Murder Mystery

A professional, cinematic AI Murder Mystery web game where you investigate cases, question suspects, review clues, and accuse the killer with evidence.

**Live app:** https://ai-murder-mystery-rho.vercel.app  
**GitHub:** https://github.com/Vansh664-web/AI-Murder-Mystery

## Features

- **4 difficulty levels:** Rookie, Junior, Senior, Master
- **Fair-play cases:** Killer is locked before investigation starts
- **Suspect interrogation:** Ask questions and catch lies
- **Evidence review:** Study clues, red herrings, and timelines
- **Hints by difficulty:** More help on easy levels, no hints on Master
- **Accusation system:** Submit suspect + motive + clues + reasoning
- **Verdict & scoring:** Evidence-based result with explanation
- **Professional UI:** Cinematic dark theme, animations, responsive layout
- **AI-ready:** Works with Gemini API key; falls back to local engine if AI is unavailable

## Run locally

### Prerequisites
- Node.js >= 22
- npm

### Setup
```bash
git clone https://github.com/Vansh664-web/AI-Murder-Mystery.git
cd AI-Murder-Mystery
npm install
cp .env.example .env   # optional
npm start
```

Open: **http://localhost:3000**

## Environment variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | No | empty | Enables Gemini-powered case generation/interrogation/judge. Keep backend-only. |
| `GEMINI_MODEL` | No | `gemini-flash-latest` | Gemini model for characters and judging |
| `GEMINI_CASE_MODEL` | No | `gemini-2.5-flash-lite` | Faster model used for case generation |
| `CASE_SECRET` | No | derived from `GEMINI_API_KEY` | Stable key that encrypts portable case tokens. Set this in production so redeploys keep old cases playable. |
| `AI_CASE_TIMEOUT_MS` | No | `120000` | Maximum time for AI case generation before the local engine takes over |
| `API_RATE_LIMIT` | No | `600` | Requests per minute per client |
| `PORT` | No | `3000` | Local server port |
| `NODE_ENV` | No | `development` | Runtime mode |

> If no Gemini API key is set, the app runs fully in local simulation mode.

## Languages

Players can switch between **English**, **हिन्दी (Hindi)** and **Hinglish** in the header or Settings. The choice is saved locally. Interface text, difficulty descriptions, new AI-generated cases, interrogations and verdicts follow the selected language. The local fallback engine always writes English case prose, but the interface and gameplay remain fully usable.

Cases are also stored in an encrypted client token, so a case survives Vercel cold starts and requests routed to a different serverless instance.

## Scripts

```bash
npm start        # run server
npm run dev      # run with watch mode
npm test         # API tests
npm run test:ui  # UI tests (requires /usr/bin/chromium)
```

## Difficulty levels

| Level | Suspects | Clues | Hints | Questions |
|---|---:|---:|---:|---:|
| Rookie Detective | 3 | 5 | 3 | 24 |
| Junior Detective | 4–5 | 8 | 2 | 20 |
| Senior Detective | 6–7 | 12 | 1 | 16 |
| Master Detective | 8–10 | 15 | 0 | 12 |

## Project structure

```text
AI-Murder-Mystery/
├── api/                    # Vercel entry
├── public/                 # Frontend
│   ├── index.html
│   ├── styles.css
│   └── js/
├── server/                 # Backend
│   ├── index.js
│   ├── caseGenerator.js
│   ├── localCaseGenerator.js
│   ├── gameplay.js
│   ├── gemini.js
│   └── ...
├── tests/
├── .env.example
├── vercel.json
└── package.json
```

## Deployment

- **Vercel:** configured with `vercel.json`
- **GitHub:** https://github.com/Vansh664-web/AI-Murder-Mystery

## Security

- API keys are read from environment variables on the backend only.
- `.env` is gitignored.
- Case solutions are stored server-side and not exposed to the browser before accusation.

## License

ISC
