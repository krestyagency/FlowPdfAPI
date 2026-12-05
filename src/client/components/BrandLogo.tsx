export function BrandLogo({
  className = 'w-7 h-7',
  variant = 'dark',
}: {
  className?: string;
  variant?: 'dark' | 'light';
}) {
  const isLight = variant === 'light';
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="9" fill={isLight ? '#155059' : '#0B3137'} />
      <path
        d="M9 8.5C9 7.67157 9.67157 7 10.5 7H18.5L23 11.5V23.5C23 24.3284 22.3284 25 21.5 25H10.5C9.67157 25 9 24.3284 9 23.5V8.5Z"
        fill="#FFFFFF"
      />
      <path d="M18 7V12H23L18 7Z" fill={isLight ? '#99F6E4' : '#7DD3C8'} />
      <path d="M12.5 16.5H19.5" stroke="#10B981" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M12.5 20.5H17" stroke="#0B3137" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
