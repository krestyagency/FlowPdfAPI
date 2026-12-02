import { useEffect, useState } from 'react';
import { Copy, Download, ExternalLink, FileCheck2, Play } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError, apiRequest, downloadProtectedFile, getAuthToken } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { PdfGeneration, PdfTemplate } from '../types.ts';

interface GenerateResponse {
  generation: PdfGeneration;
  downloadUrl: string;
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
  const { search } = useRouter();
  const { notify } = useToast();
  const { refreshUser } = useAuth();

  const initialTemplateParam = new URLSearchParams(search).get('templateId');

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

  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<GenerateResponse | null>(null);
  const [binaryDownloadMeta, setBinaryDownloadMeta] = useState<{
    fileName: string;
    sizeBytes: number;
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const urlTplId = params.get('templateId');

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
      output: outputMode,
    };
  };

  const handleGenerate = async () => {
    const payload = buildPayload();
    if (!payload) return;

    setGenerating(true);
    setResult(null);
    setBinaryDownloadMeta(null);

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

        setBinaryDownloadMeta({ fileName, sizeBytes: blob.size });
        await refreshUser();
        notify('PDF binaire téléchargé', 'success', `${fileName} (${(blob.size / 1024).toFixed(1)} Ko)`);
        return;
      }

      const res = await apiRequest<GenerateResponse>('/api/v1/pdfs/generate', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setResult(res);
      await refreshUser();
      notify(
        'PDF généré avec succès',
        'success',
        `${res.generation.fileName} (${res.generation.durationMs} ms)`
      );
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Échec de génération PDF.';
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
          output: outputMode,
        }
      : {
          templateId: selectedTemplateId || 'UUID_MODELE',
          ...(title.trim() ? { title: title.trim() } : {}),
          pageFormat,
          output: outputMode,
          data: '...',
        };

  return (
    <AppShell
      breadcrumb="Générer un PDF"
      primaryAction={{
        label: generating ? 'Génération...' : 'Lancer la génération',
        onClick: handleGenerate,
      }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        {/* Left configuration column */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Source du document
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Envoyez du HTML brut tel quel (compatible n8n) ou utilisez un modèle enregistré.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => handleSwitchMode('html')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  mode === 'html' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                HTML brut (API / n8n)
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('template')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  mode === 'template' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Modèle enregistré
              </button>
            </div>
          </div>

          {mode === 'html' ? (
            <div className="space-y-4">
              <div>
                <label htmlFor="gen-raw-html" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Contenu HTML brut <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="gen-raw-html"
                  value={rawHtml}
                  onChange={(e) => setRawHtml(e.target.value)}
                  rows={9}
                  spellCheck={false}
                  placeholder="<html><body><h1>Mon document</h1></body></html>"
                  className="w-full p-3 font-mono text-xs bg-slate-950 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Seul le champ <code className="font-mono text-slate-800">html</code> est requis. Aucune variable n’est imposée ni modifiée.
                </p>
              </div>
              <div>
                <label htmlFor="gen-raw-css" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Styles CSS (optionnel)
                </label>
                <textarea
                  id="gen-raw-css"
                  value={rawCss}
                  onChange={(e) => setRawCss(e.target.value)}
                  rows={3}
                  spellCheck={false}
                  className="w-full p-3 font-mono text-xs bg-slate-950 text-slate-100 rounded-lg"
                />
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="gen-template" className="block text-xs font-medium text-slate-700 mb-1.5">
                Modèle PDF
              </label>
              {loadingTemplates ? (
                <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
              ) : (
                <select
                  id="gen-template"
                  value={selectedTemplateId}
                  onChange={(e) => handleSelectTemplate(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.name} ({tpl.category})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="gen-title" className="block text-xs font-medium text-slate-700 mb-1.5">
                Titre (optionnel)
              </label>
              <input
                id="gen-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Document PDF"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Format</label>
              <select
                value={pageFormat}
                onChange={(e) => setPageFormat(e.target.value as 'A4' | 'Letter' | 'Legal')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="A4">A4</option>
                <option value="Letter">Letter</option>
                <option value="Legal">Legal</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Orientation</label>
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Paysage</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Réponse API</label>
              <select
                value={outputMode}
                onChange={(e) => setOutputMode(e.target.value as 'json' | 'binary')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="json">JSON + URL</option>
                <option value="binary">Binaire PDF</option>
              </select>
            </div>
          </div>

          {mode === 'html' ? (
            <div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeJsonData}
                  onChange={(e) => setIncludeJsonData(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Injecter un objet JSON optionnel (désactivé par défaut)</span>
              </label>
              {includeJsonData && (
                <textarea
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  rows={6}
                  spellCheck={false}
                  aria-label="Données JSON optionnelles"
                  className="mt-2 w-full p-3 font-mono text-xs bg-slate-950 text-slate-100 rounded-lg"
                />
              )}
            </div>
          ) : (
            <div>
              <label htmlFor="gen-json" className="block text-xs font-medium text-slate-700 mb-1.5">
                Données JSON pour ce modèle
              </label>
              <textarea
                id="gen-json"
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                rows={10}
                spellCheck={false}
                className="w-full p-3.5 font-mono text-xs bg-slate-950 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors"
            >
              <Play className="w-4 h-4" />
              <span>{generating ? 'Génération en cours...' : 'Générer le PDF'}</span>
            </button>
          </div>
        </div>

        {/* Right output panel */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Résultat de génération
            </h2>

            {binaryDownloadMeta ? (
              <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <FileCheck2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-emerald-950 truncate">
                    {binaryDownloadMeta.fileName}
                  </p>
                  <p className="text-xs text-emerald-800 mt-0.5 font-mono tabular-nums">
                    Flux binaire application/pdf · {(binaryDownloadMeta.sizeBytes / 1024).toFixed(1)} Ko
                  </p>
                </div>
              </div>
            ) : !result ? (
              <div className="py-10 px-4 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
                <p className="text-sm font-medium text-slate-700">Prêt pour la génération</p>
                <p className="text-xs text-slate-500 mt-1">
                  Saisissez votre HTML brut à gauche puis cliquez sur « Générer le PDF ».
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                  <FileCheck2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-emerald-950 truncate">
                      {result.generation.fileName}
                    </p>
                    <p className="text-xs text-emerald-800 mt-0.5 font-mono tabular-nums">
                      {(result.generation.fileSizeBytes / 1024).toFixed(1)} Ko ·{' '}
                      {result.generation.pageCount} page(s) · {result.generation.durationMs} ms ·{' '}
                      {result.generation.engine}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Télécharger le PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Copier le lien temporaire (15 min)</span>
                  </button>

                  <a
                    href={result.temporaryShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-blue-600 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Prévisualiser dans le navigateur</span>
                  </a>
                </div>

                <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                  Suppression automatique programmée le{' '}
                  <span className="font-mono">
                    {new Date(result.expiresAt).toLocaleString('fr-FR')}
                  </span>
                  .
                </p>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Aperçu de la requête JSON API
            </h3>
            <pre className="bg-slate-950 text-slate-100 p-3.5 rounded-lg font-mono text-xs overflow-x-auto max-h-56">
              {JSON.stringify(previewPayload, null, 2)}
            </pre>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
