export default function SkeletonCard({ variant = 'event' }) {
  if (variant === 'row') {
    return (
      <div
        aria-hidden="true"
        className="glass-card rounded-2xl p-7 flex flex-col gap-5 animate-pulse"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-5 w-20 rounded-full bg-mist-soft" />
            <div className="h-5 w-24 rounded-full bg-mist-soft" />
          </div>
          <div className="h-6 w-28 rounded-full bg-forest-tint" />
        </div>
        <div className="h-4 w-3/4 rounded bg-mist-soft" />
        <div className="flex justify-end gap-3 pt-4 border-t border-mist">
          <div className="h-9 w-28 rounded-full bg-mist-soft" />
          <div className="h-9 w-36 rounded-full bg-mist" />
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="h-full glass-card rounded-2xl overflow-hidden flex flex-col justify-between animate-pulse"
    >
      <div>
        <div className="h-52 w-full bg-mist-soft" />
        <div className="p-7 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 rounded-full bg-forest-tint" />
            <div className="h-4 w-16 rounded-full bg-mist-soft" />
          </div>
          <div className="h-6 w-4/5 rounded bg-mist-soft" />
          <div className="h-4 w-2/3 rounded bg-mist-soft mt-1" />
        </div>
      </div>
      <div className="px-7 pb-7">
        <div className="h-11 w-full rounded-full bg-mist-soft" />
      </div>
    </div>
  );
}
