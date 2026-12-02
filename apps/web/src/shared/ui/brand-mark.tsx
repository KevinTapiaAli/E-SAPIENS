import Link from "next/link";
import { BrandLogo, type BrandVariant } from "./brand-logo";

export function BrandMark({ variant = "minimal" }: { variant?: BrandVariant }) {
  return (
    <Link
      href="/"
      aria-label="Ir al inicio de E-SAPIENS"
      className="inline-flex min-h-11 shrink-0 items-center gap-3 rounded-lg"
    >
      <BrandLogo variant={variant} decorative />
    </Link>
  );
}
