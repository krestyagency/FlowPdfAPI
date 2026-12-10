import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import { AppLink } from '../components/AppLink.tsx';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { GoogleSignInButton } from '../components/GoogleSignInButton.tsx';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { AlertBanner, Button, INPUT_CLASS } from '../components/ui/Primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';

export function LoginPage() {
  const { login, hasUsers } = useAuth();
  const { notify } = useToast();
  const { navigate, search } = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    return new URLSearchParams(search).get('oauth_error');
  });

  useEffect(() => {
    const oauthErr = new URLSearchParams(search).get('oauth_error');
    if (oauthErr) {
      setError(oauthErr);
      navigate('/login', true);
    }
  }, [navigate, search]);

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

  return (
    <PublicLayout>
      <div className="py-12 px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
        <div className="flow-modal-in max-w-4xl w-full mx-auto grid lg:grid-cols-2 bg-white border border-[#DCE7E7] rounded-2xl overflow-hidden shadow-[0_12px_32px_rgba(7,33,38,0.08)]">
          <div className="bg-[#0B3137] text-white p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <BrandLogo variant="light" className="w-7 h-7" />
                <span className="font-display text-lg font-bold tracking-tight">
                  FlowPDF <span className="text-[#7FE3CB]">API</span>
                </span>
              </div>
              <h1 className="font-display text-2xl font-bold mt-8 leading-tight text-balance">
                Générez des documents PDF fiables depuis vos modèles et votre API.
              </h1>
              <p className="text-[#BEE2DF] text-sm mt-3 leading-relaxed">
                Centralisez vos modèles HTML, injectez vos données JSON en toute sécurité et automatisez l’envoi de factures, rapports ou attestations via une API REST dédiée.
              </p>
            </div>

            <div className="mt-10 pt-5 border-t border-white/15 space-y-2.5 text-xs text-[#C7E7E4]">
              <div className="flex items-center justify-between">
                <span>Isolation &amp; sécurité SSRF</span>
                <span className="font-mono text-[#7FE3CB]">Actif</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Authentification API</span>
                <span className="font-mono text-[#7FE3CB]">Clé API · JWT</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Purge des fichiers temporaires</span>
                <span className="font-mono text-[#7FE3CB]">Automatique</span>
              </div>
            </div>
          </div>

          <div id="login-form" className="scroll-mt-24 p-8 sm:p-10 flex flex-col justify-center">
            <h2 className="font-display text-lg font-bold text-[#0D2B30]">Connexion à votre espace</h2>
            <p className="text-xs text-[#59777C] mt-1">
              Accédez à vos modèles PDF, votre historique et vos clés d’API.
            </p>

            {hasUsers === false && (
              <AlertBanner variant="info" className="mt-5">
                Aucun compte n’est encore enregistré sur cette instance.{' '}
                <AppLink
                  href="/register#register-form"
                  className="font-semibold underline hover:text-[#0B3137]"
                >
                  Créer le premier compte administrateur
                </AppLink>
                .
              </AlertBanner>
            )}

            {error && (
              <AlertBanner variant="error" className="mt-5" onDismiss={() => setError(null)}>
                {error}
              </AlertBanner>
            )}

            <div className="mt-5">
              <GoogleSignInButton onError={setError} disabled={submitting} />
              <div className="relative my-5 flex items-center">
                <div className="flex-grow border-t border-[#DCE7E7]" />
                <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-[#6B888D]">
                  ou par e-mail
                </span>
                <div className="flex-grow border-t border-[#DCE7E7]" />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-[#274B51] mb-1.5">
                  Adresse e-mail
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[#6B888D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="vous@entreprise.fr"
                    className={`${INPUT_CLASS} pl-9`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-[#274B51] mb-1.5">
                  Mot de passe
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[#6B888D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${INPUT_CLASS} pl-9`}
                  />
                </div>
              </div>

              <Button type="submit" variant="primary" size="md" disabled={submitting} className="w-full">
                <span>{submitting ? 'Connexion en cours...' : 'Se connecter'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </Button>
            </form>

            <p className="mt-6 text-xs text-[#527075] text-center">
              Pas encore de compte ?{' '}
              <AppLink
                href="/register#register-form"
                className="font-semibold text-[#0F766E] hover:text-[#0B3137] hover:underline"
              >
                Créer un compte
              </AppLink>
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
