export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={`flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 font-mono text-sm font-bold text-cyan-300 shadow-lg shadow-cyan-500/10 ${className ?? ''}`}
      aria-hidden
    >
      &gt;_
    </div>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`font-semibold tracking-tight text-slate-100 ${className ?? ''}`}>
      Ops<span className="text-cyan-300">Trail</span>
    </span>
  );
}
