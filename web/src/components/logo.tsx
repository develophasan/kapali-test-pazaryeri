import Link from "next/link";

/** 14 günlük takvimi temsil eden 2×7 hücreli işaret. */
export function LogoMark({ size = 22 }: { size?: number }) {
  const cells = Array.from({ length: 14 });
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden>
      <rect width="22" height="22" rx="5" fill="#3fd19a" />
      {cells.map((_, i) => {
        const col = i % 7, row = Math.floor(i / 7);
        return <rect key={i} x={3 + col * 2.35} y={7 + row * 4.4} width="1.6" height="3.4" rx="0.5" fill="#06140e" opacity={i < 12 ? 1 : 0.35} />;
      })}
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 text-[14px] font-semibold tracking-tight text-fg">
      <LogoMark />
      <span>TestKampı</span>
    </Link>
  );
}
