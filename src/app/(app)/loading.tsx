// Shown instantly while a tab's data loads; the nav bar stays put.
export default function Loading() {
  return (
    <div className="flex animate-pulse flex-col gap-4" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-40 rounded-lg bg-line" />
      <div className="h-20 rounded-xl bg-line/70" />
      <div className="h-20 rounded-xl bg-line/70" />
      <div className="h-20 rounded-xl bg-line/70" />
    </div>
  );
}
