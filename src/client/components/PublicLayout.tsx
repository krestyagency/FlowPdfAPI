import { useState, type ReactNode } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useRouter } from '../lib/router.tsx';
import { BrandLogo } from './BrandLogo.tsx';
import { Button } from './ui/Primitives.tsx';

interface PublicLayoutProps {
  children: ReactNode;
}

export function PublicLayout({ children }: PublicLayoutProps) {
  const { user } = useAuth();
  const { pathname, navigate } = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: 'Accueil', path: '/' },
    { label: 'Offres', path: '/offres' },
    { label: 'Tarifs', path: '/tarifs' },
  ];

  const isLinkActive = (path: string) => {
    if (path === '/') return pathname === '/';
    return pathname === path;
  };

  const handleNav = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  const primaryCtaTarget = user ? '/dashboard#overview' : '/register#register-form';

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F6F6] text-[#0D2B30]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-[#DCE7E7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1 : Marque seule */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-md"
          >
            <BrandLogo className="w-6 h-6 shrink-0" />
            <span className="font-display text-base font-bold tracking-tight text-[#0D2B30]">
              FlowPDF <span className="text-[#0F766E]">API</span>
            </span>
          </a>

          {/* Zone 2 : Liens de navigation texte */}
          <nav
            aria-label="Navigation publique"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navLinks.map((link) => {
              const active = isLinkActive(link.path);
              return (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav(link.path);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                    active
                      ? 'text-[#0B3137] border-[#0F766E]'
                      : 'text-[#527075] border-transparent hover:text-[#0B3137]'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3 : Connexion & Action principale */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <a
              href="/login#login-form"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/login#login-form');
              }}
              className={`px-3 py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                pathname === '/login' || pathname === '/connexion'
                  ? 'text-[#0B3137] bg-[#E6F2F0]'
                  : 'text-[#39595E] hover:text-[#0B3137] hover:bg-[#EAF3F3]'
              }`}
            >
              Connexion
            </a>
            <Button
              variant="primary"
              size="md"
              onClick={() => handleNav(primaryCtaTarget)}
            >
              <span>Commencer gratuitement</span>
              <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            </Button>
          </div>

          {/* Menu mobile */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2.5 -mr-2 text-[#39595E] hover:text-[#0B3137] hover:bg-[#EAF3F3] rounded-xl transition-colors"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" strokeWidth={1.75} />
            ) : (
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="flow-enter md:hidden border-t border-[#DCE7E7] bg-white px-4 py-4 space-y-3">
            <nav aria-label="Navigation mobile" className="flex flex-col space-y-1">
              {navLinks.map((link) => {
                const active = isLinkActive(link.path);
                return (
                  <a
                    key={link.path}
                    href={link.path}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNav(link.path);
                    }}
                    className={`h-11 px-3 flex items-center rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#E6F2F0] text-[#0B3137]'
                        : 'text-[#39595E] hover:bg-[#F1F6F6] hover:text-[#0B3137]'
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}
            </nav>
            <div className="pt-3 border-t border-[#DCE7E7] flex flex-col gap-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => handleNav('/login#login-form')}
                className="w-full h-11"
              >
                Connexion
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => handleNav(primaryCtaTarget)}
                className="w-full h-11"
              >
                <span>Commencer gratuitement</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </Button>
            </div>
          </div>
        )}
      </header>

      <main key={pathname} className="flex-1 flow-enter">
        {children}
      </main>

      <footer className="bg-white border-t border-[#DCE7E7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandLogo className="w-5 h-5" />
            <span className="font-display text-sm font-semibold text-[#0D2B30]">FlowPDF API</span>
            <span className="text-xs text-[#95B0B4]" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-[#59777C]">
              © 2026 FlowPDF API. Tous droits réservés.
            </span>
          </div>

          <nav aria-label="Liens du pied de page" className="flex flex-wrap items-center gap-5 text-xs text-[#527075]">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/');
              }}
              className="hover:text-[#0B3137] transition-colors"
            >
              Accueil
            </a>
            <a
              href="/offres"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/offres');
              }}
              className="hover:text-[#0B3137] transition-colors"
            >
              Offres
            </a>
            <a
              href="/tarifs"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/tarifs');
              }}
              className="hover:text-[#0B3137] transition-colors"
            >
              Tarifs
            </a>
            <a
              href="/login#login-form"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/login#login-form');
              }}
              className="hover:text-[#0B3137] transition-colors"
            >
              Connexion
            </a>
            {user && (
              <a
                href="/dashboard#overview"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/dashboard#overview');
                }}
                className="font-medium text-[#0F766E] hover:text-[#0B3137] transition-colors"
              >
                Dashboard
              </a>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
