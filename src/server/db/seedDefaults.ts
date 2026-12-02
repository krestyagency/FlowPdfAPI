import type { TemplateMargins } from './schema.ts';

export interface SeedTemplate {
  name: string;
  description: string;
  category: string;
  htmlContent: string;
  cssContent: string;
  headerHtml: string;
  footerHtml: string;
  sampleJson: Record<string, unknown>;
  pageFormat: 'A4' | 'Letter' | 'Legal';
  orientation: 'portrait' | 'landscape';
  margins: TemplateMargins;
}

export const STARTER_TEMPLATES: SeedTemplate[] = [
  {
    name: 'Facture commerciale B2B',
    description: 'Facture professionnelle avec tableau des lignes, TVA, coordonnées bancaires et pied de page paginé.',
    category: 'Facturation',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '20mm', right: '15mm', bottom: '20mm', left: '15mm' },
    headerHtml:
      '<div style="width:100%;font-size:9px;color:#64748b;display:flex;justify-content:space-between;padding:0 15mm;"><span>{{company.name}}</span><span>Facture {{invoice.number}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:9px;color:#64748b;display:flex;justify-content:space-between;padding:0 15mm;"><span>SIRET {{company.siret}} — {{company.email}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `body { font-family: 'DM Sans', Arial, sans-serif; color: #0f172a; margin: 0; font-size: 12px; line-height: 1.5; }
.header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; }
.title { font-size: 24px; font-weight: 700; color: #0f172a; margin: 0; }
.meta { text-align: right; font-size: 11px; color: #475569; }
.parties { display: flex; justify-content: space-between; gap: 24px; margin-bottom: 28px; }
.party-box { width: 48%; background: #f8fafc; border: 1px solid #e2e8f0; padding: 14px; border-radius: 6px; }
.party-label { font-size: 10px; font-weight: 700; color: #2563eb; margin-bottom: 6px; }
table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
th { text-align: left; font-size: 11px; color: #475569; border-bottom: 1px solid #cbd5e1; padding: 10px 8px; }
td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; }
.num { text-align: right; font-variant-numeric: tabular-nums; }
.totals { margin-left: auto; width: 260px; }
.total-row { display: flex; justify-content: space-between; padding: 6px 0; }
.total-grand { border-top: 2px solid #0f172a; font-weight: 700; font-size: 15px; padding-top: 10px; margin-top: 6px; }
.note { margin-top: 28px; padding: 12px; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 11px; color: #475569; }`,
    htmlContent: `<div class="header">
  <div>
    <h1 class="title">FACTURE {{invoice.number}}</h1>
    <p style="margin:4px 0 0;color:#475569;">Émise le {{invoice.issueDate}}</p>
  </div>
  <div class="meta">
    <strong>{{company.name}}</strong><br/>
    {{company.address}}<br/>
    {{company.email}}
  </div>
</div>

<div class="parties">
  <div class="party-box">
    <div class="party-label">Émetteur</div>
    <strong>{{company.name}}</strong><br/>
    {{company.address}}<br/>
    SIRET : {{company.siret}}
  </div>
  <div class="party-box">
    <div class="party-label">Client</div>
    <strong>{{client.name}}</strong><br/>
    {{client.address}}<br/>
    {{client.email}}
  </div>
</div>

<table>
  <thead>
    <tr>
      <th>Désignation</th>
      <th class="num">Qté</th>
      <th class="num">Prix unitaire</th>
      <th class="num">Total HT</th>
    </tr>
  </thead>
  <tbody>
    {{#each items}}
    <tr>
      <td>{{this.label}}</td>
      <td class="num">{{this.qty}}</td>
      <td class="num">{{this.unitPrice}} €</td>
      <td class="num">{{this.total}} €</td>
    </tr>
    {{/each}}
  </tbody>
</table>

<div class="totals">
  <div class="total-row"><span>Sous-total HT</span><span>{{totals.subtotal}} €</span></div>
  <div class="total-row"><span>TVA ({{totals.taxRate}} %)</span><span>{{totals.taxAmount}} €</span></div>
  <div class="total-row total-grand"><span>Total TTC</span><span>{{totals.grandTotal}} €</span></div>
</div>

<div class="note">
  <strong>Conditions de règlement :</strong> Paiement sous 30 jours par virement bancaire (IBAN : {{company.iban}}). Échéance : {{invoice.dueDate}}.
</div>`,
    sampleJson: {
      company: {
        name: 'Atelier Lumière SAS',
        address: '14 Rue de Turbigo, 75002 Paris',
        email: 'facturation@atelier-lumiere.fr',
        siret: '842 910 332 00018',
        iban: 'FR76 3000 6000 0112 3456 7890 189',
      },
      client: {
        name: 'Studio Horizon SARL',
        address: '88 Avenue Jean Jaurès, 69007 Lyon',
        email: 'comptabilite@studio-horizon.fr',
      },
      invoice: {
        number: 'FAC-2026-0418',
        issueDate: '02 décembre 2026',
        dueDate: '01 janvier 2027',
      },
      items: [
        { label: 'Licence annuelle Plateforme Cloud', qty: 1, unitPrice: '1 200,00', total: '1 200,00' },
        { label: 'Intégration API sur mesure (jours)', qty: 3, unitPrice: '650,00', total: '1 950,00' },
        { label: 'Formation équipe technique', qty: 1, unitPrice: '450,00', total: '450,00' },
      ],
      totals: {
        subtotal: '3 600,00',
        taxRate: '20',
        taxAmount: '720,00',
        grandTotal: '4 320,00',
      },
    },
  },
  {
    name: 'Rapport de synthèse mensuel',
    description: 'Compte-rendu structuré avec indicateurs clés, observations et recommandations opérationnelles.',
    category: 'Rapports',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '18mm', right: '16mm', bottom: '18mm', left: '16mm' },
    headerHtml:
      '<div style="width:100%;font-size:9px;color:#64748b;display:flex;justify-content:space-between;padding:0 16mm;"><span>{{report.organization}}</span><span>{{report.period}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:9px;color:#64748b;display:flex;justify-content:space-between;padding:0 16mm;"><span>Document confidentiel</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `body { font-family: 'DM Sans', Arial, sans-serif; color: #0f172a; font-size: 12px; line-height: 1.6; }
.cover-bar { border-bottom: 2px solid #2563eb; padding-bottom: 14px; margin-bottom: 22px; }
h1 { font-size: 22px; margin: 0 0 6px; }
.subtitle { color: #475569; margin: 0; }
.kpi-grid { display: flex; gap: 14px; margin: 20px 0; }
.kpi { flex: 1; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; background: #f8fafc; }
.kpi-label { font-size: 10px; color: #64748b; }
.kpi-value { font-size: 20px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
h2 { font-size: 15px; margin: 22px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
ul { padding-left: 18px; }
li { margin-bottom: 6px; }`,
    htmlContent: `<div class="cover-bar">
  <h1>{{report.title}}</h1>
  <p class="subtitle">{{report.organization}} — Période : {{report.period}} — Auteur : {{report.author}}</p>
</div>

<div class="kpi-grid">
  {{#each kpis}}
  <div class="kpi">
    <div class="kpi-label">{{this.label}}</div>
    <div class="kpi-value">{{this.value}}</div>
  </div>
  {{/each}}
</div>

<h2>Résumé exécutif</h2>
<p>{{report.summary}}</p>

<h2>Points clés observés</h2>
<ul>
  {{#each highlights}}
  <li><strong>{{this.title}} :</strong> {{this.detail}}</li>
  {{/each}}
</ul>`,
    sampleJson: {
      report: {
        title: 'Rapport de performance opérationnelle',
        organization: 'FlowPDF Cloud',
        period: 'Novembre 2026',
        author: 'Camille Laurent',
        summary:
          'La disponibilité globale des services a atteint 99,97 % sur la période avec une baisse de 18 % du temps moyen de génération PDF.',
      },
      kpis: [
        { label: 'Documents générés', value: '48 920' },
        { label: 'Temps médian', value: '310 ms' },
        { label: 'Taux de succès', value: '99,94 %' },
      ],
      highlights: [
        { title: 'Optimisation moteur', detail: 'Mise en cache des polices système et réduction de la mémoire.' },
        { title: 'Sécurité réseau', detail: 'Filtrage strict des ressources externes sur toutes les requêtes.' },
        { title: 'Adoption API', detail: '32 nouveaux clients B2B connectés via clé API dédiée.' },
      ],
    },
  },
  {
    name: 'Attestation de réussite',
    description: 'Certificat nominatif au format paysage pour formations, événements ou conformité.',
    category: 'Certificats',
    pageFormat: 'A4',
    orientation: 'landscape',
    margins: { top: '15mm', right: '15mm', bottom: '15mm', left: '15mm' },
    headerHtml: '',
    footerHtml: '',
    cssContent: `body { font-family: 'DM Sans', Arial, sans-serif; color: #0f172a; margin: 0; }
.frame { border: 2px solid #0f172a; padding: 38px; text-align: center; min-height: 150mm; display: flex; flex-direction: column; justify-content: center; }
.org { font-size: 13px; font-weight: 700; color: #2563eb; letter-spacing: 0.06em; margin-bottom: 12px; }
h1 { font-size: 32px; margin: 0 0 18px; }
.recipient { font-size: 26px; font-weight: 700; margin: 16px 0; color: #0f172a; }
.desc { font-size: 14px; color: #475569; max-width: 560px; margin: 0 auto 30px; line-height: 1.6; }
.sig-row { display: flex; justify-content: space-around; margin-top: 28px; font-size: 12px; color: #475569; }`,
    htmlContent: `<div class="frame">
  <div class="org">{{issuer.name}}</div>
  <h1>Attestation de formation</h1>
  <p style="margin:0;color:#475569;">Nous certifions par la présente que</p>
  <div class="recipient">{{participant.fullName}}</div>
  <p class="desc">
    a suivi avec succès le programme « <strong>{{course.title}}</strong> » d'une durée de {{course.hours}} heures, achevé le {{course.completedAt}}.
  </p>
  <div class="sig-row">
    <div>Délivré à {{issuer.city}}, le {{course.completedAt}}</div>
    <div><strong>{{issuer.signatory}}</strong><br/>{{issuer.role}}</div>
  </div>
</div>`,
    sampleJson: {
      issuer: {
        name: 'Institut Numérique Européen',
        city: 'Paris',
        signatory: 'Marc Delacroix',
        role: 'Directeur pédagogique',
      },
      participant: {
        fullName: 'Sophie Marchand',
      },
      course: {
        title: 'Architecture Cloud & Automatisation Documentaire',
        hours: '21',
        completedAt: '02 décembre 2026',
      },
    },
  },
];
