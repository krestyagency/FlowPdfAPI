import { useState, type FormEvent } from 'react';
import { ArrowRight, Building2, Lock, Mail, User } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';

export function RegisterPage() {
  const { register, hasUsers } = useAuth();
  const { notify } = useToast();
  const { navigate } = useRouter();

  const [fullName, setFullName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await register({ fullName, company, email, password });
      notify(
        'Compte créé avec succès',
        'success',
        user.role === 'admin' ? 'Vous disposez des droits administrateur.' : 'Modèles de démarrage ajoutés.'
      );
      navigate('/dashboard', true);
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Impossible de créer le compte.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full mx-auto grid lg:grid-cols-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-slate-900 text-white p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <BrandLogo className="w-8 h-8" />
              <span className="font-display text-xl font-bold tracking-tight">FlowPDF</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold mt-8 leading-tight text-balance">
              Démarrez votre espace de génération PDF en moins d’une minute.
            </h1>
            <p className="text-slate-300 text-sm mt-4 leading-relaxed">
              Dès l’inscription, trois modèles prêts à l’emploi (facture B2B, rapport mensuel et attestation) sont ajoutés à votre bibliothèque.
            </p>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-800 space-y-2.5 text-xs text-slate-300">
            <p>01. Éditeur HTML/CSS avec variables JSON et aperçu en direct</p>
            <p>02. Endpoint API REST sécurisé par clé d’API dédiée</p>
            <p>03. Protection intégrée contre les scripts et URL internes</p>
          </div>
        </div>

        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <h2 className="font-display text-xl font-bold text-slate-900">Créer un compte FlowPDF</h2>
          <p className="text-sm text-slate-500 mt-1">
            Renseignez vos informations pour accéder à la plateforme.
          </p>

          {hasUsers === false && (
            <div className="mt-5 p-3.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
              Premier compte détecté : ce compte recevra automatiquement le rôle Administrateur.
            </div>
          )}

          {error && (
            <div role="alert" className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                Nom complet
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Camille Laurent"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-company" className="block text-sm font-medium text-slate-700 mb-1.5">
                Entreprise (optionnel)
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reg-company"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Atelier Lumière SAS"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Adresse e-mail professionnelle
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="camille@entreprise.fr"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Mot de passe (8 caractères minimum)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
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
              <span>{submitting ? 'Création du compte...' : 'Créer mon compte'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-600 text-center">
            Déjà inscrit ?{' '}
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="font-semibold text-blue-600 hover:text-blue-700 hover:underline"
            >
              Se connecter
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
