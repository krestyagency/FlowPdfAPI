import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Code2,
  Download,
  FileCheck2,
  FileCode2,
  History,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { Button } from '../components/ui/Primitives.tsx';
import { RevealText } from '../components/ui/RevealText.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useRouter } from '../lib/router.tsx';

type DemoSampleKey = 'invoice' | 'certificate';

const DEMO_SAMPLES: Record<
  DemoSampleKey,
  {
    label: string;
    fileName: string;
    format: string;
    htmlSnippet: string;
    docTitle: string;
    docMeta: string;
    rows: Array<{ label: string; value: string }>;
    totalLabel: string;
    totalValue: string;
  }
> = {
  invoice: {
    label: 'Facture B2B',
    fileName: 'facture-2026-042.pdf',
    format: 'A4 · Portrait',
    htmlSnippet: `<section class="invoice">
  <h1>Facture {{invoice.number}}</h1>
  <p>Client : {{client.name}}</p>
  <table>
    {{#each items}}
      <tr>
        <td>{{this.label}}</td>
        <td>{{this.amount}}</td>
      </tr>
    {{/each}}
  </table>
</section>`,
    docTitle: 'Facture #FAC-2026-042',
    docMeta: 'Atelier Lumière SAS · Échéance 30 jours',
    rows: [
      { label: 'Licence API FlowPDF', value: '120,00 €' },
      { label: 'Mise en page automatisée', value: '240,00 €' },
      { label: 'TVA (20 %)', value: '72,00 €' },
    ],
    totalLabel: 'Total TTC',
    totalValue: '432,00 €',
  },
  certificate: {
    label: 'Attestation',
    fileName: 'attestation-camille-laurent.pdf',
    format: 'A4 · Paysage',
    htmlSnippet: `<article class="certificate">
  <h1>Attestation de réussite</h1>
  <p>Délivrée à {{member.fullName}}</p>
  <p>Programme : {{program.title}}</p>
  <footer>Signé le {{issuedAt}}</footer>
</article>`,
    docTitle: 'Attestation de formation',
    docMeta: 'Délivrée à Camille Laurent · Réf. ATT-884',
    rows: [
      { label: 'Parcours validé', value: 'Automatisation PDF' },
      { label: 'Volume horaire', value: '14 heures' },
      { label: 'Statut', value: 'Validé' },
    ],
    totalLabel: 'Date de délivrance',
    totalValue: '04/12/2026',
  },
};

