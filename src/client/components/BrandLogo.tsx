export function BrandLogo({
  className = 'w-7 h-7',
  variant = 'dark',
  size = 28,
}: {
  className?: string;
  variant?: 'dark' | 'light';
  size?: number;
}) {
  const isLight = variant === 'light';
  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden rounded-[24%] bg-[#062B30] shrink-0 ${
        isLight ? 'ring-1 ring-white/15' : ''
      } ${className}`}
    >
      <img
        src="/assets/flowpdf-logo-128.png"
        alt="Logo FlowPDF API"
        width={size}
        height={size}
        decoding="async"
        className="w-full h-full object-cover scale-[1.06] pointer-events-none select-none"
      />
    </span>
  );
}
