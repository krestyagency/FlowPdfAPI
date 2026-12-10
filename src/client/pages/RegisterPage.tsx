import { useState, type FormEvent } from 'react';
import { ArrowRight, Building2, Lock, Mail, User } from 'lucide-react';
import { AppLink } from '../components/AppLink.tsx';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { GoogleSignInButton } from '../components/GoogleSignInButton.tsx';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { AlertBanner, Button, INPUT_CLASS } from '../components/ui/Primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';

export function RegisterPage() {
  const { register, hasUsers } = useAuth();
  const { notify } = useToast();
  const { navigate, search } = useRouter();

  const selectedPlanId = new URLSearchParams(search).get('plan');
  const selectedPlanInfo =
    selectedPlanId === 'starter'
      ? { name: 'Offre de base', price: '6 $/mois' }
      : selectedPlanId === 'pro'
        ? { name: 'Offre professionnelle', price: '9 $/mois' }
        : null;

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
        selectedPlanInfo
          ? `${selectedPlanInfo.name} sélectionnée · Finalisez votre paiement via SasPay.`
          : user.role === 'admin'
            ? 'Compte administrateur activé · Accès permanent sans essai limité.'
            : 'Essai gratuit de 7 jours activé · Modèles de démarrage ajoutés.'
      );
      if (selectedPlanId === 'starter' || selectedPlanId === 'pro') {
        navigate(`/dashboard/settings?subscribe=${selectedPlanId}#billing`, true);
      } else {
        navigate('/dashboard', true);
      }
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Impossible de créer le compte.';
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
                Démarrez votre espace de génération PDF en moins d’une minute.
              </h1>
              <p className="text-[#BEE2DF] text-sm mt-3 leading-relaxed">
                Dès l’inscription, 20 modèles prêts à l’emploi (facturation, commercial, rapports et CV) sont disponibles dans votre bibliothèque.
              </p>
            </div>

            <div className="mt-10 pt-5 border-t border-white/15 space-y-2 text-xs text-[#C7E7E4]">
              <p>01. Essai gratuit de 7 jours sans carte bancaire</p>
              <p>02. Éditeur HTML/CSS avec variables JSON et aperçu en direct</p>
              <p>03. Endpoint API REST sécurisé et compatible n8n</p>
            </div>
          </div>

          <div id="register-form" className="scroll-mt-24 p-8 sm:p-10 flex flex-col justify-center">
            <h2 className="font-display text-lg font-bold text-[#0D2B30]">
              {selectedPlanInfo ? `Souscrire à l’${selectedPlanInfo.name}` : 'Créer un compte FlowPDF API'}
            </h2>
            <p className="text-xs text-[#59777C] mt-1">
              {selectedPlanInfo
                ? `Formule sélectionnée : ${selectedPlanInfo.name} (${selectedPlanInfo.price}). Créez votre compte pour accéder à votre espace.`
                : 'Démarrez votre essai gratuit de 7 jours, sans carte bancaire.'}
            </p>

            {selectedPlanInfo && (
              <AlertBanner variant="info" className="mt-5">
                Offre sélectionnée : <strong>{selectedPlanInfo.name}</strong> ({selectedPlanInfo.price}) —
                créez votre compte puis réglez en ligne via SasPay (Mobile Money ou carte).
              </AlertBanner>
            )}

            {hasUsers === false && (
              <AlertBanner variant="info" className="mt-5">
                Premier compte détecté : ce compte recevra automatiquement le rôle Administrateur.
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
                  ou avec votre e-mail
                </span>
                <div className="flex-grow border-t border-[#DCE7E7]" />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-medium text-[#274B51] mb-1.5">
                  Nom complet
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-[#6B888D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Camille Laurent"
                    className={`${INPUT_CLASS} pl-9`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-company" className="block text-xs font-medium text-[#274B51] mb-1.5">
                  Entreprise (optionnel)
                </label>
                <div className="relative">
                  <Building2
                    className="w-4 h-4 text-[#6B888D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    id="reg-company"
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="Atelier Lumière SAS"
                    className={`${INPUT_CLASS} pl-9`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-[#274B51] mb-1.5">
                  Adresse e-mail professionnelle
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[#6B888D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    id="reg-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="camille@entreprise.fr"
                    className={`${INPUT_CLASS} pl-9`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-[#274B51] mb-1.5">
                  Mot de passe (8 caractères minimum)
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[#6B888D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    id="reg-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${INPUT_CLASS} pl-9`}
                  />
                </div>
              </div>

              <Button type="submit" variant="primary" size="md" disabled={submitting} className="w-full mt-1">
                <span>{submitting ? 'Création du compte...' : 'Créer mon compte'}</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </Button>
            </form>

            <p className="mt-6 text-xs text-[#527075] text-center">
              Déjà inscrit ?{' '}
              <AppLink
                href="/login#login-form"
                className="font-semibold text-[#0F766E] hover:text-[#0B3137] hover:underline"
              >
                Se connecter
              </AppLink>
            </p>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
