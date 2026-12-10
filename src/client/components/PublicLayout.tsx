import { useState, type ReactNode } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useRouter } from '../lib/router.tsx';
import { AppLink } from './AppLink.tsx';
import { BrandLogo } from './BrandLogo.tsx';

interface PublicLayoutProps {
  children: ReactNode;
}

export function PublicLayout({ children }: PublicLayoutProps) {
  const { user } = useAuth();
  const { pathname } = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: 'Accueil', path: '/' },
    { label: 'Offres', path: '/offres' },
    { label: 'Cas d’usage', path: '/cas-usage' },
    { label: 'Documentation', path: '/documentation' },
    { label: 'Tarifs', path: '/tarifs' },
  ];

  const isLinkActive = (path: string) => {
    if (path === '/') return pathname === '/';
    return pathname === path;
  };

  const closeMenu = () => setMobileMenuOpen(false);
  const primaryCtaTarget = user ? '/dashboard#overview' : '/register#register-form';

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F6F6] text-[#0D2B30]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-[#DCE7E7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          {/* Zone 1 : Marque seule */}
          <AppLink
            href="/"
            onClick={closeMenu}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-md"
          >
            <BrandLogo className="w-6 h-6 shrink-0" />
            <span className="font-display text-base font-bold tracking-tight text-[#0D2B30]">
              FlowPDF <span className="text-[#0F766E]">API</span>
            </span>
          </AppLink>

          {/* Zone 2 : Liens de navigation texte */}
          <nav
            aria-label="Navigation publique"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navLinks.map((link) => {
              const active = isLinkActive(link.path);
              return (
                <AppLink
                  key={link.path}
                  href={link.path}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                    active
                      ? 'text-[#0B3137] border-[#0F766E]'
                      : 'text-[#527075] border-transparent hover:text-[#0B3137]'
                  }`}
                >
                  {link.label}
                </AppLink>
              );
            })}
          </nav>

          {/* Zone 3 : Connexion & Action principale */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <AppLink
              href="/login#login-form"
              className={`px-3 py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                pathname === '/login' || pathname === '/connexion'
                  ? 'text-[#0B3137] bg-[#E6F2F0]'
                  : 'text-[#39595E] hover:text-[#0B3137] hover:bg-[#EAF3F3]'
              }`}
            >
              Connexion
            </AppLink>
            <AppLink
              href={primaryCtaTarget}
              className="h-9 px-4 rounded-xl bg-[#0D4A52] hover:bg-[#0B3C43] active:scale-[0.98] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap"
            >
              <span>Commencer gratuitement</span>
              <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            </AppLink>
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
                  <AppLink
                    key={link.path}
                    href={link.path}
                    onClick={closeMenu}
                    aria-current={active ? 'page' : undefined}
                    className={`h-11 px-3 flex items-center rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#E6F2F0] text-[#0B3137]'
                        : 'text-[#39595E] hover:bg-[#F1F6F6] hover:text-[#0B3137]'
                    }`}
                  >
                    {link.label}
                  </AppLink>
                );
              })}
            </nav>
            <div className="pt-3 border-t border-[#DCE7E7] flex flex-col gap-2">
              <AppLink
                href="/login#login-form"
                onClick={closeMenu}
                className="w-full h-11 px-4 rounded-xl bg-white border border-[#CEDDDD] hover:bg-[#F3F8F8] text-[#0D2B30] text-sm font-medium inline-flex items-center justify-center transition-colors"
              >
                Connexion
              </AppLink>
              <AppLink
                href={primaryCtaTarget}
                onClick={closeMenu}
                className="w-full h-11 px-4 rounded-xl bg-[#0D4A52] hover:bg-[#0B3C43] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>Commencer gratuitement</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </AppLink>
            </div>
          </div>
        )}
      </header>

      <main key={pathname} className="flex-1 flow-enter">
        {children}
      </main>

      <footer className="bg-white border-t border-[#DCE7E7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <BrandLogo className="w-5 h-5" />
            <span className="font-display text-sm font-semibold text-[#0D2B30]">FlowPDF API</span>
            <span className="text-xs text-[#95B0B4]" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-[#59777C]">
              © 2026 FlowPDF API. Tous droits réservés.
            </span>
          </div>

          <nav aria-label="Liens du pied de page" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#527075]">
            <AppLink href="/" className="hover:text-[#0B3137] transition-colors">
              Accueil
            </AppLink>
            <AppLink href="/offres" className="hover:text-[#0B3137] transition-colors">
              Offres
            </AppLink>
            <AppLink href="/cas-usage" className="hover:text-[#0B3137] transition-colors">
              Cas d’usage
            </AppLink>
            <AppLink href="/documentation" className="hover:text-[#0B3137] transition-colors">
              Documentation
            </AppLink>
            <AppLink href="/tarifs" className="hover:text-[#0B3137] transition-colors">
              Tarifs
            </AppLink>
            <AppLink href="/mentions-legales" className="hover:text-[#0B3137] transition-colors">
              Mentions légales
            </AppLink>
            <AppLink href="/confidentialite" className="hover:text-[#0B3137] transition-colors">
              Confidentialité
            </AppLink>
            <AppLink
              href="/conditions-utilisation"
              className="hover:text-[#0B3137] transition-colors"
            >
              Conditions d’utilisation
            </AppLink>
            <AppLink href="/login#login-form" className="hover:text-[#0B3137] transition-colors">
              Connexion
            </AppLink>
            {user && (
              <AppLink
                href="/dashboard#overview"
                className="font-medium text-[#0F766E] hover:text-[#0B3137] transition-colors"
              >
                Dashboard
              </AppLink>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
