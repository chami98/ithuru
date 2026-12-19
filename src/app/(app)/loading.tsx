export default function Loading() {
  const block = "bg-surface-2 rounded-xl motion-safe:animate-pulse";
  return (
    <div className="grid gap-6" role="status">
      <span className="sr-only">Loading</span>
      <div aria-hidden className={`${block} h-9 w-48`} />
      <div aria-hidden className={`${block} h-32`} />
      <div aria-hidden className="grid gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${block} h-14`} />
        ))}
      </div>
    </div>
  );
}
