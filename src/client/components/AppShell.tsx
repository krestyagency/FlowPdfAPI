import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  FileCode2,
  FilePlus2,
  Globe,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useRouter } from '../lib/router.tsx';
import { BrandLogo } from './BrandLogo.tsx';
import { Button } from './ui/Primitives.tsx';

interface AppShellProps {
  breadcrumb: string;
  primaryAction?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
  children: ReactNode;
}

function getInitials(fullName?: string): string {
  if (!fullName) return 'FP';
  return fullName
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function AppShell({ breadcrumb, primaryAction, children }: AppShellProps) {
  const { user, authRequired, logout } = useAuth();
  const { pathname, navigate } = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const mainNavItems = [
    { label: 'Tableau de bord', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Modèles PDF', path: '/templates', icon: FileCode2 },
    { label: 'Générer un PDF', path: '/generate', icon: FilePlus2 },
    { label: 'Historique', path: '/history', icon: History },
  ];

  const settingsNavItems = [
    { label: 'Documentation API', path: '/api-docs', icon: BookOpen },
    { label: 'Paramètres', path: '/settings', icon: Settings },
    ...(user?.role === 'admin'
      ? [{ label: 'Administration', path: '/admin', icon: ShieldCheck }]
      : []),
  ];

  const isActive = (path: string) => {
    if (path === '/dashboard') return pathname === '/dashboard';
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  const handleNav = (path: string) => {
    navigate(path);
    setMobileOpen(false);
    setUserMenuOpen(false);
  };

  const handleLogout = async () => {
    setUserMenuOpen(false);
    await logout();
    navigate('/login');
  };

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen]);

  const renderNavLink = (item: { label: string; path: string; icon: typeof LayoutDashboard }) => {
    const Icon = item.icon;
    const active = isActive(item.path);
    return (
      <button
        key={item.path}
        type="button"
        onClick={() => handleNav(item.path)}
        aria-current={active ? 'page' : undefined}
        className={`relative w-full h-9 flex items-center gap-2.5 px-3 text-[13px] rounded-lg transition-colors whitespace-nowrap ${
          active
            ? 'bg-blue-50/90 text-blue-700 font-medium'
            : 'text-slate-600 font-normal hover:bg-slate-100/80 hover:text-slate-900'
        }`}
      >
        {active && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-blue-600"
          />
        )}
        <Icon
          className={`w-4 h-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`}
          strokeWidth={1.75}
        />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-60 select-none">
      {/* Brand header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => handleNav('/dashboard')}
          className="flex items-center gap-2.5 text-left rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <BrandLogo className="w-6 h-6 shrink-0" />
          <span className="font-display text-[15px] font-bold tracking-[-0.02em] text-slate-900 whitespace-nowrap">
            FlowPDF
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Fermer le menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 px-2.5 py-3 overflow-y-auto space-y-4" aria-label="Navigation principale">
        <div>
          <p className="px-3 mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-slate-400">
            Espace de travail
          </p>
          <div className="space-y-0.5">{mainNavItems.map(renderNavLink)}</div>
        </div>

        <div className="pt-3 border-t border-slate-200/80">
          <p className="px-3 mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-slate-400">
            Configuration
          </p>
          <div className="space-y-0.5">{settingsNavItems.map(renderNavLink)}</div>
        </div>
      </nav>

      {/* Bottom user profile */}
      {user && (
        <div className="p-2.5 border-t border-slate-200 shrink-0 space-y-1">
          <button
            type="button"
            onClick={() => handleNav('/settings')}
            className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left hover:bg-slate-100/80 transition-colors min-w-0"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white font-display font-semibold text-xs flex items-center justify-center shrink-0">
              {getInitials(user.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-slate-900 truncate leading-tight">
                {user.fullName}
              </p>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">{user.email}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleNav('/')}
            className="w-full h-8 flex items-center gap-2 px-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-lg transition-colors whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
            <span>Site public</span>
          </button>

          {authRequired && (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full h-8 flex items-center gap-2 px-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
              <span>Se déconnecter</span>
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 sticky top-0 z-30">
          <div className="h-full max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            {/* Compact breadcrumb */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Ouvrir la navigation"
                className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <Menu className="w-4 h-4" strokeWidth={1.75} />
              </button>

              <nav aria-label="Fil d'Ariane" className="flex items-center gap-1.5 text-xs min-w-0">
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="hidden sm:inline text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap"
                >
                  FlowPDF
                </button>
                <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-slate-300 shrink-0" strokeWidth={1.75} />
                <h1 className="font-display text-sm font-semibold text-slate-900 truncate">
                  {breadcrumb}
                </h1>
              </nav>
            </div>

            {/* Primary CTA & discreet user menu */}
            <div className="flex items-center gap-2.5 shrink-0">
              {primaryAction ? (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={primaryAction.disabled}
                  onClick={primaryAction.onClick}
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                  <span>{primaryAction.label}</span>
                </Button>
              ) : (
                <Button variant="primary" size="sm" onClick={() => navigate('/generate')}>
                  <FilePlus2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>Générer un PDF</span>
                </Button>
              )}

              {user && (
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((prev) => !prev)}
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    aria-label="Menu utilisateur"
                    className="h-8 pl-1.5 pr-2 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 transition-colors"
                  >
                    <span className="w-5 h-5 rounded bg-slate-900 text-white font-display text-[10px] font-semibold flex items-center justify-center shrink-0">
                      {getInitials(user.fullName)}
                    </span>
                    <span className="hidden md:inline text-xs font-medium text-slate-700 max-w-[120px] truncate">
                      {user.fullName}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" strokeWidth={1.75} />
                  </button>

                  {userMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-[10px] py-1 shadow-[0_4px_12px_rgba(15,23,42,0.08)] z-50"
                    >
                      <div className="px-3 py-2 border-b border-slate-100">
                        <p className="text-xs font-semibold text-slate-900 truncate">{user.fullName}</p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">{user.email}</p>
                      </div>
                      <div className="py-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleNav('/settings')}
                          className="w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2 transition-colors"
                        >
                          <UserIcon className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} />
                          <span>Profil &amp; Paramètres</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleNav('/api-docs')}
                          className="w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2 transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} />
                          <span>Documentation API</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleNav('/')}
                          className="w-full px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50 hover:text-slate-900 flex items-center gap-2 transition-colors"
                        >
                          <Globe className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.75} />
                          <span>Site public</span>
                        </button>
                      </div>
                      {authRequired && (
                        <div className="pt-1 border-t border-slate-100">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleLogout}
                            className="w-full px-3 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                          >
                            <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Se déconnecter</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
