import React from 'react';

interface BrandLogoProps {
  brandName?: string;
  variant?: 'header' | 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

export function BrandLogo({
  brandName = 'STYLEORA',
  variant = 'light',
  size = 'md',
  showWordmark = true,
  className = '',
}: BrandLogoProps) {
  const iconSizeClass =
    size === 'sm'
      ? 'w-7 h-7'
      : size === 'lg'
      ? 'w-14 h-14 sm:w-16 sm:h-16'
      : 'w-6 h-6 min-[400px]:w-7 min-[400px]:h-7 sm:w-9 sm:h-9';

  const textSizeClass =
    size === 'sm'
      ? 'text-[15px] tracking-[0.16em]'
      : size === 'lg'
      ? 'text-2xl sm:text-[28px] tracking-[0.18em]'
      : 'text-[12px] min-[400px]:text-[13.5px] sm:text-[21px] xl:text-[23px] tracking-[0.03em] min-[400px]:tracking-[0.06em] sm:tracking-[0.18em]';

  const primaryColor =
    variant === 'header' || variant === 'dark' ? '#FFFFFF' : '#D70F64';

  const accentGold = '#F9C823';

  const wordmarkColor =
    variant === 'header' || variant === 'dark' ? 'text-white' : 'text-[#111827]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 sm:gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}
    >
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${iconSizeClass} shrink-0 transition-transform duration-300 group-hover:scale-[1.05]`}
      >
        {/* Upper sculpted couture ribbon arch */}
        <path
          d="M 35.6 12.8 C 33.2 7.2 28.0 4.6 22.0 4.8 C 14.8 5.0 10.4 9.8 11.2 15.6 C 11.6 18.2 12.8 20.1 14.6 21.4 L 20.2 18.6 C 18.8 17.4 18.0 16.0 18.0 14.4 C 18.0 11.2 20.8 9.4 24.4 9.6 C 28.4 9.8 30.8 11.4 32.0 14.0 Z"
          fill={primaryColor}
        />

        {/* Central saffron-gold folded silk waist sash */}
        <path
          d="M 16.6 22.8 L 21.2 20.0 C 24.5 21.8 28.0 23.2 31.4 25.2 L 26.8 28.0 C 23.5 26.2 20.0 24.8 16.6 22.8 Z"
          fill={accentGold}
        />

        {/* Lower sculpted couture ribbon arch (180-deg symmetry) */}
        <path
          d="M 12.4 35.2 C 14.8 40.8 20.0 43.4 26.0 43.2 C 33.2 43.0 37.6 38.2 36.8 32.4 C 36.4 29.8 35.2 27.9 33.4 26.6 L 27.8 29.4 C 29.2 30.6 30.0 32.0 30.0 33.6 C 30.0 36.8 27.2 38.6 23.6 38.4 C 19.6 38.2 17.2 36.6 16.0 34.0 Z"
          fill={primaryColor}
        />

        {/* Subtle couture crown diamond & base anchor dot */}
        <path
          d="M 37.2 7.4 L 38.9 9.1 L 37.2 10.8 L 35.5 9.1 Z"
          fill={accentGold}
        />
        <path
          d="M 10.8 37.2 L 12.5 38.9 L 10.8 40.6 L 9.1 38.9 Z"
          fill={accentGold}
        />
      </svg>

      {showWordmark ? (
        <span
          className={`font-brand font-bold uppercase leading-none ${textSizeClass} ${wordmarkColor}`}
        >
          {brandName}
        </span>
      ) : null}
    </span>
  );
}
