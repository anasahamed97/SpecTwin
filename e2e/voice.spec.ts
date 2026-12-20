import { expect, test } from "@playwright/test";

const MOCK_ANALYSIS = {
  ok: true,
  model: "gemini-3.5-flash-lite",
  meta: {
    provider: "google",
    modelUsed: "gemini-3.5-flash-lite",
    fallbackUsed: false,
    retriedValidation: false,
    primaryDurationMs: 100,
    fallbackDurationMs: null,
    totalDurationMs: 105,
  },
  data: {
    project: {
      id: "voice-proj-1",
      name: "Voice Test Store",
      originalRequest:
        "Build a modern shopping website with registration and secure payments.",
      createdAt: "2026-12-20T00:00:00.000Z",
      updatedAt: "2026-12-20T00:00:00.000Z",
    },
    requirements: [
      {
        id: "REQ-001",
        projectId: "voice-proj-1",
        description: "Users can register accounts",
        sourceQuote: "registration",
        classification: "CONFIRMED",
        category: "Functional",
        explanation: "Explicit.",
        confidence: "High",
        status: "Pending",
        evidenceVerified: true,
      },
    ],
    missingDecisions: [],
    ambiguities: [],
    contradictions: [],
    deliverables: [],
    clarificationQuestions: [
      {
        id: "Q-001",
        projectId: "voice-proj-1",
        question: "Which payment gateway should be used?",
        reason: "Blocks checkout.",
        relatedRequirementId: null,
        priority: "High",
      },
      {
        id: "Q-002",
        projectId: "voice-proj-1",
        question: "Are there preferred brand colors?",
        reason: "Design guidance.",
        relatedRequirementId: null,
        priority: "Low",
      },
    ],
    brief: {
      overview: "Initial AI overview.",
      objectives: ["Launch store"],
      technicalConstraints: [],
      assumptionsRequiringApproval: [],
    },
  },
};

test.describe("Voice input (mocked SpeechRecognition)", () => {
  test("dictates interim preview, commits final on stop without auto-submit, and analyses manually", async ({
    page,
  }) => {
    await page.route("**/api/analyse", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_ANALYSIS),
      });
    });

    await page.addInitScript(() => {
      class MockSpeechRecognition {
        continuous = false;
        interimResults = false;
        lang = "en-IN";
        onresult: ((e: unknown) => void) | null = null;
        onerror: ((e: unknown) => void) | null = null;
        onend: (() => void) | null = null;

        start() {
          (window as unknown as { __recInstance: unknown }).__recInstance = this;
        }
        stop() {
          // Simulate browser finalizing speech on stop()
          if (this.onresult) {
            this.onresult({
              resultIndex: 0,
              results: [
                Object.assign(
                  [{ transcript: "build a modern shopping website with registration and secure payments." }],
                  { isFinal: true, length: 1 }
                ),
              ],
            });
          }
          if (this.onend) this.onend();
        }
        abort() {
          if (this.onend) this.onend();
        }
      }

      (
        window as unknown as {
          SpeechRecognition: typeof MockSpeechRecognition;
        }
      ).SpeechRecognition = MockSpeechRecognition;
    });

    await page.goto("/");
    const micButton = page.getByRole("button", { name: "Dictate request" });
    await expect(micButton).toBeVisible();
    await expect(micButton).toBeEnabled();

    await micButton.click();
    await expect(
      page.getByRole("button", { name: "Stop dictation" })
    ).toBeVisible();

    // Emit an interim result and verify preview appears without modifying textarea
    await page.evaluate(() => {
      const inst = (
        window as unknown as {
          __recInstance: { onresult: (e: unknown) => void };
        }
      ).__recInstance;
      inst.onresult({
        resultIndex: 0,
        results: [
          Object.assign([{ transcript: "interim preview words" }], {
            isFinal: false,
            length: 1,
          }),
        ],
      });
    });

    await expect(page.getByTestId("voice-interim-preview")).toContainText(
      "interim preview words"
    );
    const textarea = page.getByLabel("Original Client Request");
    await expect(textarea).toHaveValue("");

    // Stop -> final committed, capitalized, counter updated, NOT auto-submitted
    await page.getByRole("button", { name: "Stop dictation" }).click();
    const expectedText =
      "Build a modern shopping website with registration and secure payments.";
    await expect(textarea).toHaveValue(expectedText);
    await expect(page.getByText(`${expectedText.length} / 5,000`)).toBeVisible();
    await expect(page.getByRole("tab", { name: /Requirements/i })).toHaveCount(0);

    // Manually click Analyse Request -> existing workflow works
    await page.getByRole("button", { name: "Analyse Request" }).click();
    await expect(
      page.getByRole("tab", { name: /Requirements/i })
    ).toBeVisible();
  });

  test("disables microphone with tooltip and zero console errors when unsupported", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.addInitScript(() => {
      delete (window as unknown as Record<string, unknown>).SpeechRecognition;
      delete (window as unknown as Record<string, unknown>)
        .webkitSpeechRecognition;
    });

    await page.goto("/");
    const micButton = page.getByRole("button", { name: "Dictate request" });
    await expect(micButton).toBeDisabled();
    await expect(micButton).toHaveAttribute(
      "title",
      "Voice input works in Chrome and Edge."
    );
    expect(consoleErrors).toEqual([]);
  });
});

