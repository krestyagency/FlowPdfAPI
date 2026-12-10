import { ArrowRight, BookOpen, Check, Code2, Layers, QrCode, ShieldCheck, Terminal } from 'lucide-react';
import { DOCS_FAQ } from '../../server/seo/seoConfig.ts';
import { AppLink } from '../components/AppLink.tsx';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { RevealText } from '../components/ui/RevealText.tsx';
import { useAuth } from '../context/AuthContext.tsx';

const CURL_BINARY_EXAMPLE = `curl -X POST "https://flowpdf-api.com/api/v1/pdfs/generate" \\
  -H "Authorization: Bearer fpdf_live_VOTRE_CLE_API" \\
  -H "Content-Type: application/json" \\
  -d '{
    "html": "<h1>Facture #2026-042</h1><p>Client : {{client}}</p>{{qr verificationUrl}}",
    "data": { "client": "Studio Horizon", "verificationUrl": "https://flowpdf-api.com/v/042" },
    "title": "Facture 2026-042",
    "pageFormat": "A4",
    "output": "binary"
  }' --output facture.pdf`;

const BATCH_EXAMPLE = `curl -X POST "https://flowpdf-api.com/api/v1/batches" \\
  -H "Authorization: Bearer fpdf_live_VOTRE_CLE_API" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Factures Décembre",
    "templateId": "VOTRE_TEMPLATE_ID",
    "webhookUrl": "https://votre-serveur.fr/webhooks/flowpdf",
    "items": [
      { "title": "Facture 001", "data": { "client": "Client A", "total": "420 €" } },
      { "title": "Facture 002", "data": { "client": "Client B", "total": "890 €" } }
    ]
  }'`;

