import { FrameControls } from "@/components/frame-controls";

export function AppHeader({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b bg-slate-800 px-4 text-white">
      <div className="min-w-0 flex-1 truncate text-sm font-bold">{title}</div>
      {children}
      <FrameControls />
    </header>
  );
}
