import { RequestInputPanel } from "@/components/RequestInputPanel";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[var(--bg-page)] text-[var(--ink)]">
      <RequestInputPanel />
    </div>
  );
}
