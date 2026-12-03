import { useEffect } from 'react';
import { ErrorBoundary } from './client/components/ErrorBoundary.tsx';
import { AuthProvider, useAuth } from './client/context/AuthContext.tsx';
import { ToastProvider } from './client/context/ToastContext.tsx';
import { RouterProvider, useRouter } from './client/lib/router.tsx';
import { AdminPage } from './client/pages/AdminPage.tsx';
import { ApiDocsPage } from './client/pages/ApiDocsPage.tsx';
import { DashboardPage } from './client/pages/DashboardPage.tsx';
import { GeneratePdfPage } from './client/pages/GeneratePdfPage.tsx';
import { HistoryPage } from './client/pages/HistoryPage.tsx';
import { LoginPage } from './client/pages/LoginPage.tsx';
import { NotFoundPage } from './client/pages/NotFoundPage.tsx';
import { RegisterPage } from './client/pages/RegisterPage.tsx';
import { ServerErrorPage } from './client/pages/ServerErrorPage.tsx';
import { SettingsPage } from './client/pages/SettingsPage.tsx';
import { TemplateEditorPage } from './client/pages/TemplateEditorPage.tsx';
import { TemplatesPage } from './client/pages/TemplatesPage.tsx';

function AppRoutes() {
  const { user, loading, hasUsers, authRequired } = useAuth();
  const { pathname, navigate } = useRouter();

  const isAuthPage = pathname === '/login' || pathname === '/register';

  useEffect(() => {
    if (loading) return;
    if (!authRequired) {
      if (isAuthPage) {
        navigate('/dashboard', true);
      }
      return;
    }
    if (!user && !isAuthPage && pathname !== '/error-500') {
      navigate(hasUsers === false ? '/register' : '/login', true);
    } else if (user && user.mustChangePassword && pathname !== '/settings') {
      navigate('/settings', true);
    } else if (user && isAuthPage && !user.mustChangePassword) {
      navigate('/dashboard', true);
    }
  }, [loading, user, hasUsers, authRequired, isAuthPage, pathname, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Chargement de FlowPDF...</div>
      </div>
    );
  }

  if (pathname === '/error-500') return <ServerErrorPage />;

  if (authRequired) {
    if (pathname === '/login') return <LoginPage />;
    if (pathname === '/register') return <RegisterPage />;

    if (!user) {
      return hasUsers === false ? <RegisterPage /> : <LoginPage />;
    }
  } else if (!user) {
    return <ServerErrorPage />;
  }

  if (pathname === '/' || pathname === '/dashboard' || isAuthPage) return <DashboardPage />;
  if (pathname === '/templates') return <TemplatesPage />;
  if (pathname === '/templates/new') return <TemplateEditorPage />;

  const editMatch = /^\/templates\/([^/]+)\/edit$/.exec(pathname);
  if (editMatch) {
    return <TemplateEditorPage templateId={editMatch[1]} />;
  }

  if (pathname === '/generate') return <GeneratePdfPage />;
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
