import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Code2,
  Download,
  FileCheck2,
  FileCode2,
  History,
  ShieldCheck,
} from 'lucide-react';
import { AppLink } from '../components/AppLink.tsx';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { RevealText } from '../components/ui/RevealText.tsx';
import { useAuth } from '../context/AuthContext.tsx';

type DemoSampleKey = 'invoice' | 'quote';

const DEMO_SAMPLES: Record<
  DemoSampleKey,
  {
    label: string;
    fileName: string;
    format: string;
    htmlSnippet: string;
    brandName: string;
    brandTagline: string;
    brandContact: string;
    docBadge: string;
    docNumber: string;
    docDate: string;
    docDue: string;
    issuerName: string;
    issuerLine: string;
    clientName: string;
    clientLine: string;
    subject: string;
    rows: Array<{ title: string; sub: string; qty: string; total: string }>;
    subLabel: string;
    subValue: string;
    extraLabel: string;
    extraValue: string;
    totalLabel: string;
    totalValue: string;
    footerNote: string;
  }
> = {
  invoice: {
    label: 'Facture B2B',
    fileName: 'facture-2026-042.pdf',
    format: 'A4 · Portrait',
    htmlSnippet: `<header class="doc-head">
  <h2>{{company.name}}</h2>
  <strong>FACTURE {{invoice.number}}</strong>
</header>
<div class="parties">
  <span>{{company.name}}</span>
  <span>{{client.name}}</span>
</div>
<table class="items">
  {{#each items}}
    <tr><td>{{label}}</td><td>{{total}}</td></tr>
  {{/each}}
</table>
<div class="total-badge">{{totals.grandTotal}}</div>`,
    brandName: 'ATELIER LUMIÈRE',
    brandTagline: 'Studio numérique & intégration API',
    brandContact: 'Paris · facturation@atelier.fr',
    docBadge: 'FACTURE',
    docNumber: 'N° FAC-2026-042',
    docDate: 'Date : 05/12/2026',
    docDue: 'Échéance : 04/01/2027',
    issuerName: 'Atelier Lumière SAS',
    issuerLine: '14 Rue de Turbigo, Paris',
    clientName: 'Studio Horizon SARL',
    clientLine: '88 Av. Jean Jaurès, Lyon',
    subject: 'Automatisation documentaire & licence API',
    rows: [
      {
        title: 'Licence annuelle FlowPDF API',
        sub: 'Accès REST haute disponibilité · SLA 99,9 %',
        qty: '1',
        total: '180,00 €',
      },
      {
        title: 'Intégration workflow n8n',
        sub: 'Génération PDF dynamique & archivage',
        qty: '2',
        total: '180,00 €',
      },
    ],
    subLabel: 'Sous-total HT',
    subValue: '360,00 €',
    extraLabel: 'TVA (20 %)',
    extraValue: '72,00 €',
    totalLabel: 'TOTAL À PAYER',
    totalValue: '432,00 €',
    footerNote: 'Atelier Lumière SAS · Facture FAC-2026-042',
  },
  quote: {
    label: 'Devis Pro',
    fileName: 'devis-dev-2026-001.pdf',
    format: 'A4 · Portrait',
    htmlSnippet: `<header class="doc-head">
  <h2>{{company.name}}</h2>
  <strong>DEVIS {{quote.number}}</strong>
</header>
<div class="parties">
  <span>{{company.name}}</span>
  <span>{{client.name}}</span>
</div>
<table class="items">
  {{#each items}}
    <tr><td>{{title}}</td><td>{{total}}</td></tr>
  {{/each}}
</table>
<div class="total-badge">{{totals.grandTotal}}</div>`,
    brandName: 'STUDIO EXEMPLE',
    brandTagline: 'Design graphique & automatisation',
    brandContact: 'Paris, France · +33 1 42 68 55 00',
    docBadge: 'DEVIS',
    docNumber: 'N° DEV-2026-001',
    docDate: 'Date : 05/12/2026',
    docDue: 'Valable : 04/01/2027',
    issuerName: 'Studio Exemple SAS',
    issuerLine: '18 Rue de Rivoli, Paris',
    clientName: 'Boutique Exemple SARL',
    clientLine: '42 Av. Victor Hugo, Lyon',
    subject: 'Identité visuelle et supports de communication',
    rows: [
      {
        title: 'Création du logo & charte',
        sub: '3 propositions, déclinaisons complètes',
        qty: '1',
        total: '950,00 €',
      },
      {
        title: 'Affiche A3 & pack social',
        sub: 'Fichiers prêts pour impression & réseaux',
        qty: '3',
        total: '750,00 €',
      },
    ],
    subLabel: 'Sous-total HT',
    subValue: '1 700,00 €',
    extraLabel: 'Remise (10 %)',
    extraValue: '- 170,00 €',
    totalLabel: 'TOTAL À PAYER',
    totalValue: '1 530,00 €',
    footerNote: 'Studio Exemple SAS · Paris · Devis DEV-2026-001',
  },
};