test.describe("Voice output (mocked speechSynthesis)", () => {
  test("reads questions and edited brief aloud, supports pause/resume/stop, cancels on tab switch and reset", async ({
    page,
  }) => {
    await page.route("**/api/analyse", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_ANALYSIS),
      });
    });

    await page.addInitScript(() => {
      const log = {
        spoken: [] as string[],
        cancels: 0,
        pauses: 0,
        resumes: 0,
      };
      (window as unknown as { __speechLog: typeof log }).__speechLog = log;

      class MockUtterance {
        text: string;
        lang = "";
        voice: unknown = null;
        onend: (() => void) | null = null;
        onerror: ((e: { error: string }) => void) | null = null;
        constructor(text: string) {
          this.text = text;
        }
      }

      const mockSynth = {
        getVoices: () => [
          { name: "India English", lang: "en-IN", default: true },
          { name: "Hindi India", lang: "hi-IN", default: false },
        ],
        speak: (u: MockUtterance) => {
          log.spoken.push(u.text);
        },
        cancel: () => {
          log.cancels += 1;
        },
        pause: () => {
          log.pauses += 1;
        },
        resume: () => {
          log.resumes += 1;
        },
        addEventListener: () => {},
        removeEventListener: () => {},
      };

      Object.defineProperty(window, "SpeechSynthesisUtterance", {
        value: MockUtterance,
        configurable: true,
      });
      Object.defineProperty(window, "speechSynthesis", {
        value: mockSynth,
        configurable: true,
      });
    });

    await page.goto("/");
    await page
      .getByLabel("Original Client Request")
      .fill(MOCK_ANALYSIS.data.project.originalRequest);
    await page.getByRole("button", { name: "Analyse Request" }).click();
    await expect(
      page.getByRole("tab", { name: /Client Questions/i })
    ).toBeVisible();

    // 0. Overview Listen button launches floating mini player with speed selector
    await page.getByRole("button", { name: "Listen" }).click();
    await expect(page.getByTestId("speech-mini-player")).toBeVisible();
    await page.getByLabel("Playback speed").selectOption("1.25");
    await page.getByTestId("speech-mini-player").getByRole("button", { name: "Stop" }).click();
    await expect(page.getByTestId("speech-mini-player")).toHaveCount(0);

    // 1. Read questions aloud
    await page.getByRole("tab", { name: /Client Questions/i }).click();
    await page.getByRole("button", { name: "Read questions aloud" }).click();
    await expect(
      page.getByRole("group", { name: "Read-aloud playback controls" }).getByRole("button", { name: "Pause" })
    ).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Read-aloud playback controls" }).getByRole("button", { name: "Stop" })
    ).toBeVisible();

    let speechLog = await page.evaluate(
      () =>
        (
          window as unknown as {
            __speechLog: {
              spoken: string[];
              cancels: number;
              pauses: number;
              resumes: number;
            };
          }
        ).__speechLog
    );
    expect(speechLog.spoken).toContain("Which payment gateway should be used?");

    // 2. Pause & Resume
    await page.getByRole("group", { name: "Read-aloud playback controls" }).getByRole("button", { name: "Pause" }).click();
    await expect(
      page.getByRole("group", { name: "Read-aloud playback controls" }).getByRole("button", { name: "Resume" })
    ).toBeVisible();
    await page.getByRole("group", { name: "Read-aloud playback controls" }).getByRole("button", { name: "Resume" }).click();
    await expect(
      page.getByRole("group", { name: "Read-aloud playback controls" }).getByRole("button", { name: "Pause" })
    ).toBeVisible();

    // 3. Changing tabs cancels active speech
    const cancelsBeforeTab = await page.evaluate(
      () =>
        (window as unknown as { __speechLog: { cancels: number } }).__speechLog
          .cancels
    );
    await page.getByRole("tab", { name: /Project Brief/i }).click();
    speechLog = await page.evaluate(
      () =>
        (
          window as unknown as {
            __speechLog: {
              spoken: string[];
              cancels: number;
              pauses: number;
              resumes: number;
            };
          }
        ).__speechLog
    );
    expect(speechLog.cancels).toBeGreaterThan(cancelsBeforeTab);
    expect(speechLog.pauses).toBe(1);
    expect(speechLog.resumes).toBe(1);

    // 4. Edit brief and verify Read brief aloud uses the EDITED text
    await page
      .getByLabel("1. Project Overview")
      .fill("Updated brief overview for voice playback.");
    const spokenCountBeforeBrief = speechLog.spoken.length;
    await page.getByRole("button", { name: "Read brief aloud" }).click();
    speechLog = await page.evaluate(
      () =>
        (
          window as unknown as {
            __speechLog: {
              spoken: string[];
              cancels: number;
              pauses: number;
              resumes: number;
            };
          }
        ).__speechLog
    );
    const newlySpoken = speechLog.spoken.slice(spokenCountBeforeBrief).join(" ");
    expect(newlySpoken).toContain("Project Brief: Voice Test Store");

    // 5. Stop cancels speech
    await page.getByRole("group", { name: "Read-aloud playback controls" }).getByRole("button", { name: "Stop" }).click();
    await expect(
      page.getByRole("button", { name: "Read brief aloud" })
    ).toBeVisible();

    // 6. Start again, then click New analysis -> cancels active speech
    await page.getByRole("button", { name: "Read brief aloud" }).click();
    const cancelsBeforeReset = await page.evaluate(
      () =>
        (window as unknown as { __speechLog: { cancels: number } }).__speechLog
          .cancels
    );
    await page.getByRole("button", { name: "New analysis" }).click();
    await page.getByRole("button", { name: "Confirm Reset" }).click();
    const cancelsAfterReset = await page.evaluate(
      () =>
        (window as unknown as { __speechLog: { cancels: number } }).__speechLog
          .cancels
    );
    expect(cancelsAfterReset).toBeGreaterThan(cancelsBeforeReset);
  });

  test("does not break when speechSynthesis is unavailable", async ({ page }) => {
    await page.route("**/api/analyse", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_ANALYSIS),
      });
    });

    await page.addInitScript(() => {
      Object.defineProperty(window, "speechSynthesis", {
        value: undefined,
        configurable: true,
      });
    });

    await page.goto("/");
    await page
      .getByLabel("Original Client Request")
      .fill(MOCK_ANALYSIS.data.project.originalRequest);
    await page.getByRole("button", { name: "Analyse Request" }).click();
    const questionsTab = page.getByRole("tab", { name: /Client Questions/i });
    await expect(questionsTab).toBeVisible();
    await questionsTab.click();
    await expect(
      page.getByRole("button", { name: "Read questions aloud" })
    ).toHaveCount(0);
    await page.getByRole("tab", { name: /Project Brief/i }).click();
    await expect(
      page.getByRole("button", { name: "Read brief aloud" })
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copy Brief" })).toBeVisible();
  });
});
