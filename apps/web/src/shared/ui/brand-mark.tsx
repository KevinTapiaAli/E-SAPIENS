import Link from "next/link";
import { BrandLogo } from "./brand-logo";

type BrandMarkProps = { compact?: boolean };
export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <Link
      href="/"
      aria-label="Ir al inicio de E-SAPIENS"
      className="inline-flex min-h-11 shrink-0 items-center gap-3 rounded-lg"
    >
      <BrandLogo compact={compact} />
    </Link>
  );
}
