# SpecTwin — Requirements to Testable Reality

SpecTwin transforms vague, incomplete, unstructured client project requests into structured, evidence-backed, editable project briefs.

**Core principle:** AI proposes. Evidence verifies. Humans approve.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and add your Google Gemini API key:
   ```bash
   cp .env.example .env.local
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`.

## Environment Variables

| Variable | Description | Default / Required Value |
| --- | --- | --- |
| `AI_PROVIDER` | AI provider adapter | `google` |
| `GEMINI_API_KEY` | Server-side Google Gemini API key | Required (never expose to client) |
| `GEMINI_MODEL` | Primary Gemini model | `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODEL` | Fallback Gemini model | `gemini-3.8-flash` |

## Vercel Deployment Environment Variables

Set these in **Project Settings -> Environment Variables** on Vercel:

- `AI_PROVIDER` = `google`
- `GEMINI_API_KEY` = `<your secret key>`
- `GEMINI_MODEL` = `gemini-3.5-flash-lite`
- `GEMINI_FALLBACK_MODEL` = `gemini-3.8-flash`

## Scripts

- `npm run dev` — Start local Next.js dev server
- `npm run build` — Production build
- `npm test` — Run Vitest unit tests
- `npm run lint` — Run ESLint