export function PublicDocsPage() {
  const { user } = useAuth();
  const primaryTarget = user ? '/dashboard/api-docs#overview' : '/register#register-form';
  const primaryLabel = user ? 'Ouvrir la console API' : 'Obtenir une clé API gratuite';

  return (
    <PublicLayout>
      <section className="bg-white border-b border-[#DCE7E7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
          <div className="max-w-3xl">
            <RevealText immediate delay={0}>
              <p className="text-xs font-semibold text-[#0F766E]">
                Documentation publique · API REST v1 · n8n &amp; cURL
              </p>
            </RevealText>
            <RevealText immediate delay={80}>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#0D2B30] mt-2 text-balance">
                Documentation API REST HTML vers PDF pour développeurs et n8n
              </h1>
            </RevealText>
            <RevealText immediate delay={160}>
              <p className="text-sm sm:text-base text-[#4B6B70] mt-3 leading-relaxed">
                Intégrez la génération de PDF dans vos applications Node.js, Python, PHP ou vos
                workflows n8n et Make en quelques minutes avec notre endpoint REST sécurisé.
              </p>
            </RevealText>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <AppLink
                href={primaryTarget}
                className="h-9 px-4 rounded-xl bg-[#0D4A52] hover:bg-[#0B3C43] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>{primaryLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              </AppLink>
              <AppLink
                href="/cas-usage"
                className="h-9 px-4 rounded-xl bg-white border border-[#CEDDDD] hover:bg-[#F3F8F8] text-[#0D2B30] text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Voir les cas d’usage</span>
              </AppLink>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* Core endpoints overview */}
        <div className="space-y-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0D2B30]">
              Endpoints principaux de l’API v1
            </h2>
            <p className="text-xs sm:text-sm text-[#59777C] mt-1">
              Toutes les requêtes authentifiées acceptent un en-tête{' '}
              <code className="font-mono text-[#0D2B30]">Authorization: Bearer fpdf_live_...</code>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <article className="bg-white border border-[#DCE7E7] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold text-[#0F766E] bg-[#E2F5EE] px-2 py-0.5 rounded">
                  POST
                </span>
                <Terminal className="w-4 h-4 text-[#0D4A52]" strokeWidth={1.75} />
              </div>
              <h3 className="font-display text-sm font-semibold text-[#0D2B30]">
                /api/v1/pdfs/generate
              </h3>
              <p className="text-xs text-[#4B6B70] leading-relaxed">
                Génère un document PDF depuis du HTML brut, une URL publique ou un modèle
                Handlebars, en flux binaire direct ou réponse JSON avec lien temporaire.
              </p>
            </article>

            <article className="bg-white border border-[#DCE7E7] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold text-[#0F766E] bg-[#E2F5EE] px-2 py-0.5 rounded">
                  POST
                </span>
                <Layers className="w-4 h-4 text-[#0D4A52]" strokeWidth={1.75} />
              </div>
              <h3 className="font-display text-sm font-semibold text-[#0D2B30]">
                /api/v1/batches
              </h3>
              <p className="text-xs text-[#4B6B70] leading-relaxed">
                Traite jusqu’à 100 PDF en un seul appel, produit une archive ZIP consolidée et
                notifie votre serveur par webhook signé HMAC-SHA256.
              </p>
            </article>

            <article className="bg-white border border-[#DCE7E7] rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold text-[#0F766E] bg-[#E2F5EE] px-2 py-0.5 rounded">
                  GET
                </span>
                <BookOpen className="w-4 h-4 text-[#0D4A52]" strokeWidth={1.75} />
              </div>
              <h3 className="font-display text-sm font-semibold text-[#0D2B30]">
                /api/v1/templates
              </h3>
              <p className="text-xs text-[#4B6B70] leading-relaxed">
                Liste vos gabarits HTML/CSS enregistrés et leurs exemples JSON pour déclencher vos
                automatisations depuis n8n ou Make.
              </p>
            </article>
          </div>
        </div>

        {/* Code examples */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[#0B3137] text-white rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-[#7FE3CB] text-xs font-semibold">
              <Code2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Exemple cURL · HTML + QR code vers PDF binaire</span>
            </div>
            <pre className="font-mono text-[11px] leading-relaxed text-[#D7ECEA] overflow-x-auto bg-[#062226] p-4 rounded-xl border border-white/10">
              {CURL_BINARY_EXAMPLE}
            </pre>
          </div>

          <div className="bg-[#0B3137] text-white rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-[#7FE3CB] text-xs font-semibold">
              <Layers className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Exemple cURL · Génération par lot ZIP &amp; Webhook</span>
            </div>
            <pre className="font-mono text-[11px] leading-relaxed text-[#D7ECEA] overflow-x-auto bg-[#062226] p-4 rounded-xl border border-white/10">
              {BATCH_EXAMPLE}
            </pre>
          </div>
        </div>

        {/* Built-in features */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[#E2F5EE] text-[#0F766E] flex items-center justify-center">
                <QrCode className="w-4 h-4" strokeWidth={1.85} />
              </span>
              <h2 className="font-display text-base font-bold text-[#0D2B30]">
                Helpers intégrés : QR codes, codes-barres et pagination
              </h2>
            </div>
            <ul className="space-y-2 text-xs text-[#4B6B70]">
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" strokeWidth={2.2} />
                <span>
                  <code className="font-mono text-[#0D2B30]">{'{{qr url}}'}</code> et{' '}
                  <code className="font-mono text-[#0D2B30]">{'{{barcode ref format="code128"}}'}</code>{' '}
                  rendus localement en SVG/PNG sans service tiers.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" strokeWidth={2.2} />
                <span>
                  Numérotation automatique{' '}
                  <code className="font-mono text-[#0D2B30]">{'{{pageNumber}} / {{totalPages}}'}</code>{' '}
                  et sauts de page CSS (<code className="font-mono text-[#0D2B30]">.page-break</code>).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" strokeWidth={2.2} />
                <span>
                  Filigranes dynamiques multi-pages (<code className="font-mono text-[#0D2B30]">CONFIDENTIEL</code>,{' '}
                  <code className="font-mono text-[#0D2B30]">PAYÉ</code>, <code className="font-mono text-[#0D2B30]">BROUILLON</code>).
                </span>
              </li>
            </ul>
          </div>

          <div className="bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[#E2F5EE] text-[#0F766E] flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" strokeWidth={1.85} />
              </span>
              <h2 className="font-display text-base font-bold text-[#0D2B30]">
                Sécurité serveur et protection SSRF/XSS
              </h2>
            </div>
            <ul className="space-y-2 text-xs text-[#4B6B70]">
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" strokeWidth={2.2} />
                <span>
                  Assainissement strict du HTML et blocage des scripts inline et iframes dangereuses.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" strokeWidth={2.2} />
                <span>
                  Protection SSRF sur les URL sources, ressources externes et cibles de webhooks.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" strokeWidth={2.2} />
                <span>
                  Clés API stockées uniquement sous forme de hachage SHA-256 et purge automatique des fichiers après 24 h.
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Developer FAQ matching FAQPage JSON-LD */}
        <section id="faq-api" className="scroll-mt-24 space-y-5">
          <div className="max-w-2xl">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0D2B30]">
              Questions fréquentes sur l’API FlowPDF
            </h2>
            <p className="text-xs sm:text-sm text-[#59777C] mt-1">
              Réponses rapides pour démarrer votre intégration REST ou n8n.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DOCS_FAQ.map((faq) => (
              <article
                key={faq.question}
                className="bg-white border border-[#DCE7E7] rounded-2xl p-5 space-y-2"
              >
                <h3 className="font-display text-sm font-semibold text-[#0D2B30]">
                  {faq.question}
                </h3>
                <p className="text-xs text-[#4B6B70] leading-relaxed">{faq.answer}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Bottom internal links CTA */}
        <div className="bg-[#0B3137] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
              Prêt à tester votre premier appel API ?
            </h2>
            <p className="text-xs sm:text-sm text-[#BEE2DF] leading-relaxed">
              Créez votre compte gratuit (7 jours d’essai sans carte bancaire) et générez votre clé
              Bearer dès maintenant.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <AppLink
              href="/tarifs"
              className="h-9 px-4 rounded-xl border border-white/25 text-white hover:bg-white/10 text-sm font-medium inline-flex items-center transition-colors whitespace-nowrap"
            >
              Voir les tarifs
            </AppLink>
            <AppLink
              href={primaryTarget}
              className="h-9 px-4 rounded-xl bg-white text-[#0B3137] hover:bg-[#E7F5F2] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <span>{primaryLabel}</span>
              <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            </AppLink>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
