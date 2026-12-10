export function getInitials(fullName?: string): string {
  if (!fullName) return 'FP';
  return fullName
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function isSafeAvatarSrc(src?: string): src is string {
  if (!src) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(src);
}

interface UserAvatarProps {
  fullName?: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-5 h-5 rounded text-[10px]',
  sm: 'w-8 h-8 rounded-lg text-xs',
  md: 'w-12 h-12 rounded-xl text-sm',
  lg: 'w-20 h-20 rounded-2xl text-xl',
};

const SIZE_PX: Record<NonNullable<UserAvatarProps['size']>, number> = {
  xs: 20,
  sm: 32,
  md: 48,
  lg: 80,
};

export function UserAvatar({
  fullName,
  avatarUrl,
  size = 'sm',
  className = '',
}: UserAvatarProps) {
  const sizeClass = SIZE_CLASSES[size];
  const sizePx = SIZE_PX[size];

  if (isSafeAvatarSrc(avatarUrl)) {
    return (
      <img
        src={avatarUrl}
        alt={fullName ? `Photo de ${fullName}` : 'Photo de profil'}
        width={sizePx}
        height={sizePx}
        loading="lazy"
        decoding="async"
        className={`${sizeClass} object-cover bg-[#E8F3F1] border border-white/25 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} bg-[#155059] border border-white/15 text-white font-display font-semibold flex items-center justify-center shrink-0 ${className}`}
    >
      {getInitials(fullName)}
    </div>
  );
}
