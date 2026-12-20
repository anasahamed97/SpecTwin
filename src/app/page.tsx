import { RequestInputPanel } from "@/components/RequestInputPanel";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#0b1120] text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/60 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-500/40 bg-blue-600/20 font-mono text-sm font-bold text-blue-400">
              ST
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-slate-100">
                SpecTwin
              </h1>
              <p className="text-xs text-slate-400">
                Requirements to Testable Reality
              </p>
            </div>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 font-mono text-xs text-slate-300">
            CodeUnited India 2026 · Round 2
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <RequestInputPanel />
      </main>
    </div>
  );
}