export function HomePage() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [activeSample, setActiveSample] = useState<DemoSampleKey>('invoice');

  const sample = DEMO_SAMPLES[activeSample];
  const primaryTarget = user ? '/dashboard' : '/register';

  return (
    <PublicLayout>
      {/* Hero section (left-aligned per user preference) */}
      <section className="bg-white border-b border-[#DCE7E7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <RevealText immediate delay={0}>
              <p className="text-xs font-semibold text-[#0F766E]">
                Plateforme HTML vers PDF · Interface web et API REST
              </p>
            </RevealText>
            <RevealText immediate delay={80}>
              <h1 className="font-display text-[clamp(2rem,4vw,3.15rem)] font-bold tracking-[-0.03em] leading-[1.1] text-[#0D2B30] text-balance">
                Créez des PDF professionnels à partir de votre HTML
              </h1>
            </RevealText>
            <RevealText immediate delay={160}>
              <p className="text-base text-[#4B6B70] leading-relaxed max-w-xl">
                Concevez vos modèles HTML/CSS avec variables dynamiques, prévisualisez le rendu en
                direct et générez vos documents PDF via l’interface ou l’API REST Puppeteer/Chromium.
              </p>
            </RevealText>

            <RevealText immediate delay={230}>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button variant="primary" size="md" onClick={() => navigate(primaryTarget)}>
                  <span>Commencer gratuitement</span>
                  <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                </Button>
                <Button variant="secondary" size="md" onClick={() => navigate('/offres')}>
                  <span>Voir les offres</span>
                </Button>
              </div>
            </RevealText>

            <RevealText immediate delay={290}>
              <p className="text-xs text-[#59777C] pt-1">
                Essai gratuit de 7 jours · Sans carte bancaire · Prêt pour n8n et cURL
              </p>
            </RevealText>
          </div>

          {/* Live interface demonstration */}
          <div className="lg:col-span-6 flow-enter flow-enter-delay-1">
            <div className="bg-[#0B3137] p-2.5 rounded-2xl shadow-[0_14px_38px_rgba(7,33,38,0.16)] flow-card-dark">
              <div className="bg-[#F1F6F6] rounded-[14px] overflow-hidden border border-white/10">
                <div className="px-4 py-3 bg-white border-b border-[#DCE7E7] flex items-center justify-between gap-3">
                  <div className="text-xs font-semibold text-[#0D2B30] truncate">
                    Démonstration du flux FlowPDF
                  </div>
                  <div className="flex items-center gap-1 p-0.5 bg-[#EAF2F2] border border-[#D4E2E2] rounded-xl shrink-0">
                    {(['invoice', 'certificate'] as const).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveSample(key)}
                        className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-all duration-200 whitespace-nowrap ${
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
                  className="flow-enter p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch"
                >
                  {/* HTML Source Pane */}
                  <div className="bg-[#082429] text-[#E6F3F2] rounded-xl p-3.5 flex flex-col justify-between">
                    <div>
                      <div className="text-[11px] font-mono text-[#7BA5AA] mb-2">source.html</div>
                      <pre className="font-mono text-[11px] leading-relaxed text-[#D7ECEA] overflow-x-auto whitespace-pre-wrap">
                        {sample.htmlSnippet}
                      </pre>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-white/10 text-[11px] font-mono text-[#6EE7B7]">
                      POST /api/v1/pdfs/generate
                    </div>
                  </div>

                  {/* Rendered PDF Preview Pane */}
                  <div className="bg-white border border-[#DCE7E7] rounded-xl p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EAF1F1]">
                        <span className="font-mono text-[11px] text-[#59777C] truncate">
                          {sample.fileName}
                        </span>
                        <span className="text-[11px] text-[#59777C] whitespace-nowrap">
                          {sample.format}
                        </span>
                      </div>

                      <p className="font-display text-sm font-semibold text-[#0D2B30] mt-3">
                        {sample.docTitle}
                      </p>
                      <p className="text-[11px] text-[#59777C] mt-0.5">{sample.docMeta}</p>

                      <div className="mt-3.5 divide-y divide-[#EAF1F1] text-xs">
                        {sample.rows.map((row) => (
                          <div key={row.label} className="py-1.5 flex items-center justify-between gap-2">
                            <span className="text-[#4B6B70] truncate">{row.label}</span>
                            <span className="font-mono text-[#0D2B30] tabular-nums shrink-0">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#DCE7E7] flex items-center justify-between text-xs font-semibold text-[#0D2B30]">
                      <span>{sample.totalLabel}</span>
                      <span className="font-mono tabular-nums text-[#0F766E]">{sample.totalValue}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Process overview: centered section heading */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="max-w-2xl mx-auto text-center">
          <RevealText>
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#0D2B30] text-balance">
              Un workflow direct, de votre code HTML au document PDF final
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

      {/* Core capabilities */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="max-w-2xl mx-auto text-center mb-8">
          <RevealText>
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#0D2B30] text-balance">
              Une architecture pensée pour vos équipes et vos automatisations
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
                <span>6 modèles professionnels prêts à l’emploi</span>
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
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 gap-5">
            <div className="bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-2 flow-card flow-enter flow-enter-delay-1">
              <div className="flex items-center gap-2.5 text-[#0D2B30] font-display text-sm font-semibold">
                <span className="w-7 h-7 rounded-lg bg-[#E5F4EF] text-[#0D4A52] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <span>Sécurité et maîtrise serveur</span>
              </div>
              <p className="text-xs text-[#4B6B70] leading-relaxed">
                Protection SSRF contre les adresses internes, filtrage des balises dangereuses,
                mots de passe chiffrés et purge automatique des fichiers temporaires expirés.
              </p>
            </div>

            <div className="bg-[#E5F2EE] border border-[#CBE2DC] rounded-2xl p-6 space-y-2 flow-card flow-enter flow-enter-delay-2">
              <div className="flex items-center gap-2.5 text-[#0D2B30] font-display text-sm font-semibold">
                <span className="w-7 h-7 rounded-lg bg-white text-[#0D4A52] flex items-center justify-center shrink-0">
                  <History className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <span>Historique exploitable et traçable</span>
              </div>
              <p className="text-xs text-[#3C6166] leading-relaxed">
                Filtrez vos générations réussies ou échouées, renommez vos fichiers, inspectez les
                données JSON envoyées et relancez une génération en un clic.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7-day Free Trial explanation & Final CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="flow-card-dark flow-enter bg-gradient-to-br from-[#0B3137] via-[#0E4A50] to-[#126B5D] text-white rounded-2xl p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-2.5 max-w-2xl">
            <RevealText>
              <p className="text-xs font-semibold text-[#7FE3CB]">Essai gratuit de 7 jours</p>
            </RevealText>
            <RevealText delay={80}>
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-balance">
                Testez FlowPDF librement pendant 7 jours, sans carte bancaire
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
            <button
              type="button"
              onClick={() => navigate(primaryTarget)}
              className="h-9 px-4 rounded-xl bg-white text-[#0B3137] hover:bg-[#E7F5F2] active:scale-[0.98] text-sm font-semibold inline-flex items-center gap-2 transition-all duration-200 whitespace-nowrap"
            >
              <span>Commencer gratuitement</span>
              <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/tarifs')}
              className="h-9 px-4 text-sm font-medium text-white border border-white/25 rounded-xl hover:bg-white/12 active:scale-[0.98] transition-all duration-200 whitespace-nowrap"
            >
              Voir les tarifs
            </button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
