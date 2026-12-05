import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { SectionCard } from '../components/ui/Primitives.tsx';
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
    <div className="relative bg-[#082429] text-[#E6F3F2] rounded-xl p-3.5 overflow-x-auto">
      <button
        type="button"
        onClick={handleCopy}
        className="absolute top-2.5 right-2.5 h-7 inline-flex items-center gap-1.5 px-2.5 text-xs font-medium bg-[#13464E] hover:bg-[#195963] text-[#E6F3F2] rounded-lg transition-colors"
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-[#34D399]" strokeWidth={1.75} />
        ) : (
          <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
        )}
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

  const curlRawBinary = `curl -X POST "${baseUrl}/api/v1/pdfs/generate" -H "Authorization: Bearer VOTRE_TOKEN" -H "Content-Type: application/json" -d '{"html":"<h1>Test HTML TO PDF</h1>","title":"Document PDF","pageFormat":"A4","output":"binary"}'`;

  const curlUrlToPdf = `curl -X POST "${baseUrl}/api/v1/pdfs/generate" -H "Authorization: Bearer VOTRE_TOKEN" -H "Content-Type: application/json" -d '{"url":"https://example.com","title":"Document PDF","pageFormat":"A4","output":"binary"}'`;

  const n8nBodyExpression = `{{ JSON.stringify({ html: $json.html, title: "Document PDF", pageFormat: "A4", output: "binary" }) }}`;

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
      <div className="space-y-5 max-w-4xl">
        <SectionCard
          id="overview"
          title="FlowPDF API · REST v1"
          description="Conversion HTML vers PDF sans schéma imposé, compatible n8n, Make et backends REST."
        >
          <div className="divide-y divide-[#EAF1F1] text-xs">
            <div className="pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-[#59777C]">Authentification</span>
              <code className="font-mono text-[#0D2B30]">Authorization: Bearer fpdf_live_VOTRE_TOKEN</code>
            </div>
            <div className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-[#59777C]">Champ requis</span>
              <code className="font-mono text-[#0D2B30]">html, url ou templateId</code>
            </div>
            <div className="pt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-[#59777C]">Champs optionnels</span>
              <code className="font-mono text-[#3F6368]">
                css · title · pageFormat (A4) · orientation · output (json | binary)
              </code>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          id="n8n"
          title="Intégration n8n · Nœud HTTP Request"
          description="Configuration recommandée pour recevoir directement le binaire PDF."
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F3F8F8] border border-[#DCE7E7] rounded-xl p-3.5">
              <div>
                <p className="text-[#59777C]">Méthode</p>
                <p className="font-mono font-semibold text-[#0D2B30] mt-0.5">POST</p>
              </div>
              <div>
                <p className="text-[#59777C]">URL</p>
                <p className="font-mono font-semibold text-[#0D2B30] mt-0.5 break-all">
                  {baseUrl}/api/v1/pdfs/generate
                </p>
              </div>
              <div>
                <p className="text-[#59777C]">Header Authorization</p>
                <p className="font-mono font-semibold text-[#0D2B30] mt-0.5">Bearer fpdf_live_VOTRE_TOKEN</p>
              </div>
              <div>
                <p className="text-[#59777C]">Response Format (n8n)</p>
                <p className="font-mono font-semibold text-[#0D2B30] mt-0.5">
                  File · Put Output in Field: data (binary.data)
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium text-slate-600 mb-2">
                  1. Commande à coller dans <span className="font-mono">Import cURL</span> (n8n)
                </p>
                <CodeSnippet code={curlRawBinary} />
              </div>

              <div>
                <p className="text-xs font-medium text-slate-600 mb-2">
                  2. Expression à coller ensuite dans <span className="font-mono">Body → JSON</span> (mode <span className="font-mono">Expression</span>)
                </p>
                <CodeSnippet code={n8nBodyExpression} />
              </div>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          id="curl-examples"
          title="Requête minimale JSON + URL temporaire"
          description="POST /api/v1/pdfs/generate"
        >
          <CodeSnippet code={curlMinimalJson} />
        </SectionCard>

        <SectionCard
          title="HTML TO PDF"
          description="POST /api/v1/pdfs/generate"
        >
          <CodeSnippet code={curlRawBinary} />
        </SectionCard>

        <SectionCard
          title="URL TO PDF"
          description="POST /api/v1/pdfs/generate"
        >
          <CodeSnippet code={curlUrlToPdf} />
        </SectionCard>

        <SectionCard
          id="template-api"
          title="Génération à partir d’un modèle enregistré"
          description="POST /api/v1/pdfs/generate (optionnel)"
        >
          <CodeSnippet code={curlTemplate} />
        </SectionCard>

        <SectionCard title="Vérifier l’état du service" description="GET /api/v1/health">
          <CodeSnippet code={curlHealth} />
        </SectionCard>

        <SectionCard id="http-codes" title="Codes de réponse HTTP" noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <tbody className="divide-y divide-[#EAF1F1]">
                {[
                  ['201 Created', 'Document PDF généré (flux binaire PDF ou métadonnées JSON).'],
                  ['400 Bad Request', 'Champ "html" manquant/vide, JSON invalide ou contenu bloqué.'],
                  ['401 Unauthorized', 'En-tête Authorization: Bearer manquant, invalide ou révoqué.'],
                  ['404 Not Found', 'Modèle ou document introuvable.'],
                  ['410 Gone', 'Fichier PDF temporaire expiré et purgé du stockage.'],
                  ['413 Payload Too Large', 'Requête JSON supérieure à la limite de 2 Mo.'],
                  ['429 Too Many Requests', 'Limite de débit ou quota mensuel atteint (Retry-After).'],
                  ['500 Internal Server Error', 'Erreur moteur Chromium / serveur lors de la génération PDF.'],
                ].map(([code, desc]) => (
                  <tr key={code}>
                    <td className="py-2.5 px-5 font-mono font-semibold text-[#0D2B30] whitespace-nowrap">
                      {code}
                    </td>
                    <td className="py-2.5 px-5 text-[#4B6B70]">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </AppShell>
  );
}
