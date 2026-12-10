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

      <footer className="bg-[#0B3137] text-white border-t border-[#164950]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 pb-10">
            <div className="sm:col-span-2 lg:col-span-5 space-y-3.5">
              <AppLink
                href="/"
                className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7FE3CB] rounded-md"
              >
                <BrandLogo variant="light" className="w-7 h-7" />
                <span className="font-display text-base font-bold tracking-tight text-white">
                  FlowPDF <span className="text-[#7FE3CB]">API</span>
                </span>
              </AppLink>
              <p className="text-sm text-[#BEE2DF] leading-relaxed max-w-sm">
                Plateforme HTML vers PDF pour concevoir vos modèles dynamiques et automatiser vos
                documents via une API REST fiable.
              </p>
              <p className="text-xs text-[#9CC7C3]">
                Contact :{' '}
                <a
                  href="mailto:contact@flowpdf-api.com"
                  className="font-mono text-[#7FE3CB] hover:text-white transition-colors"
                >
                  contact@flowpdf-api.com
                </a>
              </p>
            </div>

            <div className="lg:col-span-2">
              <h2 className="font-display text-xs font-semibold tracking-wide text-white mb-3.5">
                Produit
              </h2>
              <ul className="space-y-2.5 text-sm text-[#BEE2DF]">
                <li>
                  <AppLink href="/" className="hover:text-white transition-colors">
                    Accueil
                  </AppLink>
                </li>
                <li>
                  <AppLink href="/offres" className="hover:text-white transition-colors">
                    Offres
                  </AppLink>
                </li>
                <li>
                  <AppLink href="/cas-usage" className="hover:text-white transition-colors">
                    Cas d’usage
                  </AppLink>
                </li>
                <li>
                  <AppLink href="/tarifs" className="hover:text-white transition-colors">
                    Tarifs
                  </AppLink>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h2 className="font-display text-xs font-semibold tracking-wide text-white mb-3.5">
                Ressources
              </h2>
              <ul className="space-y-2.5 text-sm text-[#BEE2DF]">
                <li>
                  <AppLink href="/documentation" className="hover:text-white transition-colors">
                    Documentation
                  </AppLink>
                </li>
                <li>
                  <AppLink href="/login#login-form" className="hover:text-white transition-colors">
                    Connexion
                  </AppLink>
                </li>
                <li>
                  <AppLink
                    href="/register#register-form"
                    className="hover:text-white transition-colors"
                  >
                    Créer un compte
                  </AppLink>
                </li>
                {user && (
                  <li>
                    <AppLink
                      href="/dashboard#overview"
                      className="font-medium text-[#7FE3CB] hover:text-white transition-colors"
                    >
                      Dashboard
                    </AppLink>
                  </li>
                )}
              </ul>
            </div>

            <div className="lg:col-span-3">
              <h2 className="font-display text-xs font-semibold tracking-wide text-white mb-3.5">
                Informations légales
              </h2>
              <ul className="space-y-2.5 text-sm text-[#BEE2DF]">
                <li>
                  <AppLink href="/mentions-legales" className="hover:text-white transition-colors">
                    Mentions légales
                  </AppLink>
                </li>
                <li>
                  <AppLink href="/confidentialite" className="hover:text-white transition-colors">
                    Confidentialité
                  </AppLink>
                </li>
                <li>
                  <AppLink
                    href="/conditions-utilisation"
                    className="hover:text-white transition-colors"
                  >
                    Conditions d’utilisation
                  </AppLink>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-white/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#9CC7C3]">
            <p>© 2026 FlowPDF API. Tous droits réservés.</p>
            <div className="flex items-center gap-2">
              <span>API REST HTML vers PDF</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[#BEE2DF]">flowpdf-api.com</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
