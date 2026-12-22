import React from 'react';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'dark',
  size = 'md',
  showTagline = false,
}) => {
  const iconSize = size === 'sm' ? 28 : size === 'lg' ? 40 : 34;
  const textClass =
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
  const wordColor = variant === 'light' ? 'text-white' : 'text-forest';
  const tagColor = variant === 'light' ? 'text-mint/80' : 'text-slate-brand';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          width="40"
          height="40"
          rx="10"
          fill={variant === 'light' ? '#23966B' : '#142B25'}
        />
        <path
          d="M11 12L19.2 28.5C19.53 29.16 20.47 29.16 20.8 28.5L29 12"
          stroke={variant === 'light' ? '#FFFFFF' : '#B8E5C5'}
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M17.2 12L20 17.8L22.8 12"
          stroke={variant === 'light' ? '#B8E5C5' : '#23966B'}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="flex flex-col leading-none">
        <span className={`font-bold tracking-tight ${textClass} ${wordColor}`}>
          Vendora
        </span>
        {showTagline && (
          <span className={`mt-1 text-[11px] font-medium tracking-wide ${tagColor}`}>
            Know your stock. Own your growth.
          </span>
        )}
      </div>
    </div>
  );
};
