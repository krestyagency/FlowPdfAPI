import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen,
  Camera,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  FileCode2,
  FilePlus2,
  Globe,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { useRouter } from '../lib/router.tsx';
import { BrandLogo } from './BrandLogo.tsx';
import { ProfilePhotoModal } from './ProfilePhotoModal.tsx';
import { UserAvatar } from './UserAvatar.tsx';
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

const SIDEBAR_STORAGE_KEY = 'flowpdf_sidebar_collapsed';

export function AppShell({ breadcrumb, primaryAction, children }: AppShellProps) {
  const { user, authRequired, logout } = useAuth();
  const { notify } = useToast();
  const { pathname, navigate } = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [sidebarProfileOpen, setSidebarProfileOpen] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage restriction
      }
      return next;
    });
  };

  const userMenuRef = useRef<HTMLDivElement>(null);
  const sidebarProfileRef = useRef<HTMLDivElement>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const mainNavItems = [
    { label: 'Tableau de bord', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Modèles PDF', path: '/dashboard/templates', icon: FileCode2 },
    { label: 'Générer un PDF', path: '/dashboard/generate', icon: FilePlus2 },
    { label: 'Lots & Webhooks', path: '/dashboard/batches', icon: Layers },
    { label: 'Historique', path: '/dashboard/history', icon: History },
  ];

  const settingsNavItems = [
    { label: 'Documentation API', path: '/dashboard/api-docs', icon: BookOpen },
    { label: 'Paramètres', path: '/dashboard/settings', icon: Settings },
    ...(user?.role === 'admin'
      ? [{ label: 'Administration', path: '/dashboard/admin', icon: ShieldCheck }]
      : []),
  ];

  const isActive = (path: string) => {
    if (path === '/dashboard') return pathname === '/dashboard';
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  const clearHoverTimer = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };

  const openSidebarProfile = () => {
    clearHoverTimer();
    setSidebarProfileOpen(true);
  };

  const scheduleCloseSidebarProfile = () => {
    clearHoverTimer();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setSidebarProfileOpen(false);
    }, 140);
  };

  const handleNav = (path: string) => {
    clearHoverTimer();
    navigate(path);
    setMobileOpen(false);
    setUserMenuOpen(false);
    setSidebarProfileOpen(false);
  };

  const handleOpenPhotoModal = () => {
    clearHoverTimer();
    setUserMenuOpen(false);
    setSidebarProfileOpen(false);
    setMobileOpen(false);
    setPhotoModalOpen(true);
  };

  const handleLogout = async () => {
    clearHoverTimer();
    setUserMenuOpen(false);
    setSidebarProfileOpen(false);
    setMobileOpen(false);
    if (!authRequired) {
      notify(
        'Mode accès libre actif',
        'info',
        'Activez AUTH_REQUIRED=true pour activer la déconnexion par session.'
      );
      navigate('/');
      return;
    }
    await logout();
    navigate('/login');
  };

  useEffect(() => {
    return () => clearHoverTimer();
  }, []);

  useEffect(() => {
    if (!userMenuOpen && !sidebarProfileOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (userMenuOpen && userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
      if (
        sidebarProfileOpen &&
        sidebarProfileRef.current &&
        !sidebarProfileRef.current.contains(target)
      ) {
        setSidebarProfileOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setSidebarProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen, sidebarProfileOpen]);

  const renderNavLink = (
    item: { label: string; path: string; icon: typeof LayoutDashboard },
    collapsed: boolean,
    isDesktop: boolean
  ) => {
    const Icon = item.icon;
    const active = isActive(item.path);

    const concaveCutouts =
      active && isDesktop ? (
        <>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="pointer-events-none hidden lg:block absolute right-0 -top-4 w-4 h-4 text-[#F1F6F6]"
          >
            <path d="M16 0 V16 H0 A16 16 0 0 0 16 0 Z" fill="currentColor" />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="pointer-events-none hidden lg:block absolute right-0 -bottom-4 w-4 h-4 text-[#F1F6F6]"
          >
            <path d="M16 16 V0 H0 A16 16 0 0 1 16 16 Z" fill="currentColor" />
          </svg>
        </>
      ) : null;

    if (collapsed) {
      return (
        <button
          key={item.path}
          type="button"
          onClick={() => handleNav(item.path)}
          aria-current={active ? 'page' : undefined}
          title={item.label}
          aria-label={item.label}
          className={`relative h-10 flex items-center justify-center transition-all duration-200 whitespace-nowrap ${
            active
              ? 'z-10 w-full pr-3 bg-[#F1F6F6] text-[#0B3137] rounded-l-full rounded-r-none'
              : 'w-12 mr-3 text-[#B5D2D6] hover:bg-white/10 hover:text-white rounded-xl'
          }`}
        >
          {concaveCutouts}
          <Icon
            className={`w-[18px] h-[18px] shrink-0 transition-transform duration-200 ${active ? 'text-[#0F766E]' : 'text-[#89B5BA]'}`}
            strokeWidth={1.85}
          />
        </button>
      );
    }

    return (
      <button
        key={item.path}
        type="button"
        onClick={() => handleNav(item.path)}
        aria-current={active ? 'page' : undefined}
        className={`relative flex items-center gap-3 pl-3.5 h-10 text-[13px] transition-all duration-200 whitespace-nowrap group ${
          active
            ? isDesktop
              ? 'z-10 w-full bg-[#F1F6F6] text-[#0B3137] font-semibold rounded-l-full rounded-r-none pr-4'
              : 'z-10 w-[calc(100%-0.75rem)] mr-3 bg-[#F1F6F6] text-[#0B3137] font-semibold rounded-xl pr-3.5'
            : 'w-[calc(100%-0.75rem)] mr-3 text-[#C2DBDE] font-medium hover:bg-white/10 hover:text-white rounded-xl pr-3'
        }`}
      >
        {concaveCutouts}
        <Icon
          className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-105 ${active ? 'text-[#0F766E]' : 'text-[#84B1B6]'}`}
          strokeWidth={active ? 2 : 1.75}
        />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  const renderSidebarContent = (attachRef: boolean, collapsed: boolean, isDesktop: boolean) => (
    <div
      className={`flex flex-col h-full bg-[#0B3137] text-white select-none transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        collapsed ? 'w-[72px]' : 'w-60'
      }`}
    >
      {/* Brand header */}
      <div
        className={`h-16 flex items-center border-b border-white/10 shrink-0 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNav('/dashboard')}
          title={collapsed ? 'FlowPDF API | Tableau de bord' : undefined}
          className="flex items-center gap-2.5 text-left rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
        >
          <BrandLogo variant="light" className="w-7 h-7 shrink-0" />
          {!collapsed && (
            <span className="font-display text-[16px] font-bold tracking-[-0.02em] text-white whitespace-nowrap">
              FlowPDF <span className="text-[#7FE3CB]">API</span>
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Fermer le menu"
          className="lg:hidden p-1.5 text-teal-100/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
        >
          <X className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>

      {/* Navigation groups */}
      <nav
        className="flex-1 py-4 pl-3 pr-0 overflow-y-auto overflow-x-hidden space-y-5"
        aria-label="Navigation principale"
      >
        <div>
          {!collapsed && (
            <p className="px-3.5 pr-4 mb-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#7BA5AA]">
              ESPACE DE TRAVAIL
            </p>
          )}
          <div className="space-y-1">
            {mainNavItems.map((item) => renderNavLink(item, collapsed, isDesktop))}
          </div>
        </div>

        <div className="pt-4 border-t border-white/10 mr-3 pr-0">
          {!collapsed && (
            <p className="px-3.5 mb-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#7BA5AA]">
              CONFIGURATION
            </p>
          )}
          <div className="space-y-1 -mr-3">
            {settingsNavItems.map((item) => renderNavLink(item, collapsed, isDesktop))}
          </div>
        </div>
      </nav>

      {/* Bottom user profile block — name only + hover popover */}
      {user && (
        <div className="p-3 border-t border-white/10 shrink-0">
          <div
            ref={attachRef ? sidebarProfileRef : undefined}
            className="relative"
            onMouseEnter={openSidebarProfile}
            onMouseLeave={scheduleCloseSidebarProfile}
          >
            {sidebarProfileOpen && (
              <div
                className={`absolute bottom-full left-0 pb-2 z-50 ${
                  collapsed ? 'w-52' : 'right-0'
                }`}
              >
                <div
                  role="menu"
                  aria-label="Menu du profil"
                  className="flow-modal-in bg-white border border-[#DCE7E7] rounded-2xl py-1.5 shadow-[0_12px_32px_rgba(4,20,24,0.28)]"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('/dashboard/settings#account-info')}
                    className="w-full h-9 px-3.5 text-left text-xs font-medium text-[#163B40] hover:bg-[#F1F6F6] hover:text-[#0B3137] flex items-center gap-2.5 transition-colors"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[#5D8388] shrink-0" strokeWidth={1.75} />
                    <span>Compte</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleOpenPhotoModal}
                    className="w-full h-9 px-3.5 text-left text-xs font-medium text-[#163B40] hover:bg-[#F1F6F6] hover:text-[#0B3137] flex items-center gap-2.5 transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#5D8388] shrink-0" strokeWidth={1.75} />
                    <span>Ma photo</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav('/')}
                    className="w-full h-9 px-3.5 text-left text-xs font-medium text-[#163B40] hover:bg-[#F1F6F6] hover:text-[#0B3137] flex items-center gap-2.5 transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5 text-[#5D8388] shrink-0" strokeWidth={1.75} />
                    <span>Site public</span>
                  </button>
                  <div className="my-1 border-t border-[#EAF1F1]" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full h-9 px-3.5 text-left text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span>Se déconnecter</span>
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSidebarProfileOpen((prev) => !prev)}
              aria-expanded={sidebarProfileOpen}
              aria-haspopup="menu"
              aria-label={`Profil de ${user.fullName}`}
              title={collapsed ? user.fullName : undefined}
              className={`w-full flex items-center py-2 rounded-xl text-left transition-colors min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 ${
                collapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5'
              } ${sidebarProfileOpen ? 'bg-white/15' : 'hover:bg-white/10'}`}
            >
              <UserAvatar fullName={user.fullName} avatarUrl={user.avatarUrl} size="sm" />
              {!collapsed && (
                <>
                  <span className="min-w-0 flex-1 text-[13px] font-medium text-white truncate leading-tight">
                    {user.fullName}
                  </span>
                  <ChevronsUpDown className="w-3.5 h-3.5 text-[#8AB6BB] shrink-0" strokeWidth={1.75} />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F1F6F6] text-[#0D2B30]">
      {/* Desktop fixed deep-petrol sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        {renderSidebarContent(!mobileOpen, sidebarCollapsed, true)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="flow-backdrop-in fixed inset-0 bg-[#051B1E]/55"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full flow-enter">{renderSidebarContent(true, false, false)}</div>
        </div>
      )}

      {/* Flush ice-mint workspace canvas seamlessly joined to active sidebar tab */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#F1F6F6]">
        <header className="h-16 bg-white/95 backdrop-blur-xs border-b border-[#DCE7E7] sticky top-0 z-30">
            <div className="h-full max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
              {/* Compact breadcrumb & sidebar toggle */}
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Ouvrir la navigation"
                  className="lg:hidden p-2 -ml-1.5 text-[#3F6368] hover:text-[#0B3137] hover:bg-[#E7F1F1] rounded-xl transition-colors"
                >
                  <Menu className="w-4 h-4" strokeWidth={1.75} />
                </button>

                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label={sidebarCollapsed ? 'Déplier le menu latéral' : 'Replier le menu latéral'}
                  aria-expanded={!sidebarCollapsed}
                  title={sidebarCollapsed ? 'Déplier le menu latéral' : 'Replier le menu latéral'}
                  className="hidden lg:inline-flex p-2 -ml-1.5 text-[#3F6368] hover:text-[#0B3137] hover:bg-[#E7F1F1] rounded-xl transition-colors"
                >
                  {sidebarCollapsed ? (
                    <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
                  ) : (
                    <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />
                  )}
                </button>

                <nav aria-label="Fil d'Ariane" className="flex items-center gap-1.5 text-xs min-w-0">
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="hidden sm:inline text-[#59777C] hover:text-[#0B3137] transition-colors whitespace-nowrap"
                  >
                    FlowPDF API
                  </button>
                  <ChevronRight
                    className="hidden sm:inline w-3.5 h-3.5 text-[#A4BFC2] shrink-0"
                    strokeWidth={1.75}
                  />
                  <h1 className="font-display text-sm font-semibold text-[#0D2B30] truncate">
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
                  <Button variant="primary" size="sm" onClick={() => navigate('/dashboard/generate#generator-source')}>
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
                      className="h-8 pl-1.5 pr-2.5 flex items-center gap-1.5 rounded-xl border border-[#DCE7E7] bg-white hover:bg-[#F3F8F8] hover:border-[#B5CCCC] transition-colors"
                    >
                      <UserAvatar fullName={user.fullName} avatarUrl={user.avatarUrl} size="xs" />
                      <span className="hidden md:inline text-xs font-medium text-[#163B40] max-w-[120px] truncate">
                        {user.fullName}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-[#6D8B90] shrink-0" strokeWidth={1.75} />
                    </button>

                    {userMenuOpen && (
                      <div
                        role="menu"
                        className="flow-modal-in absolute right-0 mt-1.5 w-52 bg-white border border-[#DCE7E7] rounded-2xl py-1.5 shadow-[0_8px_24px_rgba(7,33,38,0.12)] z-50"
                      >
                        <div className="px-3.5 py-2 border-b border-[#EAF1F1]">
                          <p className="text-xs font-semibold text-[#0D2B30] truncate">
                            {user.fullName}
                          </p>
                        </div>
                        <div className="py-1">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleNav('/dashboard/settings#account-info')}
                            className="w-full px-3.5 py-1.5 text-left text-xs text-[#163B40] hover:bg-[#F1F6F6] hover:text-[#0B3137] flex items-center gap-2 transition-colors"
                          >
                            <UserIcon className="w-3.5 h-3.5 text-[#5D8388]" strokeWidth={1.75} />
                            <span>Compte</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleOpenPhotoModal}
                            className="w-full px-3.5 py-1.5 text-left text-xs text-[#163B40] hover:bg-[#F1F6F6] hover:text-[#0B3137] flex items-center gap-2 transition-colors"
                          >
                            <Camera className="w-3.5 h-3.5 text-[#5D8388]" strokeWidth={1.75} />
                            <span>Ma photo</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleNav('/')}
                            className="w-full px-3.5 py-1.5 text-left text-xs text-[#163B40] hover:bg-[#F1F6F6] hover:text-[#0B3137] flex items-center gap-2 transition-colors"
                          >
                            <Globe className="w-3.5 h-3.5 text-[#5D8388]" strokeWidth={1.75} />
                            <span>Site public</span>
                          </button>
                        </div>
                        <div className="pt-1 border-t border-[#EAF1F1]">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleLogout}
                            className="w-full px-3.5 py-1.5 text-left text-xs text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                          >
                            <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>Se déconnecter</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </header>

          <main key={pathname} className="flow-enter flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {children}
          </main>
      </div>

      <ProfilePhotoModal open={photoModalOpen} onClose={() => setPhotoModalOpen(false)} />
    </div>
  );
}
