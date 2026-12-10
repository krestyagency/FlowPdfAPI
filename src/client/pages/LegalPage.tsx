import { AppLink } from '../components/AppLink.tsx';
import { PublicLayout } from '../components/PublicLayout.tsx';

export function LegalPage() {
  return (
    <PublicLayout>
      <section className="bg-white border-b border-[#DCE7E7]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-xs font-semibold text-[#0F766E]">Informations légales</p>
          <h1 className="font-display text-3xl font-bold tracking-[-0.025em] text-[#0D2B30] mt-2">
            Mentions légales de FlowPDF API
          </h1>
          <p className="text-sm text-[#4B6B70] mt-2 leading-relaxed">
            Informations réglementaires relatives à l’édition et à l’exploitation de la plateforme
            SaaS FlowPDF API (<span className="font-mono">https://flowpdf-api.com</span>).
          </p>
        </div>
      </section>

      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-5 text-sm text-[#39595E] leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">1. Éditeur du service</h2>
            <p>
              Le site et l’API REST <strong>FlowPDF API</strong> sont édités et exploités pour
              l’automatisation et la génération de documents PDF professionnels à partir de modèles
              HTML/CSS et de données JSON.
            </p>
            <p className="text-xs text-[#59777C]">
              Contact éditeur &amp; support technique :{' '}
              <a href="mailto:contact@flowpdf-api.com" className="font-mono text-[#0F766E] hover:underline">
                contact@flowpdf-api.com
              </a>
            </p>
          </section>

          <section className="space-y-1.5 pt-4 border-t border-[#EAF1F1]">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">2. Hébergement</h2>
            <p>
              L’infrastructure applicative, le moteur de rendu Chromium et la base de données
              PostgreSQL sont hébergés sur serveur privé virtuel sécurisé en environnement
              conteneurisé HTTPS.
            </p>
          </section>

          <section className="space-y-1.5 pt-4 border-t border-[#EAF1F1]">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              3. Propriété intellectuelle
            </h2>
            <p>
              L’interface, le code source, les modèles fournis et la marque FlowPDF API sont
              protégés par le droit de la propriété intellectuelle. Les documents PDF générés par
              les utilisateurs à partir de leurs propres données restent leur propriété exclusive.
            </p>
          </section>

          <section className="space-y-1.5 pt-4 border-t border-[#EAF1F1]">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              4. Données personnelles &amp; sécurité
            </h2>
            <p>
              Pour toute question relative au traitement des données personnelles, consultez notre{' '}
              <AppLink href="/confidentialite" className="text-[#0F766E] font-medium hover:underline">
                Politique de confidentialité
              </AppLink>{' '}
              ou découvrez nos{' '}
              <AppLink href="/offres" className="text-[#0F766E] font-medium hover:underline">
                garanties techniques et offres
              </AppLink>
              .
            </p>
          </section>
        </div>
      </article>
    </PublicLayout>
  );
}
