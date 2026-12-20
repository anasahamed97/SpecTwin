# SpecTwin — Requirements to Testable Reality

> Turn vague client requests into clear, evidence-backed, testable project briefs.

**SpecTwin** is an AI-assisted requirements intelligence workspace for developers, student teams, freelancers, and project stakeholders. It takes an unstructured client request and turns it into a structured view of what is clear, what needs clarification, what is missing, and what should be discussed before development begins.

**Core principle:** **AI proposes. Evidence verifies. Humans approve.**

No account or signup is required. Open the workspace, enter a project name, paste a client request, and analyse it.

---

## Why SpecTwin?

Project requests often arrive as informal messages or incomplete descriptions. Phrases such as “make it modern”, “it should be fast”, or “add a secure payment system” can hide important decisions about scope, behaviour, acceptance criteria, and constraints.

Starting development before resolving those details can lead to misunderstandings, rework, missed expectations, and scope disputes.

SpecTwin helps teams identify those gaps early. It is designed to support human decision-making—not to silently invent requirements or treat AI suggestions as client-approved scope.

## How It Works

1. **Enter a request** — Add a project name and paste the client's original request, or use one of the sample requests to explore the workspace.
2. **Analyse** — The server sends the request to Google Gemini and validates the structured response.
3. **Review the overview** — Get a plain-English summary, requirement counts, priority questions, evidence confidence, and suggested next steps.
4. **Inspect the details** — Explore requirements, ambiguities, contradictions, missing decisions, client questions, and deliverables.
5. **Make it yours** — Edit descriptions, classifications, questions, decisions, deliverables, and brief content. Changes are reflected in the generated brief.
6. **Share the result** — Copy all client questions as a ready-to-send email, or copy/download the editable project brief as Markdown.

Voice features are optional. Dictation never submits a request automatically.

---

## Core Features

### 1. Evidence-Backed Requirement Analysis

SpecTwin extracts atomic requirements and classifies them using three explicit labels:

| Classification | Meaning |
| --- | --- |
| **CONFIRMED** | The request clearly states the capability or outcome. |
| **UNCLEAR** | Something is requested, but important details or measurable criteria are ambiguous. |
| **MISSING** | A relevant decision or piece of information has not been specified. |

Each requirement can include a source quote, explanation, category, confidence level, and verification status. Verified evidence is matched back to the original request so reviewers can inspect where a finding came from.

An item marked as suggested or missing is not presented as something the client has approved.

### 2. Overview Dashboard

The **Overview** tab is the default landing point after analysis. It gives reviewers a quick, plain-English understanding of the result:

- A deterministic summary sentence based on the current analysis.
- Bento-style count cards for clear requirements, items needing clarification, missing decisions, contradictions, and client questions.
- Short explanations and links to the relevant detail tabs.
- A next-steps panel to guide review.
- Up to three high-priority client questions.
- A button to copy all current clarification questions as a polite email.
- Evidence verification count, model information, and analysis duration.
- A **Listen** action that reads the overview aloud.

The overview summary and reading script are built from the existing analysis state; they do not trigger additional AI requests.

### 3. Review and Edit Workspace

The workspace provides dedicated tabs for:

- **Requirements** — Review, add, edit, remove, and reclassify extracted requirements. Verified quotes can highlight the matching text in the original request.
- **Ambiguities** — See what wording is vague, why it is unclear, and what to ask the client.
- **Contradictions** — Review potential conflicts in the request before deciding how they should be resolved.
- **Missing Decisions** — Track unspecified decisions, review their priority, and mark them as resolved.
- **Client Questions** — Review, edit, prioritise, add, or remove clarification questions.
- **Deliverables** — Track deliverables and distinguish explicitly requested items from AI-suggested items.
- **Project Brief** — Edit the generated brief and preview its Markdown output.

The original request remains available as the evidence source. Human edits are reflected in the project brief.

### 4. Editable Project Brief

SpecTwin generates a nine-section Markdown brief from the current workspace state. The brief is editable and includes:

- Project overview
- Objectives
- Functional and project requirements
- Technical constraints
- Assumptions requiring approval
- Relevant clarification and scope details represented by the workspace

Use **Copy Brief** to copy the Markdown, or **Download .md** to save it as a file. The brief is generated from the current state, so edits made during review are carried through.

### 5. Voice Input and Read-Aloud

