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

  const primaryCtaTarget = user ? '/dashboard' : '/register';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1 : Marque seule */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
          >
            <BrandLogo className="w-6 h-6 shrink-0" />
            <span className="font-display text-base font-bold tracking-tight text-slate-900">
              FlowPDF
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
                      ? 'text-slate-900 border-blue-600'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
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
              href="/login"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/login');
              }}
              className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                pathname === '/login' || pathname === '/connexion'
                  ? 'text-blue-700 bg-blue-50'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100'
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
            className="md:hidden p-2.5 -mr-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" strokeWidth={1.75} />
            ) : (
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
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
                    className={`h-11 px-3 flex items-center rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}
            </nav>
            <div className="pt-3 border-t border-slate-200 flex flex-col gap-2">
              <Button
                variant="secondary"
                size="md"
                onClick={() => handleNav('/login')}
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

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandLogo className="w-5 h-5" />
            <span className="font-display text-sm font-semibold text-slate-900">FlowPDF</span>
            <span className="text-xs text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500">
              Essai gratuit de 7 jours sans carte bancaire
            </span>
          </div>

          <nav aria-label="Liens du pied de page" className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/');
              }}
              className="hover:text-slate-900 transition-colors"
            >
              Accueil
            </a>
            <a
              href="/offres"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/offres');
              }}
              className="hover:text-slate-900 transition-colors"
            >
              Offres
            </a>
            <a
              href="/tarifs"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/tarifs');
              }}
              className="hover:text-slate-900 transition-colors"
            >
              Tarifs
            </a>
            <a
              href="/login"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/login');
              }}
              className="hover:text-slate-900 transition-colors"
            >
              Connexion
            </a>
            {user && (
              <a
                href="/dashboard"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/dashboard');
                }}
                className="font-medium text-blue-600 hover:text-blue-700 transition-colors"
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
