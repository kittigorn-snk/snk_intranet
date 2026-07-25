"use client";

import Image from "next/image";
import Link from "next/link";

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
            src="/brand/sinakhon-mark.png?v=20260725"
            alt="โรงพยาบาลศรีนคร — Sinakhon Hospital"
            width={compact ? 72 : 116}
            height={compact ? 72 : 116}
            className="brand-logo__img"
            priority
            unoptimized
          />
        </span>
      </span>
      {!compact ? (
        <span className="brand-logo__caption">
          <span className="brand-logo__tag">Intranet</span>
        </span>
      ) : null}
    </Link>
  );
}
