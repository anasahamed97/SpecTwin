import { processAnalysisPayload } from "@/lib/pipeline/processAnalysis";
import { AnalysisResult, LLMAnalysisPayload } from "@/lib/schemas/analysis";

export const DEMO_PROJECT_NAME = "E-Commerce Storefront (Demo)";
export const DEMO_ORIGINAL_REQUEST =
  "Build a modern online shopping website. Users should be able to register, browse products, purchase items and track orders. Payments must be secure. The website should be fast and mobile-friendly. Deliver it ASAP.";

const DEMO_PAYLOAD: LLMAnalysisPayload = {
  overview:
    "An online shopping website supporting user registration, product browsing, item purchasing, and order tracking, with unquantified expectations around modern design, payment security, speed, mobile-friendliness, and urgent delivery.",
  objectives: [
    "Allow customers to register, browse products, purchase items, and track orders online.",
    "Clarify security, performance, mobile compatibility, and delivery timeline targets before build.",
  ],
  requirements: [
    {
      description: "Users must be able to register accounts on the website.",
      sourceQuote: "Users should be able to register",
      classification: "CONFIRMED",
      category: "Functional",
      explanation: "User registration is explicitly requested.",
      confidence: "High",
    },
    {
      description: "Users must be able to browse a catalogue of products.",
      sourceQuote: "browse products",
      classification: "CONFIRMED",
      category: "Functional",
      explanation: "Product browsing is explicitly stated as a core capability.",
      confidence: "High",
    },
    {
      description: "Users must be able to purchase items through the website.",
      sourceQuote: "purchase items",
      classification: "CONFIRMED",
      category: "Functional",
      explanation: "Purchasing functionality is explicitly requested.",
      confidence: "High",
    },
    {
      description: "Users must be able to track their orders.",
      sourceQuote: "track orders",
      classification: "CONFIRMED",
      category: "Functional",
      explanation: "Order tracking is explicitly stated.",
      confidence: "High",
    },
    {
      description: "The website must have a modern visual design.",
      sourceQuote: "Build a modern online shopping website.",
      classification: "UNCLEAR",
      category: "Design",
      explanation:
        "\"Modern\" is subjective and lacks brand guidelines, layout references, or design system criteria.",
      confidence: "Medium",
    },
    {
      description: "Payment processing must be secure.",
      sourceQuote: "Payments must be secure.",
      classification: "UNCLEAR",
      category: "Security",
      explanation:
        "No compliance standard (e.g., PCI-DSS), payment provider, or authentication requirement is specified.",
      confidence: "Medium",
    },
    {
      description: "The website must load and respond quickly.",
      sourceQuote: "The website should be fast",
      classification: "UNCLEAR",
      category: "Performance",
      explanation:
        "No measurable latency, page-load time, or concurrency target is provided.",
      confidence: "Medium",
    },
    {
      description: "The website must work well on mobile devices.",
      sourceQuote: "mobile-friendly",
      classification: "UNCLEAR",
      category: "Design",
      explanation:
        "Target mobile viewports, supported browsers, and responsive vs. native expectations are not defined.",
      confidence: "Medium",
    },
    {
      description: "The project must be delivered urgently.",
      sourceQuote: "Deliver it ASAP.",
      classification: "UNCLEAR",
      category: "Delivery",
      explanation:
        "\"ASAP\" does not define a concrete target launch date or phased milestone schedule.",
      confidence: "High",
    },
  ],
  ambiguities: [
    {
      phrase: "modern",
      reason: "Subjective aesthetic term without measurable UI criteria.",
      informationNeeded: "Brand style guide, typography, or reference sites.",
      suggestedClarification:
        "Can you share 2–3 reference storefronts or brand guidelines that represent your desired look?",
      relatedRequirementIndex: 4,
    },
    {
      phrase: "secure",
      reason: "Security scope and compliance obligations are unspecified.",
      informationNeeded:
        "Payment gateway choice, PCI-DSS scope, and fraud/auth requirements.",
      suggestedClarification:
        "Which hosted payment gateway (e.g., Stripe, Razorpay) will handle card data so PCI scope stays minimal?",
      relatedRequirementIndex: 5,
    },
    {
      phrase: "fast",
      reason: "No quantitative performance budget is defined.",
      informationNeeded: "Maximum acceptable page-load time and expected traffic.",
      suggestedClarification:
        "What is the target page-load time (e.g., < 2s LCP on 4G) and expected peak concurrent users?",
      relatedRequirementIndex: 6,
    },
    {
      phrase: "ASAP",
      reason: "Urgent phrasing without a calendar deadline.",
      informationNeeded: "Target launch date and MVP vs. full-scope priorities.",
      suggestedClarification:
        "What is the exact target launch date, and which features are mandatory for day one?",
      relatedRequirementIndex: 8,
    },
  ],
  contradictions: [],
  missingDecisions: [
    {
      description: "Select payment gateway provider(s) and supported currencies.",
      relatedRequirementIndex: 2,
      priority: "High",
    },
    {
      description: "Define target launch date and phased delivery milestones.",
      relatedRequirementIndex: 8,
      priority: "High",
    },
    {
      description: "Specify maximum acceptable page-load time and traffic SLA.",
      relatedRequirementIndex: 6,
      priority: "Medium",
    },
    {
      description: "Clarify supported mobile devices, browsers, and viewports.",
      relatedRequirementIndex: 7,
      priority: "Medium",
    },
  ],
  clarificationQuestions: [
    {
      question:
        "Which payment gateway(s) and currencies should be supported at launch?",
      reason:
        "Blocks checkout integration, compliance scoping, and settlement setup.",
      relatedRequirementIndex: 2,
      priority: "High",
    },
    {
      question:
        "What is the exact target launch date and what is the minimum viable scope for that date?",
      reason: "Replaces 'ASAP' with a concrete delivery schedule.",
      relatedRequirementIndex: 8,
      priority: "High",
    },
    {
      question:
        "What measurable page-load threshold (e.g., LCP under 2.5s) is required?",
      reason: "Needed to make 'fast' testable during QA.",
      relatedRequirementIndex: 6,
      priority: "Medium",
    },
  ],
  deliverables: [
    {
      description: "User registration and authentication module",
      sourceType: "Explicit",
    },
    {
      description: "Product catalogue browsing and search interface",
      sourceType: "Explicit",
    },
    {
      description: "Checkout and order tracking workflow",
      sourceType: "Explicit",
    },
    {
      description: "Responsive mobile layout QA report",
      sourceType: "Suggested",
    },
  ],
  technicalConstraints: [],
  assumptionsRequiringApproval: [
    "Payments will be processed via a PCI-compliant hosted checkout provider rather than storing raw card details.",
  ],
};

export function getDemoAnalysisResult(): AnalysisResult {
  return processAnalysisPayload({
    projectId: "demo-ecommerce-storefront",
    projectName: DEMO_PROJECT_NAME,
    originalRequest: DEMO_ORIGINAL_REQUEST,
    payload: DEMO_PAYLOAD,
    nowIso: "2026-12-20T00:00:00.000Z",
  });
}
