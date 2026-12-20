# SpecTwin — Requirements to Testable Reality

SpecTwin transforms vague, incomplete, unstructured client project requests into structured, evidence-backed, editable project briefs. No login or signup is required—open the workspace, paste a request, and begin immediately.

**Core principle:** AI proposes. Evidence verifies. Humans approve.

---

## Processing Pipeline

1. **Requirement Extraction** — Server-side `POST /api/analyse` calls Google Gemini (`gemini-3.5-flash-lite` primary, `gemini-3.8-flash` fallback, configurable via env vars) to extract atomic requirements, ambiguities, contradictions, missing decisions, clarification questions, deliverables, and brief sections as structured JSON.
2. **Zod Validation** — Validates both the incoming request (20–5,000 characters) and the LLM JSON payload with Zod. If schema validation fails, the adapter retries once with corrective validation feedback.
3. **Evidence Verification** — Normalises Unicode quotes, Unicode dash variants, repeated whitespace/line breaks, list bullets/numbering, case, and trailing punctuation. Matched quotes snap to the exact verbatim substring from the original request. Quotes split by ellipses (`...`) or multiple sentences are verified per span. Any remaining non-`MISSING` unverified item triggers one corrective re-quote retry; if it still fails, it is honestly marked `Unverified evidence`.
4. **Deterministic Checks** — Assigns sequential IDs (`REQ-001`, `DEC-001`, `AMB-001`, `Q-001`, `DEL-001`, `CON-001`), cross-checks vague keywords (`modern`, `fast`, `secure`, `ASAP`, etc.), ensures `UNCLEAR` requirements and payment requests have targeted missing decisions, deduplicates and caps missing decisions at 8, sorts questions (`High` → `Medium` → `Low`), and validates `relatedRequirementId` existence and topic compatibility.
5. **Human Review** — Single unified workspace with tabs (`Requirements`, `Ambiguities`, `Contradictions`, `Missing Decisions`, `Client Questions`, `Deliverables`, `Project Brief`). Original request stays visible beside the results on desktop. Users can edit requirements, change classifications, add/remove items, resolve decisions, edit questions, and check off deliverables.
6. **Editable Project Brief** — Generates a clean 9-section Markdown brief live from the single workspace state. Includes **Copy Brief** (Clipboard API + hidden textarea fallback with toast notification), **Download as .md**, and debounced `localStorage` persistence with safe restore validation and a **New analysis** reset control.

---

## Technology Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript 5
- **Styling:** Tailwind CSS 4
- **Validation:** Zod 4
- **AI Provider:** Google Gemini REST API via a thin server-side adapter (`src/lib/ai/provider.ts`)
- **Persistence:** React state + browser `localStorage` (no database)
- **Testing:** Vitest (unit tests), Playwright + Chromium (mocked E2E test), standalone live API smoke script

---

## Environment Variables

Copy `.env.example` to `.env.local` for local development. Never commit `.env.local` or expose `GEMINI_API_KEY` in client-side code.

| Variable | Description | Default / Example |
| --- | --- | --- |
| `AI_PROVIDER` | AI provider adapter name | `google` |
| `GEMINI_API_KEY` | Server-side Google Gemini API key | Required (keep secret) |
| `GEMINI_MODEL` | Primary Gemini model | `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODEL` | Fallback Gemini model | `gemini-3.8-flash` |
| `RATE_LIMIT_MAX_REQUESTS` | Optional per-IP limit per 10-minute window | `30` |

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env.local
   ```
   Add your `GEMINI_API_KEY` to `.env.local`.
3. Install Playwright Chromium (only needed for E2E tests):
   ```bash
   npx playwright install chromium
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000`.

---

## Commands

| Purpose | Command |
| --- | --- |
| Development server | `npm run dev` |
| Production build | `npm run build` |
| Start production server | `npm start` |
| TypeScript check | `npx tsc --noEmit` |
| Lint | `npm run lint` |
| Unit tests (Vitest) | `npm test` |
| Unit tests watch mode | `npm run test:watch` |
| E2E tests (Playwright, mocked API) | `npm run test:e2e` |
| Live API smoke test (separate, uses quota) | `npm run test:smoke` |

### Live Smoke Test

The live smoke test (`scripts/live-smoke-test.mjs`) is intentionally excluded from `npm test` so normal unit/E2E runs never consume Gemini quota. Start the server (`npm run dev`), ensure `GEMINI_API_KEY` is set in `.env.local` or the environment, and run:

```bash
npm run test:smoke
```

It prints only HTTP status, model used, fallback status, duration, and evidence verification counts (never the API key or full request text). You can override the target URL with `SPECTWIN_SMOKE_URL`.

---

## Vercel Deployment Steps

1. Push the `main` branch to a GitHub repository.
2. Open [vercel.com/new](https://vercel.com/new) and import the repository.
3. Keep the Framework Preset as **Next.js** and Root Directory as `./`.
4. Under **Environment Variables**, add:
   - `AI_PROVIDER` = `google`
   - `GEMINI_API_KEY` = `<your secret key>`
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite`
   - `GEMINI_FALLBACK_MODEL` = `gemini-3.8-flash`
