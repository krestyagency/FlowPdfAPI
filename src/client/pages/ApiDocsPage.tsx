import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  FileCode2,
  FilePlus2,
  KeyRound,
  Terminal,
  Workflow,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { Button, SectionCard } from '../components/ui/Primitives.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { useRouter } from '../lib/router.tsx';

type ExampleCaseId = 'html-json' | 'html-binary' | 'url-pdf' | 'health';
type ClientLang = 'curl' | 'js' | 'node';

interface DocNavSection {
  id: string;
  label: string;
}

const NAV_SECTIONS: DocNavSection[] = [
  { id: 'overview', label: 'Vue d’ensemble' },
  { id: 'endpoints', label: 'Paramètres REST' },
  { id: 'n8n', label: 'Intégration n8n' },
  { id: 'curl-examples', label: 'Exemples cURL & SDK' },
  { id: 'template-api', label: 'Modèles, QR & Pagination' },
  { id: 'batches', label: 'Lots & Webhooks' },
  { id: 'http-codes', label: 'Codes de réponse HTTP' },
];

function CopyButton({
  value,
  label = 'Copier',
  toastMessage = 'Copié dans le presse-papiers',
  tone = 'dark',
}: {
  value: string;
  label?: string;
  toastMessage?: string;
  tone?: 'dark' | 'light';
}) {
  const { notify } = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      notify(toastMessage, 'success');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('Impossible d’accéder au presse-papiers', 'error');
    }
  };

  const styleClass =
    tone === 'dark'
      ? 'bg-[#13464E] hover:bg-[#195963] text-[#E6F3F2] border border-white/10'
      : 'bg-white hover:bg-[#F3F8F8] text-[#103238] border border-[#D4E2E2] hover:border-[#B5CCCC]';

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`h-7 inline-flex items-center gap-1.5 px-2.5 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${styleClass}`}
    >
      {copied ? (
        <Check
          className={`w-3.5 h-3.5 ${tone === 'dark' ? 'text-[#34D399]' : 'text-[#0F766E]'}`}
          strokeWidth={2}
        />
      ) : (
        <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
      )}
      <span>{copied ? 'Copié' : label}</span>
    </button>
  );
}

function CodeBlock({
  title,
  code,
  toastMessage,
}: {
  title: string;
  code: string;
  toastMessage?: string;
}) {
  return (
    <div className="bg-[#082429] text-[#E6F3F2] rounded-xl overflow-hidden border border-[#123D44]">
      <div className="px-3.5 py-2 bg-[#061D21] border-b border-white/10 flex items-center justify-between gap-3">
        <span className="font-mono text-[11px] font-medium text-[#8BB4B9] truncate">{title}</span>
        <CopyButton value={code} toastMessage={toastMessage} tone="dark" />
      </div>
      <div className="p-3.5 overflow-x-auto">
        <pre className="font-mono text-xs leading-[1.6] text-[#E3F1F0]">{code}</pre>
      </div>
    </div>
  );
}

