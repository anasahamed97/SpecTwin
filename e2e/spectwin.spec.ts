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
    totalDurationMs: 125,
  },
  data: {
    project: {
      id: "e2e-proj-1",
      name: "E-Commerce Storefront",
      originalRequest:
        "Build a modern online shopping website. Users should be able to register, browse products, purchase items and track orders. Payments must be secure. The website should be fast and mobile-friendly. Deliver it ASAP.",
      createdAt: "2026-12-20T00:00:00.000Z",
      updatedAt: "2026-12-20T00:00:00.000Z",
    },
    requirements: [
      {
        id: "REQ-001",
        projectId: "e2e-proj-1",
        description: "Users should be able to register",
        sourceQuote: "Users should be able to register",
        classification: "CONFIRMED",
        category: "Functional",
        explanation: "Explicitly stated functional requirement.",
        confidence: "High",
        status: "Pending",
        evidenceVerified: true,
      },
      {
        id: "REQ-002",
        projectId: "e2e-proj-1",
        description: "The website should be fast",
        sourceQuote: "The website should be fast",
        classification: "UNCLEAR",
        category: "Performance",
        explanation: "No measurable latency target is provided.",
        confidence: "High",
        status: "Pending",
        evidenceVerified: true,
      },
    ],
    missingDecisions: [
      {
        id: "DEC-001",
        projectId: "e2e-proj-1",
        description: "Which payment gateway should be integrated?",
        relatedRequirementId: null,
        priority: "High",
        resolved: false,
      },
    ],
    ambiguities: [
      {
        id: "AMB-001",
        phrase: "fast",
        reason: "No measurable latency threshold.",
        informationNeeded: "Max page-load time.",
        suggestedClarification: "What is the target page-load time?",
        relatedRequirementId: "REQ-002",
      },
    ],
    contradictions: [],
    deliverables: [
      {
        id: "DEL-001",
        projectId: "e2e-proj-1",
        description: "User registration module",
        sourceType: "Explicit",
        completed: false,
      },
    ],
    clarificationQuestions: [
      {
        id: "Q-001",
        projectId: "e2e-proj-1",
        question: "What is the maximum acceptable page-load time?",
        reason: "Clarifies 'fast'.",
        relatedRequirementId: "REQ-002",
        priority: "High",
      },
    ],
    brief: {
      overview: "An online shopping website with user registration.",
      objectives: ["Launch online storefront"],
      technicalConstraints: [],
      assumptionsRequiringApproval: [],
    },
  },
};

test("complete SpecTwin workspace workflow (mocked API, editing, brief copy, persistence, reset, mobile)", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);

  await page.route("**/api/analyse", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(MOCK_ANALYSIS),
    });
  });

  // 1-2. Open workspace at desktop viewport
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "SpecTwin" })).toBeVisible();

  // 3-5. Paste request, click Analyse, confirm mocked analysis appears
  await page.getByLabel("Project Name").fill("E-Commerce Storefront");
  await page
    .getByLabel("Original Client Request")
    .fill(MOCK_ANALYSIS.data.project.originalRequest);
  await page.getByRole("button", { name: "Analyse Request" }).click();

  await expect(
    page.getByTestId("overview-summary-sentence")
  ).toBeVisible();
  await page.getByRole("tab", { name: /Requirements/i }).click();
  await expect(
    page.getByText("Users should be able to register").first()
  ).toBeVisible();

  // 6. Edit REQ-001 description
  const req001Card = page
    .locator("article")
    .filter({ hasText: "REQ-001" })
    .first();
  await req001Card.getByRole("button", { name: "Edit" }).click();
  const editInput = req001Card.locator("input[type='text']").first();
  await editInput.fill("Users must register with email and password");
  await req001Card.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText("Users must register with email and password")
  ).toBeVisible();

  // 7-8. Change REQ-002 classification from UNCLEAR to CONFIRMED and check Brief
  await page
    .getByLabel("Classification for REQ-002")
    .selectOption("CONFIRMED");

  await page.getByRole("tab", { name: /Project Brief/i }).click();
  const briefPreview = page.locator("pre");
  await expect(briefPreview).toContainText("## 3. Confirmed Requirements");
  await expect(briefPreview).toContainText("**REQ-002**");

  // 9-10. Add a requirement, then remove it
  await page.getByRole("tab", { name: /Requirements/i }).click();
  await page.getByRole("button", { name: "+ Add Requirement" }).click();
  await page
    .getByPlaceholder("Requirement description...")
    .fill("Admin can export orders");
  await page.getByRole("button", { name: "Save Requirement" }).click();
  await expect(page.getByText("Admin can export orders")).toBeVisible();

  const addedCard = page
    .locator("article")
    .filter({ hasText: "Admin can export orders" })
    .first();
  await addedCard.getByRole("button", { name: "Remove" }).click();
  await addedCard.getByRole("button", { name: "Confirm Remove" }).click();
  await expect(page.getByText("Admin can export orders")).toHaveCount(0);

  // 11. Resolve a missing decision
  await page.getByRole("tab", { name: /Missing Decisions/i }).click();
  await page.getByRole("button", { name: "Mark Resolved" }).click();
  await expect(page.getByRole("button", { name: "Resolved ✓" })).toBeVisible();

  // 12. Edit a client question
  await page.getByRole("tab", { name: /Client Questions/i }).click();
  const qCard = page.locator("article").filter({ hasText: "Q-001" }).first();
  await qCard.getByRole("button", { name: "Edit" }).click();
  await qCard
    .locator("input[type='text']")
    .first()
    .fill("What is the target LCP in milliseconds?");
  await qCard.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByText("What is the target LCP in milliseconds?")
  ).toBeVisible();

  // 13. Tick a deliverable
  await page.getByRole("tab", { name: /Deliverables/i }).click();
  await page.getByLabel("Mark DEL-001 completed").check();
  await expect(page.getByLabel("Mark DEL-001 completed")).toBeChecked();

  // 14-16. Copy Brief, verify toast, and verify clipboard contents
  await page.getByRole("tab", { name: /Project Brief/i }).click();
  await page.getByRole("button", { name: "Copy Brief" }).click();
  await expect(
    page.getByText("Project brief copied as Markdown.")
  ).toBeVisible();

  const clipboardText = await page.evaluate(() =>
    navigator.clipboard.readText()
  );
  expect(clipboardText).toContain("## 1. Project Overview");
  expect(clipboardText).toContain("Users must register with email and password");
  expect(clipboardText).toContain("**DEC-001** [Resolved");
  expect(clipboardText).toContain("What is the target LCP in milliseconds?");
  expect(clipboardText).toContain("- [x] **DEL-001**");

  // 17-18. Refresh browser and confirm persistence survives
  await page.waitForTimeout(500); // Allow 400ms debounced localStorage save
  await page.reload();
  await expect(
    page.getByText("Restored your previous session from this browser.")
  ).toBeVisible();
  await page.getByRole("tab", { name: /Requirements/i }).click();
  await expect(
    page.getByText("Users must register with email and password")
  ).toBeVisible();

  // 19-20. Click New analysis and confirm reset
  await page.getByRole("button", { name: "New analysis" }).click();
  await page.getByRole("button", { name: "Confirm Reset" }).click();
  await expect(page.getByLabel("Project Name")).toHaveValue("");
  await expect(page.getByLabel("Original Client Request")).toHaveValue("");

  // 21-22. Mobile viewport 375px with zero horizontal overflow
  await page.setViewportSize({ width: 375, height: 812 });
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(hasOverflow).toBe(false);
});