5. Click **Deploy**.
6. Note: `src/app/api/analyse/route.ts` sets `export const maxDuration = 60;` for the Vercel Hobby plan ceiling.
7. Verify the live deployment in an incognito browser window.

---

## Known Limitations

- **In-memory rate limiting:** `/api/analyse` enforces a best-effort limit of 30 requests per IP per 10 minutes (configurable via `RATE_LIMIT_MAX_REQUESTS`) using an in-memory `Map` (`src/lib/rateLimit.ts`). In serverless deployments (such as Vercel), memory is not shared across concurrent instances and resets on cold starts. A shared persistent rate limiter (e.g., Upstash Redis / Vercel KV) is required for strict distributed enforcement in production.
- **Trusted IP headers:** `getClientIp()` checks `x-vercel-forwarded-for` and `x-real-ip` and falls back to `127.0.0.1` instead of trusting arbitrary client-supplied `x-forwarded-for` headers.
- **Browser-local persistence:** Project data and edits are stored only in `localStorage` on the current browser and are not synchronised across devices.
- **Model non-determinism:** Live AI outputs can vary slightly between runs, and occasional upstream provider timeouts (e.g., 15s per attempt) can trigger a fallback or return HTTP `504`.
- **No automated auth / database:** Intentionally omitted for Round 2 so judges can test immediately without sign-in.

---

## Voice Input and Output

SpecTwin includes optional browser-native voice features built solely with the Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition` and `speechSynthesis`). No new packages, paid services, or backend audio uploads are used.

- **Dictate client requests:** Click **Dictate request** beside the Original Client Request textarea to dictate into the field. Interim speech appears as a live preview; final results are committed once with spacing and capitalization without modifying existing text or exceeding the 5,000-character limit (truncated at the last whole word if needed). SpecTwin never auto-submits dictated text.
- **Language selector:** Supports `en-IN` (default), `en-US`, and `hi-IN`, persisted locally in `localStorage`.
- **Read questions aloud:** On the **Client Questions** tab, reads the currently displayed questions in priority order (`High` → `Medium` → `Low`) with Pause, Resume, and Stop controls.
- **Read brief aloud:** On the **Project Brief** tab, converts the current editable Markdown brief into natural spoken text and chunks it by sentence to avoid browser cutoffs. Edits made mid-playback, tab switches, or **New analysis** stop playback cleanly.
- **Voice selection:** Chooses the playback voice from the language of the text being read (`en-IN` → `en-US` → any English voice → browser default for English text).
- **Browser support:**
  - Speech input works in **Chrome** and **Edge**. Unsupported browsers (such as Firefox) show a disabled button with a tooltip and no console errors.
  - Speech output works in most modern browsers that implement `speechSynthesis`.
- **Privacy & limitations:** Chrome and Edge speech recognition may send audio to the browser vendor's service. SpecTwin itself does not receive or store audio. Language and voice availability vary by browser and OS. Note that Hindi dictation (`hi-IN`) may occasionally produce translated quotes that cannot be verified against the original text, so a caution note is shown when selected.

---

## Screenshots

### Input Screen (Desktop, 1440×900)
![SpecTwin Input Screen](docs/screenshots/01-input-screen.png)

### Requirements Analysis Tab
![Requirements Analysis](docs/screenshots/02-requirements-analysis.png)

### Ambiguities Tab
![Ambiguities](docs/screenshots/03-ambiguities.png)

### Missing Decisions Tab
![Missing Decisions](docs/screenshots/04-missing-decisions.png)

### Client Questions Tab
![Client Questions](docs/screenshots/05-client-questions.png)

### Deliverables Tab
![Deliverables](docs/screenshots/06-deliverables.png)

### Project Brief Tab
![Project Brief](docs/screenshots/07-project-brief.png)

### Copy Brief Success Toast
![Copy Brief Success Toast](docs/screenshots/08-copy-brief-toast.png)

### Mobile Views (375×812)
![Mobile Analysis View](docs/screenshots/09-mobile-analysis.png)
![Mobile Project Brief View](docs/screenshots/10-mobile-brief.png)

### Voice Input & Read-Aloud (Placeholders — Capture Manually in Chrome)
- _Placeholder: `docs/screenshots/11-voice-listening.png` — Listening state showing the microphone control and live transcription preview._
- _Placeholder: `docs/screenshots/12-voice-read-aloud.png` — Read-aloud controls (Pause / Resume / Stop) visible in the application._
