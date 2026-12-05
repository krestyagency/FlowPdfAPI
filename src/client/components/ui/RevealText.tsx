import { useEffect, useRef, useState, type ReactNode } from 'react';

interface RevealTextProps {
  children: ReactNode;
  delay?: number;
  immediate?: boolean;
  className?: string;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function RevealText({
  children,
  delay = 0,
  immediate = false,
  className = '',
}: RevealTextProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<boolean>(() => {
    if (immediate) return true;
    if (prefersReducedMotion()) return true;
    if (typeof window !== 'undefined' && typeof IntersectionObserver === 'undefined') return true;
    return false;
  });

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      style={visible && delay > 0 ? { animationDelay: `${delay}ms` } : undefined}
      className={`${visible ? 'flow-text-reveal' : 'opacity-0 translate-y-3'} ${className}`}
    >
      {children}
    </div>
  );
}
