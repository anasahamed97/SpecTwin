import { expect, test } from "@playwright/test";

const MOCK_ANALYSIS = {
  ok: true,
  model: "gemini-3.5-flash-lite",
  meta: {
    provider: "google",
    modelUsed: "gemini-3.5-flash-lite",
    fallbackUsed: false,
    retriedValidation: false,
    primaryDurationMs: 120,
    fallbackDurationMs: null,
    totalDurationMs: 1500,
  },
  data: {
    project: {
      id: "polish-proj-1",
      name: "Hospital Management System",
      originalRequest:
        "We need a hospital management system for patient registration, doctor appointment scheduling, and digital prescriptions. Doctors should access patient history quickly.",
      createdAt: "2026-12-20T00:00:00.000Z",
      updatedAt: "2026-12-20T00:00:00.000Z",
    },
    requirements: [
      {
        id: "REQ-001",
        projectId: "polish-proj-1",
        description: "Patient registration support",
        sourceQuote: "patient registration",
        classification: "CONFIRMED",
        category: "Functional",
        explanation: "Explicit.",
        confidence: "High",
        status: "Pending",
        evidenceVerified: true,
      },
      {
        id: "REQ-002",
        projectId: "polish-proj-1",
        description: "Fast access to patient history",
        sourceQuote: "nonexistent quote string",
        classification: "UNCLEAR",
        category: "Performance",
        explanation: "No latency threshold.",
        confidence: "High",
        status: "Pending",
        evidenceVerified: true,
      },
    ],
    missingDecisions: [
      {
        id: "DEC-001",
        projectId: "polish-proj-1",
        description: "Define target access latency",
        relatedRequirementId: "REQ-002",
        priority: "Medium",
        resolved: false,
      },
    ],
    ambiguities: [],
    contradictions: [],
    deliverables: [],
    clarificationQuestions: [
      {
        id: "Q-001",
        projectId: "polish-proj-1",
        question: "What is the max patient history load time?",
        reason: "Clarifies quickly.",
        relatedRequirementId: "REQ-002",
        priority: "High",
      },
    ],
    brief: {
      overview: "Hospital management system.",
      objectives: ["Manage patients"],
      technicalConstraints: [],
      assumptionsRequiringApproval: [],
    },
  },
};

test("sample selector fills textarea, summary bar matches analysis, and evidence highlight works safely", async ({
  page,
}) => {
  await page.route("**/api/analyse", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(MOCK_ANALYSIS),
    });
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  // 1. Sample selector fills the textarea
  await page.getByRole("button", { name: /Hospital management/i }).click();
  await expect(page.getByLabel("Project Name")).toHaveValue(
    "Hospital Management System"
  );
  await expect(page.getByLabel("Original Client Request")).toContainText(
    "patient registration"
  );

  // 2. Analyse and verify Overview is default tab + summary bar values match
  await page.getByRole("button", { name: "Analyse Request" }).click();
  await expect(
    page.getByRole("tab", { name: "Overview" })
  ).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByTestId("summary-evidence-verified")
  ).toContainText("Evidence verified 2/2");
  await expect(
    page.getByTestId("overview-summary-sentence")
  ).toContainText("We found 2 requirements: 1 is clear, 1 needs clarification.");

  await expect(page.getByText("gemini-3.5-flash-lite")).toBeVisible();
  await expect(page.getByText("1.5s")).toBeVisible();

  // 2b. Copy all questions for the client copies expected email body
  await page.getByRole("button", { name: "Copy all questions for the client" }).click();
  await expect(
    page.getByText("Client questions email copied to clipboard.")
  ).toBeVisible();

  // 2c. Jump link from Overview to Requirements works
  await page.getByRole("button", { name: /Clear \(Confirmed\)/i }).click();
  await expect(
    page.getByRole("tab", { name: /Requirements/i })
  ).toHaveAttribute("aria-selected", "true");

  // 3. Hovering REQ-001 highlights exact quote in original request preview
  const req001 = page.locator("article").filter({ hasText: "REQ-001" }).first();
  await req001.hover();
  await expect(page.getByTestId("evidence-highlight-mark").first()).toHaveText(
    "patient registration"
  );

  // 4. Hovering REQ-002 (no exact match in text) does not error and highlights nothing
  const req002 = page.locator("article").filter({ hasText: "REQ-002" }).first();
  await req002.hover();
  await expect(page.getByTestId("evidence-highlight-mark")).toHaveCount(0);
});

test("voice network error shows friendly Brave-specific guidance and returns mic button to idle", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "brave", {
      value: { isBrave: async () => true },
      configurable: true,
    });

    class MockSpeechRecognition {
      continuous = false;
      interimResults = false;
      lang = "en-IN";
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: { error: string }) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        setTimeout(() => {
          if (this.onerror) this.onerror({ error: "network" });
          if (this.onend) this.onend();
        }, 50);
      }
      stop() {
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
  await micButton.click();

  await expect(
    page.getByText(/Brave blocks browser speech recognition\. Try Chrome or Edge\./i)
  ).toBeVisible();
  // Returns to idle so the user can try again
  await expect(
    page.getByRole("button", { name: "Dictate request" })
  ).toBeEnabled();
});
