import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { useRouter } from '../lib/router.tsx';

export function NotFoundPage() {
  const { navigate } = useRouter();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
      <BrandLogo className="w-10 h-10 mb-6" />
      <p className="font-mono text-sm font-semibold text-blue-600">Erreur 404</p>
      <h1 className="font-display text-3xl font-bold text-slate-900 mt-2">Page introuvable</h1>
      <p className="text-sm text-slate-600 mt-2 max-w-md">
        La ressource ou la page demandée n’existe pas ou a été déplacée.
      </p>
      <button
        type="button"
        onClick={() => navigate('/dashboard')}
        className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Revenir au tableau de bord</span>
      </button>
    </div>
  );
}
