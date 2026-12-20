import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const OUT_DIR = path.resolve(process.cwd(), "docs/screenshots");
fs.mkdirSync(OUT_DIR, { recursive: true });

const BASE_URL = "http://localhost:3000";
const PROJECT_NAME = "E-Commerce Storefront";
const REQUEST_TEXT =
  "Build a modern online shopping website. Users should be able to register, browse products, purchase items and track orders. Payments must be secure. The website should be fast and mobile-friendly. Deliver it ASAP.";

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();

  await page.goto(BASE_URL, { waitUntil: "networkidle" });

  // 1. Input screen (with first-visit hint)
  await page.screenshot({
    path: path.join(OUT_DIR, "01-input-screen.png"),
    fullPage: false,
  });

  // Populate and submit exact acceptance input against LIVE /api/analyse
  await page.getByLabel("Project Name").fill(PROJECT_NAME);
  await page.getByLabel("Original Client Request").fill(REQUEST_TEXT);
  await page.getByRole("button", { name: "Analyse Request" }).click();

  // Wait for analysis results to finish loading (live AI call)
  await page.getByRole("tab", { name: "Overview" }).waitFor({
    timeout: 60_000,
  });
  await page.waitForTimeout(400);

  // Overview tab (desktop)
  await page.screenshot({
    path: path.join(OUT_DIR, "02-overview-desktop.png"),
    fullPage: true,
  });

  // 2. Analysis / Requirements tab
  await page.getByRole("tab", { name: /Requirements/i }).click();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(OUT_DIR, "02-requirements-analysis.png"),
    fullPage: true,
  });

  // 3. Ambiguities tab
  await page.getByRole("tab", { name: /Ambiguities/i }).click();
  await page.waitForTimeout(200);
  await page.screenshot({
    path: path.join(OUT_DIR, "03-ambiguities.png"),
    fullPage: true,
  });

  // 4. Missing Decisions tab
  await page.getByRole("tab", { name: /Missing Decisions/i }).click();
  await page.waitForTimeout(200);
  await page.screenshot({
    path: path.join(OUT_DIR, "04-missing-decisions.png"),
    fullPage: true,
  });

  // 5. Client Questions tab
  await page.getByRole("tab", { name: /Client Questions/i }).click();
  await page.waitForTimeout(200);
  await page.screenshot({
    path: path.join(OUT_DIR, "05-client-questions.png"),
    fullPage: true,
  });

  // 6. Deliverables tab
  await page.getByRole("tab", { name: /Deliverables/i }).click();
  await page.waitForTimeout(200);
  await page.screenshot({
    path: path.join(OUT_DIR, "06-deliverables.png"),
    fullPage: true,
  });

  // 7. Project Brief tab
  await page.getByRole("tab", { name: /Project Brief/i }).click();
  await page.waitForTimeout(200);
  await page.screenshot({
    path: path.join(OUT_DIR, "07-project-brief.png"),
    fullPage: true,
  });

  // 8. Copy Brief success toast
  await page.getByRole("button", { name: "Copy Brief" }).click();
  await page.getByText("Project brief copied as Markdown.").waitFor({
    timeout: 5_000,
  });
  await page.screenshot({
    path: path.join(OUT_DIR, "08-copy-brief-toast.png"),
    fullPage: false,
  });

  // 9. Mobile view (375px) - Overview tab
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("tab", { name: "Overview" }).click();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(OUT_DIR, "09-mobile-overview.png"),
    fullPage: false,
  });

  // 9b. Mobile view (375px) - Analysis / Requirements tab
  await page.getByRole("tab", { name: /Requirements/i }).click();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(OUT_DIR, "09-mobile-analysis.png"),
    fullPage: false,
  });

  // 10. Mobile view (375px) - Project Brief tab
  await page.getByRole("tab", { name: /Project Brief/i }).click();
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(OUT_DIR, "10-mobile-brief.png"),
    fullPage: false,
  });

  await browser.close();
  console.log("Captured 10 screenshots in docs/screenshots/");
}

main().catch((err) => {
  console.error("Screenshot capture failed:", err);
  process.exit(1);
});
