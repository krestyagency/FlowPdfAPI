import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  FileArchive,
  Layers,
  Play,
  RefreshCw,
  Trash2,
  Upload,
  Webhook,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import {
  AlertBanner,
  Button,
  ConfirmModal,
  EmptyState,
  SectionCard,
  SelectInput,
  TextInput,
} from '../components/ui/Primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError, apiRequest, downloadProtectedFile } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { BatchJob, PdfTemplate } from '../types.ts';

const SAMPLE_CSV = `title;client.name;invoice.number;total
Facture Alpha;Studio Horizon SARL;FAC-2026-101;432,00 €
Facture Beta;Atelier Lumière SAS;FAC-2026-102;1 240,00 €
Facture Gamma;Maison Valmont;FAC-2026-103;890,00 €`;

const SAMPLE_HTML_TEMPLATE = `<div style="font-family: Arial, sans-serif; color: #0D2B30; padding: 12px;">
  <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0F766E; padding-bottom:12px;">
    <div>
      <h1 style="margin:0; font-size:20px; color:#0F766E;">FACTURE {{invoice.number}}</h1>
      <p style="margin:4px 0 0; font-size:12px; color:#527075;">Client : <strong>{{client.name}}</strong></p>
    </div>
    <div>{{qr invoice.number size=76}}</div>
  </div>
  <p style="margin-top:20px; font-size:14px;">Montant total TTC : <strong>{{total}}</strong></p>
  <div style="margin-top:16px;">{{barcode invoice.number format="code128" height=40}}</div>
</div>`;

const SAMPLE_JSON_ITEMS = JSON.stringify(
  [
    {
      title: 'Facture Alpha',
      data: { client: { name: 'Studio Horizon SARL' }, invoice: { number: 'FAC-2026-101' }, total: '432,00 €' },
    },
    {
      title: 'Facture Beta',
      data: { client: { name: 'Atelier Lumière SAS' }, invoice: { number: 'FAC-2026-102' }, total: '1 240,00 €' },
    },
    {
      title: 'Facture Gamma',
      data: { client: { name: 'Maison Valmont' }, invoice: { number: 'FAC-2026-103' }, total: '890,00 €' },
    },
  ],
  null,
  2
);

