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
    category: 'Commercial & Contrats',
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
    category: 'Commercial & Contrats',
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
    category: 'Rapports & Certificats',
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
    category: 'Rapports & Certificats',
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
  {
    slug: 'avoir-remboursement-pro',
    name: 'Facture d’avoir & Remboursement',
    description:
      'Document comptable d’annulation ou de remise rétroactive : référence à la facture initiale, motif de l’avoir, détail TVA et montant net crédité.',
    category: 'Facturation',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '14mm', bottom: '18mm', left: '14mm' },
    headerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:0 14mm;"><span>{{company.name}}</span><span>Avoir {{credit.number}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:4px 14mm 0;border-top:1px solid #DCE7E7;"><span>{{company.name}} · SIRET {{company.siret}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #1F2937; margin: 0; font-size: 11px; line-height: 1.5; background: #ffffff; }
.top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #991B1B; padding-bottom: 14px; margin-bottom: 18px; }
.brand { font-size: 19px; font-weight: 800; color: #0D2B30; text-transform: uppercase; }
.sub { font-size: 10px; color: #4B5563; margin-top: 3px; }
.doc-box { text-align: right; }
.doc-tag { display: inline-block; padding: 3px 9px; border-radius: 4px; background: #FEF2F2; border: 1px solid #FECACA; color: #991B1B; font-size: 9.5px; font-weight: 700; text-transform: uppercase; }
.doc-title { font-size: 21px; font-weight: 800; color: #991B1B; margin: 4px 0 2px; }
.doc-meta { font-size: 10.5px; color: #4B5563; }
.cards { display: flex; gap: 16px; margin-bottom: 16px; }
.card { flex: 1; background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px 14px; }
.kicker { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.07em; color: #991B1B; margin-bottom: 5px; }
.ref-banner { background: #FEF2F2; border: 1px solid #FECACA; border-radius: 8px; padding: 10px 14px; margin-bottom: 16px; display: flex; justify-content: space-between; font-size: 10.5px; color: #7F1D1D; }
table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
th { background: #1F2937; color: #ffffff; text-align: left; font-size: 9.5px; text-transform: uppercase; padding: 9px 10px; }
td { padding: 9px 10px; border-bottom: 1px solid #E5E7EB; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.summary { display: flex; justify-content: flex-end; }
.tot { width: 260px; }
.row { display: flex; justify-content: space-between; padding: 5px 4px; color: #374151; font-variant-numeric: tabular-nums; }
.grand { margin-top: 6px; padding: 11px 14px; background: #991B1B; color: #ffffff; border-radius: 6px; font-weight: 800; font-size: 13px; display: flex; justify-content: space-between; }`,
    htmlContent: `<div class="top">
  <div>
    <div class="brand">{{company.name}}</div>
    <div class="sub">{{company.address}}<br/>{{company.email}} · TVA {{company.vat}}</div>
  </div>
  <div class="doc-box">
    <span class="doc-tag">Note de crédit</span>
    <div class="doc-title">AVOIR N° {{credit.number}}</div>
    <div class="doc-meta">Date : {{credit.date}} · Facture liée : <strong>{{credit.originalInvoice}}</strong></div>
  </div>
</div>

<div class="cards">
  <div class="card">
    <div class="kicker">Émetteur</div>
    <strong>{{company.name}}</strong><br/>{{company.address}}<br/>SIRET {{company.siret}}
  </div>
  <div class="card">
    <div class="kicker">Client crédité</div>
    <strong>{{client.name}}</strong><br/>{{client.address}}<br/>{{client.email}}
  </div>
</div>

<div class="ref-banner">
  <span><strong>Motif de l’avoir :</strong> {{credit.reason}}</span>
  <span><strong>Mode :</strong> {{credit.refundMethod}}</span>
</div>

<table>
  <thead>
    <tr>
      <th>Désignation</th>
      <th class="num">Qté</th>
      <th class="num">PU HT</th>
      <th class="num">TVA</th>
      <th class="num">Crédit HT</th>
    </tr>
  </thead>
  <tbody>
    {{#each items}}
    <tr>
      <td><strong>{{this.label}}</strong></td>
      <td class="num">{{this.qty}}</td>
      <td class="num">{{this.unitPrice}} €</td>
      <td class="num">{{this.vat}} %</td>
      <td class="num" style="color:#991B1B;font-weight:700;">-{{this.total}} €</td>
    </tr>
    {{/each}}
  </tbody>
</table>

<div class="summary">
  <div class="tot">
    <div class="row"><span>Total HT crédité</span><span>-{{totals.subtotal}} €</span></div>
    <div class="row"><span>TVA ({{totals.taxRate}} %)</span><span>-{{totals.taxAmount}} €</span></div>
    <div class="grand"><span>NET À CRÉDITER</span><span>-{{totals.grandTotal}} €</span></div>
  </div>
</div>`,
    sampleJson: {
      company: {
        name: 'NovaSoft Solutions SAS',
        address: '19 Rue de la Paix, 44000 Nantes',
        email: 'compta@novasoft.fr',
        siret: '819 302 441 00015',
        vat: 'FR42 819302441',
      },
      client: {
        name: 'Groupe Atlantique',
        address: '6 Quai de la Fosse, 44000 Nantes',
        email: 'achats@groupe-atlantique.fr',
      },
      credit: {
        number: 'AV-2026-0084',
        date: '05/12/2026',
        originalInvoice: 'FAC-2026-0392',
        reason: 'Annulation partielle de 2 licences non activées',
        refundMethod: 'Virement SEPA sous 5 jours',
      },
      items: [
        { label: 'Licence utilisateur complémentaire', qty: 2, unitPrice: '180,00', vat: '20', total: '360,00' },
        { label: 'Option support prioritaire (prorata)', qty: 1, unitPrice: '90,00', vat: '20', total: '90,00' },
      ],
      totals: { subtotal: '450,00', taxRate: '20', taxAmount: '90,00', grandTotal: '540,00' },
    },
  },
  {
    slug: 'note-honoraires-freelance',
    name: 'Note d’honoraires & Prestation',
    description:
      'Modèle minimaliste pensé pour consultants, indépendants et professions libérales : détail des jours travaillés, TJM, mentions légales et IBAN.',
    category: 'Facturation',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '18mm', right: '16mm', bottom: '18mm', left: '16mm' },
    headerHtml: '',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#64748B;text-align:center;">{{freelancer.fullName}} · EI · SIRET {{freelancer.siret}}</div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0F172A; margin: 0; font-size: 11px; line-height: 1.55; background: #ffffff; }
.head { display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 16px; border-bottom: 2px solid #0F172A; margin-bottom: 22px; }
.name { font-size: 20px; font-weight: 800; letter-spacing: -0.02em; }
.role { font-size: 11px; color: #0F766E; font-weight: 600; margin-top: 2px; }
.right { text-align: right; }
.label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #64748B; font-weight: 700; }
.num { font-size: 18px; font-weight: 800; color: #0F172A; }
.grid { display: flex; gap: 20px; margin-bottom: 22px; }
.col { flex: 1; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 14px; }
.k { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #0F766E; margin-bottom: 5px; }
table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
th { text-align: left; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.06em; color: #475569; border-bottom: 2px solid #0F172A; padding: 8px 6px; }
td { padding: 11px 6px; border-bottom: 1px solid #E2E8F0; }
.r { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.bottom { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; }
.rib { flex: 1; font-size: 10px; color: #475569; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 11px 14px; }
.tot { width: 240px; }
.trow { display: flex; justify-content: space-between; padding: 5px 0; }
.tnet { margin-top: 6px; padding: 10px 12px; background: #0F172A; color: #ffffff; border-radius: 6px; font-weight: 800; font-size: 13px; display: flex; justify-content: space-between; }
.notice { margin-top: 22px; font-size: 9.5px; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 10px; }`,
    htmlContent: `<div class="head">
  <div>
    <div class="name">{{freelancer.fullName}}</div>
    <div class="role">{{freelancer.title}}</div>
  </div>
  <div class="right">
    <div class="label">Note d’honoraires</div>
    <div class="num">{{invoice.number}}</div>
    <div style="font-size:10px;color:#475569;">Émise le {{invoice.date}}</div>
  </div>
</div>

<div class="grid">
  <div class="col">
    <div class="k">Prestataire</div>
    <strong>{{freelancer.fullName}}</strong><br/>{{freelancer.address}}<br/>{{freelancer.email}} · {{freelancer.phone}}
  </div>
  <div class="col">
    <div class="k">Client</div>
    <strong>{{client.name}}</strong><br/>{{client.address}}<br/>Réf. mission : {{invoice.mission}}
  </div>
</div>

<table>
  <thead>
    <tr>
      <th>Prestation réalisée</th>
      <th class="r">Jours</th>
      <th class="r">Tarif jour</th>
      <th class="r">Montant</th>
    </tr>
  </thead>
  <tbody>
    {{#each items}}
    <tr>
      <td><strong>{{this.label}}</strong><br/><span style="font-size:10px;color:#64748B;">{{this.period}}</span></td>
      <td class="r">{{this.days}} j</td>
      <td class="r">{{this.rate}} €</td>
      <td class="r"><strong>{{this.amount}} €</strong></td>
    </tr>
    {{/each}}
  </tbody>
</table>

<div class="bottom">
  <div class="rib">
    <div class="k">Règlement par virement</div>
    <strong>IBAN :</strong> {{freelancer.iban}}<br/>
    <strong>BIC :</strong> {{freelancer.bic}}<br/>
    <strong>Échéance :</strong> {{invoice.dueDate}}
  </div>
  <div class="tot">
    <div class="trow"><span>Total honoraires HT</span><span>{{totals.subtotal}} €</span></div>
    <div class="trow"><span>TVA ({{totals.taxLabel}})</span><span>{{totals.tax}} €</span></div>
    <div class="tnet"><span>NET À PAYER</span><span>{{totals.total}} €</span></div>
  </div>
</div>

<div class="notice">{{freelancer.legalMention}}</div>`,
    sampleJson: {
      freelancer: {
        fullName: 'Julien Mercier',
        title: 'Consultant Architecture Cloud & API',
        address: '7 Place Bellecour, 69002 Lyon',
        email: 'julien@mercier-conseil.fr',
        phone: '+33 6 42 18 90 12',
        siret: '893 512 740 00011',
        iban: 'FR76 1020 7000 1234 5678 9012 345',
        bic: 'CCBPFRPPMTG',
        legalMention: 'TVA non applicable, art. 293 B du CGI. Paiement à réception sans escompte.',
      },
      client: {
        name: 'Kinetix Digital SAS',
        address: '102 Avenue des Champs-Élysées, 75008 Paris',
      },
      invoice: {
        number: 'NH-2026-112',
        date: '05/12/2026',
        dueDate: '20/12/2026',
        mission: 'Refonte API Facturation PDF',
      },
      items: [
        { label: 'Audit technique & conception architecture', period: 'Semaine 47', days: 3, rate: '680,00', amount: '2 040,00' },
        { label: 'Développement connecteurs & templates', period: 'Semaine 48', days: 4, rate: '680,00', amount: '2 720,00' },
      ],
      totals: { subtotal: '4 760,00', taxLabel: '0 %', tax: '0,00', total: '4 760,00' },
    },
  },
  {
    slug: 'facture-abonnement-saas',
    name: 'Facture d’abonnement récurrent',
    description:
      'Facture SaaS moderne avec bandeau sombre, période de facturation, plan souscrit, relevé d’usage et badge de paiement automatique.',
    category: 'Facturation',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '14mm', bottom: '18mm', left: '14mm' },
    headerHtml: '',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:4px 14mm 0;border-top:1px solid #DCE7E7;"><span>{{vendor.name}} · Facturation automatisée</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0D2B30; margin: 0; font-size: 11px; line-height: 1.5; background: #ffffff; }
.hero { background: #0B3137; color: #ffffff; border-radius: 10px; padding: 20px 22px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
.v-name { font-size: 18px; font-weight: 800; color: #7FE3CB; }
.v-sub { font-size: 10px; color: #C2DEDE; margin-top: 3px; }
.badge { display: inline-block; padding: 3px 9px; border-radius: 99px; background: #10B981; color: #052E24; font-size: 9.5px; font-weight: 800; text-transform: uppercase; }
.period-bar { display: flex; gap: 12px; margin-bottom: 18px; }
.p-box { flex: 1; background: #F5FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 10px 12px; }
.pk { font-size: 8.5px; text-transform: uppercase; color: #0F766E; font-weight: 800; letter-spacing: 0.06em; }
.pv { font-size: 11px; font-weight: 700; color: #0D2B30; margin-top: 2px; }
table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
th { background: #0F766E; color: #ffffff; font-size: 9.5px; text-transform: uppercase; padding: 9px 10px; text-align: left; }
td { padding: 10px; border-bottom: 1px solid #E5EFEF; }
.r { text-align: right; font-variant-numeric: tabular-nums; }
.tot-wrap { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; }
.note { flex: 1; font-size: 10px; color: #4B6B70; background: #F5FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 12px; }
.tot { width: 250px; }
.trow { display: flex; justify-content: space-between; padding: 5px 4px; }
.tgrand { margin-top: 6px; padding: 10px 14px; background: #0B3137; color: #ffffff; border-radius: 6px; font-weight: 800; font-size: 13px; display: flex; justify-content: space-between; }`,
    htmlContent: `<div class="hero">
  <div>
    <div class="v-name">{{vendor.name}}</div>
    <div class="v-sub">{{vendor.address}} · {{vendor.email}}</div>
  </div>
  <div style="text-align:right;">
    <span class="badge">{{invoice.status}}</span>
    <div style="font-size:15px;font-weight:800;margin-top:6px;">Facture {{invoice.number}}</div>
    <div style="font-size:10px;color:#C2DEDE;">{{invoice.date}}</div>
  </div>
</div>

<div class="period-bar">
  <div class="p-box">
    <div class="pk">Compte client</div>
    <div class="pv">{{customer.name}}</div>
    <div style="font-size:10px;color:#4B6B70;">{{customer.email}}</div>
  </div>
  <div class="p-box">
    <div class="pk">Période facturée</div>
    <div class="pv">{{subscription.period}}</div>
    <div style="font-size:10px;color:#4B6B70;">Plan {{subscription.plan}}</div>
  </div>
  <div class="p-box">
    <div class="pk">Moyen de règlement</div>
    <div class="pv">{{invoice.paymentMethod}}</div>
    <div style="font-size:10px;color:#4B6B70;">Réf. {{invoice.txId}}</div>
  </div>
</div>

<table>
  <thead>
    <tr>
      <th>Élément d’abonnement &amp; consommation</th>
      <th class="r">Volume</th>
      <th class="r">PU HT</th>
      <th class="r">Total HT</th>
    </tr>
  </thead>
  <tbody>
    {{#each lines}}
    <tr>
      <td><strong>{{this.label}}</strong><br/><span style="font-size:10px;color:#59777C;">{{this.desc}}</span></td>
      <td class="r">{{this.qty}}</td>
      <td class="r">{{this.unit}} €</td>
      <td class="r"><strong>{{this.total}} €</strong></td>
    </tr>
    {{/each}}
  </tbody>
</table>

<div class="tot-wrap">
  <div class="note">
    <strong>Prochaine échéance :</strong> {{subscription.nextBilling}}<br/>
    Facture acquittée automatiquement. Retrouvez l’ensemble de vos justificatifs dans votre espace client.
  </div>
  <div class="tot">
    <div class="trow"><span>Sous-total HT</span><span>{{totals.subtotal}} €</span></div>
    <div class="trow"><span>TVA ({{totals.taxRate}} %)</span><span>{{totals.tax}} €</span></div>
    <div class="tgrand"><span>TOTAL TTC RÉGLÉ</span><span>{{totals.total}} €</span></div>
  </div>
</div>`,
    sampleJson: {
      vendor: {
        name: 'PulseMetrics Cloud',
        address: '32 Rue du Sentier, 75002 Paris',
        email: 'billing@pulsemetrics.fr',
      },
      customer: {
        name: 'Atelier Riviera SAS',
        email: 'finance@atelier-riviera.fr',
      },
      subscription: {
        plan: 'Business API',
        period: '01/12/2026 – 31/12/2026',
        nextBilling: '01/01/2027',
      },
      invoice: {
        number: 'SUB-2026-4409',
        date: '01/12/2026',
        status: 'Payée',
        paymentMethod: 'Carte Visa •••• 9034',
        txId: 'ch_98A42B1',
      },
      lines: [
        { label: 'Forfait Business API — Mensuel', desc: 'Jusqu’à 25 000 appels & SLA prioritaire', qty: '1', unit: '79,00', total: '79,00' },
        { label: 'Utilisateurs espace équipe', desc: '4 sièges actifs supplémentaires', qty: '4', unit: '9,00', total: '36,00' },
      ],
      totals: { subtotal: '115,00', taxRate: '20', tax: '23,00', total: '138,00' },
    },
  },
  {
    slug: 'proposition-commerciale-b2b',
    name: 'Proposition commerciale & Offre',
    description:
      'Présentation structurée d’offre commerciale : contexte client, solution proposée, livrables clés, calendrier, budget estimatif et validation.',
    category: 'Commercial & Contrats',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '15mm', bottom: '18mm', left: '15mm' },
    headerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:0 15mm;"><span>{{agency.name}}</span><span>Proposition pour {{prospect.company}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:4px 15mm 0;border-top:1px solid #DCE7E7;"><span>Confidentiel — {{agency.name}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0D2B30; margin: 0; font-size: 11px; line-height: 1.55; background: #ffffff; }
.cover-band { background: #0B3137; color: #ffffff; border-radius: 10px; padding: 24px; margin-bottom: 18px; }
.kicker { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: #7FE3CB; }
h1 { font-size: 22px; margin: 6px 0; line-height: 1.2; }
.meta { font-size: 10.5px; color: #C2DEDE; }
.grid2 { display: flex; gap: 16px; margin-bottom: 16px; }
.panel { flex: 1; background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 13px 15px; }
.ptitle { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #0F766E; margin-bottom: 6px; }
table { width: 100%; border-collapse: collapse; margin: 12px 0 18px; }
th { background: #0F766E; color: #ffffff; font-size: 9.5px; text-transform: uppercase; padding: 8px 10px; text-align: left; }
td { padding: 9px 10px; border-bottom: 1px solid #E5EFEF; }
.r { text-align: right; font-variant-numeric: tabular-nums; }
.total-bar { background: #0B3137; color: #ffffff; border-radius: 8px; padding: 12px 16px; display: flex; justify-content: space-between; font-size: 13px; font-weight: 800; }`,
    htmlContent: `<div class="cover-band">
  <div class="kicker">Proposition commerciale · {{proposal.ref}}</div>
  <h1>{{proposal.title}}</h1>
  <div class="meta">Préparée pour <strong>{{prospect.company}}</strong> ({{prospect.contact}}) · Valable jusqu’au {{proposal.validUntil}}</div>
</div>

<div class="grid2">
  <div class="panel">
    <div class="ptitle">Enjeux identifiés</div>
    <div>{{proposal.context}}</div>
  </div>
  <div class="panel">
    <div class="ptitle">Approche recommandée</div>
    <div>{{proposal.solution}}</div>
  </div>
</div>

<div class="ptitle">Périmètre des livrables &amp; chiffrage</div>
<table>
  <thead>
    <tr>
      <th>Lot / Livrable</th>
      <th>Délai</th>
      <th class="r">Investissement HT</th>
    </tr>
  </thead>
  <tbody>
    {{#each scope}}
    <tr>
      <td><strong>{{this.title}}</strong><br/><span style="font-size:10px;color:#59777C;">{{this.details}}</span></td>
      <td>{{this.timeline}}</td>
      <td class="r"><strong>{{this.price}} €</strong></td>
    </tr>
    {{/each}}
  </tbody>
</table>

<div class="total-bar">
  <span>INVESTISSEMENT GLOBAL HT (hors TVA 20 %)</span>
  <span>{{proposal.totalHt}} €</span>
</div>`,
    sampleJson: {
      agency: { name: 'Valence Digital Studio' },
      prospect: { company: 'Maison Verrier', contact: 'Claire Verrier' },
      proposal: {
        ref: 'PROP-2026-19',
        title: 'Automatisation de la chaîne de facturation & CRM',
        validUntil: '15/01/2027',
        context: 'Traitement manuel de plus de 400 factures et bons de commande mensuels générant des délais de relance.',
        solution: 'Déploiement de modèles dynamiques connectés à votre CRM avec génération automatique par lots et archivage.',
        totalHt: '6 400,00',
      },
      scope: [
        { title: 'Phase 1 · Atelier cadrage & gabarits', details: 'Conception de 4 modèles PDF aux couleurs de Maison Verrier', timeline: 'Semaine 1', price: '1 800,00' },
        { title: 'Phase 2 · Intégration API & Webhooks', details: 'Connexion CRM, génération par lot et signature HMAC', timeline: 'Semaines 2–3', price: '3 400,00' },
        { title: 'Phase 3 · Recette & formation équipe', details: 'Tests de charge et documentation opérateur', timeline: 'Semaine 4', price: '1 200,00' },
      ],
    },
  },
  {
    slug: 'contrat-prestation-services',
    name: 'Contrat de prestation de services',
    description:
      'Contrat B2B structuré en articles (objet, durée, rémunération, confidentialité, propriété intellectuelle) avec double bloc de signature.',
    category: 'Commercial & Contrats',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '18mm', right: '16mm', bottom: '18mm', left: '16mm' },
    headerHtml:
      '<div style="width:100%;font-size:8.5px;color:#64748B;display:flex;justify-content:space-between;padding:0 16mm;"><span>Contrat {{contract.number}}</span><span>{{provider.name}} / {{client.name}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#64748B;display:flex;justify-content:space-between;padding:4px 16mm 0;border-top:1px solid #CBD5E1;"><span>Paraphes requis sur chaque page</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Georgia', serif; color: #1E293B; margin: 0; font-size: 11px; line-height: 1.6; background: #ffffff; }
.title-block { text-align: center; border-bottom: 2px solid #0F172A; padding-bottom: 14px; margin-bottom: 18px; }
.k { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: #0F766E; }
h1 { font-size: 20px; margin: 4px 0; color: #0F172A; }
.parties { font-family: 'Helvetica Neue', Arial, sans-serif; display: flex; gap: 14px; margin-bottom: 16px; font-size: 10.5px; }
.pcard { flex: 1; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 6px; padding: 11px 13px; }
h2 { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 12px; font-weight: 700; color: #0F766E; text-transform: uppercase; letter-spacing: 0.04em; margin: 14px 0 4px; }
p { margin: 0 0 8px; text-align: justify; }
.sigs { font-family: 'Helvetica Neue', Arial, sans-serif; display: flex; gap: 16px; margin-top: 22px; break-inside: avoid; }
.sig { flex: 1; border: 1px dashed #94A3B8; border-radius: 6px; padding: 12px; min-height: 90px; font-size: 10px; }`,
    htmlContent: `<div class="title-block">
  <div class="k">Contrat cadre n° {{contract.number}}</div>
  <h1>CONTRAT DE PRESTATION DE SERVICES</h1>
  <div style="font-size:10.5px;color:#475569;">Fait à {{contract.city}}, le {{contract.date}}</div>
</div>

<div class="parties">
  <div class="pcard">
    <strong>LE PRESTATAIRE :</strong><br/>{{provider.name}}<br/>{{provider.address}}<br/>SIRET {{provider.siret}} · Représenté par {{provider.rep}}
  </div>
  <div class="pcard">
    <strong>LE CLIENT :</strong><br/>{{client.name}}<br/>{{client.address}}<br/>SIRET {{client.siret}} · Représenté par {{client.rep}}
  </div>
</div>

{{#each clauses}}
<h2>Article {{this.num}} — {{this.title}}</h2>
<p>{{this.body}}</p>
{{/each}}

<div class="sigs">
  <div class="sig">
    <strong>Pour le Prestataire ({{provider.name}})</strong><br/>
    {{provider.rep}}<br/><br/><em>Signature précédée de « Lu et approuvé » :</em>
  </div>
  <div class="sig">
    <strong>Pour le Client ({{client.name}})</strong><br/>
    {{client.rep}}<br/><br/><em>Signature précédée de « Lu et approuvé » :</em>
  </div>
</div>`,
    sampleJson: {
      contract: { number: 'CTR-2026-042', city: 'Paris', date: '05/12/2026' },
      provider: {
        name: 'HexaTech Advisory SAS',
        address: '15 Rue Royale, 75008 Paris',
        siret: '881 204 519 00024',
        rep: 'Sophie Renaud, Directrice',
      },
      client: {
        name: 'Groupe Meridian SA',
        address: '44 Boulevard Haussmann, 75009 Paris',
        siret: '552 108 993 00018',
        rep: 'Marc Lefèvre, Directeur Général',
      },
      clauses: [
        { num: '1', title: 'Objet du contrat', body: 'Le Prestataire s’engage à réaliser pour le Client une mission d’accompagnement technique, de conception documentaire automatisée et de déploiement API selon le cahier des charges convenu.' },
        { num: '2', title: 'Durée & Calendrier', body: 'Le présent contrat prend effet à compter de sa signature pour une durée initiale de 6 mois renouvelable par avenant écrit.' },
        { num: '3', title: 'Conditions financières', body: 'En contrepartie des prestations fournies, le Client versera un montant forfaitaire mensuel de 2 400 € HT payable à 30 jours date de facture.' },
        { num: '4', title: 'Confidentialité & Propriété', body: 'Chaque partie s’engage à préserver la confidentialité des données échangées et les livrables spécifiques deviennent la propriété du Client après règlement intégral.' },
      ],
    },
  },
  {
    slug: 'attestation-garantie-sav',
    name: 'Fiche d’intervention & SAV client',
    description:
      'Compte-rendu d’intervention technique sur site ou atelier : équipement contrôlé, opérations effectuées, pièces remplacées et signature client.',
    category: 'Commercial & Contrats',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '14mm', bottom: '18mm', left: '14mm' },
    headerHtml: '',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:4px 14mm 0;border-top:1px solid #DCE7E7;"><span>{{techCompany.name}} · Support Technique</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0D2B30; margin: 0; font-size: 11px; line-height: 1.5; background: #ffffff; }
.head { display: flex; justify-content: space-between; border-bottom: 3px solid #0F766E; padding-bottom: 12px; margin-bottom: 16px; }
.title { font-size: 19px; font-weight: 800; color: #0D2B30; margin: 0; }
.k { font-size: 9px; text-transform: uppercase; letter-spacing: 0.08em; color: #0F766E; font-weight: 800; }
.grid { display: flex; gap: 14px; margin-bottom: 14px; }
.box { flex: 1; background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 11px 13px; }
.diag { background: #E9F5F2; border: 1px solid #C5E2DC; border-radius: 8px; padding: 11px 13px; margin-bottom: 14px; }
table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
th { background: #0F766E; color: #ffffff; text-align: left; font-size: 9.5px; text-transform: uppercase; padding: 8px 10px; }
td { padding: 8px 10px; border-bottom: 1px solid #E5EFEF; }
.r { text-align: right; font-variant-numeric: tabular-nums; }
.sigs { display: flex; gap: 16px; break-inside: avoid; }
.sig { flex: 1; border: 1px dashed #B5CCCC; border-radius: 8px; padding: 11px 13px; min-height: 78px; font-size: 10px; color: #4B6B70; }`,
    htmlContent: `<div class="head">
  <div>
    <div class="k">{{techCompany.name}} · SAV &amp; Maintenance</div>
    <h1 class="title">BON D’INTERVENTION TECHNIQUE</h1>
    <div style="font-size:10px;color:#4B6B70;">Date : {{ticket.date}} · Technicien : {{ticket.technician}}</div>
  </div>
  <div style="text-align:right;">
    <div class="k">N° Ticket</div>
    <div style="font-size:16px;font-weight:800;font-family:monospace;">{{ticket.number}}</div>
  </div>
</div>

<div class="grid">
  <div class="box">
    <div class="k">Client &amp; Site</div>
    <strong>{{client.name}}</strong><br/>{{client.address}}<br/>Contact : {{client.contact}}
  </div>
  <div class="box">
    <div class="k">Équipement concerné</div>
    <strong>{{equipment.model}}</strong><br/>N° série : {{equipment.serial}}<br/>Statut garantie : {{equipment.warranty}}
  </div>
</div>

<div class="diag">
  <div class="k">Travaux réalisés &amp; diagnostic</div>
  <div>{{ticket.summary}}</div>
</div>

<table>
  <thead>
    <tr>
      <th>Référence pièce / Main d’œuvre</th>
      <th class="r">Qté</th>
      <th class="r">Statut</th>
    </tr>
  </thead>
  <tbody>
    {{#each parts}}
    <tr>
      <td><strong>{{this.name}}</strong></td>
      <td class="r">{{this.qty}}</td>
      <td class="r">{{this.coverage}}</td>
    </tr>
    {{/each}}
  </tbody>
</table>

<div class="sigs">
  <div class="sig"><strong>Visa Technicien :</strong> {{ticket.technician}}</div>
  <div class="sig"><strong>Validation Client (équipement fonctionnel) :</strong></div>
</div>`,
    sampleJson: {
      techCompany: { name: 'ProMaint Services' },
      ticket: {
        number: 'INT-2026-504',
        date: '05/12/2026',
        technician: 'David Moreau',
        summary: 'Remplacement du module d’alimentation principal, recalibrage capteurs et test de montée en charge validé sur 45 min.',
      },
      client: { name: 'Clinique Saint-Roch', address: '18 Rue Pasteur, 34000 Montpellier', contact: 'Mme Bernard' },
      equipment: { model: 'Serveur Impression Série X400', serial: 'SN-X400-99182', warranty: 'Sous contrat maintenance' },
      parts: [
        { name: 'Bloc alimentation 650W certifié', qty: 1, coverage: 'Inclus contrat' },
        { name: 'Kit rouleaux d’entraînement', qty: 2, coverage: 'Inclus contrat' },
        { name: 'Main d’œuvre & déplacement (2h)', qty: 1, coverage: 'Inclus contrat' },
      ],
    },
  },
  {
    slug: 'compte-rendu-reunion',
    name: 'Compte-rendu de réunion & Décisions',
    description:
      'Synthèse claire de réunion d’équipe ou comité de pilotage : participants, ordre du jour, décisions actées et tableau des actions assignées.',
    category: 'Rapports & Certificats',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '15mm', bottom: '18mm', left: '15mm' },
    headerHtml: '',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:4px 15mm 0;border-top:1px solid #DCE7E7;"><span>{{meeting.project}} · Compte-rendu</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0D2B30; margin: 0; font-size: 11px; line-height: 1.55; background: #ffffff; }
.top { border-bottom: 3px solid #0F766E; padding-bottom: 12px; margin-bottom: 16px; }
.k { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #0F766E; }
h1 { font-size: 20px; margin: 4px 0; }
.meta { font-size: 10.5px; color: #4B6B70; }
.grid { display: flex; gap: 14px; margin-bottom: 16px; }
.box { flex: 1; background: #F6FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 11px 13px; }
h2 { font-size: 13px; font-weight: 700; color: #0D2B30; margin: 16px 0 8px; border-bottom: 1px solid #DCE7E7; padding-bottom: 4px; }
table { width: 100%; border-collapse: collapse; margin-top: 8px; }
th { background: #0B3137; color: #ffffff; font-size: 9.5px; text-transform: uppercase; padding: 8px 10px; text-align: left; }
td { padding: 9px 10px; border-bottom: 1px solid #E5EFEF; }
.tag { display: inline-block; padding: 2px 7px; border-radius: 4px; background: #E5F5EF; color: #0F766E; font-size: 9.5px; font-weight: 700; }`,
    htmlContent: `<div class="top">
  <div class="k">Comité de pilotage · {{meeting.project}}</div>
  <h1>{{meeting.title}}</h1>
  <div class="meta">Date : {{meeting.date}} · Lieu : {{meeting.location}} · Animateur : {{meeting.facilitator}}</div>
</div>

<div class="grid">
  <div class="box">
    <div class="k">Participants présents</div>
    <div>{{meeting.attendees}}</div>
  </div>
  <div class="box">
    <div class="k">Prochaine séance</div>
    <div><strong>{{meeting.nextSession}}</strong></div>
  </div>
</div>

<h2>Décisions actées</h2>
<ul>
  {{#each decisions}}
  <li><strong>{{this.topic}} :</strong> {{this.summary}}</li>
  {{/each}}
</ul>

<h2>Plan d’actions &amp; Responsables</h2>
<table>
  <thead>
    <tr>
      <th>Action à mener</th>
      <th>Responsable</th>
      <th>Échéance</th>
      <th>Statut</th>
    </tr>
  </thead>
  <tbody>
    {{#each actions}}
    <tr>
      <td><strong>{{this.task}}</strong></td>
      <td>{{this.owner}}</td>
      <td>{{this.due}}</td>
      <td><span class="tag">{{this.status}}</span></td>
    </tr>
    {{/each}}
  </tbody>
</table>`,
    sampleJson: {
      meeting: {
        project: 'Programme Horizon 2027',
        title: 'Revue d’avancement Sprint Q4',
        date: '05/12/2026 — 10h00 à 11h15',
        location: 'Visioconférence / Salle B',
        facilitator: 'Nadia Benali',
        attendees: 'Nadia Benali (PM), Lucas Petit (Tech Lead), Sarah Cohen (Ops)',
        nextSession: '19/12/2026 à 10h00',
      },
      decisions: [
        { topic: 'Migration API v2', summary: 'Validation du basculement progressif à 25 % du trafic dès lundi.' },
        { topic: 'Modèles PDF', summary: 'Ouverture de la bibliothèque enrichie de 20 modèles métiers aux clients.' },
      ],
      actions: [
        { task: 'Finaliser tests de charge webhooks', owner: 'Lucas Petit', due: '09/12/2026', status: 'En cours' },
        { task: 'Envoyer note de version clients', owner: 'Sarah Cohen', due: '11/12/2026', status: 'À faire' },
        { task: 'Publier documentation n8n', owner: 'Nadia Benali', due: '12/12/2026', status: 'Validé' },
      ],
    },
  },
  {
    slug: 'rapport-audit-technique',
    name: 'Rapport d’audit & Recommandations',
    description:
      'Rapport d’audit structuré avec score global, constats classés par criticité (Critique, Moyen, Mineur) et feuille de route de remédiation.',
    category: 'Rapports & Certificats',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '15mm', bottom: '18mm', left: '15mm' },
    headerHtml: '',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#59777C;display:flex;justify-content:space-between;padding:4px 15mm 0;border-top:1px solid #DCE7E7;"><span>Audit {{audit.client}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0F172A; margin: 0; font-size: 11px; line-height: 1.5; background: #ffffff; }
.banner { background: #0F172A; color: #ffffff; border-radius: 10px; padding: 20px 22px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
.score-box { background: #0F766E; padding: 10px 16px; border-radius: 8px; text-align: center; }
.score-val { font-size: 24px; font-weight: 800; color: #ffffff; }
.k { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #7FE3CB; }
.summary { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 14px; margin-bottom: 18px; }
table { width: 100%; border-collapse: collapse; }
th { background: #0F766E; color: #ffffff; font-size: 9.5px; text-transform: uppercase; padding: 9px 10px; text-align: left; }
td { padding: 10px; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
.sev { display: inline-block; padding: 2px 7px; border-radius: 4px; font-size: 9.5px; font-weight: 700; background: #FEF3C7; color: #92400E; }`,
    htmlContent: `<div class="banner">
  <div>
    <div class="k">Rapport d’audit technique</div>
    <h1 style="margin:4px 0;font-size:20px;">{{audit.title}}</h1>
    <div style="font-size:10px;color:#CBD5E1;">Client : {{audit.client}} · Auditeur : {{audit.auditor}} · {{audit.date}}</div>
  </div>
  <div class="score-box">
    <div style="font-size:9px;text-transform:uppercase;color:#CCFBF1;">Score global</div>
    <div class="score-val">{{audit.score}}</div>
  </div>
</div>

<div class="summary">
  <strong style="color:#0F766E;">Synthèse :</strong> {{audit.summary}}
</div>

<table>
  <thead>
    <tr>
      <th>Constat identifié</th>
      <th>Criticité</th>
      <th>Recommandation prioritaire</th>
    </tr>
  </thead>
  <tbody>
    {{#each findings}}
    <tr>
      <td><strong>{{this.area}}</strong><br/><span style="font-size:10px;color:#475569;">{{this.detail}}</span></td>
      <td><span class="sev">{{this.severity}}</span></td>
      <td>{{this.action}}</td>
    </tr>
    {{/each}}
  </tbody>
</table>`,
    sampleJson: {
      audit: {
        title: 'Performance Web & Conformité API',
        client: 'VenteDirecte France',
        auditor: 'Cabinet ClairSight',
        date: '05/12/2026',
        score: '84 / 100',
        summary: 'Architecture globalement robuste. Trois optimisations ciblées sur le cache HTTP et la validation des entrées permettront d’atteindre > 95/100.',
      },
      findings: [
        { area: 'Temps de réponse catalogue', detail: 'Requêtes SQL non indexées sur le tri multi-critères', severity: 'Élevée', action: 'Ajouter un index composite et activer un cache 60s' },
        { area: 'En-têtes de sécurité CSP', detail: 'Politique permissive sur les scripts tiers de suivi', severity: 'Moyenne', action: 'Restreindre script-src aux domaines approuvés' },
        { area: 'Compression des images', detail: 'Visuels produits servis en PNG non optimisés', severity: 'Mineure', action: 'Convertir automatiquement en WebP à l’import' },
      ],
    },
  },
  {
    slug: 'badge-billet-evenement',
    name: 'Billet & Pass événementiel nominatif',
    description:
      'E-billet ou accréditation conférence au format paysage : infos participant, horaire, porte d’accès, catégorie de pass et numéro de contrôle.',
    category: 'Rapports & Certificats',
    pageFormat: 'A4',
    orientation: 'landscape',
    margins: { top: '14mm', right: '14mm', bottom: '14mm', left: '14mm' },
    headerHtml: '',
    footerHtml: '',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0D2B30; margin: 0; background: #ffffff; }
.ticket { border: 2px solid #0B3137; border-radius: 14px; overflow: hidden; display: flex; min-height: 155mm; }
.left { flex: 2.2; padding: 28px 32px; display: flex; flex-direction: column; justify-content: space-between; }
.right { flex: 1; background: #0B3137; color: #ffffff; padding: 28px 24px; display: flex; flex-direction: column; justify-content: space-between; border-left: 2px dashed #7FE3CB; }
.k { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.12em; color: #0F766E; }
h1 { font-size: 28px; margin: 8px 0 6px; color: #0B3137; }
.meta { display: flex; gap: 22px; margin-top: 18px; background: #F4F9F9; border: 1px solid #DCE7E7; border-radius: 10px; padding: 14px 16px; }
.ml { font-size: 9px; text-transform: uppercase; color: #59777C; font-weight: 700; }
.mv { font-size: 13px; font-weight: 700; color: #0D2B30; margin-top: 2px; }
.pass-badge { display: inline-block; padding: 5px 12px; border-radius: 6px; background: #10B981; color: #052E24; font-weight: 800; font-size: 11px; text-transform: uppercase; }
.code-box { background: #ffffff; color: #0B3137; border-radius: 8px; padding: 14px; text-align: center; font-family: monospace; font-size: 15px; font-weight: 800; letter-spacing: 0.08em; }`,
    htmlContent: `<div class="ticket">
  <div class="left">
    <div>
      <div class="k">{{event.organizer}} · Billet officiel</div>
      <h1>{{event.name}}</h1>
      <div style="font-size:13px;color:#4B6B70;">{{event.venue}}</div>
      <div class="meta">
        <div><div class="ml">Date &amp; Ouverture</div><div class="mv">{{event.date}}</div></div>
        <div><div class="ml">Accès / Porte</div><div class="mv">{{ticket.gate}}</div></div>
        <div><div class="ml">Place / Zone</div><div class="mv">{{ticket.seat}}</div></div>
      </div>
    </div>
    <div style="border-top:1px solid #DCE7E7;padding-top:14px;display:flex;justify-content:space-between;align-items:flex-end;">
      <div>
        <div class="ml">Participant</div>
        <div style="font-size:18px;font-weight:800;color:#0B3137;">{{attendee.fullName}}</div>
        <div style="font-size:11px;color:#59777C;">{{attendee.company}} · {{attendee.email}}</div>
      </div>
      <div style="font-size:10px;color:#59777C;">Présentez ce billet à l’entrée.</div>
    </div>
  </div>

  <div class="right">
    <div>
      <span class="pass-badge">{{ticket.tier}}</span>
      <div style="font-size:12px;color:#BEE2DF;margin-top:14px;">Commande : {{ticket.orderRef}}</div>
      <div style="font-size:12px;color:#BEE2DF;margin-top:4px;">Valable pour 1 personne</div>
    </div>
    <div>
      <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:#7FE3CB;margin-bottom:6px;">Code de contrôle</div>
      <div class="code-box">{{ticket.code}}</div>
    </div>
  </div>
</div>`,
    sampleJson: {
      event: {
        organizer: 'Paris SaaS Summit',
        name: 'Conférence Produit & Automatisation 2026',
        venue: 'Palais Brongniart · Place de la Bourse, 75002 Paris',
        date: '14 décembre 2026 · 08h30',
      },
      attendee: {
        fullName: 'Camille Deschamps',
        company: 'Horizon Tech',
        email: 'c.deschamps@horizontech.fr',
      },
      ticket: {
        tier: 'Pass VIP Full Access',
        gate: 'Entrée Nord · Guichet B',
        seat: 'Auditorium — Rang 4',
        orderRef: 'ORD-88291',
        code: 'PSS-2026-8829-VIP',
      },
    },
  },
  {
    slug: 'cv-moderne-colonne',
    name: 'CV Moderne Bi-colonne (Tech & Produit)',
    description:
      'CV professionnel deux colonnes avec barre latérale pétrole foncé, coordonnées, compétences clés, langues et expériences chronologiques détaillées.',
    category: 'CV',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' },
    headerHtml: '',
    footerHtml: '',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0F172A; margin: 0; font-size: 10.5px; line-height: 1.5; background: #ffffff; }
.layout { display: flex; min-height: 295mm; }
.aside { width: 33%; background: #0B3137; color: #E2F1F1; padding: 26px 20px; }
.main { width: 67%; padding: 26px 26px; }
.name { font-size: 21px; font-weight: 800; color: #ffffff; line-height: 1.15; margin: 0; }
.role { font-size: 11px; font-weight: 700; color: #7FE3CB; margin-top: 5px; text-transform: uppercase; letter-spacing: 0.05em; }
.ak { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.1em; color: #7FE3CB; border-bottom: 1px solid rgba(255,255,255,0.16); padding-bottom: 4px; margin: 18px 0 8px; }
.aitem { font-size: 10px; color: #D5EBEB; margin-bottom: 5px; }
.skill-tag { display: inline-block; padding: 3px 7px; margin: 0 4px 5px 0; border-radius: 4px; background: rgba(127,227,203,0.15); color: #CCFBF1; font-size: 9.5px; font-weight: 600; }
.mk { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.09em; color: #0F766E; border-bottom: 2px solid #0F766E; padding-bottom: 4px; margin: 18px 0 10px; }
.mk:first-child { margin-top: 0; }
.exp { margin-bottom: 12px; }
.exp-head { display: flex; justify-content: space-between; align-items: baseline; }
.exp-title { font-size: 12px; font-weight: 700; color: #0B3137; }
.exp-date { font-size: 9.5px; font-weight: 700; color: #0F766E; }
.exp-comp { font-size: 10.5px; color: #475569; font-weight: 600; margin-bottom: 3px; }
ul { margin: 4px 0 0; padding-left: 16px; }
li { margin-bottom: 3px; color: #334155; }`,
    htmlContent: `<div class="layout">
  <aside class="aside">
    <h1 class="name">{{profile.fullName}}</h1>
    <div class="role">{{profile.title}}</div>

    <div class="ak">Coordonnées</div>
    <div class="aitem">{{profile.email}}</div>
    <div class="aitem">{{profile.phone}}</div>
    <div class="aitem">{{profile.location}}</div>
    <div class="aitem">{{profile.website}}</div>

    <div class="ak">Compétences clés</div>
    <div>
      {{#each skills}}
      <span class="skill-tag">{{this}}</span>
      {{/each}}
    </div>

    <div class="ak">Langues</div>
    {{#each languages}}
    <div class="aitem"><strong>{{this.name}} :</strong> {{this.level}}</div>
    {{/each}}

    <div class="ak">Formation</div>
    {{#each education}}
    <div class="aitem" style="margin-bottom:8px;">
      <strong>{{this.degree}}</strong><br/>
      <span style="color:#A6CECF;">{{this.school}} · {{this.year}}</span>
    </div>
    {{/each}}
  </aside>

  <main class="main">
    <div class="mk">Profil professionnel</div>
    <p style="margin:0;color:#334155;">{{profile.summary}}</p>

    <div class="mk">Expériences professionnelles</div>
    {{#each experience}}
    <div class="exp">
      <div class="exp-head">
        <span class="exp-title">{{this.role}}</span>
        <span class="exp-date">{{this.period}}</span>
      </div>
      <div class="exp-comp">{{this.company}} · {{this.city}}</div>
      <ul>
        {{#each this.highlights}}
        <li>{{this}}</li>
        {{/each}}
      </ul>
    </div>
    {{/each}}

    <div class="mk">Réalisations marquantes</div>
    <ul>
      {{#each achievements}}
      <li>{{this}}</li>
      {{/each}}
    </ul>
  </main>
</div>`,
    sampleJson: {
      profile: {
        fullName: 'Thomas Garnier',
        title: 'Lead Product Engineer',
        email: 'thomas.garnier@exemple.fr',
        phone: '+33 6 18 44 72 90',
        location: 'Lyon, France',
        website: 'linkedin.com/in/thomas-garnier',
        summary: 'Ingénieur Full-Stack avec 7 ans d’expérience dans la conception de plateformes SaaS B2B à fort trafic (TypeScript, React, Node.js, PostgreSQL) et l’automatisation de workflows documentaires.',
      },
      skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Docker', 'REST API', 'Playwright', 'CI/CD'],
      languages: [
        { name: 'Français', level: 'Langue maternelle' },
        { name: 'Anglais', level: 'Courant (C1)' },
      ],
      education: [
        { degree: 'Master Génie Logiciel', school: 'INSA Lyon', year: '2019' },
        { degree: 'Licence Informatique', school: 'Université Lyon 1', year: '2017' },
      ],
      experience: [
        {
          role: 'Lead Product Engineer',
          company: 'CloudFlow SaaS',
          city: 'Lyon',
          period: '2023 – Présent',
          highlights: [
            'Pilotage technique d’une équipe de 5 développeurs sur le cœur API (99,98 % de disponibilité).',
            'Réduction de 42 % du temps de génération des documents clients via Chromium headless.',
          ],
        },
        {
          role: 'Développeur Full-Stack Senior',
          company: 'DataPulse France',
          city: 'Paris',
          period: '2020 – 2023',
          highlights: [
            'Conception de tableaux de bord analytiques React utilisés par 1 200 entreprises.',
            'Mise en place des tests automatisés et de l’observabilité API.',
          ],
        },
      ],
      achievements: [
        'Intervenant lors du meetup LyonJS sur les architectures TypeScript résilientes (2025).',
        'Auteur d’un outil open-source de validation de schémas JSON (> 1 400 étoiles).',
      ],
    },
  },
  {
    slug: 'cv-executif-direction',
    name: 'CV Exécutif & Direction',
    description:
      'CV sobre et statutaire pleine largeur conçu pour profils cadres, managers et dirigeants : synthèse stratégique, KPI d’impact et parcours.',
    category: 'CV',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '16mm', bottom: '16mm', left: '16mm' },
    headerHtml: '',
    footerHtml: '',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Georgia', serif; color: #1E293B; margin: 0; font-size: 10.5px; line-height: 1.55; background: #ffffff; }
.head { border-bottom: 2.5px solid #0F172A; padding-bottom: 12px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
h1 { font-size: 24px; margin: 0; color: #0F172A; }
.subtitle { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 11px; font-weight: 700; color: #0F766E; text-transform: uppercase; letter-spacing: 0.08em; margin-top: 3px; }
.contact { font-family: 'Helvetica Neue', Arial, sans-serif; text-align: right; font-size: 9.5px; color: #475569; line-height: 1.5; }
.exec-box { font-family: 'Helvetica Neue', Arial, sans-serif; background: #F8FAFC; border-left: 4px solid #0F766E; padding: 11px 14px; margin-bottom: 14px; font-size: 10.5px; color: #334155; }
.kpi-strip { font-family: 'Helvetica Neue', Arial, sans-serif; display: flex; gap: 12px; margin-bottom: 16px; }
.kpi { flex: 1; border: 1px solid #E2E8F0; border-radius: 6px; padding: 9px 11px; text-align: center; }
.kv { font-size: 16px; font-weight: 800; color: #0F172A; }
.kl { font-size: 9px; color: #64748B; text-transform: uppercase; margin-top: 2px; }
h2 { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.09em; color: #0F766E; border-bottom: 1px solid #CBD5E1; padding-bottom: 3px; margin: 14px 0 8px; }
.row { display: flex; justify-content: space-between; font-family: 'Helvetica Neue', Arial, sans-serif; font-weight: 700; color: #0F172A; margin-top: 8px; }
.comp { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 10px; color: #475569; margin-bottom: 3px; }
ul { font-family: 'Helvetica Neue', Arial, sans-serif; margin: 3px 0 8px; padding-left: 16px; }`,
    htmlContent: `<div class="head">
  <div>
    <h1>{{profile.fullName}}</h1>
    <div class="subtitle">{{profile.title}}</div>
  </div>
  <div class="contact">
    {{profile.location}}<br/>{{profile.email}} · {{profile.phone}}<br/>{{profile.linkedin}}
  </div>
</div>

<div class="exec-box">{{profile.summary}}</div>

<div class="kpi-strip">
  {{#each highlights}}
  <div class="kpi">
    <div class="kv">{{this.value}}</div>
    <div class="kl">{{this.label}}</div>
  </div>
  {{/each}}
</div>

<h2>Expérience de direction</h2>
{{#each experience}}
<div class="row">
  <span>{{this.role}} — {{this.company}}</span>
  <span style="color:#0F766E;font-size:10px;">{{this.period}}</span>
</div>
<div class="comp">{{this.scope}}</div>
<ul>
  {{#each this.results}}
  <li>{{this}}</li>
  {{/each}}
</ul>
{{/each}}

<h2>Formation &amp; Gouvernance</h2>
<ul>
  {{#each education}}
  <li><strong>{{this.degree}}</strong> — {{this.school}} ({{this.year}})</li>
  {{/each}}
</ul>`,
    sampleJson: {
      profile: {
        fullName: 'Hélène Beaumont',
        title: 'Directrice des Opérations & Transformation (COO)',
        location: 'Paris, Île-de-France',
        email: 'helene.beaumont@exemple.fr',
        phone: '+33 6 82 14 55 30',
        linkedin: 'linkedin.com/in/helene-beaumont',
        summary: 'Dirigeante avec 14 ans d’expérience dans le pilotage opérationnel d’entreprises technologiques en forte croissance, l’optimisation des marges et la structuration d’équipes européennes.',
      },
      highlights: [
        { value: '18 M€', label: 'Budget P&L piloté' },
        { value: '+34 %', label: 'Croissance ARR 3 ans' },
        { value: '85 pers.', label: 'Équipes encadrées' },
      ],
      experience: [
        {
          role: 'Chief Operating Officer',
          company: 'FinBridge Europe',
          period: '2022 – Présent',
          scope: 'Pilotage Opérations, Customer Success, Juridique & Finance · Paris / Berlin',
          results: [
            'Déploiement de l’automatisation back-office réduisant le coût d’onboarding client de 38 %.',
            'Ouverture de la filiale DACH et recrutement de 30 collaborateurs.',
          ],
        },
        {
          role: 'Directrice Opérations France',
          company: 'Nexia Logistique',
          period: '2017 – 2022',
          scope: 'Pilotage de 4 centres régionaux et relation grands comptes',
          results: [
            'Amélioration de l’EBITDA de 4,5 points en 24 mois par digitalisation des processus.',
          ],
        },
      ],
      education: [
        { degree: 'Executive MBA', school: 'HEC Paris', year: '2018' },
        { degree: 'Master Management & Stratégie', school: 'Université Paris-Dauphine', year: '2012' },
      ],
    },
  },
  {
    slug: 'cv-minimaliste-ats',
    name: 'CV Minimaliste ATS-Friendly',
    description:
      'Gabarit mono-colonne ultra-lisible optimisé pour les systèmes de suivi des candidatures (ATS) et les cabinets de recrutement exigeants.',
    category: 'CV',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '15mm', right: '16mm', bottom: '15mm', left: '16mm' },
    headerHtml: '',
    footerHtml: '',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #111827; margin: 0; font-size: 10.5px; line-height: 1.48; background: #ffffff; }
.center { text-align: center; border-bottom: 1.5px solid #111827; padding-bottom: 10px; margin-bottom: 12px; }
h1 { font-size: 21px; margin: 0; letter-spacing: 0.02em; text-transform: uppercase; }
.role { font-size: 11px; font-weight: 700; color: #374151; margin-top: 2px; }
.coords { font-size: 9.5px; color: #4B5563; margin-top: 4px; }
h2 { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.07em; color: #111827; border-bottom: 1px solid #D1D5DB; padding-bottom: 2px; margin: 12px 0 6px; }
.line { display: flex; justify-content: space-between; font-weight: 700; margin-top: 6px; }
.sub { font-style: italic; font-size: 10px; color: #4B5563; margin-bottom: 2px; }
ul { margin: 2px 0 6px; padding-left: 16px; }
li { margin-bottom: 2px; }`,
    htmlContent: `<div class="center">
  <h1>{{candidate.name}}</h1>
  <div class="role">{{candidate.targetRole}}</div>
  <div class="coords">{{candidate.city}} · {{candidate.phone}} · {{candidate.email}} · {{candidate.linkedin}}</div>
</div>

<h2>Résumé</h2>
<p style="margin:0 0 8px;">{{candidate.summary}}</p>

<h2>Compétences techniques &amp; Méthodologies</h2>
<p style="margin:0 0 8px;"><strong>Outils &amp; Plateformes :</strong> {{skills.tools}}<br/><strong>Expertises :</strong> {{skills.domains}}</p>

<h2>Expériences professionnelles</h2>
{{#each experiences}}
<div class="line">
  <span>{{this.title}} — {{this.company}}</span>
  <span>{{this.dates}}</span>
</div>
<div class="sub">{{this.location}}</div>
<ul>
  {{#each this.bullets}}
  <li>{{this}}</li>
  {{/each}}
</ul>
{{/each}}

<h2>Formation &amp; Certifications</h2>
{{#each education}}
<div class="line">
  <span>{{this.title}} · {{this.institution}}</span>
  <span>{{this.year}}</span>
</div>
{{/each}}`,
    sampleJson: {
      candidate: {
        name: 'Antoine Lefèvre',
        targetRole: 'Chef de Projet CRM & Automatisation Revenue Ops',
        city: 'Bordeaux',
        phone: '+33 6 51 29 03 88',
        email: 'antoine.lefevre@exemple.fr',
        linkedin: 'linkedin.com/in/antoine-lefevre',
        summary: 'Spécialiste RevOps avec 5 ans d’expérience en déploiement HubSpot/Salesforce, intégrations API/n8n et automatisation documentaire B2B.',
      },
      skills: {
        tools: 'HubSpot, Salesforce, n8n, Make, SQL, FlowPDF API, Looker Studio',
        domains: 'Automatisation cycle de vente, Scoring leads, Contrats & Devis automatisés, Pilotage KPI',
      },
      experiences: [
        {
          title: 'Revenue Operations Manager',
          company: 'ScaleUp France',
          dates: '2023 – Présent',
          location: 'Bordeaux',
          bullets: [
            'Automatisation complète de la génération de devis et contrats PDF depuis HubSpot (-75 % de saisie manuelle).',
            'Synchronisation bidirectionnelle CRM/ERP traitant 4 500 transactions par mois.',
          ],
        },
        {
          title: 'Consultant CRM',
          company: 'OptiSales Consulting',
          dates: '2021 – 2023',
          location: 'Toulouse',
          bullets: [
            'Déploiement de workflows commerciaux et tableaux de bord direction pour 18 PME.',
          ],
        },
      ],
      education: [
        { title: 'Master Marketing Digital & Data', institution: 'KEDGE Business School', year: '2021' },
        { title: 'Certification HubSpot Revenue Operations', institution: 'HubSpot Academy', year: '2024' },
      ],
    },
  },
  {
    slug: 'cv-creatif-design',
    name: 'CV Créatif & Direction Artistique',
    description:
      'CV éditorial moderne à en-tête bicolore, blocs de compétences structurés, sélection de projets et format soigné pour métiers créatifs et marketing.',
    category: 'CV',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '12mm', right: '14mm', bottom: '12mm', left: '14mm' },
    headerHtml: '',
    footerHtml: '',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #18181B; margin: 0; font-size: 10.5px; line-height: 1.5; background: #ffffff; }
.hero { background: #0B3137; color: #ffffff; border-radius: 10px; padding: 20px 22px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.name { font-size: 23px; font-weight: 800; letter-spacing: -0.02em; }
.job { font-size: 12px; color: #7FE3CB; font-weight: 700; margin-top: 3px; }
.contact { text-align: right; font-size: 9.5px; color: #D5EBEB; line-height: 1.55; }
.cols { display: flex; gap: 18px; }
.col-l { width: 35%; }
.col-r { width: 65%; }
.card { background: #F5FAFA; border: 1px solid #DCE7E7; border-radius: 8px; padding: 12px; margin-bottom: 12px; }
.k { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #0F766E; margin-bottom: 6px; }
.pill { display: inline-block; padding: 3px 8px; margin: 0 4px 5px 0; border-radius: 5px; background: #E5F5EF; color: #0B3137; font-size: 9.5px; font-weight: 700; }
.exp-item { border-left: 2px solid #0F766E; padding-left: 11px; margin-bottom: 13px; }
.exp-role { font-size: 12px; font-weight: 700; color: #0B3137; }
.exp-meta { font-size: 9.5px; color: #0F766E; font-weight: 700; margin-bottom: 3px; }`,
    htmlContent: `<div class="hero">
  <div>
    <div class="name">{{profile.name}}</div>
    <div class="job">{{profile.role}}</div>
  </div>
  <div class="contact">
    {{profile.city}}<br/>{{profile.email}}<br/>{{profile.portfolio}}
  </div>
</div>

<div class="cols">
  <div class="col-l">
    <div class="card">
      <div class="k">À propos</div>
      <div style="font-size:10px;color:#3F6368;">{{profile.bio}}</div>
    </div>
    <div class="card">
      <div class="k">Outils &amp; Savoir-faire</div>
      {{#each tools}}
      <span class="pill">{{this}}</span>
      {{/each}}
    </div>
    <div class="card">
      <div class="k">Formation</div>
      {{#each education}}
      <div style="margin-bottom:6px;font-size:10px;">
        <strong>{{this.title}}</strong><br/><span style="color:#59777C;">{{this.school}} · {{this.year}}</span>
      </div>
      {{/each}}
    </div>
  </div>

  <div class="col-r">
    <div class="k" style="margin-bottom:10px;">Parcours professionnel</div>
    {{#each experiences}}
    <div class="exp-item">
      <div class="exp-role">{{this.role}} · {{this.company}}</div>
      <div class="exp-meta">{{this.period}}</div>
      <div style="color:#334155;">{{this.description}}</div>
    </div>
    {{/each}}

    <div class="k" style="margin:14px 0 8px;">Projets sélectionnés</div>
    {{#each projects}}
    <div class="card" style="margin-bottom:8px;">
      <strong>{{this.title}}</strong> — <span style="color:#4B6B70;">{{this.impact}}</span>
    </div>
    {{/each}}
  </div>
</div>`,
    sampleJson: {
      profile: {
        name: 'Léa Fontaine',
        role: 'Brand & Product Designer Senior',
        city: 'Nantes · France',
        email: 'lea.fontaine@exemple.fr',
        portfolio: 'leafontaine.design',
        bio: 'Designer multidisciplinaire spécialisée en systèmes de design SaaS, identités éditoriales et maquettes documentaires haute lisibilité.',
      },
      tools: ['Figma', 'Design Systems', 'Illustrator', 'HTML/CSS Print', 'Motion UI', 'Prototypage'],
      education: [
        { title: 'DNSEP Design Graphique', school: 'Beaux-Arts de Nantes', year: '2019' },
      ],
      experiences: [
        { role: 'Lead Product Designer', company: 'Atelier Pixel', period: '2023 – Présent', description: 'Refonte complète du design system produit et création d’une librairie de 20 modèles éditoriaux B2B.' },
        { role: 'UI/UX Designer', company: 'Studio Nord-Ouest', period: '2020 – 2023', description: 'Conception d’interfaces web et tableaux de bord financiers pour grands comptes.' },
      ],
      projects: [
        { title: 'Design System SaaS B2B', impact: 'Adoption sur 4 produits et gain de 40 % en vélocité front-end.' },
        { title: 'Identité visuelle FlowBrand', impact: 'Charte print/web complète déployée sur 12 marchés.' },
      ],
    },
  },
  {
    slug: 'cv-ingenieur-academique',
    name: 'CV Ingénieur & Projets techniques',
    description:
      'CV orienté R&D, ingénierie et data : matrice de compétences par domaine, projets techniques chiffrés, publications et certifications.',
    category: 'CV',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '14mm', right: '15mm', bottom: '14mm', left: '15mm' },
    headerHtml: '',
    footerHtml: '',
    cssContent: `/* flowpdf-studio-v3 */
* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0F172A; margin: 0; font-size: 10.5px; line-height: 1.48; background: #ffffff; }
.top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #1E3A5F; padding-bottom: 10px; margin-bottom: 12px; }
h1 { font-size: 21px; margin: 0; color: #1E3A5F; }
.sub { font-size: 11px; font-weight: 700; color: #0F766E; margin-top: 2px; }
.coords { text-align: right; font-size: 9.5px; color: #475569; }
.stack-grid { display: flex; gap: 10px; margin-bottom: 12px; }
.stack-box { flex: 1; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 6px; padding: 8px 10px; font-size: 9.5px; }
.sk { font-weight: 800; color: #1E3A5F; text-transform: uppercase; font-size: 8.5px; margin-bottom: 3px; }
h2 { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #1E3A5F; border-bottom: 1px solid #CBD5E1; padding-bottom: 3px; margin: 12px 0 7px; }
.exp-h { display: flex; justify-content: space-between; font-weight: 700; color: #0F172A; }
ul { margin: 3px 0 8px; padding-left: 16px; }`,
    htmlContent: `<div class="top">
  <div>
    <h1>{{profile.name}}</h1>
    <div class="sub">{{profile.title}}</div>
  </div>
  <div class="coords">
    {{profile.email}} · {{profile.phone}}<br/>
    {{profile.city}} · {{profile.github}}
  </div>
</div>

<div class="stack-grid">
  {{#each stack}}
  <div class="stack-box">
    <div class="sk">{{this.category}}</div>
    <div>{{this.items}}</div>
  </div>
  {{/each}}
</div>

<h2>Expériences d’ingénierie</h2>
{{#each experiences}}
<div class="exp-h">
  <span>{{this.role}} · {{this.company}}</span>
  <span style="color:#1E3A5F;font-size:9.5px;">{{this.period}}</span>
</div>
<ul>
  {{#each this.points}}
  <li>{{this}}</li>
  {{/each}}
</ul>
{{/each}}

<h2>Projets R&amp;D &amp; Publications</h2>
<ul>
  {{#each projects}}
  <li><strong>{{this.name}} ({{this.year}}) :</strong> {{this.summary}}</li>
  {{/each}}
</ul>

<h2>Formation</h2>
<ul>
  {{#each education}}
  <li><strong>{{this.degree}}</strong> — {{this.school}} ({{this.year}})</li>
  {{/each}}
</ul>`,
    sampleJson: {
      profile: {
        name: 'Karim Mansouri',
        title: 'Ingénieur Data & Systèmes Distribués',
        email: 'karim.mansouri@exemple.fr',
        phone: '+33 6 77 31 40 25',
        city: 'Grenoble, France',
        github: 'github.com/kmansouri',
      },
      stack: [
        { category: 'Langages', items: 'Python, Go, TypeScript, SQL' },
        { category: 'Data & Cloud', items: 'PostgreSQL, Kafka, Docker, Kubernetes' },
        { category: 'IA & Traitement', items: 'PyTorch, OCR, Pipelines ETL' },
      ],
      experiences: [
        {
          role: 'Ingénieur Systèmes & Data',
          company: 'AlpinCloud Lab',
          period: '2022 – Présent',
          points: [
            'Conception d’un pipeline d’extraction documentaire traitant 120 000 PDF/jour.',
            'Optimisation de requêtes PostgreSQL réduisant la latence p99 de 1,4s à 180ms.',
          ],
        },
        {
          role: 'Ingénieur R&D Junior',
          company: 'VisionSoft',
          period: '2020 – 2022',
          points: [
            'Développement de services Go haute concurrence et automatisation de déploiements.',
          ],
        },
      ],
      projects: [
        { name: 'DocStream Engine', year: '2025', summary: 'Moteur asynchrone de génération de lots PDF et archivage ZIP distribué.' },
        { name: 'Article IEEE Cloud', year: '2023', summary: 'Ordonnancement dynamique de tâches headless en environnement conteneurisé.' },
      ],
      education: [
        { degree: 'Diplôme d’Ingénieur Informatique & Mathématiques Appliquées', school: 'Grenoble INP — Ensimag', year: '2020' },
      ],
    },
  },
];

export const INITIAL_USER_STARTER_SLUGS = [
  'facture-b2b-pro',
  'devis-commercial-pro',
  'rapport-executif-mensuel',
  'cv-moderne-colonne',
] as const;
