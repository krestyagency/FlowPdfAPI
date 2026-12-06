import { useEffect, useRef, useState } from 'react';
import {
  Barcode,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Play,
  QrCode,
  Scissors,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { GenerationStepper } from '../components/GenerationStepper.tsx';
import { PdfPreviewModal } from '../components/PdfPreviewModal.tsx';
import {
  AlertBanner,
  Button,
  EmptyState,
  SectionCard,
  SelectInput,
  TextInput,
} from '../components/ui/Primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError, apiRequest, downloadProtectedFile, getAuthToken } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { PdfGeneration, PdfTemplate } from '../types.ts';

interface GenerateResponse {
  generation: PdfGeneration;
  downloadUrl: string;
  previewUrl?: string;
  temporaryShareUrl: string;
  expiresAt: string;
}

const DEFAULT_RAW_HTML = `<html>
  <body>
    <h1>Mon document PDF</h1>
    <p>HTML brut généré dynamiquement sans champs imposés.</p>
  </body>
</html>`;

export function GeneratePdfPage() {
  const { search, navigate } = useRouter();
  const { notify } = useToast();
  const { user, refreshUser } = useAuth();
  const isTrialExpired =
    user?.role !== 'admin' &&
    user?.trial?.status !== 'exempt' &&
    Boolean(user?.trial?.isExpired);

  const urlParams = new URLSearchParams(search);
  const initialTemplateParam = urlParams.get('templateId');

  const [mode, setMode] = useState<'html' | 'template'>(
    initialTemplateParam ? 'template' : 'html'
  );
  const [templates, setTemplates] = useState<PdfTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState(initialTemplateParam || '');
  const [title, setTitle] = useState('');
  const [rawHtml, setRawHtml] = useState(DEFAULT_RAW_HTML);
  const [rawCss, setRawCss] = useState('body { font-family: Arial, sans-serif; color: #0f172a; }');
  const [includeJsonData, setIncludeJsonData] = useState(false);
  const [jsonText, setJsonText] = useState('{}');
  const [pageFormat, setPageFormat] = useState<'A4' | 'Letter' | 'Legal'>('A4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [outputMode, setOutputMode] = useState<'json' | 'binary'>('json');
  const [watermarkPreset, setWatermarkPreset] = useState<string>('');
  const [customWatermark, setCustomWatermark] = useState<string>('');
  const [showPageNumbers, setShowPageNumbers] = useState<boolean>(false);

  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [stepperState, setStepperState] = useState<{
    visible: boolean;
    step: number;
    status: 'running' | 'completed' | 'error';
  }>({ visible: false, step: 0, status: 'running' });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateResponse | null>(null);
  const [binaryDownloadMeta, setBinaryDownloadMeta] = useState<{
    fileName: string;
    sizeBytes: number;
  } | null>(null);

  const [inspectorTab, setInspectorTab] = useState<'preview' | 'payload'>('preview');
  const [livePreviewHtml, setLivePreviewHtml] = useState('');
  const [livePreviewError, setLivePreviewError] = useState<string | null>(null);
  const [previewModalDoc, setPreviewModalDoc] = useState<PdfGeneration | null>(null);
  const stepTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const urlTplId = params.get('templateId');
    const urlGenId = params.get('generationId');

    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ templates: PdfTemplate[] }>('/api/templates');
        if (!active) return;
        setTemplates(res.templates);

        const initial =
          res.templates.find((t) => t.id === urlTplId) || res.templates[0] || null;
        if (initial) {
          setSelectedTemplateId(initial.id);
          if (urlTplId) {
            setMode('template');
            setTitle(initial.name);
            setJsonText(JSON.stringify(initial.sampleJson || {}, null, 2));
            setPageFormat(initial.pageFormat);
            setOrientation(initial.orientation);
          }
        }

        if (urlGenId) {
          try {
            const genRes = await apiRequest<{ generation: PdfGeneration }>(
              `/api/v1/pdfs/${urlGenId}`
            );
            if (!active) return;
            const g = genRes.generation;
            setTitle(g.title);
            if (g.pageFormat) setPageFormat(g.pageFormat);
            if (g.orientation) setOrientation(g.orientation);
            if (g.sourceType === 'template' && g.templateId) {
              const matchingTpl = res.templates.find((t) => t.id === g.templateId);
              if (matchingTpl) {
                setMode('template');
                setSelectedTemplateId(matchingTpl.id);
                setJsonText(JSON.stringify(g.inputData || matchingTpl.sampleJson || {}, null, 2));
              }
            } else if (g.inputData && Object.keys(g.inputData).length > 0) {
              setMode('html');
              setIncludeJsonData(true);
              setJsonText(JSON.stringify(g.inputData, null, 2));
            }
          } catch {
            // Keep default form if referenced generation is no longer present
          }
        }
      } catch (err) {
        if (active) {
          notify(
            'Impossible de charger les modèles',
            'error',
            err instanceof Error ? err.message : undefined
          );
        }
      } finally {
        if (active) setLoadingTemplates(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [search, notify]);

  const resolvedWatermark =
    watermarkPreset === '__custom__' ? customWatermark.trim() : watermarkPreset;

  // Debounced live HTML preview via server sanitizer for exact parity with PDF rendering
  useEffect(() => {
    const selectedTpl = templates.find((t) => t.id === selectedTemplateId);
    const htmlSource = mode === 'html' ? rawHtml : selectedTpl?.htmlContent || '';
    const cssSource = mode === 'html' ? rawCss : selectedTpl?.cssContent || '';
    const headerSource = mode === 'template' ? selectedTpl?.headerHtml || '' : '';
    const footerSource = mode === 'template' ? selectedTpl?.footerHtml || '' : '';

    if (!htmlSource.trim()) {
      setLivePreviewHtml('');
      setLivePreviewError(null);
      return;
    }

    let parsedData: Record<string, unknown> = {};
    if (mode === 'template' || includeJsonData) {
      try {
        parsedData = jsonText.trim() ? JSON.parse(jsonText) : {};
      } catch {
        setLivePreviewError('JSON invalide : corrigez la syntaxe pour actualiser l’aperçu.');
        return;
      }
    }

    const timer = window.setTimeout(async () => {
      try {
        const res = await apiRequest<{ fullDocumentHtml: string }>('/api/templates/preview', {
          method: 'POST',
          body: JSON.stringify({
            htmlContent: htmlSource,
            cssContent: cssSource,
            headerHtml: headerSource,
            footerHtml: footerSource,
            data: parsedData,
            ...(resolvedWatermark ? { watermark: resolvedWatermark } : {}),
            showPageNumbers,
            title: title.trim() || 'Aperçu PDF',
          }),
        });
        setLivePreviewHtml(res.fullDocumentHtml);
        setLivePreviewError(null);
      } catch (err) {
        setLivePreviewError(err instanceof Error ? err.message : 'Aperçu bloqué.');
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [
    mode,
    rawHtml,
    rawCss,
    includeJsonData,
    jsonText,
    selectedTemplateId,
    templates,
    resolvedWatermark,
    showPageNumbers,
    title,
  ]);

  useEffect(() => {
    return () => {
      for (const id of stepTimersRef.current) {
        window.clearTimeout(id);
      }
    };
  }, []);

  const clearStepTimers = () => {
    for (const id of stepTimersRef.current) {
      window.clearTimeout(id);
    }
    stepTimersRef.current = [];
  };

  const handleSelectTemplate = (id: string) => {
    setSelectedTemplateId(id);
    const tpl = templates.find((t) => t.id === id);
    if (tpl) {
      setTitle(tpl.name);
      setJsonText(JSON.stringify(tpl.sampleJson || {}, null, 2));
      setPageFormat(tpl.pageFormat);
      setOrientation(tpl.orientation);
    }
  };

  const handleSwitchMode = (nextMode: 'html' | 'template') => {
    setMode(nextMode);
    if (nextMode === 'template') {
      const tpl = templates.find((t) => t.id === selectedTemplateId) || templates[0];
      if (tpl) {
        setSelectedTemplateId(tpl.id);
        setTitle(tpl.name);
        setJsonText(JSON.stringify(tpl.sampleJson || {}, null, 2));
        setPageFormat(tpl.pageFormat);
        setOrientation(tpl.orientation);
      }
    }
  };

  const buildPayload = (): Record<string, unknown> | null => {
    if (mode === 'html') {
      if (!rawHtml.trim()) {
        notify('HTML requis', 'error', 'Le champ "html" est obligatoire.');
        return null;
      }
      const payload: Record<string, unknown> = {
        html: rawHtml,
        output: outputMode,
      };
      if (rawCss.trim()) payload.css = rawCss;
      if (title.trim()) payload.title = title.trim();
      if (pageFormat !== 'A4') payload.pageFormat = pageFormat;
      if (orientation !== 'portrait') payload.orientation = orientation;
      if (resolvedWatermark) payload.watermark = resolvedWatermark;
      if (showPageNumbers) payload.showPageNumbers = true;

      if (includeJsonData && jsonText.trim() && jsonText.trim() !== '{}') {
        try {
          payload.data = JSON.parse(jsonText);
        } catch {
          notify('JSON invalide', 'error', 'Vérifiez la syntaxe des données JSON.');
          return null;
        }
      }
      return payload;
    }

    if (!selectedTemplateId) {
      notify('Aucun modèle sélectionné', 'error');
      return null;
    }

    let parsedData: Record<string, unknown> = {};
    try {
      parsedData = jsonText.trim() ? JSON.parse(jsonText) : {};
    } catch {
      notify('JSON invalide', 'error', 'Vérifiez la syntaxe des données JSON.');
      return null;
    }

    return {
      templateId: selectedTemplateId,
      ...(title.trim() ? { title: title.trim() } : {}),
      data: parsedData,
      pageFormat,
      orientation,
      ...(resolvedWatermark ? { watermark: resolvedWatermark } : {}),
      ...(showPageNumbers ? { showPageNumbers: true } : {}),
      output: outputMode,
    };
  };

  const handleGenerate = async () => {
    const payload = buildPayload();
    if (!payload) return;

    clearStepTimers();
    setGenerating(true);
    setErrorMsg(null);
    setResult(null);
    setBinaryDownloadMeta(null);
    setStepperState({ visible: true, step: 0, status: 'running' });

    stepTimersRef.current = [
      window.setTimeout(() => setStepperState({ visible: true, step: 1, status: 'running' }), 180),
      window.setTimeout(() => setStepperState({ visible: true, step: 2, status: 'running' }), 450),
      window.setTimeout(() => setStepperState({ visible: true, step: 3, status: 'running' }), 1350),
    ];

    try {
      if (outputMode === 'binary') {
        const headers = new Headers({
          'Content-Type': 'application/json',
          'X-Requested-With': 'FlowPDF',
        });
        const token = getAuthToken();
        if (token) headers.set('Authorization', `Bearer ${token}`);

        const response = await fetch('/api/v1/pdfs/generate', {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          let errMsg = `Erreur HTTP ${response.status}`;
          try {
            const errJson = (await response.json()) as { error?: string };
            if (errJson.error) errMsg = errJson.error;
          } catch {
            // ignore
          }
          throw new ApiClientError(response.status, errMsg);
        }

        const blob = await response.blob();
        const fileName = `${(title.trim() || 'document-pdf')
          .toLowerCase()
          .replace(/[^a-z0-9]+/gi, '-')
          .replace(/^-+|-+$/g, '') || 'document'}.pdf`;

        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        clearStepTimers();
        setStepperState({ visible: true, step: 4, status: 'completed' });
        setBinaryDownloadMeta({ fileName, sizeBytes: blob.size });
        await refreshUser();
        notify('PDF binaire téléchargé', 'success', `${fileName} (${(blob.size / 1024).toFixed(1)} Ko)`);
        return;
      }

      const res = await apiRequest<GenerateResponse>('/api/v1/pdfs/generate', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      clearStepTimers();
      setStepperState({ visible: true, step: 4, status: 'completed' });
      setResult(res);
      await refreshUser();
      notify(
        'PDF généré avec succès',
        'success',
        `${res.generation.fileName} (${res.generation.durationMs} ms)`
      );
    } catch (err) {
      clearStepTimers();
      setStepperState((prev) => ({ visible: true, step: Math.min(prev.step, 2), status: 'error' }));
      const msg = err instanceof ApiClientError ? err.message : 'Échec de génération PDF.';
      setErrorMsg(msg);
      notify('Erreur de génération', 'error', msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async () => {
    if (!result) return;
    try {
      await downloadProtectedFile(result.downloadUrl, result.generation.fileName);
    } catch (err) {
      notify('Téléchargement impossible', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleCopyShareUrl = async () => {
    if (!result) return;
    const fullUrl = `${window.location.origin}${result.temporaryShareUrl}`;
    await navigator.clipboard.writeText(fullUrl);
    notify('Lien temporaire copié', 'success', 'Valide pendant 15 minutes.');
  };

  const previewPayload =
    mode === 'html'
      ? {
          html: rawHtml,
          ...(rawCss.trim() ? { css: rawCss } : {}),
          ...(title.trim() ? { title: title.trim() } : {}),
          pageFormat,
          ...(resolvedWatermark ? { watermark: resolvedWatermark } : {}),
          ...(showPageNumbers ? { showPageNumbers: true } : {}),
          output: outputMode,
        }
      : {
          templateId: selectedTemplateId || 'UUID_MODELE',
          ...(title.trim() ? { title: title.trim() } : {}),
          pageFormat,
          ...(resolvedWatermark ? { watermark: resolvedWatermark } : {}),
          ...(showPageNumbers ? { showPageNumbers: true } : {}),
          output: outputMode,
          data: '...',
        };

  return (
    <AppShell
      breadcrumb="Générer un PDF"
      primaryAction={{
        label: generating ? 'Génération...' : 'Lancer la génération',
        onClick: handleGenerate,
        disabled: generating || isTrialExpired,
      }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 items-start">
        {/* Left configuration column */}
        <SectionCard
          id="generator-source"
          title="Source du document"
          description="HTML brut (compatible n8n) ou modèle enregistré"
          className="lg:col-span-3"
          headerRight={
            <div className="flex items-center gap-0.5 p-0.5 bg-[#E4EFEF] border border-[#DCE7E7] rounded-xl">
              <button
                type="button"
                onClick={() => handleSwitchMode('html')}
                className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'html'
                    ? 'bg-white text-[#0B3137] border border-[#D4E2E2]'
                    : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                }`}
              >
                HTML brut (API / n8n)
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('template')}
                className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'template'
                    ? 'bg-white text-[#0B3137] border border-[#D4E2E2]'
                    : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                }`}
              >
                Modèle enregistré
              </button>
            </div>
          }
        >
          <div className="space-y-4">
            {isTrialExpired && (
              <AlertBanner variant="warning" title="Essai gratuit expiré">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span>
                    Votre essai gratuit de 7 jours est expiré. La génération de nouveaux PDF est
                    suspendue.
                  </span>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate('/tarifs#plans')}
                    className="shrink-0"
                  >
                    Voir les tarifs
                  </Button>
                </div>
              </AlertBanner>
            )}

            {errorMsg && (
              <AlertBanner variant="error" onDismiss={() => setErrorMsg(null)}>
                {errorMsg}
              </AlertBanner>
            )}

            {stepperState.visible && (
              <GenerationStepper activeStep={stepperState.step} state={stepperState.status} />
            )}

            {mode === 'html' ? (
              <div className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="gen-raw-html" className="block text-xs font-medium text-[#274B51]">
                      Contenu HTML brut <span className="text-red-600">*</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setRawHtml((prev) => `${prev}\n<div style="margin-top:12px;">{{qr "https://flowpdf.fr/doc" size=92}}</div>`)
                        }
                        className="h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#0D4A52] bg-[#E8F3F1] hover:bg-[#D8ECE9] rounded-md transition-colors whitespace-nowrap"
                      >
                        <QrCode className="w-3 h-3" strokeWidth={1.75} />
                        <span>+ QR Code</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRawHtml((prev) => `${prev}\n<div style="margin-top:12px;">{{barcode "3760012345678" format="code128"}}</div>`)
                        }
                        className="h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#0D4A52] bg-[#E8F3F1] hover:bg-[#D8ECE9] rounded-md transition-colors whitespace-nowrap"
                      >
                        <Barcode className="w-3 h-3" strokeWidth={1.75} />
                        <span>+ Code-barres</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRawHtml((prev) => `${prev}\n<div class="page-break"></div>`)
                        }
                        className="h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#3F6368] bg-[#F1F6F6] hover:bg-[#E4EFEF] rounded-md transition-colors whitespace-nowrap"
                      >
                        <Scissors className="w-3 h-3" strokeWidth={1.75} />
                        <span>+ Saut de page</span>
                      </button>
                    </div>
                  </div>
                  <textarea
                    id="gen-raw-html"
                    value={rawHtml}
                    onChange={(e) => setRawHtml(e.target.value)}
                    rows={9}
                    spellCheck={false}
                    placeholder="<html><body><h1>Mon document</h1></body></html>"
                    className="w-full p-3 font-mono text-xs bg-[#082429] text-[#E6F3F2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                  <p className="text-[11px] text-[#59777C] mt-1">
                    Compatible balises dynamiques : <code className="font-mono text-[#0D2B30]">{'{{qr "..."}}'}</code> et{' '}
                    <code className="font-mono text-[#0D2B30]">{'{{barcode "..."}}'}</code>.
                  </p>
                </div>
                <div>
                  <label htmlFor="gen-raw-css" className="block text-xs font-medium text-[#274B51] mb-1.5">
                    Styles CSS (optionnel)
                  </label>
                  <textarea
                    id="gen-raw-css"
                    value={rawCss}
                    onChange={(e) => setRawCss(e.target.value)}
                    rows={3}
                    spellCheck={false}
                    className="w-full p-3 font-mono text-xs bg-[#082429] text-[#E6F3F2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="gen-template" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Modèle PDF
                </label>
                {loadingTemplates ? (
                  <div className="h-9 bg-slate-100 rounded-lg animate-pulse" />
                ) : (
                  <SelectInput
                    id="gen-template"
                    value={selectedTemplateId}
                    onChange={(e) => handleSelectTemplate(e.target.value)}
                  >
                    {templates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.category})
                      </option>
                    ))}
                  </SelectInput>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="sm:col-span-2 lg:col-span-1">
                <label htmlFor="gen-title" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Titre (optionnel)
                </label>
                <TextInput
                  id="gen-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Document PDF"
                />
              </div>
              <div>
                <label htmlFor="gen-format" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Format
                </label>
                <SelectInput
                  id="gen-format"
                  value={pageFormat}
                  onChange={(e) => setPageFormat(e.target.value as 'A4' | 'Letter' | 'Legal')}
                >
                  <option value="A4">A4</option>
                  <option value="Letter">Letter</option>
                  <option value="Legal">Legal</option>
                </SelectInput>
              </div>
              <div>
                <label htmlFor="gen-orientation" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Orientation
                </label>
                <SelectInput
                  id="gen-orientation"
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Paysage</option>
                </SelectInput>
              </div>
              <div>
                <label htmlFor="gen-output" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Réponse API
                </label>
                <SelectInput
                  id="gen-output"
                  value={outputMode}
                  onChange={(e) => setOutputMode(e.target.value as 'json' | 'binary')}
                >
                  <option value="json">JSON + URL</option>
                  <option value="binary">Binaire PDF</option>
                </SelectInput>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[#EAF1F1]">
              <div>
                <label htmlFor="gen-watermark" className="block text-xs font-medium text-[#274B51] mb-1.5">
                  Filigrane (optionnel)
                </label>
                <div className="flex items-center gap-2">
                  <SelectInput
                    id="gen-watermark"
                    value={watermarkPreset}
                    onChange={(e) => setWatermarkPreset(e.target.value)}
                  >
                    <option value="">Aucun filigrane</option>
                    <option value="BROUILLON">BROUILLON</option>
                    <option value="PAYÉ">PAYÉ</option>
                    <option value="CONFIDENTIEL">CONFIDENTIEL</option>
                    <option value="COPIE">COPIE</option>
                    <option value="__custom__">Texte personnalisé...</option>
                  </SelectInput>
                  {watermarkPreset === '__custom__' && (
                    <TextInput
                      type="text"
                      value={customWatermark}
                      onChange={(e) => setCustomWatermark(e.target.value)}
                      placeholder="Ex : VALIDÉ"
                      maxLength={40}
                    />
                  )}
                </div>
              </div>

              <div className="flex items-end pb-1.5">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#274B51] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPageNumbers}
                    onChange={(e) => setShowPageNumbers(e.target.checked)}
                    className="rounded border-[#9EBDBD] text-[#0D4A52] focus:ring-[#0F766E]"
                  />
                  <span>Afficher la pagination automatique (Page X / Y)</span>
                </label>
              </div>
            </div>

            {mode === 'html' ? (
              <div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#274B51] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeJsonData}
                    onChange={(e) => setIncludeJsonData(e.target.checked)}
                    className="rounded border-[#9EBDBD] text-[#0D4A52] focus:ring-[#0F766E]"
                  />
                  <span>Injecter un objet JSON optionnel</span>
                </label>
                {includeJsonData && (
                  <textarea
                    value={jsonText}
                    onChange={(e) => setJsonText(e.target.value)}
                    rows={5}
                    spellCheck={false}
                    aria-label="Données JSON optionnelles"
                    className="mt-2 w-full p-3 font-mono text-xs bg-[#082429] text-[#E6F3F2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                )}
              </div>
            ) : (
              <div>
                <label htmlFor="gen-json" className="block text-xs font-medium text-[#274B51] mb-1.5">
                  Données JSON pour ce modèle
                </label>
                <textarea
                  id="gen-json"
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  rows={10}
                  spellCheck={false}
                  className="w-full p-3 font-mono text-xs bg-[#082429] text-[#E6F3F2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>
            )}

            <div className="pt-2 border-t border-[#EAF1F1] flex justify-end">
              <Button
                variant="primary"
                size="md"
                disabled={generating || isTrialExpired}
                onClick={handleGenerate}
              >
                <Play className="w-4 h-4" strokeWidth={1.75} />
                <span>{generating ? 'Génération en cours...' : 'Générer le PDF'}</span>
              </Button>
            </div>
          </div>
        </SectionCard>

        {/* Right output + live preview panel */}
        <div className="lg:col-span-2 space-y-5">
          <SectionCard title="Résultat de génération">
            {binaryDownloadMeta ? (
              <AlertBanner variant="success" title={binaryDownloadMeta.fileName}>
                <span className="font-mono tabular-nums">
                  Flux binaire application/pdf · {(binaryDownloadMeta.sizeBytes / 1024).toFixed(1)} Ko
                </span>
              </AlertBanner>
            ) : !result ? (
              <EmptyState
                icon={<FileText className="w-4 h-4" strokeWidth={1.75} />}
                title="Prêt pour la génération"
                description="Vérifiez l’aperçu HTML ci-dessous puis lancez la génération."
              />
            ) : (
              <div className="space-y-4">
                <div className="p-3.5 rounded-lg bg-emerald-50/70 border border-emerald-200 flex items-start gap-2.5">
                  <FileCheck2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-emerald-950 truncate">
                      {result.generation.title}
                    </p>
                    <p className="text-[11px] text-emerald-800 mt-0.5 font-mono truncate">
                      {result.generation.fileName}
                    </p>
                    <p className="text-[11px] text-emerald-800 mt-0.5 font-mono tabular-nums">
                      {(result.generation.fileSizeBytes / 1024).toFixed(1)} Ko ·{' '}
                      {result.generation.pageCount} page(s) · {result.generation.durationMs} ms ·{' '}
                      {result.generation.engine}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => setPreviewModalDoc(result.generation)}
                    className="w-full"
                  >
                    <Eye className="w-4 h-4" strokeWidth={1.75} />
                    <span>Prévisualiser le PDF (intégré)</span>
                  </Button>

                  <Button variant="secondary" size="md" onClick={handleDownload} className="w-full">
                    <Download className="w-4 h-4" strokeWidth={1.75} />
                    <span>Télécharger le PDF</span>
                  </Button>

                  <Button variant="secondary" size="md" onClick={handleCopyShareUrl} className="w-full">
                    <Copy className="w-4 h-4" strokeWidth={1.75} />
                    <span>Copier le lien temporaire (15 min)</span>
                  </Button>

                  <a
                    href={result.temporaryShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="h-8 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:text-[#0B3137]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Ouvrir le lien dans un nouvel onglet</span>
                  </a>
                </div>

                <p className="text-[11px] text-[#59777C] pt-2.5 border-t border-[#EAF1F1]">
                  Expiration programmée le{' '}
                  <span className="font-mono tabular-nums">
                    {new Date(result.expiresAt).toLocaleString('fr-FR')}
                  </span>
                </p>
              </div>
            )}
          </SectionCard>

          <SectionCard
            title={inspectorTab === 'preview' ? 'Aperçu HTML avant rendu' : 'Aperçu de la requête JSON'}
            headerRight={
              <div className="flex items-center gap-0.5 p-0.5 bg-[#E4EFEF] border border-[#DCE7E7] rounded-xl">
                <button
                  type="button"
                  onClick={() => setInspectorTab('preview')}
                  className={`h-7 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    inspectorTab === 'preview'
                      ? 'bg-white text-[#0B3137] border border-[#D4E2E2]'
                      : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                  }`}
                >
                  Aperçu HTML
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('payload')}
                  className={`h-7 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    inspectorTab === 'payload'
                      ? 'bg-white text-[#0B3137] border border-[#D4E2E2]'
                      : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                  }`}
                >
                  Requête API
                </button>
              </div>
            }
          >
            {inspectorTab === 'preview' ? (
              <div className="space-y-2.5">
                {livePreviewError && (
                  <AlertBanner variant="warning">{livePreviewError}</AlertBanner>
                )}
                {livePreviewHtml ? (
                  <iframe
                    srcDoc={livePreviewHtml}
                    sandbox=""
                    title="Aperçu HTML avant génération PDF"
                    className="w-full h-72 bg-white border border-[#DCE7E7] rounded-xl"
                  />
                ) : (
                  <div className="h-44 bg-[#F3F8F8] border border-[#DCE7E7] rounded-xl flex items-center justify-center text-xs text-[#59777C]">
                    Saisissez du HTML ou sélectionnez un modèle pour afficher l’aperçu.
                  </div>
                )}
              </div>
            ) : (
              <pre className="bg-[#082429] text-[#E6F3F2] p-3.5 rounded-xl font-mono text-xs overflow-x-auto max-h-72 leading-relaxed">
                {JSON.stringify(previewPayload, null, 2)}
              </pre>
            )}
          </SectionCard>
        </div>
      </div>

      <PdfPreviewModal
        document={previewModalDoc}
        onClose={() => setPreviewModalDoc(null)}
        onRenamed={(updated) => {
          setPreviewModalDoc(updated);
          setResult((prev) =>
            prev && prev.generation.id === updated.id ? { ...prev, generation: updated } : prev
          );
        }}
      />
    </AppShell>
  );
}