const AVAILABLE_CAPABILITIES = [
  {
    title: 'Génération PDF depuis HTML brut, CSS ou URL publique',
    description:
      'Transformez n’importe quel document HTML5/CSS ou une URL publique autorisée (protection SSRF incluse) en PDF haute précision.',
  },
  {
    title: 'Moteur rapide Puppeteer / Chromium',
    description:
      'Rendu fidèle des mises en page modernes, tableaux, polices, codes QR {{qr}} et codes-barres {{barcode}}.',
  },
  {
    title: 'Aperçu avant rendu, lecteur intégré et téléchargement',
    description:
      'Prévisualisez le HTML sécurisé en direct avant génération, ouvrez le PDF dans l’application, renommez-le ou partagez un lien temporaire.',
  },
  {
    title: 'Génération par lots ZIP & Webhooks HMAC',
    description:
      'Produisez jusqu’à 100 PDF en un appel depuis CSV/JSON, téléchargez l’archive ZIP et recevez des notifications signées HMAC-SHA256.',
  },
  {
    title: 'Bibliothèque de 20 modèles HTML réutilisables',
    description:
      'Centralisez vos modèles avec variables {{variable}}, conditions {{#if}} et boucles {{#each}}, répartis en Facturation, Commercial, Rapports et CV.',
  },
  {
    title: 'Formats PDF professionnels et filigranes',
    description:
      'Prise en charge des formats A4, Letter et Legal, orientation portrait ou paysage, pagination {{pageNumber}} / {{totalPages}} et filigranes.',
  },
  {
    title: 'API REST v1 et intégration n8n',
    description:
      'Endpoint POST /api/v1/pdfs/generate avec sortie JSON + URL ou binaire application/pdf, documenté pour cURL et n8n.',
  },
  {
    title: 'Sécurité et gestion des utilisateurs',
    description:
      'Clés API hachées SHA-256, sessions JWT et Google OAuth, rôles admin/utilisateur, protection SSRF/XSS, journaux d’audit et purge après 24 h.',
  },
];

const UPCOMING_CAPABILITIES = [
  {
    title: 'Conversion depuis Markdown',
    description:
      'Générez un PDF directement à partir d’un texte Markdown mis en forme automatiquement.',
  },
  {
    title: 'Compression, fusion et protection par mot de passe',
    description:
      'Optimisez le poids des fichiers, assemblez plusieurs PDF et chiffrez les documents sensibles.',
  },
  {
    title: 'Gestion des abonnements et paiement en ligne',
    description:
      'Activation automatisée des offres payantes, facturation et changement de palier depuis votre espace.',
  },
];

