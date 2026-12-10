import { AppLink } from '../components/AppLink.tsx';
import { PublicLayout } from '../components/PublicLayout.tsx';

export function TermsPage() {
  return (
    <PublicLayout>
      <section className="bg-white border-b border-[#DCE7E7]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-xs font-semibold text-[#0F766E]">Cadre contractuel</p>
          <h1 className="font-display text-3xl font-bold tracking-[-0.025em] text-[#0D2B30] mt-2">
            Conditions d’utilisation de FlowPDF API
          </h1>
          <p className="text-sm text-[#4B6B70] mt-2 leading-relaxed">
            Règles d’accès et d’utilisation de l’interface web et de l’API REST FlowPDF API (
            <span className="font-mono">https://flowpdf-api.com</span>). Dernière mise à jour : 10
            décembre 2026.
          </p>
        </div>
      </section>

      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="bg-white border border-[#DCE7E7] rounded-2xl p-6 space-y-5 text-sm text-[#39595E] leading-relaxed">
          <section className="space-y-1.5">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              1. Objet et acceptation
            </h2>
            <p>
              Les présentes conditions d’utilisation régissent l’accès à la plateforme SaaS{' '}
              <strong>FlowPDF API</strong>, permettant la conception de modèles HTML/CSS et la
              génération automatisée de documents PDF via interface web ou API REST. En créant un
              compte ou en appelant l’API, vous acceptez sans réserve ces conditions.
            </p>
          </section>

          <section className="space-y-1.5 pt-4 border-t border-[#EAF1F1]">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              2. Compte utilisateur, connexion Google et clés API
            </h2>
            <p>
              L’accès aux fonctionnalités privées nécessite un compte authentifié (par adresse
              e-mail et mot de passe ou via Google OAuth 2.0). Vous êtes responsable de la
              confidentialité de vos identifiants et de vos clés d’API REST (
              <span className="font-mono">fpdf_live_...</span>), que vous pouvez révoquer ou
              régénérer à tout moment depuis vos paramètres.
            </p>
          </section>

          <section className="space-y-1.5 pt-4 border-t border-[#EAF1F1]">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              3. Usage autorisé et interdictions
            </h2>
            <p>
              Vous vous engagez à utiliser FlowPDF API uniquement à des fins licites. Il est
              strictement interdit de soumettre des contenus illicites, de tenter de contourner les
              protections anti-SSRF ou d’isolation HTML, de solliciter des adresses réseau internes
              ou privées, ou de perturber volontairement la disponibilité du service.
            </p>
          </section>

          <section className="space-y-1.5 pt-4 border-t border-[#EAF1F1]">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              4. Essai gratuit, quotas et formules
            </h2>
            <p>
              Chaque nouvel utilisateur bénéficie d’un essai gratuit de 7 jours sans carte bancaire
              avec un quota mensuel défini. Au-delà de la période d’essai ou du quota alloué, la
              poursuite du service est soumise au choix d’une offre adaptée décrite sur la page{' '}
              <AppLink href="/tarifs" className="text-[#0F766E] font-medium hover:underline">
                Tarifs
              </AppLink>
              .
            </p>
          </section>

          <section className="space-y-1.5 pt-4 border-t border-[#EAF1F1]">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              5. Propriété des documents et purge automatique
            </h2>
            <p>
              Vous conservez l’entière propriété des modèles HTML/CSS, données JSON et documents PDF
              que vous générez. Pour garantir la sécurité et la confidentialité du stockage, les
              fichiers PDF et archives ZIP temporaires sont automatiquement supprimés après 24 heures,
              conformément à notre{' '}
              <AppLink href="/confidentialite" className="text-[#0F766E] font-medium hover:underline">
                Politique de confidentialité
              </AppLink>
              .
            </p>
          </section>

          <section className="space-y-1.5 pt-4 border-t border-[#EAF1F1]">
            <h2 className="font-display text-base font-bold text-[#0D2B30]">
              6. Responsabilité, évolution et contact
            </h2>
            <p>
              FlowPDF API met en œuvre les moyens techniques raisonnables pour assurer la continuité
              et la sécurité du moteur de rendu PDF, sans garantie d’absence totale d’interruption
              en cas de maintenance ou de force majeure. Pour toute question, contactez{' '}
              <a
                href="mailto:contact@flowpdf-api.com"
                className="font-mono text-[#0F766E] hover:underline"
              >
                contact@flowpdf-api.com
              </a>{' '}
              ou consultez nos{' '}
              <AppLink
                href="/mentions-legales"
                className="text-[#0F766E] font-medium hover:underline"
              >
                mentions légales
              </AppLink>
              .
            </p>
          </section>
        </div>
      </article>
    </PublicLayout>
  );
}
