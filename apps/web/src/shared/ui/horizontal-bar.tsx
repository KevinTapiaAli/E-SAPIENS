export function HorizontalBar({
  value,
  max = 100,
  fill = "bg-brand",
}: {
  value: number;
  max?: number;
  fill?: string;
}) {
  const width = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <span
      aria-hidden="true"
      className="block h-2 overflow-hidden rounded-full bg-surface-soft"
    >
      <span
        className={`block h-full rounded-full ${fill}`}
        style={{ width: `${width}%` }}
      />
    </span>
  );
}