export function HomePage() {
  const { user } = useAuth();
  const [activeSample, setActiveSample] = useState<DemoSampleKey>('invoice');

  const sample = DEMO_SAMPLES[activeSample];
  const primaryTarget = user ? '/dashboard#overview' : '/register#register-form';

  return (
    <PublicLayout>
      {/* Hero Fonctionnalités */}
      <section id="hero" className="scroll-mt-24 bg-white border-b border-[#DCE7E7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12 xl:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-9 items-center">
          <div className="lg:col-span-6 space-y-5">
            <RevealText immediate delay={0}>
              <p className="text-xs font-semibold text-[#0F766E]">
                Fonctionnalités · Moteur HTML vers PDF et API REST
              </p>
            </RevealText>
            <RevealText immediate delay={80}>
              <h1 className="font-display text-[clamp(1.9rem,3.6vw,3rem)] font-bold tracking-[-0.03em] leading-[1.1] text-[#0D2B30] text-balance">
                Toutes les fonctionnalités pour générer et automatiser vos PDF
              </h1>
            </RevealText>
            <RevealText immediate delay={160}>
              <p className="text-base text-[#4B6B70] leading-relaxed max-w-xl">
                Concevez vos modèles HTML/CSS avec variables dynamiques, codes QR et codes-barres,
                prévisualisez le rendu en direct et générez vos documents via l’interface ou l’API
                REST Puppeteer/Chromium.
              </p>
            </RevealText>

            <RevealText immediate delay={230}>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <AppLink
                  href={primaryTarget}
                  className="h-9 px-4 rounded-xl bg-[#0D4A52] hover:bg-[#0B3C43] active:scale-[0.98] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap"
                >
                  <span>Commencer gratuitement</span>
                  <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                </AppLink>
                <AppLink
                  href="/tarifs#plans"
                  className="h-9 px-4 rounded-xl bg-white border border-[#CEDDDD] hover:bg-[#F3F8F8] active:scale-[0.98] text-[#0D2B30] text-sm font-medium inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap"
                >
                  <span>Voir les tarifs</span>
                </AppLink>
                <AppLink
                  href="/documentation"
                  className="h-9 px-3 rounded-xl text-[#0F766E] hover:text-[#0B3137] hover:bg-[#EAF3F3] text-sm font-medium inline-flex items-center transition-colors whitespace-nowrap"
                >
                  Documentation API
                </AppLink>
              </div>
            </RevealText>

            <RevealText immediate delay={290}>
              <p className="text-xs text-[#59777C] pt-1">
                Essai gratuit de 7 jours · Sans carte bancaire · Prêt pour n8n et cURL
              </p>
            </RevealText>
          </div>

          {/* Live interface demonstration */}
          <div className="lg:col-span-6 flow-enter flow-enter-delay-1 flex lg:justify-end">
            <div className="w-full max-w-[465px] xl:max-w-[500px] mx-auto lg:mx-0 bg-[#0B3137] p-2 rounded-2xl shadow-[0_14px_38px_rgba(7,33,38,0.16)] flow-card-dark">
              <div className="bg-[#F1F6F6] rounded-[13px] overflow-hidden border border-white/10">
                <div className="px-3.5 py-2 bg-white border-b border-[#DCE7E7] flex items-center justify-between gap-2.5">
                  <div className="text-[11px] font-semibold text-[#0D2B30] truncate">
                    Démonstration du flux FlowPDF API
                  </div>
                  <div className="flex items-center gap-1 p-0.5 bg-[#EAF2F2] border border-[#D4E2E2] rounded-lg shrink-0">
                    {(['invoice', 'quote'] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveSample(key)}
                        className={`h-6 px-2 text-[11px] font-medium rounded-md transition-all duration-200 whitespace-nowrap ${
                          activeSample === key
                            ? 'bg-white text-[#0B3137] border border-[#D4E2E2] shadow-xs'
                            : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                        }`}
                      >
                        {DEMO_SAMPLES[key].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  key={activeSample}
                  className="flow-enter p-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-stretch"
                >
                  {/* HTML Source Pane */}
                  <div className="sm:col-span-5 bg-[#082429] text-[#E6F3F2] rounded-xl p-2.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5 pb-1 border-b border-white/10">
                        <span className="text-[9.5px] font-mono text-[#7BA5AA]">source.html</span>
                        <span className="text-[9px] font-mono text-[#5EEAD4]">Handlebars</span>
                      </div>
                      <pre className="font-mono text-[8.5px] leading-[1.38] text-[#D7ECEA] overflow-x-auto whitespace-pre-wrap">
                        {sample.htmlSnippet}
                      </pre>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-white/10 text-[9px] font-mono text-[#6EE7B7] truncate">
                      POST /api/v1/pdfs/generate
                    </div>
                  </div>

                  {/* Authentic Miniature A4 PDF Document Preview */}
                  <div className="sm:col-span-7 bg-[#E2ECEC] border border-[#CFDEDE] rounded-xl p-2 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <span className="font-mono text-[9.5px] font-medium text-[#36575C] truncate">
                        {sample.fileName}
                      </span>
                      <span className="text-[9.5px] font-medium text-[#527075] whitespace-nowrap">
                        {sample.format}
                      </span>
                    </div>

                    {/* Crisp white A4 document sheet */}
                    <div className="bg-white rounded-lg border border-[#D3E1E1] shadow-[0_6px_16px_rgba(7,33,38,0.10)] p-2.5 flex-1 flex flex-col justify-between text-[#0D2B30]">
                      <div className="space-y-1.5">
                        {/* Document Top Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-display text-[10px] font-extrabold tracking-tight text-[#0F766E] leading-tight">
                              {sample.brandName}
                            </p>
                            <p className="text-[8px] text-[#527075] leading-tight mt-0.5 truncate">
                              {sample.brandTagline}
                            </p>
                            <p className="text-[7.5px] text-[#6B888D] leading-tight truncate">
                              {sample.brandContact}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-display text-[11px] font-extrabold tracking-wide text-[#0D2B30] leading-none">
                              {sample.docBadge}
                            </p>
                            <p className="text-[8px] font-semibold text-[#274B51] mt-0.5 font-mono">
                              {sample.docNumber}
                            </p>
                            <p className="text-[7px] text-[#6B888D] leading-tight mt-0.5">
                              {sample.docDate}
                            </p>
                            <p className="text-[7px] text-[#6B888D] leading-tight">
                              {sample.docDue}
                            </p>
                          </div>
                        </div>

                        {/* Signature Petrol-Teal Accent Rule */}
                        <div className="h-[2px] w-full bg-[#0F766E] rounded-full" />

                        {/* Émetteur & Client Mini Cards */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <div className="bg-[#F6FAFA] border border-[#E1ECEC] rounded px-1.5 py-1 min-w-0">
                            <p className="text-[6.5px] font-bold uppercase tracking-wider text-[#0F766E]">
                              Émetteur
                            </p>
                            <p className="text-[8px] font-semibold text-[#0D2B30] truncate mt-0.5">
                              {sample.issuerName}
                            </p>
                            <p className="text-[7px] text-[#59777C] truncate">
                              {sample.issuerLine}
                            </p>
                          </div>
                          <div className="bg-[#F6FAFA] border border-[#E1ECEC] rounded px-1.5 py-1 min-w-0">
                            <p className="text-[6.5px] font-bold uppercase tracking-wider text-[#0F766E]">
                              Client
                            </p>
                            <p className="text-[8px] font-semibold text-[#0D2B30] truncate mt-0.5">
                              {sample.clientName}
                            </p>
                            <p className="text-[7px] text-[#59777C] truncate">
                              {sample.clientLine}
                            </p>
                          </div>
                        </div>

                        {/* Subject line */}
                        <p className="text-[8px] text-[#0D2B30] truncate">
                          <span className="font-semibold text-[#0F766E]">Objet :</span>{' '}
                          {sample.subject}
                        </p>

                        {/* Structured PDF Line-Items Table */}
                        <div className="border border-[#E4EFEF] rounded overflow-hidden">
                          <div className="bg-[#0F766E] text-white px-2 py-0.5 grid grid-cols-12 text-[6.5px] font-bold uppercase tracking-wider">
                            <span className="col-span-7">Description</span>
                            <span className="col-span-2 text-center">Qté</span>
                            <span className="col-span-3 text-right">Total</span>
                          </div>
                          <div className="divide-y divide-[#EDF4F4]">
                            {sample.rows.map((row) => (
                              <div
                                key={row.title}
                                className="px-2 py-1 grid grid-cols-12 items-center gap-1"
                              >
                                <div className="col-span-7 min-w-0">
                                  <p className="text-[8px] font-semibold text-[#0D2B30] truncate leading-tight">
                                    {row.title}
                                  </p>
                                  <p className="text-[6.5px] text-[#6B888D] truncate leading-tight">
                                    {row.sub}
                                  </p>
                                </div>
                                <span className="col-span-2 text-center text-[7.5px] text-[#3F6368] tabular-nums">
                                  {row.qty}
                                </span>
                                <span className="col-span-3 text-right font-mono text-[7.5px] font-semibold text-[#0D2B30] tabular-nums whitespace-nowrap">
                                  {row.total}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Totals + Solid Teal TOTAL À PAYER Badge + Mini Footer */}
                      <div className="mt-2 space-y-1">
                        <div className="flex flex-col items-end gap-0.5 text-[7.5px] text-[#4B6B70]">
                          <div className="w-36 flex items-center justify-between">
                            <span>{sample.subLabel}</span>
                            <span className="font-mono tabular-nums">{sample.subValue}</span>
                          </div>
                          <div className="w-36 flex items-center justify-between">
                            <span>{sample.extraLabel}</span>
                            <span className="font-mono tabular-nums">{sample.extraValue}</span>
                          </div>
                          <div className="w-40 mt-0.5 bg-[#0F766E] text-white rounded px-2 py-0.5 flex items-center justify-between text-[8px] font-bold">
                            <span>{sample.totalLabel}</span>
                            <span className="font-mono tabular-nums">{sample.totalValue}</span>
                          </div>
                        </div>

                        <div className="pt-1 border-t border-[#EDF4F4] text-center text-[6.5px] text-[#78969B]">
                          {sample.footerNote}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 01. Available capabilities */}
      <section id="capacites" className="scroll-mt-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-8 space-y-6">
        <div className="max-w-2xl mx-auto text-center space-y-1.5">
          <RevealText>
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#0D2B30] text-balance">
              01. Fonctionnalités disponibles maintenant
            </h2>
          </RevealText>
          <RevealText delay={90}>
            <p className="text-sm text-[#4B6B70]">
              Incluses dès votre inscription et pendant l’essai gratuit de 7 jours
            </p>
          </RevealText>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {AVAILABLE_CAPABILITIES.map((item, idx) => (
            <div
              key={item.title}
              style={{ animationDelay: `${Math.min(idx, 5) * 45}ms` }}
              className="flow-enter flow-card bg-white border border-[#DCE7E7] rounded-2xl p-5 flex items-start gap-3.5 group"
            >
              <div className="w-8 h-8 rounded-xl bg-[#E2F5EE] text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5 transition-transform duration-200 group-hover:scale-105">
                <Check className="w-4 h-4" strokeWidth={2.1} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-sm font-semibold text-[#0D2B30]">
                    {item.title}
                  </h3>
                  <span className="text-[11px] font-medium text-[#0F766E]">· Disponible</span>
                </div>
                <p className="text-xs text-[#4B6B70] mt-1.5 leading-relaxed">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 02. Process overview */}
      <section id="workflow" className="scroll-mt-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="max-w-2xl mx-auto text-center">
          <RevealText>
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#0D2B30] text-balance">
              02. Un workflow direct, de votre code HTML au document PDF final
            </h2>
          </RevealText>
          <RevealText delay={90}>
            <p className="text-sm text-[#4B6B70] mt-2 leading-relaxed">
              Que vous travailliez depuis le tableau de bord ou depuis un scénario automatisé, chaque
              génération suit un pipeline prévisible et sécurisé.
            </p>
          </RevealText>
        </div>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="flow-enter flow-card bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-2.5 group">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-[#0F766E]">01. HTML</span>
              <span className="w-8 h-8 rounded-xl bg-[#E5F4EF] text-[#0D4A52] flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                <FileCode2 className="w-4 h-4" strokeWidth={1.75} />
              </span>
            </div>
            <h3 className="font-display text-base font-semibold text-[#0D2B30]">
              HTML brut ou modèle réutilisable
            </h3>
            <p className="text-xs text-[#4B6B70] leading-relaxed">
              Envoyez du HTML directement via l’API ou sélectionnez un modèle enregistré avec vos
              variables dynamiques JSON.
            </p>
          </div>

          <div className="flow-enter flow-enter-delay-1 flow-card bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-2.5 group">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-[#0F766E]">
                02. Génération PDF
              </span>
              <span className="w-8 h-8 rounded-xl bg-[#E5F4EF] text-[#0D4A52] flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                <FileCheck2 className="w-4 h-4" strokeWidth={1.75} />
              </span>
            </div>
            <h3 className="font-display text-base font-semibold text-[#0D2B30]">
              Rendu fidèle via Chromium
            </h3>
            <p className="text-xs text-[#4B6B70] leading-relaxed">
              Assainissement automatique contre les scripts dangereux, respect de vos styles CSS,
              marges, formats A4/Letter/Legal et orientation.
            </p>
          </div>

          <div className="flow-enter flow-enter-delay-2 flow-card bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-2.5 group">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-[#0F766E]">
                03. Téléchargement
              </span>
              <span className="w-8 h-8 rounded-xl bg-[#E5F4EF] text-[#0D4A52] flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
                <Download className="w-4 h-4" strokeWidth={1.75} />
              </span>
            </div>
            <h3 className="font-display text-base font-semibold text-[#0D2B30]">
              Aperçu, partage et historique
            </h3>
            <p className="text-xs text-[#4B6B70] leading-relaxed">
              Prévisualisez le PDF dans l’application, récupérez le flux binaire ou retrouvez le
              document renommé dans votre historique.
            </p>
          </div>
        </div>
      </section>

      {/* Core architecture */}
      <section id="architecture" className="scroll-mt-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-2xl mx-auto text-center mb-8">
          <RevealText>
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#0D2B30] text-balance">
              03. Une architecture pensée pour vos équipes et vos automatisations
            </h2>
          </RevealText>
          <RevealText delay={90}>
            <p className="text-sm text-[#4B6B70] mt-2 leading-relaxed">
              Retrouvez au même endroit la souplesse d’un éditeur HTML/CSS, la sécurité serveur et la
              traçabilité de chaque document.
            </p>
          </RevealText>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-[#DCE7E7] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 flow-card flow-enter">
            <div className="space-y-3">
              <div className="w-9 h-9 rounded-xl bg-[#E5F4EF] text-[#0D4A52] flex items-center justify-center">
                <Code2 className="w-4 h-4" strokeWidth={1.75} />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#0D2B30]">
                Conçu pour les équipes techniques et l’automatisation
              </h3>
              <p className="text-sm text-[#4B6B70] leading-relaxed">
                Générez vos factures, devis, rapports et attestations depuis l’interface web ou
                connectez vos workflows n8n et backends Node.js, Python ou PHP grâce aux clés API
                dédiées.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#EAF1F1] text-xs text-[#274B51]">
              <div className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" strokeWidth={2.2} />
                <span>Réponse JSON avec URL ou flux binaire PDF</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" strokeWidth={2.2} />
                <span>20 modèles professionnels prêts à l’emploi</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" strokeWidth={2.2} />
                <span>Aperçu HTML avant rendu et lecteur PDF intégré</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" strokeWidth={2.2} />
                <span>Exemples prêts à copier pour cURL et n8n</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <AppLink href="/cas-usage" className="text-[#0F766E] hover:text-[#0B3137] hover:underline">
                Découvrir nos cas d’usage B2B →
              </AppLink>
              <AppLink href="/documentation" className="text-[#0F766E] hover:text-[#0B3137] hover:underline">
                Lire la documentation API →
              </AppLink>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 gap-5">
            <div className="bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-2 flow-card flow-enter flow-enter-delay-1">
              <div className="flex items-center gap-2.5 text-[#0D2B30]">
                <span className="w-7 h-7 rounded-lg bg-[#E5F4EF] text-[#0D4A52] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <h3 className="font-display text-sm font-semibold">Sécurité et maîtrise serveur</h3>
              </div>
              <p className="text-xs text-[#4B6B70] leading-relaxed">
                Protection SSRF contre les adresses internes, filtrage des balises dangereuses,
                mots de passe chiffrés et purge automatique des fichiers temporaires expirés.
              </p>
            </div>

            <div className="bg-[#E5F2EE] border border-[#CBE2DC] rounded-2xl p-6 space-y-2 flow-card flow-enter flow-enter-delay-2">
              <div className="flex items-center gap-2.5 text-[#0D2B30]">
                <span className="w-7 h-7 rounded-lg bg-white text-[#0D4A52] flex items-center justify-center shrink-0">
                  <History className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <h3 className="font-display text-sm font-semibold">Historique exploitable et traçable</h3>
              </div>
              <p className="text-xs text-[#3C6166] leading-relaxed">
                Filtrez vos générations réussies ou échouées, renommez vos fichiers, inspectez les
                données JSON envoyées et relancez une génération en un clic.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 04. Upcoming capabilities */}
      <section id="feuille-de-route" className="scroll-mt-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-12 space-y-6">
        <div className="max-w-2xl mx-auto text-center space-y-1.5">
          <RevealText>
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#0D2B30] text-balance">
              04. Évolutions prévues
            </h2>
          </RevealText>
          <RevealText delay={90}>
            <p className="text-sm text-[#4B6B70]">
              Déploiement progressif sans casser vos intégrations existantes
            </p>
          </RevealText>
        </div>

        <div className="flow-enter flow-enter-delay-1 bg-white border border-[#DCE7E7] rounded-2xl divide-y divide-[#EAF1F1] overflow-hidden">
          {UPCOMING_CAPABILITIES.map((item) => (
            <div
              key={item.title}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-200 hover:bg-[#F7FAFA]"
            >
              <div className="min-w-0">
                <h3 className="font-display text-sm font-semibold text-[#0D2B30]">{item.title}</h3>
                <p className="text-xs text-[#4B6B70] mt-1 leading-relaxed">{item.description}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#59777C] whitespace-nowrap shrink-0">
                <Clock className="w-3.5 h-3.5 text-[#7BA5AA]" strokeWidth={1.75} />
                <span>Bientôt disponible</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 7-day Free Trial explanation & Final CTA */}
      <section id="essai-gratuit" className="scroll-mt-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="flow-card-dark flow-enter bg-gradient-to-br from-[#0B3137] via-[#0E4A50] to-[#126B5D] text-white rounded-2xl p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-2.5 max-w-2xl">
            <RevealText>
              <p className="text-xs font-semibold text-[#7FE3CB]">Essai gratuit de 7 jours</p>
            </RevealText>
            <RevealText delay={80}>
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-balance">
                Testez FlowPDF API librement pendant 7 jours, sans carte bancaire
              </h2>
            </RevealText>
            <RevealText delay={160}>
              <p className="text-sm text-[#C7E7E4] leading-relaxed">
                Dès la création de votre compte, votre période d’essai de 7 jours démarre
                automatiquement avec accès au générateur HTML, aux modèles dynamiques, à l’historique
                et aux clés API. Aucun moyen de paiement n’est demandé.
              </p>
            </RevealText>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <AppLink
              href={primaryTarget}
              className="h-9 px-4 rounded-xl bg-white text-[#0B3137] hover:bg-[#E7F5F2] active:scale-[0.98] text-sm font-semibold inline-flex items-center gap-2 transition-all duration-200 whitespace-nowrap"
            >
              <span>Commencer gratuitement</span>
              <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            </AppLink>
            <AppLink
              href="/tarifs#plans"
              className="h-9 px-4 text-sm font-medium text-white border border-white/25 rounded-xl hover:bg-white/12 active:scale-[0.98] inline-flex items-center transition-all duration-200 whitespace-nowrap"
            >
              Voir les tarifs
            </AppLink>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
