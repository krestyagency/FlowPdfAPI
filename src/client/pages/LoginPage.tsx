import { useState, type FormEvent } from 'react';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';

export function LoginPage() {
  const { login, hasUsers, previewOpenAccess, enterDemoMode } = useAuth();
  const { notify } = useToast();
  const { navigate } = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      notify('Connexion réussie', 'success');
      navigate('/dashboard', true);
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Erreur lors de la connexion.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreviewEnter = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await enterDemoMode();
      notify('Accès aperçu activé', 'info');
      navigate('/dashboard', true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Impossible d’ouvrir la session aperçu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full mx-auto grid lg:grid-cols-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Left editorial column */}
        <div className="bg-slate-900 text-white p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <BrandLogo className="w-8 h-8" />
              <span className="font-display text-xl font-bold tracking-tight">FlowPDF</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold mt-8 leading-tight text-balance">
              Générez des documents PDF fiables depuis vos modèles et votre API.
            </h1>
            <p className="text-slate-300 text-sm mt-4 leading-relaxed">
              Centralisez vos modèles HTML, injectez vos données JSON en toute sécurité et automatisez l’envoi de factures, rapports ou attestations via une API REST dédiée.
            </p>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-800 space-y-3 text-xs text-slate-300">
            <div className="flex items-center justify-between">
              <span>Isolation & sécurité SSRF</span>
              <span className="font-mono text-slate-400">Actif</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Authentification API</span>
              <span className="font-mono text-slate-400">Clé API · JWT</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Purge des fichiers temporaires</span>
              <span className="font-mono text-slate-400">Automatique</span>
            </div>
          </div>
        </div>

        {/* Right form column */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <h2 className="font-display text-xl font-bold text-slate-900">Connexion à votre espace</h2>
          <p className="text-sm text-slate-500 mt-1">
            Accédez à vos modèles PDF, votre historique et vos clés d’API.
          </p>

          {previewOpenAccess && (
            <button
              type="button"
              disabled={submitting}
              onClick={handlePreviewEnter}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
            >
              <span>Accéder directement au tableau de bord (aperçu)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {hasUsers === false && !previewOpenAccess && (
            <div className="mt-5 p-3.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
              Aucun compte n’est encore enregistré sur cette instance.{' '}
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="font-semibold underline hover:text-blue-700"
              >
                Créer le premier compte administrateur
              </button>
              .
            </div>
          )}

          {error && (
            <div role="alert" className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Adresse e-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@entreprise.fr"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors"
            >
              <span>{submitting ? 'Connexion en cours...' : 'Se connecter'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-600 text-center">
            Pas encore de compte ?{' '}
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
            >
              Créer un compte
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
