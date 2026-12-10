import { AppLink } from '../components/AppLink.tsx';
import { PublicLayout } from '../components/PublicLayout.tsx';

export function PrivacyPage() {
  return (
    <PublicLayout>
      <section className="bg-white border-b border-[#DCE7E7]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-xs font-semibold text-[#0F766E]">Protection des données (RGPD)</p>
          <h1 className="font-display text-3xl font-bold tracking-[-0.025em] text-[#0D2B30] mt-2">
            Politique de confidentialité de FlowPDF API
          </h1>
          <p className="text-sm text-[#4B6B70] mt-2 leading-relaxed">
            Transparence sur le traitement de vos comptes, modèles HTML, clés API et fichiers PDF
            générés sur FlowPDF API.
          </p>
        </div>
      </section>

      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-5 text-sm text-[#39595E] leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              1. Données collectées
            </h2>
            <p>
              Lors de la création de votre compte, nous collectons uniquement les données
              nécessaires au fonctionnement du service : nom complet, adresse e-mail, nom
              d’entreprise optionnel, modèles HTML/CSS enregistrés et métadonnées de génération.
            </p>
          </section>

          <section className="space-y-1.5 pt-4 border-t border-[#EAF1F1]">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              2. Conservation temporaire et purge automatique (24 h)
            </h2>
            <p>
              Les fichiers PDF et archives ZIP générés sont stockés temporairement afin de permettre
              leur téléchargement depuis l’historique, les liens de partage ou les webhooks. Une
              tâche automatique purge définitivement les fichiers expirés au bout de 24 heures.
            </p>
          </section>

          <section className="space-y-1.5 pt-4 border-t border-[#EAF1F1]">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              3. Sécurité des accès et clés API
            </h2>
            <p>
              Vos clés API REST ne sont jamais stockées en clair : seul leur condensat cryptographique
              SHA-256 est conservé en base PostgreSQL. Les flux HTML et URLs sources sont isolés et
              protégés contre les attaques XSS et SSRF.
            </p>
          </section>

          <section className="space-y-1.5 pt-4 border-t border-[#EAF1F1]">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              4. Vos droits et contact
            </h2>
            <p>
              Conformément au RGPD, vous pouvez demander l’accès, la rectification ou la suppression
              de votre compte et de vos données en écrivant à{' '}
              <a href="mailto:contact@flowpdf-api.com" className="font-mono text-[#0F766E] hover:underline">
                contact@flowpdf-api.com
              </a>
              . Consultez également nos{' '}
              <AppLink href="/mentions-legales" className="text-[#0F766E] font-medium hover:underline">
                mentions légales
              </AppLink>{' '}
              et notre{' '}
              <AppLink href="/documentation" className="text-[#0F766E] font-medium hover:underline">
                documentation API
              </AppLink>
              .
            </p>
          </section>
        </div>
      </article>
    </PublicLayout>
  );
}
