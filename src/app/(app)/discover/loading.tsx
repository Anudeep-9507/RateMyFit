export default function Loading() {
  return (
    <div role="status" aria-label="Loading people" className="mx-auto flex h-dvh max-w-[29rem] flex-col gap-3 px-2.5 pt-2.5 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:py-6">
      <div className="skeleton flex-1 rounded-card" />
      <div className="skeleton h-17 rounded-full" />
    </div>
  );
}
