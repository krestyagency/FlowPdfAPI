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
import { LoginPage } from './client/pages/LoginPage.tsx';
import { NotFoundPage } from './client/pages/NotFoundPage.tsx';
import { OffersPage } from './client/pages/OffersPage.tsx';
import { PricingPage } from './client/pages/PricingPage.tsx';
import { RegisterPage } from './client/pages/RegisterPage.tsx';
import { ServerErrorPage } from './client/pages/ServerErrorPage.tsx';
import { SettingsPage } from './client/pages/SettingsPage.tsx';
import { TemplateEditorPage } from './client/pages/TemplateEditorPage.tsx';
import { TemplatesPage } from './client/pages/TemplatesPage.tsx';

function AppRoutes() {
  const { user, loading, authRequired } = useAuth();
  const { pathname, navigate } = useRouter();

  const isPublicLanding =
    pathname === '/' || pathname === '/offres' || pathname === '/tarifs';
  const isLoginRoute = pathname === '/login' || pathname === '/connexion';
  const isRegisterRoute = pathname === '/register' || pathname === '/inscription';
  const isAuthPage = isLoginRoute || isRegisterRoute;

  useEffect(() => {
    applyRouteSeo(pathname);
  }, [pathname]);

  useEffect(() => {
    if (loading) return;
    if (!authRequired) {
      if (isAuthPage) {
        navigate('/dashboard', true);
      }
      return;
    }
    if (!user && !isPublicLanding && !isAuthPage && pathname !== '/error-500') {
      navigate('/login', true);
    } else if (user && user.mustChangePassword && pathname !== '/settings' && !isPublicLanding) {
      navigate('/settings', true);
    } else if (user && isAuthPage && !user.mustChangePassword) {
      navigate('/dashboard', true);
    }
  }, [loading, user, authRequired, isPublicLanding, isAuthPage, pathname, navigate]);

  if (pathname === '/') return <HomePage />;
  if (pathname === '/offres') return <OffersPage />;
  if (pathname === '/tarifs') return <PricingPage />;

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
  if (pathname === '/templates') return <TemplatesPage />;
  if (pathname === '/templates/new') return <TemplateEditorPage />;

  const editMatch = /^\/templates\/([^/]+)\/edit$/.exec(pathname);
  if (editMatch) {
    return <TemplateEditorPage templateId={editMatch[1]} />;
  }

  if (pathname === '/generate') return <GeneratePdfPage />;
  if (pathname === '/batches') return <BatchesPage />;
  if (pathname === '/history') return <HistoryPage />;
  if (pathname === '/settings') return <SettingsPage />;
  if (pathname === '/admin') return <AdminPage />;
  if (pathname === '/api-docs') return <ApiDocsPage />;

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
