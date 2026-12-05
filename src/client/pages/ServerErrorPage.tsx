import { RefreshCw } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { Button } from '../components/ui/Primitives.tsx';

export function ServerErrorPage({
  message,
  onReset,
}: {
  message?: string;
  onReset?: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#F1F6F6] flex flex-col items-center justify-center p-6 text-center">
      <BrandLogo className="w-10 h-10 mb-5" />
      <p className="font-mono text-xs font-semibold text-red-600">Erreur 500</p>
      <h1 className="font-display text-2xl font-bold text-[#0D2B30] mt-1.5">
        Incident technique inattendu
      </h1>
      <p className="text-xs text-[#436166] mt-1.5 max-w-md leading-relaxed">
        {message || 'Une erreur interne s’est produite lors du traitement de votre demande.'}
      </p>
      <div className="mt-5">
        <Button
          variant="secondary"
          size="md"
          onClick={() => (onReset ? onReset() : window.location.assign('/dashboard'))}
        >
          <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
          <span>Recharger l’application</span>
        </Button>
      </div>
    </div>
  );
}
