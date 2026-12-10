import { ArrowRight, Award, BarChart3, Briefcase, FileSpreadsheet, Workflow } from 'lucide-react';
import { AppLink } from '../components/AppLink.tsx';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { RevealText } from '../components/ui/RevealText.tsx';
import { useAuth } from '../context/AuthContext.tsx';

const USE_CASES = [
  {
    icon: FileSpreadsheet,
    badge: 'Facturation & Devis B2B',
    title: 'Factures conformes, devis chiffrés et reçus automatisés',
    description:
      'Générez automatiquement vos factures PDF dès la validation d’un paiement Stripe ou d’une commande CRM, avec tableaux de TVA dynamiques, QR code de vérification et mentions légales.',
    highlights: [
      'Calcul et affichage propre des lignes, remises et TVA',
      'Filigrane dynamique « PAYÉ » ou « DUPLICATA » selon le statut',
      'Envoi direct en pièce jointe via n8n, Make ou votre backend',
    ],
  },
  {
    icon: BarChart3,
    badge: 'Rapports & Exports BI',
    title: 'Rapports mensuels multi-pages et synthèses exécutives',
    description:
      'Transformez vos tableaux de bord HTML/CSS et KPI en rapports A4 ou paysage prêts à présenter, avec en-têtes répétés, sauts de page maîtrisés et numérotation automatique.',
    highlights: [
      'Répétition automatique des en-têtes de tableaux sur chaque page',
      'Contrôle précis des marges et coupures avec .avoid-break',
      'Rendu Chromium fidèle aux mises en page Flexbox et CSS Grid',
    ],
  },
  {
    icon: Award,
    badge: 'Formation & Conformité',
    title: 'Attestations, certificats et documents réglementaires',
    description:
      'Émettez en un clic ou par lot de 100 documents vos certificats de réussite, attestations employeur ou contrats personnalisés avec code-barres Code 128 ou QR code unique.',
    highlights: [
      'Génération en lot depuis CSV/JSON avec archive ZIP téléchargeable',
      'Codes QR et codes-barres vectoriels générés localement',
      'Traçabilité complète et conservation temporaire sécurisée',
    ],
  },
  {
    icon: Briefcase,
    badge: 'Ressources Humaines & Portails',
    title: 'CV standardisés, fiches de poste et dossiers candidats',
    description:
      'Appuyez-vous sur nos 5 modèles de CV prêts à l’emploi (exécutif, développeur, consultant, minimaliste, créatif) pour exporter vos profils candidats au format PDF en une requête.',
    highlights: [
      'Boucles imbriquées {{#each}} pour expériences et compétences',
      'Design épuré prêt pour l’impression A4 sans débordement',
      'Personnalisation complète du CSS depuis l’éditeur web',
    ],
  },
  {
    icon: Workflow,
    badge: 'Automatisation n8n & Make',
    title: 'Workflows no-code et webhooks asynchrones HMAC-SHA256',
    description:
      'Connectez Airtable, Notion, HubSpot, Google Sheets ou PostgreSQL à FlowPDF API. Récupérez le binaire PDF directement ou déclenchez un lot asynchrone avec signature HMAC.',
    highlights: [
      'Sortie binaire application/pdf prête pour les nœuds e-mail/Drive',
      'Protection SSRF intégrée sur les URL et callbacks webhook',
      'Bibliothèque de 20 modèles prêts à importer en 1 clic',
    ],
  },
];

export function UseCasesPage() {
  const { user } = useAuth();
  const primaryTarget = user ? '/dashboard/templates' : '/register#register-form';

  return (
    <PublicLayout>
      <section className="bg-white border-b border-[#DCE7E7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 text-center">
          <RevealText immediate delay={0}>
            <p className="text-xs font-semibold text-[#0F766E]">Cas d’usage métiers &amp; techniques</p>
          </RevealText>
          <RevealText immediate delay={80}>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#0D2B30] mt-2 max-w-3xl mx-auto text-balance">
              Automatisez tous vos documents PDF métiers avec une seule API
            </h1>
          </RevealText>
          <RevealText immediate delay={160}>
            <p className="text-sm sm:text-base text-[#4B6B70] mt-3 max-w-2xl mx-auto leading-relaxed">
              De la facturation SaaS aux lots d’attestations et CV professionnels, FlowPDF API
              remplace les scripts fragiles par un pipeline HTML/CSS fiable.
            </p>
          </RevealText>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {USE_CASES.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-4 flex flex-col justify-between flow-card"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#0F766E] bg-[#E2F5EE] px-2.5 py-1 rounded-lg">
                      {item.badge}
                    </span>
                    <span className="w-8 h-8 rounded-xl bg-[#F1F6F6] text-[#0D4A52] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#0D2B30]">{item.title}</h2>
                  <p className="text-xs text-[#4B6B70] leading-relaxed">{item.description}</p>
                </div>

                <ul className="pt-3 border-t border-[#EAF1F1] space-y-1.5 text-xs text-[#274B51]">
                  {item.highlights.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <span className="text-[#0F766E] font-bold">·</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        <div className="bg-[#0B3137] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
              Explorez nos 20 modèles prêts à l’emploi
            </h2>
            <p className="text-xs sm:text-sm text-[#BEE2DF] leading-relaxed">
              Facturation, Commercial &amp; Contrats, Rapports &amp; Certificats et CV : testez tous
              nos gabarits gratuitement pendant 7 jours.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <AppLink
              href="/documentation"
              className="h-9 px-4 rounded-xl border border-white/25 text-white hover:bg-white/10 text-sm font-medium inline-flex items-center transition-colors whitespace-nowrap"
            >
              Documentation API
            </AppLink>
            <AppLink
              href={primaryTarget}
              className="h-9 px-4 rounded-xl bg-white text-[#0B3137] hover:bg-[#E7F5F2] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <span>{user ? 'Ouvrir les modèles' : 'Essayer gratuitement'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            </AppLink>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
