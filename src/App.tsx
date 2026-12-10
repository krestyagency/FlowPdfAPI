import { useEffect } from 'react';
import { ErrorBoundary } from './client/components/ErrorBoundary.tsx';
import { AuthProvider, useAuth } from './client/context/AuthContext.tsx';
import { ToastProvider } from './client/context/ToastContext.tsx';
import { RouterProvider, useRouter } from './client/lib/router.tsx';
import { applyRouteSeo } from './client/lib/seo.ts';
import { AdminPage } from './client/pages/AdminPage.tsx';
import { ApiDocsPage } from './client/pages/ApiDocsPage.tsx';
import { BatchesPage } from './client/pages/BatchesPage.tsx';
import { DashboardPage } from './client/pages/DashboardPage.tsx';
import { GeneratePdfPage } from './client/pages/GeneratePdfPage.tsx';
import { HistoryPage } from './client/pages/HistoryPage.tsx';
import { HomePage } from './client/pages/HomePage.tsx';
import { LegalPage } from './client/pages/LegalPage.tsx';
import { LoginPage } from './client/pages/LoginPage.tsx';
import { NotFoundPage } from './client/pages/NotFoundPage.tsx';
import { OffersPage } from './client/pages/OffersPage.tsx';
import { PricingPage } from './client/pages/PricingPage.tsx';
import { PrivacyPage } from './client/pages/PrivacyPage.tsx';
import { PublicDocsPage } from './client/pages/PublicDocsPage.tsx';
import { RegisterPage } from './client/pages/RegisterPage.tsx';
import { ServerErrorPage } from './client/pages/ServerErrorPage.tsx';
import { SettingsPage } from './client/pages/SettingsPage.tsx';
import { SubscriptionPage } from './client/pages/SubscriptionPage.tsx';
import { TemplateEditorPage } from './client/pages/TemplateEditorPage.tsx';
import { TemplatesPage } from './client/pages/TemplatesPage.tsx';
import { TermsPage } from './client/pages/TermsPage.tsx';
import { UseCasesPage } from './client/pages/UseCasesPage.tsx';

function isLegacyWorkspacePath(pathname: string): boolean {
  return (
    pathname === '/templates' ||
    pathname === '/templates/new' ||
    /^\/templates\/[^/]+\/edit$/.test(pathname) ||
    pathname === '/generate' ||
    pathname === '/batches' ||
    pathname === '/history' ||
    pathname === '/subscription' ||
    pathname === '/settings' ||
    pathname === '/admin' ||
    pathname === '/api-docs'
  );
}

function AppRoutes() {
  const { user, loading, authRequired } = useAuth();
  const { pathname, search, hash, navigate } = useRouter();

  const isPublicLanding =
    pathname === '/' ||
    pathname === '/fonctionnalites' ||
    pathname === '/offres' ||
    pathname === '/tarifs' ||
    pathname === '/documentation' ||
    pathname === '/cas-usage' ||
    pathname === '/mentions-legales' ||
    pathname === '/confidentialite' ||
    pathname === '/conditions-utilisation';
  const isLoginRoute = pathname === '/login' || pathname === '/connexion';
  const isRegisterRoute = pathname === '/register' || pathname === '/inscription';
  const isAuthPage = isLoginRoute || isRegisterRoute;
  const legacyWorkspaceRedirect = isLegacyWorkspacePath(pathname);

  useEffect(() => {
    const resolvedPath = legacyWorkspaceRedirect ? `/dashboard${pathname}` : pathname;
    applyRouteSeo(resolvedPath);
  }, [pathname, legacyWorkspaceRedirect]);

  useEffect(() => {
    if (loading) return;
    if (legacyWorkspaceRedirect) {
      if (authRequired && !user) {
        navigate('/login', true);
      } else {
        navigate(`/dashboard${pathname}${search}${hash}`, true);
      }
      return;
    }
    if (!authRequired) {
      if (isAuthPage) {
        navigate('/dashboard', true);
      }
      return;
    }
    if (!user && !isPublicLanding && !isAuthPage && pathname !== '/error-500') {
      navigate('/login', true);
    } else if (
      user &&
      user.mustChangePassword &&
      pathname !== '/dashboard/settings' &&
      !isPublicLanding
    ) {
      navigate('/dashboard/settings', true);
    } else if (user && isAuthPage && !user.mustChangePassword) {
      navigate('/dashboard', true);
    }
  }, [
    loading,
    user,
    authRequired,
    isPublicLanding,
    isAuthPage,
    legacyWorkspaceRedirect,
    pathname,
    search,
    hash,
    navigate,
  ]);

  if (pathname === '/' || pathname === '/fonctionnalites') return <HomePage />;
  if (pathname === '/offres') return <OffersPage />;
  if (pathname === '/tarifs') return <PricingPage />;
  if (pathname === '/documentation') return <PublicDocsPage />;
  if (pathname === '/cas-usage') return <UseCasesPage />;
  if (pathname === '/mentions-legales') return <LegalPage />;
  if (pathname === '/confidentialite') return <PrivacyPage />;
  if (pathname === '/conditions-utilisation') return <TermsPage />;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F1F6F6] flex items-center justify-center">
        <div className="flow-enter text-sm font-medium text-[#436166]">Chargement de FlowPDF API...</div>
      </div>
    );
  }

  if (pathname === '/error-500') return <ServerErrorPage />;

  if (authRequired) {
    if (isLoginRoute) return <LoginPage />;
    if (isRegisterRoute) return <RegisterPage />;

    if (!user) {
      return <LoginPage />;
    }
  } else if (!user) {
    return <ServerErrorPage />;
  }

  if (pathname === '/dashboard' || isAuthPage) return <DashboardPage />;
  if (pathname === '/dashboard/templates') return <TemplatesPage />;
  if (pathname === '/dashboard/templates/new') return <TemplateEditorPage />;

  const editMatch = /^\/dashboard\/templates\/([^/]+)\/edit$/.exec(pathname);
  if (editMatch) {
    return <TemplateEditorPage templateId={editMatch[1]} />;
  }

  if (pathname === '/dashboard/generate') return <GeneratePdfPage />;
  if (pathname === '/dashboard/batches') return <BatchesPage />;
  if (pathname === '/dashboard/history') return <HistoryPage />;
  if (pathname === '/dashboard/subscription') return <SubscriptionPage />;
  if (pathname === '/dashboard/settings') return <SettingsPage />;
  if (pathname === '/dashboard/admin') return <AdminPage />;
  if (pathname === '/dashboard/api-docs') return <ApiDocsPage />;

  return <NotFoundPage />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <RouterProvider>
            <AppRoutes />
          </RouterProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
