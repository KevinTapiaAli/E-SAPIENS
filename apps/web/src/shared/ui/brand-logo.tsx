import Image from "next/image";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Image
      src="/brand/e-sapiens-logo.jpeg"
      alt="E-Sapiens. Aprende. Explora. Crece."
      width={576}
      height={148}
      unoptimized
      className={compact ? "brand-logo brand-logo-compact" : "brand-logo"}
    />
  );
}
