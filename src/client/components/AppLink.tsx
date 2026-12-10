import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from 'react';
import { useRouter } from '../lib/router.tsx';

interface AppLinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string;
  replace?: boolean;
  children: ReactNode;
}

export function AppLink({
  href,
  replace = false,
  onClick,
  children,
  ...rest
}: AppLinkProps) {
  const { navigate } = useRouter();

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      rest.target === '_blank'
    ) {
      return;
    }
    if (/^(https?:|mailto:|tel:)/i.test(href)) {
      return;
    }
    e.preventDefault();
    navigate(href, replace);
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
