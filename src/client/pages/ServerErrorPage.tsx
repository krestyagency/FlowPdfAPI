import { RefreshCw } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.tsx';

export function ServerErrorPage({
  message,
  onReset,
}: {
  message?: string;
  onReset?: () => void;
}) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
      <BrandLogo className="w-10 h-10 mb-6" />
      <p className="font-mono text-sm font-semibold text-red-600">Erreur 500</p>
      <h1 className="font-display text-3xl font-bold text-slate-900 mt-2">
        Incident technique inattendu
      </h1>
      <p className="text-sm text-slate-600 mt-2 max-w-md">
        {message || 'Une erreur interne s’est produite lors du traitement de votre demande.'}
      </p>
      <button
        type="button"
        onClick={() => (onReset ? onReset() : window.location.assign('/dashboard'))}
        className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
      >
        <RefreshCw className="w-4 h-4" />
        <span>Recharger l’application</span>
      </button>
    </div>
  );
}
