"use client";

import Image from "next/image";
import Link from "next/link";

/** Cache-bust when replacing files under /public/brand */
const LOGO_SRC = "/brand/sinakhon-logo.png?v=20260726";

export function BrandLogo({
  onNavigate,
  compact = false,
}: {
  onNavigate?: () => void;
  compact?: boolean;
}) {
  return (
    <Link
      href="/"
      onClick={onNavigate}
      className={`brand-logo group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent)] ${
        compact ? "brand-logo--compact" : ""
      }`}
      aria-label="Sinakhon Hospital Intranet"
    >
      <span className="brand-logo__stage">
        <span className="brand-logo__plate">
          <Image
            src={LOGO_SRC}
            alt="โรงพยาบาลศรีนคร — Sinakhon Hospital"
            width={compact ? 72 : 220}
            height={compact ? 58 : 178}
            className="brand-logo__img"
            priority
            unoptimized
          />
        </span>
      </span>
    </Link>
  );
}
