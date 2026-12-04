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
      'Facture complète prête à facturer : en-tête entreprise, échéance, tableau TVA multi-lignes, récapitulatif TTC, IBAN et mentions légales.',
    category: 'Facturation',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '14mm', bottom: '18mm', left: '14mm' },
    headerHtml:
      '<div style="width:100%;font-size:8.5px;color:#64748b;display:flex;justify-content:space-between;padding:0 14mm;"><span>{{company.name}}</span><span>Facture {{invoice.number}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#64748b;display:flex;justify-content:space-between;padding:0 14mm;border-top:1px solid #e2e8f0;padding-top:4px;"><span>{{company.name}} · SIRET {{company.siret}} · TVA {{company.vatNumber}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0f172a; margin: 0; font-size: 11px; line-height: 1.48; }
.top-band { background: #0f172a; color: #ffffff; padding: 20px 24px; border-radius: 8px; display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; }
.brand-name { font-size: 17px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 4px; }
.brand-sub { font-size: 10px; color: #cbd5e1; margin: 0; line-height: 1.5; }
.doc-badge { text-align: right; }
.doc-type { font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #93c5fd; font-weight: 700; }
.doc-num { font-size: 20px; font-weight: 700; margin: 2px 0 4px; letter-spacing: -0.02em; }
.doc-status { display: inline-block; padding: 3px 8px; border-radius: 4px; background: #1e293b; border: 1px solid #334155; color: #e2e8f0; font-size: 10px; font-weight: 600; }
.meta-strip { display: flex; gap: 12px; margin-bottom: 18px; }
.meta-item { flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 9px 12px; }
.meta-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; font-weight: 600; }
.meta-value { font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 2px; font-variant-numeric: tabular-nums; }
.parties { display: flex; gap: 16px; margin-bottom: 20px; }
.party-card { flex: 1; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 14px; }
.party-title { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #2563eb; margin-bottom: 6px; }
.party-name { font-size: 12.5px; font-weight: 700; color: #0f172a; margin-bottom: 3px; }
.party-lines { font-size: 10.5px; color: #475569; line-height: 1.5; }
table.items { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
table.items thead th { background: #f1f5f9; color: #334155; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 700; padding: 9px 10px; text-align: left; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; }
table.items tbody td { padding: 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
table.items tbody tr:nth-child(even) { background: #fafbfc; }
.item-title { font-weight: 600; color: #0f172a; }
.item-desc { font-size: 10px; color: #64748b; margin-top: 2px; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.bottom-grid { display: flex; gap: 20px; align-items: flex-start; margin-top: 6px; }
.bank-box { flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 14px; font-size: 10.5px; }
.bank-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; margin-bottom: 6px; }
.bank-row { display: flex; justify-content: space-between; padding: 2px 0; color: #475569; }
.bank-row strong { color: #0f172a; font-family: monospace; font-size: 10.5px; }
.totals-box { width: 250px; border: 1px solid #e2e8f0; border-radius: 6px; overflow: hidden; }
.total-line { display: flex; justify-content: space-between; padding: 8px 12px; font-size: 11px; border-bottom: 1px solid #f1f5f9; color: #334155; font-variant-numeric: tabular-nums; }
.total-grand { display: flex; justify-content: space-between; padding: 11px 12px; background: #0f172a; color: #ffffff; font-size: 13.5px; font-weight: 700; font-variant-numeric: tabular-nums; }
.legal { margin-top: 20px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 9.5px; color: #64748b; line-height: 1.5; }`,
    htmlContent: `<div class="top-band">
  <div>
    <div class="brand-name">{{company.name}}</div>
    <p class="brand-sub">{{company.address}}<br/>{{company.email}} · {{company.phone}}</p>
  </div>
  <div class="doc-badge">
    <div class="doc-type">Facture commerciale</div>
    <div class="doc-num">{{invoice.number}}</div>
    {{#if invoice.status}}<span class="doc-status">{{invoice.status}}</span>{{/if}}
  </div>
</div>

<div class="meta-strip">
  <div class="meta-item">
    <div class="meta-label">Date d’émission</div>
    <div class="meta-value">{{invoice.issueDate}}</div>
  </div>
  <div class="meta-item">
    <div class="meta-label">Date d’échéance</div>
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

<div class="parties">
  <div class="party-card">
    <div class="party-title">Émetteur</div>
    <div class="party-name">{{company.name}}</div>
    <div class="party-lines">
      {{company.address}}<br/>
      SIRET : {{company.siret}}<br/>
      TVA : {{company.vatNumber}}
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
    <div class="bank-row"><span>Référence virement</span><strong>{{invoice.number}}</strong></div>
  </div>

  <div class="totals-box">
    <div class="total-line"><span>Sous-total HT</span><span>{{totals.subtotal}} €</span></div>
    {{#if totals.discount}}<div class="total-line"><span>Remise commerciale</span><span>-{{totals.discount}} €</span></div>{{/if}}
    <div class="total-line"><span>TVA ({{totals.taxRate}} %)</span><span>{{totals.taxAmount}} €</span></div>
    <div class="total-grand"><span>Total TTC</span><span>{{totals.grandTotal}} €</span></div>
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
        issueDate: '04 décembre 2026',
        dueDate: '03 janvier 2027',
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
      'Proposition commerciale structurée avec périmètre projet, tableau chiffré, planning de livraison et encart « Bon pour accord » avec signature.',
    category: 'Commercial',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '14mm', bottom: '18mm', left: '14mm' },
    headerHtml:
      '<div style="width:100%;font-size:8.5px;color:#64748b;display:flex;justify-content:space-between;padding:0 14mm;"><span>{{company.name}}</span><span>Devis {{quote.number}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#64748b;display:flex;justify-content:space-between;padding:0 14mm;border-top:1px solid #e2e8f0;padding-top:4px;"><span>Valable jusqu’au {{quote.validUntil}} · {{company.email}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0f172a; margin: 0; font-size: 11px; line-height: 1.5; }
.header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 16px; border-bottom: 3px solid #2563eb; margin-bottom: 18px; }
.company { font-size: 16px; font-weight: 700; color: #0f172a; }
.company-meta { font-size: 10px; color: #475569; margin-top: 3px; }
.quote-meta { text-align: right; }
.quote-label { font-size: 10px; font-weight: 700; color: #2563eb; text-transform: uppercase; letter-spacing: 0.08em; }
.quote-num { font-size: 20px; font-weight: 700; color: #0f172a; margin: 2px 0; }
.quote-dates { font-size: 10px; color: #475569; }
.hero-box { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 12px 14px; margin-bottom: 18px; display: flex; justify-content: space-between; gap: 16px; }
.hero-left { flex: 1.3; }
.hero-right { flex: 1; border-left: 1px solid #bfdbfe; padding-left: 14px; }
.section-kicker { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #1d4ed8; margin-bottom: 4px; }
.project-title { font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 3px; }
.muted { font-size: 10.5px; color: #334155; }
table.quote-table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
table.quote-table th { background: #0f172a; color: #ffffff; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.04em; padding: 9px 10px; text-align: left; }
table.quote-table td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.split { display: flex; gap: 18px; align-items: flex-start; margin-bottom: 18px; }
.milestones { flex: 1; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 14px; }
.milestone-item { display: flex; justify-content: space-between; padding: 5px 0; border-bottom: 1px dashed #e2e8f0; font-size: 10.5px; }
.milestone-item:last-child { border-bottom: none; }
.totals { width: 245px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px; }
.t-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 11px; font-variant-numeric: tabular-nums; }
.t-total { border-top: 2px solid #0f172a; margin-top: 6px; padding-top: 8px; font-weight: 700; font-size: 13.5px; color: #0f172a; }
.deposit { font-size: 10px; color: #1d4ed8; font-weight: 600; margin-top: 6px; padding-top: 6px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; }
.signature-box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 14px; display: flex; justify-content: space-between; gap: 20px; background: #ffffff; }
.sig-col { flex: 1; }
.sig-area { height: 54px; border-bottom: 1px dashed #94a3b8; margin-top: 8px; }`,
    htmlContent: `<div class="header">
  <div>
    <div class="company">{{company.name}}</div>
    <div class="company-meta">{{company.address}}<br/>{{company.email}} · {{company.phone}} · SIRET {{company.siret}}</div>
  </div>
  <div class="quote-meta">
    <div class="quote-label">Devis</div>
    <div class="quote-num">{{quote.number}}</div>
    <div class="quote-dates">Émis le {{quote.issueDate}}<br/>Valable jusqu’au <strong>{{quote.validUntil}}</strong></div>
  </div>
</div>

<div class="hero-box">
  <div class="hero-left">
    <div class="section-kicker">Objet de la proposition</div>
    <div class="project-title">{{quote.subject}}</div>
    <div class="muted">{{quote.summary}}</div>
  </div>
  <div class="hero-right">
    <div class="section-kicker">Destinataire</div>
    <div class="project-title">{{client.name}}</div>
    <div class="muted">{{client.contact}}<br/>{{client.address}}<br/>{{client.email}}</div>
  </div>
</div>

<table class="quote-table">
  <thead>
    <tr>
      <th>Prestation &amp; livrables</th>
      <th class="num">Qté</th>
      <th class="num">Tarif HT</th>
      <th class="num">Total HT</th>
    </tr>
  </thead>
  <tbody>
    {{#each items}}
    <tr>
      <td>
        <strong>{{this.title}}</strong>
        {{#if this.description}}<div style="font-size:10px;color:#64748b;margin-top:2px;">{{this.description}}</div>{{/if}}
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
    <div class="section-kicker" style="margin-bottom:6px;">Planning prévisionnel</div>
    {{#each milestones}}
    <div class="milestone-item">
      <span><strong>{{this.phase}}</strong> — {{this.deliverable}}</span>
      <span style="color:#475569;">{{this.delay}}</span>
    </div>
    {{/each}}
  </div>

  <div class="totals">
    <div class="t-row"><span>Total HT</span><span>{{totals.subtotal}} €</span></div>
    <div class="t-row"><span>TVA ({{totals.taxRate}} %)</span><span>{{totals.taxAmount}} €</span></div>
    <div class="t-row t-total"><span>Total TTC</span><span>{{totals.grandTotal}} €</span></div>
    <div class="deposit"><span>Acompte à la commande (30 %)</span><span>{{totals.deposit}} €</span></div>
  </div>
</div>

<div class="signature-box">
  <div class="sig-col">
    <div class="section-kicker">Conditions commerciales</div>
    <div class="muted">{{quote.conditions}}</div>
  </div>
  <div class="sig-col">
    <div class="section-kicker">Bon pour accord (Client)</div>
    <div class="muted">Date, signature et mention manuscrite « Bon pour accord » :</div>
    <div class="sig-area"></div>
  </div>
</div>`,
    sampleJson: {
      company: {
        name: 'Krestya Digital Studio',
        address: '24 Rue du Faubourg Poissonnière, 75010 Paris',
        email: 'contact@krestya.com',
        phone: '+33 1 76 40 12 90',
        siret: '904 118 450 00021',
      },
      client: {
        name: 'Groupe Meridien SAS',
        contact: 'Thomas Vasseur · Directeur des Opérations',
        address: '12 Cours Lafayette, 69003 Lyon',
        email: 't.vasseur@meridien-groupe.fr',
      },
      quote: {
        number: 'DEV-2026-114',
        issueDate: '04 décembre 2026',
        validUntil: '03 janvier 2027',
        subject: 'Automatisation de la génération de devis & factures PDF',
        summary:
          'Mise en place d’un pipeline complet entre votre CRM, n8n et l’API FlowPDF pour éditer et archiver vos documents clients automatiquement.',
        conditions:
          'Acompte de 30 % à la signature, solde de 70 % à la mise en production. Délai garanti après réception des accès.',
      },
      items: [
        {
          title: 'Atelier cadrage & maquettes documentaires',
          description: 'Conception de 3 gabarits HTML/CSS haute précision (Devis, Facture, Avoir)',
          qty: 2,
          unit: 'j',
          unitPrice: '750,00',
          total: '1 500,00',
        },
        {
          title: 'Développement workflows n8n & intégration API',
          description: 'Connexion webhook CRM, génération binaire PDF, archivage Drive et envoi e-mail',
          qty: 3,
          unit: 'j',
          unitPrice: '800,00',
          total: '2 400,00',
        },
        {
          title: 'Recette, documentation & transfert de compétences',
          description: 'Jeux de tests, monitoring d’erreurs et formation administrateur',
          qty: 1,
          unit: 'forfait',
          unitPrice: '600,00',
          total: '600,00',
        },
      ],
      milestones: [
        { phase: 'Semaine 1', deliverable: 'Validation des gabarits PDF', delay: 'J+5' },
        { phase: 'Semaine 2', deliverable: 'Déploiement n8n & tests bout en bout', delay: 'J+12' },
        { phase: 'Semaine 3', deliverable: 'Mise en production & formation', delay: 'J+15' },
      ],
      totals: {
        subtotal: '4 500,00',
        taxRate: '20',
        taxAmount: '900,00',
        grandTotal: '5 400,00',
        deposit: '1 620,00',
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
      '<div style="width:100%;font-size:8.5px;color:#64748b;display:flex;justify-content:space-between;padding:0 14mm;"><span>{{buyer.name}}</span><span>Bon {{order.number}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#64748b;display:flex;justify-content:space-between;padding:0 14mm;"><span>Service Achats &amp; Logistique · {{buyer.email}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0f172a; margin: 0; font-size: 11px; line-height: 1.48; }
.header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px; }
.title { font-size: 20px; font-weight: 700; margin: 0; }
.subtitle { font-size: 10.5px; color: #475569; margin: 3px 0 0; }
.ref-box { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 14px; text-align: right; }
.ref-label { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; }
.ref-num { font-size: 15px; font-weight: 700; font-family: monospace; color: #0f172a; }
.grid-2 { display: flex; gap: 16px; margin-bottom: 16px; }
.box { flex: 1; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 14px; }
.box-title { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 5px; margin-bottom: 8px; }
.logistics-bar { display: flex; gap: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; margin-bottom: 18px; }
.log-col { flex: 1; }
.log-k { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 600; }
.log-v { font-size: 11px; font-weight: 700; color: #0f172a; margin-top: 2px; }
table.sku { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
table.sku th { background: #0f172a; color: #ffffff; font-size: 9.5px; text-transform: uppercase; padding: 8px 10px; text-align: left; }
table.sku td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; }
.mono { font-family: monospace; font-size: 10.5px; }
.num { text-align: right; font-variant-numeric: tabular-nums; }
.instructions { background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; padding: 10px 14px; font-size: 10.5px; color: #78350f; margin-bottom: 18px; }
.receipt { display: flex; gap: 16px; }
.receipt-col { flex: 1; border: 1px solid #cbd5e1; border-radius: 6px; padding: 12px 14px; min-height: 92px; }`,
    htmlContent: `<div class="header">
  <div>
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
      <td class="num">{{this.total}} €</td>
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
    <div style="font-size:10px;color:#64748b;">Date d’expédition &amp; cachet :</div>
  </div>
  <div class="receipt-col">
    <div class="box-title">Réception Entrepôt / Client</div>
    <div style="font-size:10px;color:#64748b;">Nom, date, heure et réserves éventuelles :</div>
  </div>
</div>`,
    sampleJson: {
      buyer: {
        name: 'Nordic Supply France',
        email: 'achats@nordic-supply.fr',
      },
      order: {
        number: 'CMD-2026-8841',
        date: '04 décembre 2026',
        expectedDelivery: '08 décembre 2026',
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
      'Quittance / reçu transactionnel sobre avec montant acquitté, moyen de paiement, référence facture associée et détail des articles réglés.',
    category: 'Facturation',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '18mm', right: '16mm', bottom: '18mm', left: '16mm' },
    headerHtml: '',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#64748b;text-align:center;">Reçu électronique généré par {{merchant.name}} · {{merchant.email}}</div>',
    cssContent: `* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0f172a; margin: 0; font-size: 11.5px; line-height: 1.5; }
.card { border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; }
.banner { background: #ecfdf5; border-bottom: 1px solid #a7f3d0; padding: 20px 24px; display: flex; justify-content: space-between; align-items: center; }
.paid-tag { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #047857; }
.title { font-size: 20px; font-weight: 700; color: #064e3b; margin: 2px 0 0; }
.amount-box { text-align: right; }
.amount-label { font-size: 10px; color: #065f46; }
.amount-val { font-size: 24px; font-weight: 700; color: #064e3b; font-variant-numeric: tabular-nums; }
.body { padding: 22px 24px; }
.meta-grid { display: flex; flex-wrap: wrap; gap: 14px; padding-bottom: 18px; border-bottom: 1px solid #e2e8f0; margin-bottom: 18px; }
.meta-cell { width: 47%; }
.k { font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; font-weight: 600; }
.v { font-size: 11.5px; font-weight: 600; color: #0f172a; margin-top: 2px; }
table.detail { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
table.detail th { text-align: left; font-size: 9.5px; text-transform: uppercase; color: #64748b; border-bottom: 1px solid #cbd5e1; padding: 8px 6px; }
table.detail td { padding: 9px 6px; border-bottom: 1px solid #f1f5f9; }
.num { text-align: right; font-variant-numeric: tabular-nums; }
.summary-total { display: flex; justify-content: flex-end; gap: 28px; font-size: 13px; font-weight: 700; padding-top: 8px; border-top: 2px solid #0f172a; }
.foot-note { margin-top: 20px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; font-size: 10px; color: #475569; }`,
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
          <td>{{this.label}}</td>
          <td class="num" style="font-family:monospace;">{{this.reference}}</td>
          <td class="num"><strong>{{this.amount}} €</strong></td>
        </tr>
        {{/each}}
      </tbody>
    </table>

    <div class="summary-total">
      <span>Total acquitté</span>
      <span>{{receipt.amountPaid}} €</span>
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
        email: 'billing@flowpdfapi.krestya.com',
      },
      customer: {
        name: 'Agence Claire & Co',
        email: 'finance@claire-co.fr',
      },
      receipt: {
        number: 'REC-2026-9921',
        paidAt: '04 décembre 2026 à 14:22',
        method: 'Carte Visa •••• 4812',
        transactionId: 'TXN-8F31A90C',
        amountPaid: '588,00',
      },
      items: [
        { label: 'Abonnement annuel Plan Équipe (12 mois)', reference: 'FAC-2026-0399', amount: '490,00' },
        { label: 'Pack volume complémentaire (25 000 PDF)', reference: 'FAC-2026-0402', amount: '98,00' },
      ],
    },
  },
  {
    slug: 'rapport-executif-mensuel',
    name: 'Rapport exécutif & KPI mensuel',
    description:
      'Compte-rendu de direction avec cartes KPI, tableau comparatif objectifs/réalisé, faits marquants et plan d’action du mois suivant.',
    category: 'Rapports',
    pageFormat: 'A4',
    orientation: 'portrait',
    margins: { top: '16mm', right: '15mm', bottom: '18mm', left: '15mm' },
    headerHtml:
      '<div style="width:100%;font-size:8.5px;color:#64748b;display:flex;justify-content:space-between;padding:0 15mm;"><span>{{report.organization}}</span><span>{{report.period}}</span></div>',
    footerHtml:
      '<div style="width:100%;font-size:8.5px;color:#64748b;display:flex;justify-content:space-between;padding:0 15mm;border-top:1px solid #e2e8f0;padding-top:4px;"><span>Document interne — {{report.author}}</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
    cssContent: `* { box-sizing: border-box; }
body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #0f172a; margin: 0; font-size: 11px; line-height: 1.55; }
.cover { border-bottom: 3px solid #0f172a; padding-bottom: 14px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
.kicker { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #2563eb; }
h1 { font-size: 22px; margin: 3px 0 4px; letter-spacing: -0.02em; }
.subtitle { font-size: 10.5px; color: #475569; margin: 0; }
.kpi-grid { display: flex; gap: 12px; margin-bottom: 18px; }
.kpi { flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; }
.kpi-label { font-size: 9.5px; text-transform: uppercase; color: #64748b; font-weight: 600; }
.kpi-value { font-size: 20px; font-weight: 700; color: #0f172a; margin-top: 4px; font-variant-numeric: tabular-nums; }
.kpi-delta { font-size: 10px; font-weight: 600; color: #047857; margin-top: 2px; }
.callout { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 12px 14px; margin-bottom: 18px; }
.callout-title { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #1d4ed8; margin-bottom: 4px; }
h2 { font-size: 13.5px; font-weight: 700; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 5px; margin: 18px 0 10px; }
table.perf { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
table.perf th { background: #f1f5f9; font-size: 9.5px; text-transform: uppercase; color: #475569; padding: 8px 10px; text-align: left; border-bottom: 1px solid #cbd5e1; }
table.perf td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
.num { text-align: right; font-variant-numeric: tabular-nums; }
ul.clean { margin: 0; padding-left: 18px; }
ul.clean li { margin-bottom: 6px; }`,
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
      <td class="num" style="font-weight:700;color:#047857;">{{this.variance}}</td>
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
      'Attestation nominative au format A4 paysage avec double encadrement, identifiant de vérification, durée de formation et double signature.',
    category: 'Certificats',
    pageFormat: 'A4',
    orientation: 'landscape',
    margins: { top: '12mm', right: '12mm', bottom: '12mm', left: '12mm' },
    headerHtml: '',
    footerHtml: '',
    cssContent: `* { box-sizing: border-box; }
body { font-family: 'Georgia', serif; color: #0f172a; margin: 0; }
.outer { border: 3px solid #0f172a; padding: 8px; height: 176mm; }
.inner { border: 1px solid #94a3b8; height: 100%; padding: 30px 44px; display: flex; flex-direction: column; justify-content: space-between; text-align: center; background: #ffffff; }
.issuer { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.16em; color: #1d4ed8; }
h1 { font-size: 32px; font-weight: 700; letter-spacing: 0.02em; margin: 10px 0 8px; color: #0f172a; }
.lead { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 12.5px; color: #475569; margin: 0; }
.recipient { font-size: 30px; font-weight: 700; color: #0f172a; margin: 14px 0 10px; border-bottom: 1.5px solid #cbd5e1; display: inline-block; padding: 0 28px 6px; }
.desc { font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 13px; color: #334155; max-width: 620px; margin: 0 auto; line-height: 1.65; }
.footer-grid { display: flex; justify-content: space-between; align-items: flex-end; font-family: 'Helvetica Neue', Arial, sans-serif; font-size: 11px; color: #475569; text-align: left; border-top: 1px solid #e2e8f0; padding-top: 16px; }
.sig-block { text-align: right; }
.sig-line { width: 190px; border-top: 1px solid #0f172a; margin-left: auto; margin-bottom: 6px; }
.cert-id { font-family: monospace; font-size: 10px; color: #64748b; margin-top: 4px; }`,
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
        <strong style="color:#0f172a;">{{issuer.signatory}}</strong><br/>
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
        completedAt: '04 décembre 2026',
        credentialId: 'CERT-2026-FR-88412',
      },
    },
  },
];
