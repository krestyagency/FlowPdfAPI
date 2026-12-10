import { ArrowLeft } from 'lucide-react';
import { AppLink } from '../components/AppLink.tsx';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';

export function NotFoundPage() {
  const { user } = useAuth();
  const targetPath = user ? '/dashboard' : '/';
  const targetLabel = user ? 'Revenir au tableau de bord' : 'Retour à l’accueil';

  return (
    <div className="min-h-screen bg-[#F1F6F6] flex flex-col items-center justify-center p-6 text-center">
      <BrandLogo className="w-10 h-10 mb-5" />
      <p className="font-mono text-xs font-semibold text-[#0F766E]">Erreur 404</p>
      <h1 className="font-display text-2xl font-bold text-[#0D2B30] mt-1.5">Page introuvable</h1>
      <p className="text-xs text-[#436166] mt-1.5 max-w-md leading-relaxed">
        La ressource ou la page demandée n’existe pas ou a été déplacée.
      </p>
      <div className="mt-5">
        <AppLink
          href={targetPath}
          className="h-9 px-4 rounded-xl bg-[#0D4A52] hover:bg-[#0B3C43] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
          <span>{targetLabel}</span>
        </AppLink>
      </div>
    </div>
  );
}
