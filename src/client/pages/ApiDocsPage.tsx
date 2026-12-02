import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useToast } from '../context/ToastContext.tsx';

function CodeSnippet({ code }: { code: string }) {
  const { notify } = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    notify('Exemple copié dans le presse-papiers', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative bg-slate-950 text-slate-100 rounded-lg p-4 overflow-x-auto">
      <button
        type="button"
        onClick={handleCopy}
        className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        <span>{copied ? 'Copié' : 'Copier'}</span>
      </button>
      <pre className="font-mono text-xs leading-relaxed pr-20">{code}</pre>
    </div>
  );
}

export function ApiDocsPage() {
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://votre-domaine.fr';

  const curlHealth = `curl -s "${baseUrl}/api/v1/health"`;

  const curlMinimalJson = `curl -X POST "${baseUrl}/api/v1/pdfs/generate" \\
  -H "Authorization: Bearer fpdf_live_VOTRE_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "html": "<html><body><h1>Mon document</h1></body></html>",
    "output": "json"
  }'`;

  const curlRawBinary = `curl -X POST "${baseUrl}/api/v1/pdfs/generate" \\
  -H "Authorization: Bearer fpdf_live_VOTRE_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "html": "<h1>Document généré</h1><p>Contenu dynamique HTML</p>",
    "css": "body { font-family: Arial, sans-serif; }",
    "pageFormat": "A4",
    "title": "Document PDF",
    "output": "binary"
  }' \\
  --output document.pdf`;

  const n8nBodyJson = `{
  "html": {{ JSON.stringify($json.html) }},
  "title": "Document PDF",
  "pageFormat": "A4",
  "output": "binary"
}`;

  const curlTemplate = `curl -X POST "${baseUrl}/api/v1/pdfs/generate" \\
  -H "Authorization: Bearer fpdf_live_VOTRE_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "templateId": "UUID_DU_MODELE",
    "output": "json",
    "data": {
      "client": { "name": "Studio Horizon SARL" }
    }
  }'`;

  return (
    <AppShell breadcrumb="Documentation API">
      <div className="space-y-8 max-w-4xl">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900">API REST FlowPDF v1</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Générez un PDF à partir d’un simple champ <code className="font-mono text-xs">html</code> envoyé dynamiquement depuis n8n, Make, Zapier ou votre backend. Aucune variable métier ni champ complémentaire n’est imposé.
          </p>
          <div className="pt-2 text-xs text-slate-600 space-y-1.5">
            <p>
              <strong>Authentification :</strong> en-tête{' '}
              <code className="font-mono text-slate-900">Authorization: Bearer VOTRE_TOKEN</code>{' '}
              (ex. <code className="font-mono text-slate-900">Authorization: Bearer fpdf_live_xxxxxxxxx</code>).
            </p>
            <p>
              <strong>Champ obligatoire :</strong> <code className="font-mono text-slate-900">html</code> (chaîne HTML brute).
            </p>
            <p>
              <strong>Champs optionnels :</strong> <code className="font-mono">css</code>,{' '}
              <code className="font-mono">pageFormat</code> (<code className="font-mono">A4</code> par défaut),{' '}
              <code className="font-mono">title</code> (<code className="font-mono">Document PDF</code> par défaut),{' '}
              <code className="font-mono">orientation</code>, <code className="font-mono">output</code> (<code className="font-mono">json</code> ou <code className="font-mono">binary</code>).
            </p>
          </div>
        </section>

        {/* n8n Integration Guide */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <p className="font-mono text-xs text-blue-600 font-semibold">Intégration n8n · Nœud HTTP Request</p>
            <h3 className="font-display text-base font-semibold text-slate-900 mt-1">
              Configurer l’appel depuis n8n avec HTML dynamique
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div>
              <p className="text-slate-500">Méthode</p>
              <p className="font-mono font-semibold text-slate-900 mt-0.5">POST</p>
            </div>
            <div>
              <p className="text-slate-500">URL</p>
              <p className="font-mono font-semibold text-slate-900 mt-0.5 break-all">
                {baseUrl}/api/v1/pdfs/generate
              </p>
            </div>
            <div>
              <p className="text-slate-500">Header Authorization</p>
              <p className="font-mono font-semibold text-slate-900 mt-0.5">Bearer fpdf_live_VOTRE_TOKEN</p>
            </div>
            <div>
              <p className="text-slate-500">Header Content-Type</p>
              <p className="font-mono font-semibold text-slate-900 mt-0.5">application/json</p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-slate-600">
              Corps JSON dans n8n (avec <code className="font-mono">$json.html</code> issu du nœud précédent) :
            </p>
            <CodeSnippet code={n8nBodyJson} />
            <p className="text-xs text-slate-500">
              Pour recevoir directement le fichier PDF dans n8n (nœud suivant Email, S3, Drive...), réglez{' '}
              <code className="font-mono text-slate-800">output: "binary"</code> et activez{' '}
              <strong>Options → Response → Response Format: File</strong> dans le nœud HTTP Request.
            </p>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <p className="font-mono text-xs text-blue-600 font-semibold">POST /api/v1/pdfs/generate</p>
            <h3 className="font-display text-base font-semibold text-slate-900 mt-1">
              Requête minimale avec HTML brut (réponse JSON + URL temporaire)
            </h3>
          </div>
          <CodeSnippet code={curlMinimalJson} />
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <p className="font-mono text-xs text-blue-600 font-semibold">POST /api/v1/pdfs/generate</p>
            <h3 className="font-display text-base font-semibold text-slate-900 mt-1">
              Téléchargement binaire direct (<code className="font-mono text-sm">application/pdf</code>)
            </h3>
          </div>
          <CodeSnippet code={curlRawBinary} />
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <p className="font-mono text-xs text-blue-600 font-semibold">GET /api/v1/health</p>
            <h3 className="font-display text-base font-semibold text-slate-900 mt-1">
              Vérifier l’état de l’API
            </h3>
          </div>
          <CodeSnippet code={curlHealth} />
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <p className="font-mono text-xs text-blue-600 font-semibold">POST /api/v1/pdfs/generate (optionnel)</p>
            <h3 className="font-display text-base font-semibold text-slate-900 mt-1">
              Générer à partir d’un modèle enregistré
            </h3>
          </div>
          <CodeSnippet code={curlTemplate} />
        </section>

        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="font-display text-base font-semibold text-slate-900">Codes de réponse HTTP</h3>
          </div>
          <table className="w-full text-left border-collapse text-sm">
            <tbody className="divide-y divide-slate-100">
              {[
                ['201 Created', 'Document PDF généré avec succès (flux binaire PDF ou métadonnées JSON).'],
                ['400 Bad Request', 'Champ "html" manquant/vide, JSON invalide ou contenu/URL bloqué par la sécurité.'],
                ['401 Unauthorized', 'En-tête Authorization: Bearer manquant, invalide ou révoqué.'],
                ['404 Not Found', 'Modèle ou document introuvable.'],
                ['410 Gone', 'Fichier PDF temporaire expiré et purgé du stockage.'],
                ['429 Too Many Requests', 'Limite de débit ou quota mensuel atteint (consultez Retry-After).'],
              ].map(([code, desc]) => (
                <tr key={code}>
                  <td className="py-3 px-6 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                    {code}
                  </td>
                  <td className="py-3 px-6 text-slate-600">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </AppShell>
  );
}
