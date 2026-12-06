export function BrandLogo({
  className = 'w-7 h-7',
  variant = 'dark',
}: {
  className?: string;
  variant?: 'dark' | 'light';
}) {
  const isLight = variant === 'light';
  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden rounded-[24%] bg-[#062B30] shrink-0 ${
        isLight ? 'ring-1 ring-white/15' : ''
      } ${className}`}
    >
      <img
        src="/assets/aistudio/image_24327028.png"
        alt="Logo FlowPDF API"
        className="w-full h-full object-cover scale-[2.08] pointer-events-none select-none"
      />
    </span>
  );
}

