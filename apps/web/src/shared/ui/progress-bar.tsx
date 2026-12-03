type ProgressBarProps = {
  value: number;
  label?: string;
  ariaLabel?: string;
};

export function ProgressBar({ value, label, ariaLabel }: ProgressBarProps) {
  const safeValue = Math.min(100, Math.max(0, value));

  return (
    <div>
      <div className="flex items-center justify-between gap-4 text-sm">
        {label && <span className="text-muted">{label}</span>}

        <span className="ml-auto font-medium text-ink tabular-nums">
          {safeValue}%
        </span>
      </div>

      <div
        className="mt-2"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={safeValue}
        aria-label={ariaLabel ?? label ?? "Progreso"}
      >
        <HorizontalBar value={safeValue} fill="bg-[var(--progress-fill)]" />
      </div>
    </div>
  );
}
import { HorizontalBar } from "./horizontal-bar";
