import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SpecTwin — Turn Vague Client Requests into Clear, Testable Briefs",
  description:
    "SpecTwin transforms unstructured client requests into evidence-backed requirements, missing decisions, ready-to-send questions, and editable project briefs. AI proposes. Evidence verifies. Humans approve.",
  openGraph: {
    title: "SpecTwin — Turn Vague Client Requests into Clear, Testable Briefs",
    description:
      "Every requirement is backed by a quote. Spots gaps and conflicts. Generates ready-to-send client questions and editable briefs.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--bg-page)] text-[var(--ink)] font-sans selection:bg-[var(--accent-tint)] selection:text-[var(--ink)]">
        {children}
      </body>
    </html>
  );
}
