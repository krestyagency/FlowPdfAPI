import type { TemplateMargins } from './schema.ts';

export interface SeedTemplate {
  slug: string;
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
    slug: 'facture-b2b-pro',
    name: 'Facture commerciale B2B',
    description:
      'Facture complète prête à facturer : en-tête éditorial, cartes Émetteur/Client, tableau TVA multi-lignes, badge Total TTC, IBAN et mentions légales.',
    category: 'Facturation',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '14mm', bottom: '18mm', left: '14mm' },
    headerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:0 14mm;"><span>{{company.name}}</span><span>Facture {{invoice.number}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:4px 14mm 0;border-top:1px solid #DCE7E7;"><span>{{company.name}} · SIRET {{company.siret}} · TVA {{company.vatNumber}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0D2B30; margin: 0; font-size: 11px; line-height: 1.5; background: #ffffff; }
.header-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; padding-bottom: 14px; border-bottom: 3px solid #0F766E; margin-bottom: 18px; }
.brand-name { font-size: 20px; font-weight: 800; letter-spacing: -0.02em; color: #0F766E; text-transform: uppercase; margin: 0 0 4px; }
.brand-sub { font-size: 10px; color: #4B6B70; margin: 0; line-height: 1.5; }
.doc-right { text-align: right; }
.doc-title { font-size: 22px; font-weight: 800; letter-spacing: 0.04em; color: #0D2B30; text-transform: uppercase; margin: 0; line-height: 1.1; }
.doc-num { font-size: 12px; font-weight: 700; color: #0D2B30; margin-top: 4px; font-variant-numeric: tabular-nums; }
.doc-dates { font-size: 10px; color: #527075; margin-top: 3px; line-height: 1.45; }
.doc-status { display: inline-block; margin-top: 6px; padding: 3px 9px; border-radius: 4px; background: #E5F5EF; border: 1px solid #B7E4D5; color: #0F766E; font-size: 9.5px; font-weight: 700; }
.parties { display: flex; gap: 16px; margin-bottom: 16px; }
.party-card { flex: 1; background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 12px 14px; }
.party-title { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #0F766E; margin-bottom: 5px; }
.party-name { font-size: 12.5px; font-weight: 700; color: #0D2B30; margin-bottom: 3px; }
.party-lines { font-size: 10.5px; color: #4B6B70; line-height: 1.5; }
.meta-strip { display: flex; gap: 10px; margin-bottom: 16px; }
.meta-item { flex: 1; background: #ffffff; border: 1px solid #DCE7E7; border-radius: 6px; padding: 8px 11px; }
.meta-label { font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.06em; color: #59777C; font-weight: 700; }
.meta-value { font-size: 11px; font-weight: 700; color: #0D2B30; margin-top: 2px; font-variant-numeric: tabular-nums; }
table.items { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
table.items thead th { background: #0F766E; color: #ffffff; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 700; padding: 9px 11px; text-align: left; }
table.items thead th:first-child { border-top-left-radius: 5px; }
table.items thead th:last-child { border-top-right-radius: 5px; }
table.items tbody td { padding: 10px 11px; border-bottom: 1px solid #E5EFEF; vertical-align: top; }
table.items tbody tr:nth-child(even) { background: #FAFDFD; }
.item-title { font-weight: 600; color: #0D2B30; }
.item-desc { font-size: 10px; color: #59777C; margin-top: 2px; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.bottom-grid { display: flex; gap: 20px; align-items: flex-start; break-inside: avoid; }
.bank-box { flex: 1; background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 12px 14px; font-size: 10.5px; }
.bank-title { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #0F766E; margin-bottom: 6px; }
.bank-row { display: flex; justify-content: space-between; padding: 2.5px 0; color: #4B6B70; }
.bank-row strong { color: #0D2B30; font-family: monospace; font-size: 10px; }
.totals-box { width: 255px; }
.total-line { display: flex; justify-content: space-between; padding: 6px 4px; font-size: 11px; color: #3F6368; font-variant-numeric: tabular-nums; }
.total-grand { display: flex; justify-content: space-between; align-items: center; margin-top: 6px; padding: 11px 14px; background: #0F766E; color: #ffffff; border-radius: 6px; font-size: 13.5px; font-weight: 800; font-variant-numeric: tabular-nums; }
.legal { margin-top: 20px; padding-top: 10px; border-top: 1px solid #DCE7E7; font-size: 9.5px; color: #59777C; line-height: 1.5; }`,
    htmlContent: `<div class="header-row">
  <div>
    <div class="brand-name">{{company.name}}</div>
    <p class="brand-sub">{{company.address}}<br/>{{company.email}} · {{company.phone}}</p>
  </div>
  <div class="doc-right">
    <h1 class="doc-title">FACTURE</h1>
    <div class="doc-num">N° {{invoice.number}}</div>
    <div class="doc-dates">Émise le {{invoice.issueDate}}<br/>Échéance : {{invoice.dueDate}}</div>
    {{#if invoice.status}}<span class="doc-status">{{invoice.status}}</span>{{/if}}
  </div>
</div>

<div class="parties">
  <div class="party-card">
    <div class="party-title">Émetteur</div>
    <div class="party-name">{{company.name}}</div>
    <div class="party-lines">
      {{company.address}}<br/>
      SIRET : {{company.siret}} · TVA : {{company.vatNumber}}
    </div>
  </div>
  <div class="party-card">
    <div class="party-title">Facturé à</div>
    <div class="party-name">{{client.name}}</div>
    <div class="party-lines">
      {{client.contact}}<br/>
      {{client.address}}<br/>
      {{client.email}}
    </div>
  </div>
</div>

<div class="meta-strip">
  <div class="meta-item">
    <div class="meta-label">Date d’émission</div>
    <div class="meta-value">{{invoice.issueDate}}</div>
  </div>
  <div class="meta-item">
    <div class="meta-label">Échéance</div>
    <div class="meta-value">{{invoice.dueDate}}</div>
  </div>
  <div class="meta-item">
    <div class="meta-label">Référence commande</div>
    <div class="meta-value">{{invoice.poNumber}}</div>
  </div>
  <div class="meta-item">
    <div class="meta-label">Net à payer</div>
    <div class="meta-value">{{totals.grandTotal}} €</div>
  </div>
</div>

<table class="items">
  <thead>
    <tr>
      <th>Désignation</th>
      <th class="num">Qté</th>
      <th class="num">PU HT</th>
      <th class="num">TVA</th>
      <th class="num">Total HT</th>
    </tr>
  </thead>
  <tbody>
    {{#each items}}
    <tr>
      <td>
        <div class="item-title">{{this.label}}</div>
        {{#if this.details}}<div class="item-desc">{{this.details}}</div>{{/if}}
      </td>
      <td class="num">{{this.qty}}</td>
      <td class="num">{{this.unitPrice}} €</td>
      <td class="num">{{this.vatRate}} %</td>
      <td class="num"><strong>{{this.total}} €</strong></td>
    </tr>
    {{/each}}
  </tbody>
</table>

<div class="bottom-grid">
  <div class="bank-box">
    <div class="bank-title">Coordonnées de règlement</div>
    <div class="bank-row"><span>Mode de paiement</span><strong>{{payment.method}}</strong></div>
    <div class="bank-row"><span>IBAN</span><strong>{{company.iban}}</strong></div>
    <div class="bank-row"><span>BIC</span><strong>{{company.bic}}</strong></div>
    <div class="bank-row"><span>Référence</span><strong>{{invoice.number}}</strong></div>
  </div>

  <div class="totals-box">
    <div class="total-line"><span>Sous-total HT</span><span>{{totals.subtotal}} €</span></div>
    {{#if totals.discount}}<div class="total-line"><span>Remise commerciale</span><span>-{{totals.discount}} €</span></div>{{/if}}
    <div class="total-line"><span>TVA ({{totals.taxRate}} %)</span><span>{{totals.taxAmount}} €</span></div>
    <div class="total-grand"><span>TOTAL À PAYER</span><span>{{totals.grandTotal}} €</span></div>
  </div>
</div>

<div class="legal">
  <strong>Conditions de règlement :</strong> {{payment.terms}} En cas de retard de paiement, une pénalité égale à 3 fois le taux d’intérêt légal ainsi qu’une indemnité forfaitaire de 40 € pour frais de recouvrement sont exigibles de plein droit.
</div>`,
    sampleJson: {
      company: {
        name: 'Atelier Lumière SAS',
        address: '14 Rue de Turbigo, 75002 Paris',
        email: 'facturation@atelier-lumiere.fr',
        phone: '+33 1 84 19 22 40',
        siret: '842 910 332 00018',
        vatNumber: 'FR58 842910332',
        iban: 'FR76 3000 6000 0112 3456 7890 189',
        bic: 'AGRIFRPPXXX',
      },
      client: {
        name: 'Studio Horizon SARL',
        contact: 'À l’attention de Claire Delorme',
        address: '88 Avenue Jean Jaurès, 69007 Lyon',
        email: 'comptabilite@studio-horizon.fr',
      },
      invoice: {
        number: 'FAC-2026-0418',
        status: 'À régler sous 30 jours',
        issueDate: '05/12/2026',
        dueDate: '04/01/2027',
        poNumber: 'BC-2026-891',
      },
      payment: {
        method: 'Virement SEPA',
        terms: 'Paiement à 30 jours fin de mois sans escompte.',
      },
      items: [
        {
          label: 'Licence annuelle Plateforme Cloud',
          details: 'Accès multi-utilisateurs, API REST haute disponibilité et SLA 99,9 %',
          qty: 1,
          unitPrice: '1 400,00',
          vatRate: '20',
          total: '1 400,00',
        },
        {
          label: 'Intégration workflow n8n & automatisation PDF',
          details: 'Configuration des webhooks, modèles dynamiques et tests de charge',
          qty: 3,
          unitPrice: '650,00',
          vatRate: '20',
          total: '1 950,00',
        },
        {
          label: 'Accompagnement & formation équipe produit',
          details: 'Session dédiée de 3 heures + documentation opérationnelle',
          qty: 1,
          unitPrice: '450,00',
          vatRate: '20',
          total: '450,00',
        },
      ],
      totals: {
        subtotal: '3 800,00',
        discount: '200,00',
        taxRate: '20',
        taxAmount: '720,00',
        grandTotal: '4 320,00',
      },
    },
  },
  {
    slug: 'devis-commercial-pro',
    name: 'Devis commercial détaillé',
    description:
      'Devis éditorial prêt à envoyer : cartes Émetteur/Client, objet du projet, tableau chiffré, encart Total à payer, conditions et doubles zones de signature.',
    category: 'Commercial',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '14mm', bottom: '18mm', left: '14mm' },
    headerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:0 14mm;"><span>{{company.name}}</span><span>Devis {{quote.number}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:4px 14mm 0;border-top:1px solid #DCE7E7;"><span>{{company.name}} · Devis {{quote.number}} · Valable jusqu’au {{quote.validUntil}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0D2B30; margin: 0; font-size: 11px; line-height: 1.5; background: #ffffff; }
.header { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; padding-bottom: 14px; border-bottom: 3px solid #0F766E; margin-bottom: 18px; }
.company { font-size: 20px; font-weight: 800; color: #0F766E; text-transform: uppercase; letter-spacing: -0.02em; }
.company-meta { font-size: 10px; color: #4B6B70; margin-top: 4px; line-height: 1.5; }
.quote-meta { text-align: right; }
.quote-label { font-size: 22px; font-weight: 800; color: #0D2B30; text-transform: uppercase; letter-spacing: 0.04em; line-height: 1.1; }
.quote-num { font-size: 12px; font-weight: 700; color: #0D2B30; margin-top: 4px; }
.quote-dates { font-size: 10px; color: #527075; margin-top: 3px; line-height: 1.45; }
.parties { display: flex; gap: 16px; margin-bottom: 16px; }
.party-card { flex: 1; background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 12px 14px; }
.section-kicker { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #0F766E; margin-bottom: 5px; }
.party-name { font-size: 12.5px; font-weight: 700; color: #0D2B30; margin-bottom: 3px; }
.muted { font-size: 10.5px; color: #4B6B70; line-height: 1.5; }
.subject-line { margin-bottom: 14px; font-size: 11.5px; color: #0D2B30; }
.subject-line strong { color: #0F766E; }
table.quote-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
table.quote-table th { background: #0F766E; color: #ffffff; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 700; padding: 9px 11px; text-align: left; }
table.quote-table th:first-child { border-top-left-radius: 5px; }
table.quote-table th:last-child { border-top-right-radius: 5px; }
table.quote-table td { padding: 10px 11px; border-bottom: 1px solid #E5EFEF; vertical-align: top; }
table.quote-table tbody tr:nth-child(even) { background: #FAFDFD; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.split { display: flex; gap: 20px; align-items: flex-start; margin-bottom: 18px; break-inside: avoid; }
.milestones { flex: 1; background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 12px 14px; }
.milestone-item { display: flex; justify-content: space-between; padding: 5px 0; border-bottom: 1px dashed #D3E1E1; font-size: 10.5px; }
.milestone-item:last-child { border-bottom: none; }
.totals { width: 255px; }
.t-row { display: flex; justify-content: space-between; padding: 6px 4px; font-size: 11px; color: #3F6368; font-variant-numeric: tabular-nums; }
.t-total { margin-top: 6px; padding: 11px 14px; background: #0F766E; color: #ffffff; border-radius: 6px; font-weight: 800; font-size: 13.5px; display: flex; justify-content: space-between; font-variant-numeric: tabular-nums; }
.deposit { font-size: 10px; color: #0F766E; font-weight: 600; margin-top: 6px; padding: 0 4px; display: flex; justify-content: space-between; }
.conditions-block { margin-bottom: 18px; }
.conditions-text { font-size: 10.5px; color: #3F6368; line-height: 1.55; margin: 0; }
.signature-box { display: flex; gap: 16px; break-inside: avoid; }
.sig-col { flex: 1; border: 1px dashed #B5CCCC; border-radius: 8px; padding: 12px 14px; min-height: 82px; background: #FFFFFF; }
.sig-label { font-size: 10px; color: #527075; }`,
    htmlContent: `<div class="header">
  <div>
    <div class="company">{{company.name}}</div>
    <div class="company-meta">{{company.tagline}}<br/>{{company.address}}<br/>{{company.email}} · {{company.phone}}</div>
  </div>
  <div class="quote-meta">
    <div class="quote-label">DEVIS</div>
    <div class="quote-num">N° {{quote.number}}</div>
    <div class="quote-dates">Date : {{quote.issueDate}}<br/>Valable jusqu’au : <strong>{{quote.validUntil}}</strong></div>
  </div>
</div>

<div class="parties">
  <div class="party-card">
    <div class="section-kicker">Émetteur</div>
    <div class="party-name">{{company.name}}</div>
    <div class="muted">{{company.address}}<br/>{{company.email}} · SIRET {{company.siret}}</div>
  </div>
  <div class="party-card">
    <div class="section-kicker">Client</div>
    <div class="party-name">{{client.name}}</div>
    <div class="muted">{{client.contact}}<br/>{{client.address}}<br/>{{client.email}}</div>
  </div>
</div>

<div class="subject-line">
  <strong>Objet :</strong> {{quote.subject}}
</div>

<table class="quote-table">
  <thead>
    <tr>
      <th>Description</th>
      <th class="num">Qté</th>
      <th class="num">Prix unitaire</th>
      <th class="num">Total</th>
    </tr>
  </thead>
  <tbody>
    {{#each items}}
    <tr>
      <td>
        <strong>{{this.title}}</strong>
        {{#if this.description}}<div style="font-size:10px;color:#59777C;margin-top:2px;">{{this.description}}</div>{{/if}}
      </td>
      <td class="num">{{this.qty}} {{this.unit}}</td>
      <td class="num">{{this.unitPrice}} €</td>
      <td class="num"><strong>{{this.total}} €</strong></td>
    </tr>
    {{/each}}
  </tbody>
</table>

<div class="split">
  <div class="milestones">
    <div class="section-kicker">Planning prévisionnel</div>
    {{#each milestones}}
    <div class="milestone-item">
      <span><strong>{{this.phase}}</strong> — {{this.deliverable}}</span>
      <span style="color:#4B6B70;">{{this.delay}}</span>
    </div>
    {{/each}}
  </div>

  <div class="totals">
    <div class="t-row"><span>Sous-total HT</span><span>{{totals.subtotal}} €</span></div>
    <div class="t-row"><span>TVA ({{totals.taxRate}} %)</span><span>{{totals.taxAmount}} €</span></div>
    <div class="t-total"><span>TOTAL À PAYER</span><span>{{totals.grandTotal}} €</span></div>
    <div class="deposit"><span>Acompte à la commande (30 %)</span><span>{{totals.deposit}} €</span></div>
  </div>
</div>

<div class="conditions-block">
  <div class="section-kicker">Conditions</div>
  <p class="conditions-text">{{quote.conditions}}</p>
</div>

<div class="signature-box">
  <div class="sig-col">
    <div class="sig-label">Signature du client<br/>(précédée de « Bon pour accord »)</div>
  </div>
  <div class="sig-col">
    <div class="sig-label">Cachet et signature de {{company.name}}</div>
  </div>
</div>`,
    sampleJson: {
      company: {
        name: 'Studio Exemple SAS',
        tagline: 'Design graphique & automatisation documentaire',
        address: '24 Rue du Faubourg Poissonnière, 75010 Paris',
        email: 'contact@studio-exemple.fr',
        phone: '+33 1 76 40 12 90',
        siret: '904 118 450 00021',
      },
      client: {
        name: 'Boutique Horizon SARL',
        contact: 'Thomas Vasseur · Directeur des Opérations',
        address: '12 Cours Lafayette, 69003 Lyon',
        email: 't.vasseur@horizon-boutique.fr',
      },
      quote: {
        number: 'DEV-2026-001',
        issueDate: '05/12/2026',
        validUntil: '04/01/2027',
        subject: 'Identité visuelle et automatisation documentaire PDF',
        conditions:
          'Acompte de 30 % à la commande, solde à la livraison des fichiers. Délai de réalisation : 10 jours ouvrables après réception des éléments.',
      },
      items: [
        {
          title: 'Création de l’identité visuelle & charte',
          description: '3 propositions graphiques, déclinaisons et guide typographique',
          qty: 1,
          unit: 'forfait',
          unitPrice: '1 500,00',
          total: '1 500,00',
        },
        {
          title: 'Développement workflows n8n & modèles PDF',
          description: 'Conception de 3 gabarits HTML/CSS haute précision et connexion CRM',
          qty: 3,
          unit: 'j',
          unitPrice: '750,00',
          total: '2 250,00',
        },
        {
          title: 'Recette, documentation & transfert',
          description: 'Tests de charge et session de prise en main équipe',
          qty: 1,
          unit: 'forfait',
          unitPrice: '550,00',
          total: '550,00',
        },
      ],
      milestones: [
        { phase: 'Semaine 1', deliverable: 'Validation maquettes & gabarits', delay: 'J+5' },
        { phase: 'Semaine 2', deliverable: 'Déploiement n8n & tests API', delay: 'J+10' },
        { phase: 'Semaine 3', deliverable: 'Mise en production finale', delay: 'J+14' },
      ],
      totals: {
        subtotal: '4 300,00',
        taxRate: '20',
        taxAmount: '860,00',
        grandTotal: '5 160,00',
        deposit: '1 548,00',
      },
    },
  },
  {
    slug: 'bon-commande-livraison',
    name: 'Bon de commande & Livraison',
    description:
      'Document logistique prêt pour entrepôt ou fournisseur : adresses expédition/livraison, transporteur, lignes SKU, consignes et visa de réception.',
    category: 'Logistique',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '14mm', bottom: '18mm', left: '14mm' },
    headerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:0 14mm;"><span>{{buyer.name}}</span><span>Bon {{order.number}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:4px 14mm 0;border-top:1px solid #DCE7E7;"><span>Service Achats &amp; Logistique · {{buyer.email}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0D2B30; margin: 0; font-size: 11px; line-height: 1.5; background: #ffffff; }
.header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0F766E; padding-bottom: 13px; margin-bottom: 18px; }
.kicker { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #0F766E; margin-bottom: 3px; }
.title { font-size: 19px; font-weight: 800; margin: 0; color: #0D2B30; }
.subtitle { font-size: 10.5px; color: #4B6B70; margin: 3px 0 0; }
.ref-box { background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 8px 14px; text-align: right; }
.ref-label { font-size: 9px; text-transform: uppercase; color: #0F766E; font-weight: 800; letter-spacing: 0.06em; }
.ref-num { font-size: 15px; font-weight: 800; font-family: monospace; color: #0D2B30; margin-top: 2px; }
.grid-2 { display: flex; gap: 16px; margin-bottom: 16px; }
.box { flex: 1; background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 12px 14px; }
.box-title { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.07em; color: #0F766E; margin-bottom: 6px; }
.logistics-bar { display: flex; gap: 10px; background: #E9F5F2; border: 1px solid #C5E2DC; border-radius: 8px; padding: 10px 14px; margin-bottom: 18px; }
.log-col { flex: 1; }
.log-k { font-size: 8.5px; text-transform: uppercase; color: #0F766E; font-weight: 700; letter-spacing: 0.05em; }
.log-v { font-size: 11px; font-weight: 700; color: #0D2B30; margin-top: 2px; }
table.sku { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
table.sku th { background: #0F766E; color: #ffffff; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.05em; padding: 9px 10px; text-align: left; }
table.sku th:first-child { border-top-left-radius: 5px; }
table.sku th:last-child { border-top-right-radius: 5px; }
table.sku td { padding: 9px 10px; border-bottom: 1px solid #E5EFEF; }
table.sku tbody tr:nth-child(even) { background: #FAFDFD; }
.mono { font-family: monospace; font-size: 10.5px; color: #0F766E; font-weight: 600; }
.num { text-align: right; font-variant-numeric: tabular-nums; }
.instructions { background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; padding: 10px 14px; font-size: 10.5px; color: #78350F; margin-bottom: 18px; }
.receipt { display: flex; gap: 16px; break-inside: avoid; }
.receipt-col { flex: 1; border: 1px dashed #B5CCCC; border-radius: 8px; padding: 12px 14px; min-height: 86px; }`,
    htmlContent: `<div class="header">
  <div>
    <div class="kicker">Logistique &amp; approvisionnement</div>
    <h1 class="title">BON DE COMMANDE &amp; LIVRAISON</h1>
    <p class="subtitle">Émis le {{order.date}} · Livraison souhaitée le <strong>{{order.expectedDelivery}}</strong></p>
  </div>
  <div class="ref-box">
    <div class="ref-label">N° de commande</div>
    <div class="ref-num">{{order.number}}</div>
  </div>
</div>

<div class="grid-2">
  <div class="box">
    <div class="box-title">Donneur d’ordre / Fournisseur</div>
    <strong>{{supplier.name}}</strong><br/>
    {{supplier.address}}<br/>
    Contact : {{supplier.contact}} ({{supplier.phone}})
  </div>
  <div class="box">
    <div class="box-title">Adresse de livraison</div>
    <strong>{{delivery.recipient}}</strong><br/>
    {{delivery.address}}<br/>
    Contact quai : {{delivery.contact}} · {{delivery.phone}}
  </div>
</div>

<div class="logistics-bar">
  <div class="log-col">
    <div class="log-k">Transporteur</div>
    <div class="log-v">{{shipping.carrier}}</div>
  </div>
  <div class="log-col">
    <div class="log-k">Incoterm / Mode</div>
    <div class="log-v">{{shipping.mode}}</div>
  </div>
  <div class="log-col">
    <div class="log-k">Nombre de colis</div>
    <div class="log-v">{{shipping.packages}}</div>
  </div>
  <div class="log-col">
    <div class="log-k">Poids total estimé</div>
    <div class="log-v">{{shipping.weight}}</div>
  </div>
</div>

<table class="sku">
  <thead>
    <tr>
      <th>Référence SKU</th>
      <th>Désignation article</th>
      <th class="num">Quantité</th>
      <th class="num">Unité</th>
      <th class="num">Montant HT</th>
    </tr>
  </thead>
  <tbody>
    {{#each lines}}
    <tr>
      <td class="mono">{{this.sku}}</td>
      <td><strong>{{this.label}}</strong></td>
      <td class="num">{{this.qty}}</td>
      <td class="num">{{this.unit}}</td>
      <td class="num"><strong>{{this.total}} €</strong></td>
    </tr>
    {{/each}}
  </tbody>
</table>

<div class="instructions">
  <strong>Instructions de livraison :</strong> {{shipping.instructions}}
</div>

<div class="receipt">
  <div class="receipt-col">
    <div class="box-title">Visa Expéditeur</div>
    <div style="font-size:10px;color:#527075;">Date d’expédition &amp; cachet :</div>
  </div>
  <div class="receipt-col">
    <div class="box-title">Réception Entrepôt / Client</div>
    <div style="font-size:10px;color:#527075;">Nom, date, heure et réserves éventuelles :</div>
  </div>
</div>`,
    sampleJson: {
      buyer: {
        name: 'Nordic Supply France',
        email: 'achats@nordic-supply.fr',
      },
      order: {
        number: 'CMD-2026-8841',
        date: '05/12/2026',
        expectedDelivery: '09/12/2026',
      },
      supplier: {
        name: 'Équipements Industriels Rhône-Alpes',
        address: '45 Rue des Frères Lumière, 69680 Chassieu',
        contact: 'Lucie Martin',
        phone: '+33 4 72 15 88 10',
      },
      delivery: {
        recipient: 'Entrepôt Central Paris-Nord — Quai B3',
        address: '9 Avenue de la Logistique, 95700 Roissy-en-France',
        contact: 'Karim Haddad',
        phone: '+33 1 48 62 90 14',
      },
      shipping: {
        carrier: 'Chronopost Pro Express',
        mode: 'Franco de port · J+1 avant 13h',
        packages: '4 palettes Europe',
        weight: '312 kg',
        instructions:
          'Livraison impérative entre 07h30 et 11h30. Contacter le chef de quai 30 minutes avant l’arrivée.',
      },
      lines: [
        { sku: 'SKU-4012-A', label: 'Terminaux de lecture code-barres sans fil', qty: 12, unit: 'unités', total: '2 280,00' },
        { sku: 'SKU-7780-B', label: 'Rouleaux d’étiquettes thermiques 100×150 mm', qty: 40, unit: 'cartons', total: '960,00' },
        { sku: 'SKU-9021-C', label: 'Stations de charge multi-baies (4 ports)', qty: 3, unit: 'unités', total: '540,00' },
      ],
    },
  },
  {
    slug: 'recu-paiement-pro',
    name: 'Reçu de paiement officiel',
    description:
      'Quittance transactionnelle épurée avec bandeau pétrole/menthe, montant acquitté, moyen de paiement, référence facture associée et détail des articles réglés.',
    category: 'Facturation',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '18mm', right: '16mm', bottom: '18mm', left: '16mm' },
    headerHtml: '',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;text-align:center;">Reçu électronique généré par {{merchant.name}} · {{merchant.email}}</div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0D2B30; margin: 0; font-size: 11.5px; line-height: 1.5; background: #ffffff; }
.card { border: 1px solid #DCE7E7; border-radius: 10px; overflow: hidden; }
.banner { background: #0B3137; color: #ffffff; padding: 22px 24px; display: flex; justify-content: space-between; align-items: center; }
.paid-tag { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: #7FE3CB; }
.title { font-size: 20px; font-weight: 800; color: #ffffff; margin: 4px 0 0; }
.amount-box { text-align: right; }
.amount-label { font-size: 10px; color: #BEE2DF; }
.amount-val { font-size: 24px; font-weight: 800; color: #7FE3CB; font-variant-numeric: tabular-nums; margin-top: 2px; }
.body { padding: 22px 24px; }
.meta-grid { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; }
.meta-cell { width: calc(50% - 6px); background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 10px 12px; }
.k { font-size: 9px; text-transform: uppercase; letter-spacing: 0.06em; color: #0F766E; font-weight: 800; }
.v { font-size: 11px; font-weight: 600; color: #0D2B30; margin-top: 3px; }
table.detail { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
table.detail th { background: #0F766E; color: #ffffff; text-align: left; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.05em; padding: 9px 10px; }
table.detail th:first-child { border-top-left-radius: 5px; }
table.detail th:last-child { border-top-right-radius: 5px; }
table.detail td { padding: 9px 10px; border-bottom: 1px solid #E5EFEF; }
.num { text-align: right; font-variant-numeric: tabular-nums; }
.summary-wrap { display: flex; justify-content: flex-end; }
.summary-total { background: #0F766E; color: #ffffff; border-radius: 6px; padding: 10px 16px; display: flex; gap: 28px; font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
.foot-note { margin-top: 20px; background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 11px 14px; font-size: 10px; color: #4B6B70; }`,
    htmlContent: `<div class="card">
  <div class="banner">
    <div>
      <div class="paid-tag">Paiement confirmé</div>
      <h1 class="title">Reçu n° {{receipt.number}}</h1>
    </div>
    <div class="amount-box">
      <div class="amount-label">Montant réglé TTC</div>
      <div class="amount-val">{{receipt.amountPaid}} €</div>
    </div>
  </div>

  <div class="body">
    <div class="meta-grid">
      <div class="meta-cell">
        <div class="k">Payé par</div>
        <div class="v">{{customer.name}} ({{customer.email}})</div>
      </div>
      <div class="meta-cell">
        <div class="k">Bénéficiaire</div>
        <div class="v">{{merchant.name}} · SIRET {{merchant.siret}}</div>
      </div>
      <div class="meta-cell">
        <div class="k">Date &amp; heure de règlement</div>
        <div class="v">{{receipt.paidAt}}</div>
      </div>
      <div class="meta-cell">
        <div class="k">Moyen de paiement &amp; référence</div>
        <div class="v">{{receipt.method}} · {{receipt.transactionId}}</div>
      </div>
    </div>

    <table class="detail">
      <thead>
        <tr>
          <th>Libellé</th>
          <th class="num">Facture liée</th>
          <th class="num">Montant TTC</th>
        </tr>
      </thead>
      <tbody>
        {{#each items}}
        <tr>
          <td><strong>{{this.label}}</strong></td>
          <td class="num" style="font-family:monospace;color:#0F766E;">{{this.reference}}</td>
          <td class="num"><strong>{{this.amount}} €</strong></td>
        </tr>
        {{/each}}
      </tbody>
    </table>

    <div class="summary-wrap">
      <div class="summary-total">
        <span>TOTAL ACQUITTÉ</span>
        <span>{{receipt.amountPaid}} €</span>
      </div>
    </div>

    <div class="foot-note">
      Ce document atteste du règlement intégral des sommes mentionnées ci-dessus. Pour toute question comptable, contactez {{merchant.email}}.
    </div>
  </div>
</div>`,
    sampleJson: {
      merchant: {
        name: 'FlowPDF Cloud SAS',
        siret: '912 440 811 00014',
        email: 'billing@flowpdf.app',
      },
      customer: {
        name: 'Agence Claire & Co',
        email: 'finance@claire-co.fr',
      },
      receipt: {
        number: 'REC-2026-9921',
        paidAt: '05/12/2026 à 14:22',
        method: 'Carte Visa •••• 4812',
        transactionId: 'TXN-8F31A90C',
        amountPaid: '588,00',
      },
      items: [
        { label: 'Abonnement annuel Offre professionnelle (12 mois)', reference: 'FAC-2026-0399', amount: '490,00' },
        { label: 'Pack volume complémentaire (25 000 PDF)', reference: 'FAC-2026-0402', amount: '98,00' },
      ],
    },
  },
  {
    slug: 'rapport-executif-mensuel',
    name: 'Rapport exécutif & KPI mensuel',
    description:
      'Compte-rendu de direction avec cartes KPI, synthèse exécutive, tableau comparatif objectifs/réalisé et plan d’action du mois suivant.',
    category: 'Rapports',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '15mm', bottom: '18mm', left: '15mm' },
    headerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:0 15mm;"><span>{{report.organization}}</span><span>{{report.period}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:4px 15mm 0;border-top:1px solid #DCE7E7;"><span>Document interne — {{report.author}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0D2B30; margin: 0; font-size: 11px; line-height: 1.55; background: #ffffff; }
.cover { border-bottom: 3px solid #0F766E; padding-bottom: 14px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
.kicker { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #0F766E; }
h1 { font-size: 22px; margin: 4px 0; letter-spacing: -0.02em; color: #0D2B30; }
.subtitle { font-size: 10.5px; color: #4B6B70; margin: 0; }
.kpi-grid { display: flex; gap: 12px; margin-bottom: 18px; }
.kpi { flex: 1; background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 12px 14px; }
.kpi-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.06em; color: #59777C; font-weight: 700; }
.kpi-value { font-size: 20px; font-weight: 800; color: #0D2B30; margin-top: 4px; font-variant-numeric: tabular-nums; }
.kpi-delta { font-size: 10px; font-weight: 700; color: #0F766E; margin-top: 3px; }
.callout { background: #E9F5F2; border: 1px solid #C5E2DC; border-radius: 8px; padding: 12px 14px; margin-bottom: 18px; }
.callout-title { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #0F766E; margin-bottom: 4px; }
h2 { font-size: 13.5px; font-weight: 700; color: #0D2B30; border-bottom: 1px solid #DCE7E7; padding-bottom: 5px; margin: 18px 0 10px; }
table.perf { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
table.perf th { background: #0F766E; color: #ffffff; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.05em; padding: 8px 10px; text-align: left; }
table.perf th:first-child { border-top-left-radius: 5px; }
table.perf th:last-child { border-top-right-radius: 5px; }
table.perf td { padding: 9px 10px; border-bottom: 1px solid #E5EFEF; }
.num { text-align: right; font-variant-numeric: tabular-nums; }
ul.clean { margin: 0; padding-left: 18px; }
ul.clean li { margin-bottom: 6px; color: #274B51; }`,
    htmlContent: `<div class="cover">
  <div>
    <div class="kicker">Revue mensuelle de performance</div>
    <h1>{{report.title}}</h1>
    <p class="subtitle">{{report.organization}} · Période : {{report.period}} · Rédigé par {{report.author}}</p>
  </div>
</div>

<div class="kpi-grid">
  {{#each kpis}}
  <div class="kpi">
    <div class="kpi-label">{{this.label}}</div>
    <div class="kpi-value">{{this.value}}</div>
    <div class="kpi-delta">{{this.delta}}</div>
  </div>
  {{/each}}
</div>

<div class="callout">
  <div class="callout-title">Synthèse exécutive</div>
  <div>{{report.summary}}</div>
</div>

<h2>Suivi des indicateurs vs objectifs</h2>
<table class="perf">
  <thead>
    <tr>
      <th>Indicateur clé</th>
      <th class="num">Objectif</th>
      <th class="num">Réalisé</th>
      <th class="num">Écart</th>
    </tr>
  </thead>
  <tbody>
    {{#each metrics}}
    <tr>
      <td><strong>{{this.name}}</strong></td>
      <td class="num">{{this.target}}</td>
      <td class="num">{{this.actual}}</td>
      <td class="num" style="font-weight:700;color:#0F766E;">{{this.variance}}</td>
    </tr>
    {{/each}}
  </tbody>
</table>

<h2>Décisions &amp; actions prioritaires</h2>
<ul class="clean">
  {{#each actions}}
  <li><strong>{{this.owner}} — {{this.title}} :</strong> {{this.detail}} (échéance : {{this.due}})</li>
  {{/each}}
</ul>`,
    sampleJson: {
      report: {
        title: 'Rapport opérationnel & API',
        organization: 'FlowPDF Cloud',
        period: 'Novembre 2026',
        author: 'Camille Laurent',
        summary:
          'Le volume mensuel de PDF générés a progressé de 22 % tout en maintenant une latence médiane sous les 320 ms et un taux de disponibilité de 99,98 %.',
      },
      kpis: [
        { label: 'PDF générés', value: '54 820', delta: '+22 % vs mois précédent' },
        { label: 'Latence médiane', value: '295 ms', delta: '-14 % d’amélioration' },
        { label: 'Disponibilité', value: '99,98 %', delta: 'SLA respecté' },
      ],
      metrics: [
        { name: 'Nouveaux comptes actifs', target: '120', actual: '148', variance: '+23,3 %' },
        { name: 'Taux de succès rendu Chromium', target: '99,5 %', actual: '99,94 %', variance: '+0,44 pt' },
        { name: 'Temps de réponse API p95', target: '< 900 ms', actual: '640 ms', variance: '-260 ms' },
      ],
      actions: [
        {
          owner: 'Équipe Infra',
          title: 'Mise à l’échelle workers PDF',
          detail: 'Ajout de 2 instances dédiées pour absorber les pics de facturation de fin de mois.',
          due: '15 déc. 2026',
        },
        {
          owner: 'Équipe Produit',
          title: 'Bibliothèque de gabarits métiers',
          detail: 'Déploiement de 6 modèles prêts à l’emploi pour les workflows n8n et CRM.',
          due: '10 déc. 2026',
        },
      ],
    },
  },
  {
    slug: 'attestation-formation-pro',
    name: 'Certificat / Attestation officielle',
    description:
      'Attestation nominative au format A4 paysage avec double encadrement pétrole/menthe, identifiant de vérification, durée de formation et signature.',
    category: 'Certificats',
    pageFormat: 'A4',
    orientation: 'landscape',
    margins: { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' },
    headerHtml: '',
    footerHtml: '',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Georgia', serif; color: #0D2B30; margin: 0; background: #ffffff; }
.outer { border: 3px solid #0B3137; padding: 8px; height: 176mm; border-radius: 4px; }
.inner { border: 1px solid #0F766E; height: 100%; padding: 30px 44px; display: flex; flex-direction: column; justify-content: space-between; text-align: center; background: #ffffff; }
.issuer { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.16em; color: #0F766E; }
h1 { font-size: 32px; font-weight: 700; letter-spacing: 0.02em; margin: 10px 0 8px; color: #0B3137; }
.lead { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 12.5px; color: #4B6B70; margin: 0; }
.recipient { font-size: 30px; font-weight: 700; color: #0D2B30; margin: 14px 0 10px; border-bottom: 2px solid #0F766E; display: inline-block; padding: 0 28px 6px; }
.desc { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 13px; color: #274B51; max-width: 620px; margin: 0 auto; line-height: 1.65; }
.footer-grid { display: flex; justify-content: space-between; align-items: flex-end; font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 11px; color: #4B6B70; text-align: left; border-top: 1px solid #DCE7E7; padding-top: 16px; }
.sig-block { text-align: right; }
.sig-line { width: 190px; border-top: 1.5px solid #0B3137; margin-left: auto; margin-bottom: 6px; }
.cert-id { font-family: monospace; font-size: 10px; color: #0F766E; margin-top: 4px; }`,
    htmlContent: `<div class="outer">
  <div class="inner">
    <div>
      <div class="issuer">{{issuer.name}}</div>
      <h1>ATTESTATION DE RÉUSSITE</h1>
      <p class="lead">Certificat officiel de validation des compétences</p>
    </div>

    <div>
      <p class="lead">Il est certifié par la présente que</p>
      <div class="recipient">{{participant.fullName}}</div>
      <p class="desc">
        a suivi et validé avec succès l’intégralité du programme « <strong>{{course.title}}</strong> » d’une durée de <strong>{{course.hours}} heures</strong>, achevé le {{course.completedAt}}.
      </p>
    </div>

    <div class="footer-grid">
      <div>
        <div>Délivré à <strong>{{issuer.city}}</strong>, le {{course.completedAt}}</div>
        <div class="cert-id">Identifiant de vérification : {{course.credentialId}}</div>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <strong style="color:#0D2B30;">{{issuer.signatory}}</strong><br/>
        <span>{{issuer.role}}</span>
      </div>
    </div>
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
        completedAt: '05 décembre 2026',
        credentialId: 'CERT-2026-FR-88412',
      },
    },
  },
];
