interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'dark' | 'light';
  showLatin?: boolean;
}

export function BrandMark({ size = 'md', tone = 'dark', showLatin = false }: BrandMarkProps) {
  const iconDim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
  const textColor = tone === 'light' ? 'text-white' : 'text-[#0B3B2E]';
  const subColor = tone === 'light' ? 'text-[#E7D49A]' : 'text-[#8F6508]';

  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        viewBox="0 0 48 48"
        className={`${iconDim} shrink-0`}
        aria-hidden="true"
        fill="none"
      >
        <rect
          width="48"
          height="48"
          rx="12"
          fill={tone === 'light' ? '#145C4B' : '#0B3B2E'}
        />
        {/* Interlocking Arabian eight-point star (Rub el Hizb) */}
        <rect
          x="13"
          y="13"
          width="22"
          height="22"
          rx="1.5"
          stroke="#D4A12A"
          strokeWidth="2.2"
        />
        <rect
          x="13"
          y="13"
          width="22"
          height="22"
          rx="1.5"
          transform="rotate(45 24 24)"
          stroke="#D4A12A"
          strokeWidth="2.2"
        />
        <circle cx="24" cy="24" r="3.4" fill="#FBF4E0" />
      </svg>
      <span className="inline-flex items-baseline gap-2">
        <span className={`font-display font-extrabold tracking-tight ${textSize} ${textColor}`}>
          ارطبون
        </span>
        {showLatin && (
          <span className={`font-mono text-[11px] font-semibold tracking-wider ${subColor}`}>
            ARTABON
          </span>
        )}
      </span>
    </span>
  );
}