function setNestedKey(target: Record<string, unknown>, dottedKey: string, value: string): void {
  const cleanKey = dottedKey.trim();
  if (!cleanKey) return;
  const parts = cleanKey.split('.').filter(Boolean);
  if (parts.some((p) => p === '__proto__' || p === 'constructor' || p === 'prototype')) return;

  let current: Record<string, unknown> = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const seg = parts[i];
    if (!current[seg] || typeof current[seg] !== 'object' || Array.isArray(current[seg])) {
      current[seg] = {};
    }
    current = current[seg] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]] = value;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseCsvToBatchItems(
  csvText: string
): Array<{ title?: string; data: Record<string, unknown> }> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('Le CSV doit contenir une ligne d’en-tête et au moins une ligne de données.');
  }

  const headerLine = lines[0];
  const semicolonCount = (headerLine.match(/;/g) || []).length;
  const commaCount = (headerLine.match(/,/g) || []).length;
  const delimiter = semicolonCount >= commaCount ? ';' : ',';

  const headers = splitCsvLine(headerLine, delimiter);
  if (headers.length === 0 || headers.every((h) => !h)) {
    throw new Error('En-têtes CSV invalides.');
  }

  return lines.slice(1, 101).map((line, rowIdx) => {
    const values = splitCsvLine(line, delimiter);
    const data: Record<string, unknown> = {};
    let title: string | undefined;

    headers.forEach((header, colIdx) => {
      const val = values[colIdx] ?? '';
      if (header.toLowerCase() === 'title' || header.toLowerCase() === 'titre') {
        if (val) title = val;
      } else {
        setNestedKey(data, header, val);
      }
    });

    if (!title) {
      title = values[0] || `Document #${rowIdx + 1}`;
    }

    return { title, data };
  });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function BatchesPage() {
  const { notify } = useToast();
  const { user, refreshUser } = useAuth();
  const { navigate } = useRouter();
  const isTrialExpired =
    user?.role !== 'admin' &&
    user?.trial?.status !== 'exempt' &&
    Boolean(user?.trial?.isExpired);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [templates, setTemplates] = useState<PdfTemplate[]>([]);
  const [batches, setBatches] = useState<BatchJob[]>([]);
  const [loading, setLoading] = useState(true);

  const [batchName, setBatchName] = useState('Facturation mensuelle');
  const [sourceMode, setSourceMode] = useState<'template' | 'html'>('html');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [rawHtml, setRawHtml] = useState(SAMPLE_HTML_TEMPLATE);

  const [inputMode, setInputMode] = useState<'csv' | 'json'>('csv');
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [jsonItemsText, setJsonItemsText] = useState(SAMPLE_JSON_ITEMS);

  const [pageFormat, setPageFormat] = useState<'A4' | 'Letter' | 'Legal'>('A4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [watermarkText, setWatermarkText] = useState('');
  const [showPageNumbers, setShowPageNumbers] = useState(true);
  const [webhookUrl, setWebhookUrl] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [newWebhookSecret, setNewWebhookSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [expandedBatchId, setExpandedBatchId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BatchJob | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    try {
      const [tplRes, batchRes] = await Promise.all([
        apiRequest<{ templates: PdfTemplate[] }>('/api/templates'),
        apiRequest<{ batches: BatchJob[] }>('/api/v1/batches'),
      ]);
      setTemplates(tplRes.templates);
      setBatches(batchRes.batches);
      setSelectedTemplateId((prev) => prev || tplRes.templates[0]?.id || '');
    } catch (err) {
      if (!silent) {
        notify(
          'Chargement impossible',
          'error',
          err instanceof Error ? err.message : undefined
        );
      }
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Poll automatically while any batch is queued or processing
  useEffect(() => {
    const hasPending = batches.some((b) => b.status === 'queued' || b.status === 'processing');
    if (!hasPending) return;
    const timer = window.setInterval(() => {
      loadData(true);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [batches, loadData]);

  const handleCsvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setCsvText(text);
      setInputMode('csv');
      notify('Fichier CSV importé', 'success', file.name);
    } catch {
      notify('Lecture du fichier impossible', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleLaunchBatch = async () => {
    let parsedItems: Array<{ title?: string; data: Record<string, unknown> }>;

    try {
      if (inputMode === 'csv') {
        parsedItems = parseCsvToBatchItems(csvText);
      } else {
        const raw = JSON.parse(jsonItemsText);
        if (!Array.isArray(raw) || raw.length === 0) {
          throw new Error('Le JSON doit être un tableau non vide d’éléments.');
        }
        parsedItems = raw.slice(0, 100).map((entry, idx) => {
          if (entry && typeof entry === 'object' && 'data' in entry) {
            const obj = entry as { title?: string; data?: Record<string, unknown> };
            return {
              title: obj.title || `Document #${idx + 1}`,
              data: obj.data && typeof obj.data === 'object' ? obj.data : {},
            };
          }
          return {
            title: `Document #${idx + 1}`,
            data: entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {},
          };
        });
      }
    } catch (err) {
      notify(
        'Données du lot invalides',
        'error',
        err instanceof Error ? err.message : 'Vérifiez votre CSV ou JSON.'
      );
      return;
    }

    if (sourceMode === 'template' && !selectedTemplateId) {
      notify('Sélectionnez un modèle PDF', 'error');
      return;
    }

    if (sourceMode === 'html' && !rawHtml.trim()) {
      notify('Le HTML source ne peut pas être vide', 'error');
      return;
    }

    setSubmitting(true);
    setNewWebhookSecret(null);
    try {
      const payload: Record<string, unknown> = {
        name: batchName.trim() || 'Lot PDF',
        items: parsedItems,
        pageFormat,
        orientation,
        showPageNumbers,
        ...(watermarkText.trim() ? { watermark: watermarkText.trim() } : {}),
        ...(webhookUrl.trim() ? { webhookUrl: webhookUrl.trim() } : {}),
      };

      if (sourceMode === 'template') {
        payload.templateId = selectedTemplateId;
      } else {
        payload.html = rawHtml;
      }

      const res = await apiRequest<{ batch: BatchJob; webhookSecret?: string }>(
        '/api/v1/batches',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );

      if (res.webhookSecret) {
        setNewWebhookSecret(res.webhookSecret);
      }
      setExpandedBatchId(res.batch.id);
      notify(
        'Lot PDF lancé',
        'success',
        `${res.batch.totalItems} document(s) en file de traitement.`
      );
      await loadData(true);
      await refreshUser();
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Impossible de lancer le lot.';
      notify('Échec du lancement', 'error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadZip = async (batch: BatchJob) => {
    if (!batch.zipDownloadUrl) return;
    try {
      await downloadProtectedFile(batch.zipDownloadUrl, batch.zipFileName || 'lot-pdf.zip');
      notify('Archive ZIP téléchargée', 'success');
    } catch (err) {
      notify(
        'Téléchargement impossible',
        'error',
        err instanceof Error ? err.message : undefined
      );
    }
  };

  const handleRetryWebhook = async (batch: BatchJob) => {
    try {
      const res = await apiRequest<{ delivered: boolean; batch: BatchJob }>(
        `/api/v1/batches/${batch.id}/webhook-retry`,
        { method: 'POST' }
      );
      setBatches((prev) => prev.map((b) => (b.id === batch.id ? res.batch : b)));
      if (res.delivered) {
        notify('Webhook délivré avec succès', 'success');
      } else {
        notify(
          'Échec de livraison du webhook',
          'error',
          res.batch.webhookLastError || undefined
        );
      }
    } catch (err) {
      notify('Relance impossible', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleDeleteBatch = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/v1/batches/${deleteTarget.id}`, { method: 'DELETE' });
      setBatches((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      notify('Lot supprimé', 'success');
      setDeleteTarget(null);
    } catch (err) {
      notify('Suppression impossible', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  const renderStatus = (batch: BatchJob) => {
    if (batch.status === 'completed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E]">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
          <span>Terminé</span>
        </span>
      );
    }
    if (batch.status === 'partial') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
          <span>Partiel</span>
        </span>
      );
    }
    if (batch.status === 'failed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
          <span>Échec</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E5E64]">
        <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
        <span>En cours...</span>
      </span>
    );
  };

  return (
    <AppShell
      breadcrumb="Lots & Webhooks"
      primaryAction={{
        label: submitting ? 'Lancement...' : 'Lancer un lot PDF',
        onClick: handleLaunchBatch,
        disabled: submitting || isTrialExpired,
      }}
    >
      <div className="space-y-6">
        {newWebhookSecret && (
          <AlertBanner
            variant="info"
            title="Secret de signature HMAC généré pour votre Webhook"
            onDismiss={() => setNewWebhookSecret(null)}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-1">
              <p className="text-xs">
                Conservez ce secret pour vérifier l’en-tête{' '}
                <code className="font-mono font-semibold">X-FlowPDF-Signature</code> :{' '}
                <code className="font-mono font-semibold text-[#0D2B30]">{newWebhookSecret}</code>
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(newWebhookSecret);
                  setCopiedSecret(true);
                  notify('Secret webhook copié', 'success');
                  window.setTimeout(() => setCopiedSecret(false), 1800);
                }}
              >
                {copiedSecret ? (
                  <Check className="w-3.5 h-3.5 text-[#0F766E]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedSecret ? 'Copié' : 'Copier'}</span>
              </Button>
            </div>
          </AlertBanner>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Batch Builder Panel */}
          <SectionCard
            id="batch-builder"
            title="Créer un lot de PDF"
            description="Importez un CSV ou un tableau JSON pour générer jusqu’à 100 PDF avec export ZIP et notification Webhook."
            className="xl:col-span-5"
            headerRight={
              <div className="flex items-center gap-0.5 p-0.5 bg-[#E4EFEF] border border-[#DCE7E7] rounded-xl">
                <button
                  type="button"
                  onClick={() => setSourceMode('html')}
                  className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    sourceMode === 'html'
                      ? 'bg-white text-[#0B3137] border border-[#D4E2E2]'
                      : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                  }`}
                >
                  HTML brut
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('template')}
                  className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    sourceMode === 'template'
                      ? 'bg-white text-[#0B3137] border border-[#D4E2E2]'
                      : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                  }`}
                >
                  Modèle
                </button>
              </div>
            }
          >
            <div className="space-y-4">
              {isTrialExpired && (
                <AlertBanner variant="warning" title="Essai gratuit expiré">
                  <div className="flex items-center justify-between gap-2">
                    <span>Activez une offre pour lancer des générations par lot.</span>
                    <Button variant="primary" size="sm" onClick={() => navigate('/tarifs#plans')}>
                      Tarifs
                    </Button>
                  </div>
                </AlertBanner>
              )}

              <div>
                <label htmlFor="batch-name" className="block text-xs font-medium text-[#274B51] mb-1.5">
                  Nom du lot
                </label>
                <TextInput
                  id="batch-name"
                  type="text"
                  value={batchName}
                  onChange={(e) => setBatchName(e.target.value)}
                  placeholder="Ex : Factures décembre 2026"
                />
              </div>

              {sourceMode === 'template' ? (
                <div>
                  <label htmlFor="batch-tpl" className="block text-xs font-medium text-[#274B51] mb-1.5">
                    Modèle PDF enregistré
                  </label>
                  <SelectInput
                    id="batch-tpl"
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.category})
                      </option>
                    ))}
                  </SelectInput>
                </div>
              ) : (
                <div>
                  <label htmlFor="batch-html" className="block text-xs font-medium text-[#274B51] mb-1.5">
                    Modèle HTML du lot (avec variables, QR code & code-barres)
                  </label>
                  <textarea
                    id="batch-html"
                    value={rawHtml}
                    onChange={(e) => setRawHtml(e.target.value)}
                    rows={6}
                    spellCheck={false}
                    className="w-full p-3 font-mono text-xs bg-[#082429] text-[#E6F3F2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
              )}

              {/* Dataset Input (CSV or JSON) */}
              <div className="space-y-2 pt-2 border-t border-[#EAF1F1]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 p-0.5 bg-[#E4EFEF] border border-[#DCE7E7] rounded-xl">
                    <button
                      type="button"
                      onClick={() => setInputMode('csv')}
                      className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        inputMode === 'csv'
                          ? 'bg-white text-[#0B3137] border border-[#D4E2E2]'
                          : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                      }`}
                    >
                      Données CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputMode('json')}
                      className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        inputMode === 'json'
                          ? 'bg-white text-[#0B3137] border border-[#D4E2E2]'
                          : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                      }`}
                    >
                      Tableau JSON
                    </button>
                  </div>

                  {inputMode === 'csv' && (
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv,text/csv"
                        onChange={handleCsvUpload}
                        className="hidden"
                      />
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Importer .csv</span>
                      </Button>
                    </div>
                  )}
                </div>

                {inputMode === 'csv' ? (
                  <div>
                    <textarea
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                      rows={5}
                      spellCheck={false}
                      aria-label="Données CSV du lot"
                      className="w-full p-3 font-mono text-xs bg-[#082429] text-[#E6F3F2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                    <p className="text-[11px] text-[#59777C] mt-1">
                      1re ligne = colonnes (ex : <code className="font-mono">title;client.name;total</code>).
                    </p>
                  </div>
                ) : (
                  <textarea
                    value={jsonItemsText}
                    onChange={(e) => setJsonItemsText(e.target.value)}
                    rows={6}
                    spellCheck={false}
                    aria-label="Tableau JSON du lot"
                    className="w-full p-3 font-mono text-xs bg-[#082429] text-[#E6F3F2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                )}
              </div>

              {/* Format, Watermark, Webhook */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#EAF1F1]">
                <div>
                  <label htmlFor="batch-format" className="block text-xs font-medium text-[#274B51] mb-1.5">
                    Format
                  </label>
                  <SelectInput
                    id="batch-format"
                    value={pageFormat}
                    onChange={(e) => setPageFormat(e.target.value as 'A4' | 'Letter' | 'Legal')}
                  >
                    <option value="A4">A4</option>
                    <option value="Letter">Letter</option>
                    <option value="Legal">Legal</option>
                  </SelectInput>
                </div>

                <div>
                  <label htmlFor="batch-orient" className="block text-xs font-medium text-[#274B51] mb-1.5">
                    Orientation
                  </label>
                  <SelectInput
                    id="batch-orient"
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Paysage</option>
                  </SelectInput>
                </div>

                <div>
                  <label htmlFor="batch-wm" className="block text-xs font-medium text-[#274B51] mb-1.5">
                    Filigrane
                  </label>
                  <SelectInput
                    id="batch-wm"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                  >
                    <option value="">Aucun</option>
                    <option value="BROUILLON">BROUILLON</option>
                    <option value="PAYÉ">PAYÉ</option>
                    <option value="CONFIDENTIEL">CONFIDENTIEL</option>
                  </SelectInput>
                </div>
              </div>

              <div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#274B51] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPageNumbers}
                    onChange={(e) => setShowPageNumbers(e.target.checked)}
                    className="rounded border-[#9EBDBD] text-[#0D4A52] focus:ring-[#0F766E]"
                  />
                  <span>Inclure automatiquement la pagination Page X / Y</span>
                </label>
              </div>

              <div>
                <label htmlFor="batch-webhook" className="block text-xs font-medium text-[#274B51] mb-1.5">
                  URL Webhook de notification (optionnel, compatible n8n / Make)
                </label>
                <TextInput
                  id="batch-webhook"
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://n8n.votre-domaine.fr/webhook/flowpdf-batch"
                />
              </div>

              <div className="pt-2 border-t border-[#EAF1F1] flex justify-end">
                <Button
                  variant="primary"
                  size="md"
                  disabled={submitting || isTrialExpired}
                  onClick={handleLaunchBatch}
                >
                  <Play className="w-4 h-4" strokeWidth={1.75} />
                  <span>{submitting ? 'Lancement du lot...' : 'Lancer la génération du lot'}</span>
                </Button>
              </div>
            </div>
          </SectionCard>

          {/* Batch Jobs Monitor & ZIP Downloads */}
          <SectionCard
            id="batches-list"
            title="Suivi des lots & archives ZIP"
            description="Suivez la progression en direct, téléchargez le ZIP groupé ou vérifiez l’envoi des Webhooks."
            className="xl:col-span-7"
            noPadding
            headerRight={
              <Button variant="secondary" size="sm" onClick={() => loadData(false)}>
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Actualiser</span>
              </Button>
            }
          >
            {loading ? (
              <div className="p-6 space-y-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-14 bg-[#F1F6F6] rounded-xl animate-pulse" />
                ))}
              </div>
            ) : batches.length === 0 ? (
              <EmptyState
                icon={<Layers className="w-4 h-4" strokeWidth={1.75} />}
                title="Aucun lot généré"
                description="Lancez votre premier lot depuis un fichier CSV ou via POST /api/v1/batches."
              />
            ) : (
              <div className="divide-y divide-[#EAF1F1]">
                {batches.map((batch) => {
                  const isExpanded = expandedBatchId === batch.id;
                  return (
                    <div key={batch.id} className="p-4 sm:px-5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="font-display text-sm font-semibold text-[#0D2B30] truncate">
                              {batch.name}
                            </h3>
                            {renderStatus(batch)}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#59777C] tabular-nums">
                            <span>
                              {batch.completedItems}/{batch.totalItems} PDF réussis
                            </span>
                            {batch.failedItems > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-red-700 font-medium">
                                  {batch.failedItems} échec(s)
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{batch.pageFormat}</span>
                            {batch.watermark?.text && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Filigrane : {batch.watermark.text}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{formatDateTime(batch.createdAt)}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {batch.zipAvailable && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleDownloadZip(batch)}
                            >
                              <FileArchive className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>
                                ZIP ({(batch.zipSizeBytes / 1024).toFixed(1)} Ko)
                              </span>
                            </Button>
                          )}

                          {batch.webhookUrl && batch.webhookStatus === 'failed' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleRetryWebhook(batch)}
                            >
                              <Webhook className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>Relancer webhook</span>
                            </Button>
                          )}

                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setExpandedBatchId((prev) => (prev === batch.id ? null : batch.id))
                            }
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                            )}
                            <span>Détails</span>
                          </Button>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(batch)}
                            aria-label="Supprimer ce lot"
                            className="p-2 text-[#6B888D] hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>

                      {batch.webhookUrl && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#527075]">
                          <Webhook className="w-3.5 h-3.5 text-[#0F766E] shrink-0" strokeWidth={1.75} />
                          <span className="font-mono truncate max-w-xs">{batch.webhookUrl}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              batch.webhookStatus === 'delivered'
                                ? 'text-[#0F766E] font-medium'
                                : batch.webhookStatus === 'failed'
                                  ? 'text-red-700 font-medium'
                                  : 'text-[#527075]'
                            }
                          >
                            Webhook :{' '}
                            {batch.webhookStatus === 'delivered'
                              ? 'Livré'
                              : batch.webhookStatus === 'failed'
                                ? `Échec (${batch.webhookLastError || 'erreur'})`
                                : 'En attente'}
                          </span>
                        </div>
                      )}

                      {isExpanded && (
                        <div className="border-t border-[#EAF1F1] pt-3 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="text-[11px] font-semibold text-[#59777C] border-b border-[#EAF1F1]">
                                <th className="py-2 pr-3">#</th>
                                <th className="py-2 pr-3">Document</th>
                                <th className="py-2 pr-3">Statut</th>
                                <th className="py-2 text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F6F6]">
                              {batch.items.map((item) => (
                                <tr key={item.index}>
                                  <td className="py-2 pr-3 font-mono text-[#6B888D] tabular-nums">
                                    {item.index + 1}
                                  </td>
                                  <td className="py-2 pr-3">
                                    <p className="font-medium text-[#0D2B30]">{item.title}</p>
                                    {item.errorMessage && (
                                      <p className="text-[11px] text-red-600 mt-0.5">
                                        {item.errorMessage}
                                      </p>
                                    )}
                                  </td>
                                  <td className="py-2 pr-3">
                                    <span
                                      className={
                                        item.status === 'completed'
                                          ? 'text-[#0F766E] font-medium'
                                          : item.status === 'failed'
                                            ? 'text-red-700 font-medium'
                                            : 'text-[#59777C]'
                                      }
                                    >
                                      {item.status === 'completed'
                                        ? 'Généré'
                                        : item.status === 'failed'
                                          ? 'Échec'
                                          : 'En attente'}
                                    </span>
                                  </td>
                                  <td className="py-2 text-right whitespace-nowrap">
                                    {item.generationId ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          navigate(`/dashboard/generate?generationId=${item.generationId}`)
                                        }
                                        className="text-xs font-medium text-[#0F766E] hover:underline"
                                      >
                                        Ouvrir
                                      </button>
                                    ) : (
                                      <span className="text-[#94AEB1]">—</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Supprimer ce lot PDF ?"
        description="Le suivi du lot et son archive ZIP seront supprimés. Les PDF individuels déjà enregistrés dans l’historique resteront accessibles."
        confirmLabel="Supprimer le lot"
        busy={deleting}
        onConfirm={handleDeleteBatch}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