export function ApiDocsPage() {
  const { navigate } = useRouter();
  const baseUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://votre-domaine.fr';

  const [activeNavId, setActiveNavId] = useState<string>('overview');
  const [selectedExample, setSelectedExample] = useState<ExampleCaseId>('html-json');
  const [selectedLang, setSelectedLang] = useState<ClientLang>('curl');
  const [templateLang, setTemplateLang] = useState<'curl' | 'js'>('curl');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash.replace(/^#/, '');
    if (hash && NAV_SECTIONS.some((s) => s.id === hash)) {
      setActiveNavId(hash);
    }
  }, []);

  const jumpToSection = (id: string) => {
    setActiveNavId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', `/dashboard/api-docs#${id}`);
    } else {
      navigate(`/dashboard/api-docs#${id}`);
    }
  };

  const curlRawBinary = `curl -X POST "${baseUrl}/api/v1/pdfs/generate" \\
  -H "Authorization: Bearer fpdf_live_VOTRE_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "html": "<h1>Document PDF</h1><p>Généré via FlowPDF API</p>",
    "title": "Document PDF",
    "pageFormat": "A4",
    "output": "binary"
  }'`;

  const n8nBodyExpression = `{{ JSON.stringify({ html: $json.html, title: "Document PDF", pageFormat: "A4", output: "binary" }) }}`;

  const exampleSnippets: Record<
    ExampleCaseId,
    {
      label: string;
      method: 'POST' | 'GET';
      endpoint: string;
      summary: string;
      responseTitle: string;
      responseBody: string;
      code: Record<ClientLang, string>;
    }
  > = {
    'html-json': {
      label: 'HTML → JSON',
      method: 'POST',
      endpoint: '/api/v1/pdfs/generate',
      summary: 'Retourne les métadonnées JSON et une URL temporaire de téléchargement.',
      responseTitle: '201 Created · application/json',
      responseBody: `{
  "id": "8e3c7b4a-91d2-4d1c-9f2a-1b4c8d9e0f12",
  "title": "Facture client",
  "status": "generated",
  "pageFormat": "A4",
  "sizeBytes": 42180,
  "downloadUrl": "${baseUrl}/api/v1/pdfs/8e3c7b4a.../download",
  "expiresAt": "2026-12-06T10:00:00.000Z"
}`,
      code: {
        curl: `curl -X POST "${baseUrl}/api/v1/pdfs/generate" \\
  -H "Authorization: Bearer fpdf_live_VOTRE_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "html": "<html><body><h1>Facture client</h1></body></html>",
    "title": "Facture client",
    "pageFormat": "A4",
    "output": "json"
  }'`,
        js: `const response = await fetch("${baseUrl}/api/v1/pdfs/generate", {
  method: "POST",
  headers: {
    "Authorization": "Bearer fpdf_live_VOTRE_TOKEN",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    html: "<html><body><h1>Facture client</h1></body></html>",
    title: "Facture client",
    pageFormat: "A4",
    output: "json",
  }),
});

const documentMeta = await response.json();
console.log(documentMeta.downloadUrl);`,
        node: `import axios from "axios";

const { data } = await axios.post(
  "${baseUrl}/api/v1/pdfs/generate",
  {
    html: "<html><body><h1>Facture client</h1></body></html>",
    title: "Facture client",
    pageFormat: "A4",
    output: "json",
  },
  {
    headers: {
      Authorization: "Bearer fpdf_live_VOTRE_TOKEN",
    },
  }
);`,
      },
    },
    'html-binary': {
      label: 'HTML → Binaire',
      method: 'POST',
      endpoint: '/api/v1/pdfs/generate',
      summary: 'Retourne directement le flux binaire PDF prêt pour un stockage ou un e-mail.',
      responseTitle: '201 Created · application/pdf',
      responseBody: `Content-Type: application/pdf
Content-Disposition: attachment; filename="document-pdf.pdf"
X-Document-Id: 8e3c7b4a-91d2-4d1c-9f2a-1b4c8d9e0f12

<Flux binaire PDF prêt à être enregistré ou transféré>`,
      code: {
        curl: `curl -X POST "${baseUrl}/api/v1/pdfs/generate" \\
  -H "Authorization: Bearer fpdf_live_VOTRE_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "html": "<h1>Document PDF</h1>",
    "title": "Document PDF",
    "pageFormat": "A4",
    "output": "binary"
  }' \\
  --output document.pdf`,
        js: `const response = await fetch("${baseUrl}/api/v1/pdfs/generate", {
  method: "POST",
  headers: {
    "Authorization": "Bearer fpdf_live_VOTRE_TOKEN",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    html: "<h1>Document PDF</h1>",
    title: "Document PDF",
    pageFormat: "A4",
    output: "binary",
  }),
});

const pdfBuffer = await response.arrayBuffer();`,
        node: `import fs from "node:fs";
import axios from "axios";

const res = await axios.post(
  "${baseUrl}/api/v1/pdfs/generate",
  { html: "<h1>Document PDF</h1>", pageFormat: "A4", output: "binary" },
  {
    headers: { Authorization: "Bearer fpdf_live_VOTRE_TOKEN" },
    responseType: "arraybuffer",
  }
);

fs.writeFileSync("document.pdf", res.data);`,
      },
    },
    'url-pdf': {
      label: 'URL → PDF',
      method: 'POST',
      endpoint: '/api/v1/pdfs/generate',
      summary: 'Capture une URL publique HTTPS via Chromium headless et l’exporte en PDF.',
      responseTitle: '201 Created · application/pdf',
      responseBody: `Content-Type: application/pdf
Content-Disposition: attachment; filename="capture-page.pdf"

<Flux binaire PDF rendu depuis l'URL cible>`,
      code: {
        curl: `curl -X POST "${baseUrl}/api/v1/pdfs/generate" \\
  -H "Authorization: Bearer fpdf_live_VOTRE_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "url": "https://example.com",
    "title": "Capture page",
    "pageFormat": "A4",
    "output": "binary"
  }' \\
  --output capture-page.pdf`,
        js: `const response = await fetch("${baseUrl}/api/v1/pdfs/generate", {
  method: "POST",
  headers: {
    "Authorization": "Bearer fpdf_live_VOTRE_TOKEN",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    url: "https://example.com",
    title: "Capture page",
    pageFormat: "A4",
    output: "binary",
  }),
});

const pdfBlob = await response.blob();`,
        node: `import axios from "axios";

const { data } = await axios.post(
  "${baseUrl}/api/v1/pdfs/generate",
  {
    url: "https://example.com",
    title: "Capture page",
    pageFormat: "A4",
    output: "binary",
  },
  {
    headers: { Authorization: "Bearer fpdf_live_VOTRE_TOKEN" },
    responseType: "arraybuffer",
  }
);`,
      },
    },
    health: {
      label: 'Santé API',
      method: 'GET',
      endpoint: '/api/v1/health',
      summary: 'Vérifie la disponibilité du serveur et du moteur de rendu PDF sans authentification.',
      responseTitle: '200 OK · application/json',
      responseBody: `{
  "status": "ok",
  "service": "FlowPDF API",
  "version": "1.0.0"
}`,
      code: {
        curl: `curl -s "${baseUrl}/api/v1/health"`,
        js: `const response = await fetch("${baseUrl}/api/v1/health");
const health = await response.json();
console.log(health.status);`,
        node: `import axios from "axios";

const { data } = await axios.get("${baseUrl}/api/v1/health");
console.log(data.status);`,
      },
    },
  };

  const activeExample = exampleSnippets[selectedExample];

  const templateRequestCurl = `curl -X POST "${baseUrl}/api/v1/pdfs/generate" \\
  -H "Authorization: Bearer fpdf_live_VOTRE_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "templateId": "UUID_DU_MODELE",
    "output": "json",
    "data": {
      "client": { "name": "Studio Horizon SARL" },
      "invoice": { "number": "FAC-2026-042" },
      "items": [
        { "label": "Prestation conseil", "qty": 2, "total": "480,00 €" }
      ]
    }
  }'`;

  const templateRequestJs = `const response = await fetch("${baseUrl}/api/v1/pdfs/generate", {
  method: "POST",
  headers: {
    "Authorization": "Bearer fpdf_live_VOTRE_TOKEN",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    templateId: "UUID_DU_MODELE",
    output: "json",
    data: {
      client: { name: "Studio Horizon SARL" },
      invoice: { number: "FAC-2026-042" },
      items: [{ label: "Prestation conseil", qty: 2, total: "480,00 €" }],
    },
  }),
});`;

  const parameters = [
    {
      name: 'html',
      type: 'string',
      req: 'Requis*',
      desc: 'Code HTML complet ou fragment HTML à convertir en document PDF.',
    },
    {
      name: 'url',
      type: 'string',
      req: 'Requis*',
      desc: 'URL HTTPS publique à capturer (alternative directe à html ou templateId).',
    },
    {
      name: 'templateId',
      type: 'string (UUID)',
      req: 'Requis*',
      desc: 'Identifiant d’un modèle enregistré dans votre espace FlowPDF API.',
    },
    {
      name: 'data',
      type: 'object',
      req: 'Optionnel',
      desc: 'Objet JSON injecté dans les variables Handlebars {{...}} du modèle.',
    },
    {
      name: 'css',
      type: 'string',
      req: 'Optionnel',
      desc: 'Feuille de style CSS additionnelle appliquée lors du rendu Chromium.',
    },
    {
      name: 'title',
      type: 'string',
      req: 'Optionnel',
      desc: 'Titre du document utilisé dans l’historique et le nom du fichier PDF.',
    },
    {
      name: 'pageFormat',
      type: 'A4 | Letter | Legal',
      req: 'Optionnel',
      desc: 'Format de pagination du document PDF généré (par défaut : A4).',
    },
    {
      name: 'orientation',
      type: 'portrait | landscape',
      req: 'Optionnel',
      desc: 'Orientation des pages du document (par défaut : portrait).',
    },
    {
      name: 'watermark',
      type: 'string | object',
      req: 'Optionnel',
      desc: 'Filigrane diagonal appliqué sur chaque page (ex. "CONFIDENTIEL" ou { text, color, opacity, fontSize }).',
    },
    {
      name: 'showPageNumbers',
      type: 'boolean',
      req: 'Optionnel',
      desc: 'Ajoute automatiquement un pied de page paginé « Page X / Y » si aucun footerHtml personnalisé n’est défini.',
    },
    {
      name: 'output',
      type: 'json | binary',
      req: 'Optionnel',
      desc: 'Format de réponse HTTP : métadonnées JSON ou flux binaire PDF direct.',
    },
  ];

  const batchRequestCurl = `curl -X POST "${baseUrl}/api/v1/batches" \\
  -H "Authorization: Bearer fpdf_live_VOTRE_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Factures Décembre",
    "templateId": "UUID_DU_MODELE",
    "watermark": { "text": "PAYÉ", "color": "#0F766E", "opacity": 0.12 },
    "showPageNumbers": true,
    "webhookUrl": "https://votre-api.exemple/webhooks/flowpdf",
    "items": [
      { "title": "Facture FAC-001", "data": { "client": { "name": "Studio Horizon" } } },
      { "title": "Facture FAC-002", "data": { "client": { "name": "Atelier Nord" } } }
    ]
  }'`;

  const webhookVerifyJs = `import crypto from "node:crypto";

export function verifyFlowPdfWebhook(rawBody, signatureHeader, webhookSecret) {
  const expected = "sha256=" + crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(expected),
    Buffer.from(signatureHeader || "")
  );
}`;

  const httpCodes = [
    {
      code: '201',
      status: 'Created',
      tone: 'text-[#0F766E]',
      desc: 'Document PDF ou lot synchrone généré avec succès (flux binaire PDF ou métadonnées JSON).',
    },
    {
      code: '202',
      status: 'Accepted',
      tone: 'text-[#0F766E]',
      desc: 'Lot PDF asynchrone accepté et mis en file d’attente ; suivez l’état via statusUrl ou webhook.',
    },
    {
      code: '400',
      status: 'Bad Request',
      tone: 'text-amber-700',
      desc: 'Source absente (html, url ou templateId), JSON invalide ou balise/URL bloquée par l’assainissement.',
    },
    {
      code: '401',
      status: 'Unauthorized',
      tone: 'text-red-700',
      desc: 'En-tête Authorization: Bearer manquant, jeton invalide ou révoqué.',
    },
    {
      code: '404',
      status: 'Not Found',
      tone: 'text-amber-700',
      desc: 'Modèle templateId, lot ou document PDF introuvable pour ce compte.',
    },
    {
      code: '410',
      status: 'Gone',
      tone: 'text-amber-700',
      desc: 'Fichier PDF ou archive ZIP temporaire expiré et purgé automatiquement du stockage.',
    },
    {
      code: '413',
      status: 'Payload Too Large',
      tone: 'text-red-700',
      desc: 'Corps de requête JSON supérieur à la limite maximale autorisée de 2 Mo.',
    },
    {
      code: '429',
      status: 'Too Many Requests',
      tone: 'text-red-700',
      desc: 'Quota mensuel ou limite de débit atteinte (consultez l’en-tête Retry-After).',
    },
    {
      code: '500',
      status: 'Internal Server Error',
      tone: 'text-red-700',
      desc: 'Erreur interne lors du rendu Chromium / serveur.',
    },
  ];

  return (
    <AppShell
      breadcrumb="Documentation API"
      primaryAction={{
        label: 'Mes clés API',
        onClick: () => navigate('/dashboard/settings#api-tokens'),
      }}
    >
      <div className="space-y-6">
        {/* Top Developer Overview Banner */}
        <section
          id="overview"
          className="scroll-mt-24 flow-enter bg-white border border-[#DCE7E7] rounded-2xl overflow-hidden"
        >
          <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-xs font-semibold text-[#0F766E]">
                Référence REST v1 · Authentification Bearer · Moteur Chromium
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#0D2B30] text-balance">
                Documentation technique FlowPDF API
              </h2>
              <p className="text-sm text-[#4B6B70] leading-relaxed">
                Convertissez du HTML brut, des URL publiques ou vos modèles Handlebars en documents
                PDF haute précision depuis n8n, Make ou votre backend applicatif.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate('/dashboard/generate#generator-source')}
              >
                <FilePlus2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>Tester dans le générateur</span>
              </Button>
              <Button variant="primary" size="sm" onClick={() => navigate('/dashboard/settings#api-tokens')}>
                <KeyRound className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>Gérer mes clés API</span>
              </Button>
            </div>
          </div>

          <div className="border-t border-[#EAF1F1] bg-[#F8FBFB] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#EAF1F1]">
            <div className="px-6 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#59777C]">URL de base v1</p>
                <p className="font-mono text-xs font-semibold text-[#0D2B30] truncate mt-0.5">
                  {baseUrl}/api/v1
                </p>
              </div>
              <CopyButton
                value={`${baseUrl}/api/v1`}
                label="Copier"
                toastMessage="URL de base copiée"
                tone="light"
              />
            </div>

            <div className="px-6 py-4 min-w-0">
              <p className="text-[11px] font-medium text-[#59777C]">En-tête d’authentification</p>
              <p className="font-mono text-xs font-semibold text-[#0D2B30] truncate mt-0.5">
                Authorization: Bearer fpdf_live_...
              </p>
            </div>

            <div className="px-6 py-4 min-w-0">
              <p className="text-[11px] font-medium text-[#59777C]">Sorties & Formats supportés</p>
              <p className="text-xs font-medium text-[#0D2B30] truncate mt-0.5">
                json / binary · A4, Letter, Legal · 2 Mo max
              </p>
            </div>
          </div>
        </section>

        {/* Main 2-column Documentation Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Documentation Column */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-6 min-w-0">
            {/* Endpoints & Parameters Specification */}
            <SectionCard
              id="endpoints"
              title="Points d’accès & paramètres REST"
              description="Un seul endpoint principal POST pour générer vos PDF à partir de HTML, d’une URL ou d’un modèle."
              noPadding
            >
              <div className="px-5 py-4 bg-[#F8FBFB] border-b border-[#EAF1F1] grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#0F766E]">POST</span>
                      <code className="font-mono font-semibold text-[#0D2B30] truncate">
                        /api/v1/pdfs/generate
                      </code>
                    </div>
                    <p className="text-xs text-[#59777C] mt-1">
                      Génère un document PDF (authentification Bearer requise).
                    </p>
                  </div>
                </div>

                <div className="flex items-start justify-between gap-3 md:border-l md:border-[#E2ECEC] md:pl-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#2E5E64]">GET</span>
                      <code className="font-mono font-semibold text-[#0D2B30] truncate">
                        /api/v1/health
                      </code>
                    </div>
                    <p className="text-xs text-[#59777C] mt-1">
                      Contrôle de disponibilité du service (accès public).
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#EAF1F1] text-[11px] font-semibold text-[#59777C] bg-white">
                      <th className="py-3 px-5">Paramètre</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-5">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAF1F1]">
                    {parameters.map((param) => (
                      <tr key={param.name} className="hover:bg-[#F7FAFA] transition-colors">
                        <td className="py-3 px-5 font-mono font-semibold text-[#0D2B30] whitespace-nowrap">
                          {param.name}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#3F6368] whitespace-nowrap">
                          {param.type}
                        </td>
                        <td
                          className={`py-3 px-4 font-medium whitespace-nowrap ${
                            param.req.startsWith('Requis') ? 'text-[#0F766E]' : 'text-[#6B888D]'
                          }`}
                        >
                          {param.req}
                        </td>
                        <td className="py-3 px-5 text-[#4B6B70] leading-relaxed">{param.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-5 py-3 border-t border-[#EAF1F1] bg-[#FAFCFC] text-[11px] text-[#59777C]">
                * Au moins un des champs <code className="font-mono text-[#0D2B30]">html</code>,{' '}
                <code className="font-mono text-[#0D2B30]">url</code> ou{' '}
                <code className="font-mono text-[#0D2B30]">templateId</code> doit être fourni dans
                le corps JSON.
              </div>
            </SectionCard>

            {/* n8n Integration Guide */}
            <SectionCard
              id="n8n"
              title="Intégration n8n · Nœud HTTP Request"
              description="Configuration prête à copier pour recevoir directement le fichier PDF binaire dans vos workflows."
              headerRight={
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E]">
                  <Workflow className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Compatible n8n & Make</span>
                </span>
              }
            >
              <div className="space-y-5">
                {/* Flat hairline summary grid (no cards-within-cards) */}
                <div className="border border-[#DCE7E7] rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 divide-[#EAF1F1] bg-[#F8FBFB]">
                  <div className="p-3.5 sm:border-b sm:border-r border-[#EAF1F1]">
                    <p className="text-[11px] font-medium text-[#59777C]">Méthode & Endpoint</p>
                    <p className="font-mono text-xs font-semibold text-[#0D2B30] mt-1 break-all">
                      POST {baseUrl}/api/v1/pdfs/generate
                    </p>
                  </div>
                  <div className="p-3.5 sm:border-b border-[#EAF1F1]">
                    <p className="text-[11px] font-medium text-[#59777C]">Header Authorization</p>
                    <p className="font-mono text-xs font-semibold text-[#0D2B30] mt-1">
                      Bearer fpdf_live_VOTRE_TOKEN
                    </p>
                  </div>
                  <div className="p-3.5 sm:border-r border-[#EAF1F1]">
                    <p className="text-[11px] font-medium text-[#59777C]">Body Content Type</p>
                    <p className="font-mono text-xs font-semibold text-[#0D2B30] mt-1">
                      JSON · Specify Body: Using JSON
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="text-[11px] font-medium text-[#59777C]">Response Format (n8n)</p>
                    <p className="font-mono text-xs font-semibold text-[#0D2B30] mt-1">
                      File · Put Output in Field: data
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#0D2B30]">
                      01. Commande à importer dans <span className="font-mono">Import cURL</span> (n8n)
                    </p>
                    <CodeBlock
                      title="cURL · Import rapide n8n"
                      code={curlRawBinary}
                      toastMessage="Commande cURL n8n copiée"
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#0D2B30]">
                      02. Expression dynamique à coller dans{' '}
                      <span className="font-mono">Body → JSON</span> (mode Expression)
                    </p>
                    <CodeBlock
                      title="Expression n8n · Body JSON"
                      code={n8nBodyExpression}
                      toastMessage="Expression n8n copiée"
                    />
                  </div>
                </div>
              </div>
            </SectionCard>

            {/* Interactive Request & Response Playground */}
            <SectionCard
              id="curl-examples"
              title="Exemples cURL & SDK"
              description="Sélectionnez un scénario d’appel et un langage pour copier la requête et visualiser la réponse."
              headerRight={
                <div className="flex items-center gap-1 p-1 bg-[#EAF2F2] border border-[#D4E2E2] rounded-xl">
                  {(
                    [
                      ['curl', 'cURL'],
                      ['js', 'Fetch JS'],
                      ['node', 'Axios'],
                    ] as const
                  ).map(([lang, label]) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setSelectedLang(lang)}
                      className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                        selectedLang === lang
                          ? 'bg-white text-[#0B3137] border border-[#D4E2E2] shadow-xs'
                          : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="space-y-4">
                {/* Scenario Switcher */}
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F3F8F8] border border-[#DCE7E7] rounded-xl">
                  {(Object.keys(exampleSnippets) as ExampleCaseId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelectedExample(id)}
                      className={`h-8 px-3 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                        selectedExample === id
                          ? 'bg-[#0B3137] text-white shadow-xs'
                          : 'text-[#4B6B70] hover:text-[#0D2B30] hover:bg-white/70'
                      }`}
                    >
                      {exampleSnippets[id].label}
                    </button>
                  ))}
                </div>

                {/* Endpoint Context Strip */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EAF1F1] text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-bold text-[#0F766E] shrink-0">
                      {activeExample.method}
                    </span>
                    <code className="font-mono font-semibold text-[#0D2B30] truncate">
                      {activeExample.endpoint}
                    </code>
                  </div>
                  <p className="text-[#59777C]">{activeExample.summary}</p>
                </div>

                {/* Request + Response Console Split */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                  <div className="xl:col-span-7 flex flex-col">
                    <CodeBlock
                      title={`Requête · ${
                        selectedLang === 'curl'
                          ? 'cURL'
                          : selectedLang === 'js'
                            ? 'JavaScript Fetch'
                            : 'Node.js Axios'
                      }`}
                      code={activeExample.code[selectedLang]}
                    />
                  </div>
                  <div className="xl:col-span-5 flex flex-col">
                    <CodeBlock
                      title={`Réponse · ${activeExample.responseTitle}`}
                      code={activeExample.responseBody}
                      toastMessage="Réponse exemple copiée"
                    />
                  </div>
                </div>
              </div>
            </SectionCard>

            {/* Reusable Handlebars Template API Section */}
            <SectionCard
              id="template-api"
              title="Modèles dynamiques, QR Codes, Barcodes & Pagination"
              description="Injectez vos données JSON, générez des codes scannables natifs et maîtrisez les documents multi-pages."
              headerRight={
                <div className="flex items-center gap-1 p-1 bg-[#EAF2F2] border border-[#D4E2E2] rounded-xl">
                  {(
                    [
                      ['curl', 'cURL'],
                      ['js', 'Fetch JS'],
                    ] as const
                  ).map(([lang, label]) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setTemplateLang(lang)}
                      className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                        templateLang === lang
                          ? 'bg-white text-[#0B3137] border border-[#D4E2E2] shadow-xs'
                          : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-4 border-b border-[#EAF1F1] text-xs">
                  <div>
                    <p className="font-semibold text-[#0D2B30]">Variables & Boucles</p>
                    <p className="text-[#59777C] mt-1 leading-relaxed">
                      Utilisez <code className="font-mono text-[#0F766E]">{'{{client.name}}'}</code>{' '}
                      et <code className="font-mono text-[#0F766E]">{'{{#each items}}'}</code> pour
                      vos tableaux dynamiques.
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#0D2B30]">QR Codes & Codes-barres</p>
                    <p className="text-[#59777C] mt-1 leading-relaxed">
                      Insérez <code className="font-mono text-[#0F766E]">{'{{qr url size=110}}'}</code>{' '}
                      ou{' '}
                      <code className="font-mono text-[#0F766E]">
                        {'{{barcode sku format="code128"}}'}
                      </code>{' '}
                      (EAN-13, UPC-A, DataMatrix, PDF417).
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#0D2B30]">Multi-pages & Filigrane</p>
                    <p className="text-[#59777C] mt-1 leading-relaxed">
                      Classes CSS <code className="font-mono text-[#0F766E]">.page-break</code>,{' '}
                      <code className="font-mono text-[#0F766E]">.avoid-break</code> et jetons{' '}
                      <code className="font-mono text-[#0F766E]">{'{{pageNumber}}'}</code> /{' '}
                      <code className="font-mono text-[#0F766E]">{'{{totalPages}}'}</code>.
                    </p>
                  </div>
                </div>

                <CodeBlock
                  title={`POST /api/v1/pdfs/generate · Modèle Handlebars (${
                    templateLang === 'curl' ? 'cURL' : 'Fetch JS'
                  })`}
                  code={templateLang === 'curl' ? templateRequestCurl : templateRequestJs}
                  toastMessage="Exemple template API copié"
                />
              </div>
            </SectionCard>

            {/* Batch PDF Generation & Webhooks */}
            <SectionCard
              id="batches"
              title="Génération par lot (Batch), Archive ZIP & Webhooks"
              description="Traitez jusqu’à 100 documents en un seul appel, récupérez une archive ZIP et recevez une notification signée HMAC-SHA256."
              headerRight={
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/batches')}
                  className="text-xs font-semibold text-[#0F766E] hover:underline whitespace-nowrap"
                >
                  Ouvrir Lots & Webhooks →
                </button>
              }
            >
              <div className="space-y-5">
                <div className="border border-[#DCE7E7] rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#EAF1F1] bg-[#F8FBFB] text-xs">
                  <div className="p-3.5">
                    <p className="font-mono font-semibold text-[#0D2B30]">POST /api/v1/batches</p>
                    <p className="text-[#59777C] mt-1">
                      Lance un lot (1 à 100 éléments). Ajoutez <code className="font-mono">sync: true</code>{' '}
                      (≤ 25 items) pour attendre la fin.
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="font-mono font-semibold text-[#0D2B30]">GET /api/v1/batches/:id/zip</p>
                    <p className="text-[#59777C] mt-1">
                      Télécharge l’archive <code className="font-mono">.zip</code> regroupant tous les
                      PDF réussis du lot.
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="font-mono font-semibold text-[#0D2B30]">X-FlowPDF-Signature</p>
                    <p className="text-[#59777C] mt-1">
                      Signature <code className="font-mono">sha256=...</code> envoyée sur{' '}
                      <code className="font-mono">batch.completed</code> /{' '}
                      <code className="font-mono">batch.failed</code>.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                  <div className="xl:col-span-7 flex flex-col">
                    <CodeBlock
                      title="POST /api/v1/batches · Création de lot avec webhook"
                      code={batchRequestCurl}
                      toastMessage="Requête Batch cURL copiée"
                    />
                  </div>
                  <div className="xl:col-span-5 flex flex-col">
                    <CodeBlock
                      title="Node.js · Vérification signature HMAC Webhook"
                      code={webhookVerifyJs}
                      toastMessage="Code vérification HMAC copié"
                    />
                  </div>
                </div>
              </div>
            </SectionCard>

            {/* HTTP Status Reference Table */}
            <SectionCard
              id="http-codes"
              title="Codes de réponse HTTP"
              description="Référentiel complet des statuts retournés par l’API pour gérer vos retries et alertes."
              noPadding
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#EAF1F1] text-[11px] font-semibold text-[#59777C] bg-[#F8FBFB]">
                      <th className="py-3 px-5">Code</th>
                      <th className="py-3 px-4">Statut</th>
                      <th className="py-3 px-5">Signification & résolution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAF1F1]">
                    {httpCodes.map((row) => (
                      <tr key={row.code} className="hover:bg-[#F7FAFA] transition-colors">
                        <td
                          className={`py-3 px-5 font-mono font-bold tabular-nums whitespace-nowrap ${row.tone}`}
                        >
                          {row.code}
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-[#0D2B30] whitespace-nowrap">
                          {row.status}
                        </td>
                        <td className="py-3 px-5 text-[#4B6B70] leading-relaxed">{row.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </div>

          {/* Right Sticky Quick Navigation & Actions Rail */}
          <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24 space-y-4">
            <div className="flow-card bg-white border border-[#DCE7E7] rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#EAF1F1] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#0F766E] shrink-0" strokeWidth={1.75} />
                <h3 className="font-display text-xs font-semibold text-[#0D2B30]">
                  Sur cette page
                </h3>
              </div>
              <nav aria-label="Sommaire de la documentation" className="p-2 space-y-0.5">
                {NAV_SECTIONS.map((section, idx) => {
                  const active = activeNavId === section.id;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => jumpToSection(section.id)}
                      className={`w-full h-9 px-3 rounded-xl text-left text-xs flex items-center justify-between gap-2 transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#E8F3F1] text-[#0B3137] font-semibold'
                          : 'text-[#4B6B70] hover:bg-[#F3F8F8] hover:text-[#0D2B30]'
                      }`}
                    >
                      <span className="truncate">
                        <span className="font-mono text-[11px] text-[#6B888D] mr-2 tabular-nums">
                          0{idx + 1}
                        </span>
                        {section.label}
                      </span>
                      <ArrowRight
                        className={`w-3.5 h-3.5 shrink-0 transition-opacity ${
                          active ? 'opacity-100 text-[#0F766E]' : 'opacity-0'
                        }`}
                        strokeWidth={1.75}
                      />
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="flow-card bg-[#0B3137] text-white rounded-2xl p-5 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[#7FE3CB] text-xs font-medium">
                  <Terminal className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>Prêt à intégrer</span>
                </div>
                <h3 className="font-display text-sm font-semibold text-white">
                  Obtenez votre jeton Bearer
                </h3>
                <p className="text-xs text-[#B9D5D8] leading-relaxed">
                  Générez une clé secrète dédiée à n8n ou à votre serveur applicatif depuis vos
                  paramètres.
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/settings#api-tokens')}
                  className="w-full h-9 px-3.5 rounded-xl bg-[#0F766E] hover:bg-[#12897F] text-white text-xs font-medium flex items-center justify-between transition-colors whitespace-nowrap"
                >
                  <span className="inline-flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span>Créer un token API</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/dashboard/templates#templates-list')}
                  className="w-full h-9 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#E4F2F2] text-xs font-medium flex items-center justify-between transition-colors whitespace-nowrap"
                >
                  <span className="inline-flex items-center gap-2">
                    <FileCode2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span>Voir mes modèles PDF</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/dashboard/generate#generator-source')}
                  className="w-full h-9 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#E4F2F2] text-xs font-medium flex items-center justify-between transition-colors whitespace-nowrap"
                >
                  <span className="inline-flex items-center gap-2">
                    <Code2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span>Générateur interactif</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
