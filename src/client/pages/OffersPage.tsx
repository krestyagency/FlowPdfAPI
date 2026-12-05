import { ArrowRight, Check, Clock } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { Button } from '../components/ui/Primitives.tsx';
import { RevealText } from '../components/ui/RevealText.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useRouter } from '../lib/router.tsx';

const AVAILABLE_CAPABILITIES = [
  {
    title: 'Génération PDF depuis HTML brut, CSS ou URL publique',
    description:
      'Transformez n’importe quel document HTML5/CSS ou une URL publique autorisée (protection SSRF incluse) en PDF.',
  },
  {
    title: 'Moteur rapide Puppeteer / Chromium',
    description:
      'Rendu fidèle des mises en page modernes, tableaux, polices et CSS d’impression dans un conteneur isolé.',
  },
  {
    title: 'Aperçu avant rendu, lecteur intégré et téléchargement',
    description:
      'Prévisualisez le HTML sécurisé en direct avant génération, ouvrez le PDF dans l’application, renommez-le ou partagez un lien temporaire.',
  },
  {
    title: 'Historique détaillé des documents',
    description:
      'Recherchez, filtrez par statut ou disponibilité, consultez les métadonnées JSON et rejouez une génération existante.',
  },
  {
    title: 'Modèles HTML réutilisables',
    description:
      'Centralisez vos modèles avec variables {{variable}}, conditions {{#if}} et boucles {{#each}}, plus 6 modèles professionnels prêts à l’emploi.',
  },
  {
    title: 'Formats PDF professionnels',
    description:
      'Prise en charge des formats A4, Letter et Legal, orientation portrait ou paysage, en-têtes, pieds de page et marges configurables.',
  },
  {
    title: 'API REST v1 et intégration n8n',
    description:
      'Endpoint POST /api/v1/pdfs/generate avec sortie JSON + URL ou binaire application/pdf, documenté pour cURL et n8n.',
  },
  {
    title: 'Sécurité et gestion des utilisateurs',
    description:
      'Clés API hachées, sessions JWT, rôles admin/utilisateur, protection SSRF/XSS, journaux d’audit et purge automatique des fichiers expirés.',
  },
];

const UPCOMING_CAPABILITIES = [
  {
    title: 'Conversion depuis Markdown',
    description:
      'Générez un PDF directement à partir d’un texte Markdown mis en forme automatiquement.',
  },
  {
    title: 'En-têtes et numérotation avancée sur HTML brut',
    description:
      'Options dédiées de pagination automatique et pieds de page paramétrables directement sur les requêtes HTML brutes.',
  },
  {
    title: 'Webhooks et notifications asynchrones',
    description:
      'Recevez un événement signé HMAC sur votre serveur ou workflow lors de la fin ou de l’échec d’une génération.',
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

export function OffersPage() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const primaryTarget = user ? '/dashboard#overview' : '/register#register-form';

  return (
    <PublicLayout>
      <section className="bg-white border-b border-[#DCE7E7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 text-center">
          <RevealText immediate delay={0}>
            <p className="text-xs font-semibold text-[#0F766E]">Offres &amp; fonctionnalités</p>
          </RevealText>
          <RevealText immediate delay={80}>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#0D2B30] mt-2 max-w-3xl mx-auto text-balance">
              Des capacités concrètes disponibles dès aujourd’hui, une feuille de route transparente
            </h1>
          </RevealText>
          <RevealText immediate delay={160}>
            <p className="text-sm sm:text-base text-[#4B6B70] mt-3 max-w-2xl mx-auto leading-relaxed">
              FlowPDF API distingue clairement les fonctionnalités actives dès votre inscription des
              évolutions en cours de préparation.
            </p>
          </RevealText>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        {/* Available capabilities */}
        <div id="capacites" className="scroll-mt-24 space-y-6">
          <div className="max-w-2xl mx-auto text-center space-y-1.5">
            <RevealText>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0D2B30]">
                01. Fonctionnalités disponibles maintenant
              </h2>
            </RevealText>
            <RevealText delay={90}>
              <p className="text-xs sm:text-sm text-[#59777C]">
                Incluses pendant l’essai gratuit de 7 jours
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
                    <span className="text-[11px] font-medium text-[#0F766E]">
                      · Disponible
                    </span>
                  </div>
                  <p className="text-xs text-[#4B6B70] mt-1.5 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming capabilities */}
        <div id="feuille-de-route" className="scroll-mt-24 space-y-6">
          <div className="max-w-2xl mx-auto text-center space-y-1.5">
            <RevealText>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0D2B30]">
                02. Évolutions prévues
              </h2>
            </RevealText>
            <RevealText delay={90}>
              <p className="text-xs sm:text-sm text-[#59777C]">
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
                  <h3 className="font-display text-sm font-semibold text-[#0D2B30]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#4B6B70] mt-1 leading-relaxed">{item.description}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#59777C] whitespace-nowrap shrink-0">
                  <Clock className="w-3.5 h-3.5 text-[#7BA5AA]" strokeWidth={1.75} />
                  <span>Bientôt disponible</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="flow-card-dark flow-enter bg-[#0B3137] text-white rounded-2xl p-6 sm:p-8 text-center space-y-5">
          <div className="max-w-2xl mx-auto">
            <RevealText>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
                Prêt à essayer FlowPDF API sur vos propres documents ?
              </h2>
            </RevealText>
            <RevealText delay={90}>
              <p className="text-xs sm:text-sm text-[#B6D8DB] mt-1.5 leading-relaxed">
                Créez votre compte pour activer immédiatement 7 jours d’essai gratuit sans carte
                bancaire.
              </p>
            </RevealText>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/tarifs#plans')}
              className="h-9 px-4 rounded-xl border border-white/25 text-white hover:bg-white/10 active:scale-[0.98] text-sm font-medium transition-all duration-200 whitespace-nowrap"
            >
              Voir les tarifs
            </button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => navigate(primaryTarget)}
              className="bg-white text-[#0B3137] border-white hover:bg-[#E7F5F2]"
            >
              <span>Commencer gratuitement</span>
              <ArrowRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            </Button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