SpecTwin includes optional browser-native voice features using the Web Speech API. No additional speech packages, paid speech services, or application-server audio uploads are used.

**Voice input**
- Dictate directly into the original client request field.
- See interim transcription while speaking.
- Append final speech to existing text without replacing it.
- Choose English (India), English (US), or Hindi (India).
- Dictated text is never submitted automatically.

**Voice output**
- Listen to the Overview summary, next steps, and top questions.
- Read Requirements, Ambiguities, Missing Decisions, Deliverables, Client Questions, and the Project Brief aloud.
- Use the shared mini-player to pause, resume, stop, and change playback speed (0.9×, 1×, or 1.25×).
- Playback is cancelled when relevant content changes, the user switches tabs, starts a new analysis, or leaves the component.

Speech output uses sentence-based chunks and prefers an English voice appropriate to the selected language when available.

**Browser and privacy notes**
- Speech recognition is supported in browsers that expose `SpeechRecognition` or `webkitSpeechRecognition`; Chrome and Edge are the recommended browsers.
- Speech synthesis depends on browser and operating-system support and available voices.
- Browser speech recognition may process audio through the browser vendor's service. SpecTwin does not receive or store the audio itself.
- Recognition availability can be affected by browser settings, vendor services, network policies, or privacy-focused browser configurations.

---

## Screenshots

### Input and Overview

![SpecTwin input screen](docs/screenshots/01-input-screen.png)

![SpecTwin Overview — desktop](docs/screenshots/02-overview-desktop.png)

### Requirements and Review Tabs

![Requirements analysis](docs/screenshots/02-requirements-analysis.png)

![Ambiguities](docs/screenshots/03-ambiguities.png)

![Missing decisions](docs/screenshots/04-missing-decisions.png)

![Client questions](docs/screenshots/05-client-questions.png)

![Deliverables](docs/screenshots/06-deliverables.png)

### Editable Project Brief

![Project brief](docs/screenshots/07-project-brief.png)

![Copy brief confirmation](docs/screenshots/08-copy-brief-toast.png)

### Mobile Views

![Mobile Overview](docs/screenshots/09-mobile-overview.png)

![Mobile analysis](docs/screenshots/09-mobile-analysis.png)

![Mobile project brief](docs/screenshots/10-mobile-brief.png)

---

## Technology Stack

| Area | Technology |
| --- | --- |
| Framework | Next.js 16 App Router |
| UI | React 19, TypeScript 5 |
| Styling | Tailwind CSS 4 |
| Schema validation | Zod 4 |
| AI provider | Google Gemini REST API |
| Primary model | `gemini-3.5-flash-lite` |
| Fallback model | `gemini-3.8-flash` |
| Voice | Browser Web Speech API |
| Local persistence | Browser `localStorage` |
| Unit testing | Vitest |
| End-to-end testing | Playwright |

The AI provider is accessed through a server-side adapter. The Gemini API key is not intended to be exposed to browser code.

## Processing and Verification Pipeline

The analysis endpoint is `POST /api/analyse`. The pipeline is designed to validate and verify AI output before it is presented for review.

1. **Request validation** — Validates the incoming request, including the supported 20–5,000 character range.
2. **AI extraction** — Calls the configured Gemini model to produce structured requirements, ambiguities, contradictions, missing decisions, clarification questions, deliverables, and brief content.
3. **Schema validation** — Validates the structured response with Zod. Invalid model output can be retried with corrective validation feedback.
4. **Evidence verification** — Normalises common formatting differences when matching model-provided quotes to the original request. Verified quotes are anchored to the exact original substring.
5. **Corrective evidence pass** — Attempts a corrective re-quote for unverified non-missing items. Items that still cannot be verified are identified as unverified rather than represented as verified evidence.
6. **Deterministic checks** — Applies consistency checks, assigns stable item IDs, checks related requirement references, identifies common vague terms, deduplicates/caps missing decisions, and sorts questions by priority.
7. **Human review and editing** — Presents the validated result in the workspace. Users remain responsible for accepting, changing, or removing findings.

The Overview's plain-English summary, question email, and speech scripts are deterministic builders based on the current analysis state; they do not call the AI provider again.

## Project Structure

A high-level map of the main application areas:

