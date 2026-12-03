import Image from "next/image";

const artwork = {
  horizontal: { file: "horizontal", width: 348, height: 110, motto: true },
  minimal: { file: "minimal", width: 124, height: 42 },
  icon: { file: "simbolo", width: 108, height: 108 },
  monochrome: { file: "blanco", width: 122, height: 106 },
  vertical: { file: "vertical", width: 112, height: 127, motto: true },
  premium: { file: "premium", width: 115, height: 137, motto: true },
};

export type BrandVariant = keyof typeof artwork;

export function BrandLogo({
  variant = "horizontal",
  decorative = false,
}: {
  variant?: BrandVariant;
  decorative?: boolean;
}) {
  const logo = artwork[variant];
  const alt =
    "motto" in logo ? "E-Sapiens. Aprende. Explora. Crece." : "E-Sapiens";
  return (
    <span className={`brand-lockup brand-lockup--${variant}`}>
      <Image
        src={`/brand/e-sapiens-${logo.file}.png`}
        alt={decorative ? "" : alt}
        width={logo.width}
        height={logo.height}
        unoptimized
      />
    </span>
  );
}