```text
src/
├── app/
│   └── api/analyse/       # Server-side analysis endpoint
├── components/            # Input, overview, review panels, brief, and UI
└── lib/
    ├── ai/                 # AI provider adapter
    ├── demo/               # Pre-computed demo analysis
    ├── schemas/            # Zod schemas and analysis types
    └── voice/              # Browser voice hooks and helpers

scripts/                    # Smoke test and screenshot capture
docs/screenshots/            # Product screenshots
```

## Local Setup

### Requirements

- Node.js compatible with the installed Next.js version
- npm
- A Google Gemini API key for live analysis
- Chromium installed through Playwright if you want to run E2E tests

### 1. Clone the repository

```bash
git clone https://github.com/anasahamed97/SpecTwin.git
cd SpecTwin
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example environment file:

```bash
cp .env.example .env.local
```

Add your Gemini API key to `.env.local`. Keep this file private and never commit it.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Install Playwright Chromium (for E2E tests)

```bash
npx playwright install chromium
```

## Environment Variables

| Variable | Purpose | Default / Requirement |
| --- | --- | --- |
| `AI_PROVIDER` | Selects the AI provider adapter | `google` |
| `GEMINI_API_KEY` | Server-side Gemini API key | Required for live AI analysis |
| `GEMINI_MODEL` | Primary Gemini model | `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODEL` | Fallback Gemini model | `gemini-3.8-flash` |
| `RATE_LIMIT_MAX_REQUESTS` | Per-IP request limit per 10-minute window | `30` |

See `.env.example` for the repository's current environment template. Do not place secrets in client-side variables or commit `.env.local`.

## Available Commands

| Task | Command |
| --- | --- |
| Start development server | `npm run dev` |
| Create production build | `npm run build` |
| Start production server | `npm start` |
| Run ESLint | `npm run lint` |
| TypeScript check | `npx tsc --noEmit` |
| Run unit tests | `npm test` |
| Run Vitest in watch mode | `npm run test:watch` |
| Run Playwright E2E tests | `npm run test:e2e` |
| Run live API smoke test | `npm run test:smoke` |

### Live API Smoke Test

The live smoke test is separate from the normal unit and E2E test commands so routine tests do not consume Gemini API quota.

Start the development server, make sure the API key is available in the environment, and run:

```bash
npm run test:smoke
```

The script reports operational details such as HTTP status, model used, fallback status, duration, and evidence verification counts. It does not print the API key or the full client request. Set `SPECTWIN_SMOKE_URL` to target a different running instance.

## Deployment

SpecTwin is designed to deploy as a Next.js application on Vercel or another compatible platform.

For Vercel:

1. Push the repository to GitHub.
2. Import the repository into Vercel.
3. Keep the framework preset as **Next.js** and the root directory as the repository root.
4. Configure the required server-side environment variables for the deployment environment.
5. Deploy and test the live application in a fresh browser session.

The analysis route configures a maximum duration for the Vercel Hobby plan. Confirm the current deployment platform's execution limits and environment settings before production use.

## Privacy and Data Handling

- No account or signup is required.
- The application does not use a project database; workspace persistence is browser-local through `localStorage`.
- Browser-local saved work is not synchronised across devices.
- The Gemini API key is used on the server side and must remain secret.
- Voice recognition may rely on browser-vendor services. SpecTwin does not store or receive the audio stream itself.
- Do not submit confidential client information unless you are authorised to process it with the configured AI provider.

## Known Limitations

- **Browser-local persistence:** Saved analysis and edits remain in the current browser's local storage. Clearing browser data or switching devices will not carry the workspace over.
- **Best-effort rate limiting:** The current in-memory rate limiter is not shared across serverless instances and can reset on cold starts. It is not a substitute for a distributed production rate limiter.
- **Model variability:** AI results may vary between requests. Provider timeouts or quota limits can trigger fallback behaviour or an analysis error.
- **Evidence limitations:** A model-generated quote may not be verifiable against the original wording. Such evidence should remain visibly unverified and be reviewed by a person.
- **Voice availability:** Browser speech recognition and synthesis vary by browser, operating system, language, and service availability.
- **Human approval remains essential:** Suggested deliverables, inferred gaps, and AI classifications are review aids—not a substitute for agreement with the client.

## Project Status

SpecTwin is being developed for **CodeUnited India 2026 — Round 2** by **Team CODESMITHS**. The focus is a working, independently testable product that helps teams clarify project scope before implementation.

---

**Built around one simple idea: make project expectations clear before the code is written.**
