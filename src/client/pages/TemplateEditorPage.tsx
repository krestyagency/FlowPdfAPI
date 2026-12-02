import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Eye, Save } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError, apiRequest } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { PdfTemplate, TemplateMargins } from '../types.ts';

const DEFAULT_HTML = `<div class="doc-header">
  <h1>{{document.title}}</h1>
  <p>Client : <strong>{{client.name}}</strong></p>
</div>
<p>{{document.summary}}</p>
<ul>
  {{#each items}}
  <li>{{this.label}} — <strong>{{this.amount}} €</strong></li>
  {{/each}}
</ul>`;

const DEFAULT_CSS = `body { font-family: Arial, sans-serif; color: #0f172a; font-size: 12px; line-height: 1.6; }
.doc-header { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 18px; }
h1 { margin: 0 0 6px; font-size: 20px; }`;

const DEFAULT_JSON = JSON.stringify(
  {
    document: {
      title: 'Proposition commerciale',
      summary: 'Prestation d’accompagnement technique et intégration API.',
    },
    client: { name: 'Maison Valmont' },
    items: [
      { label: 'Audit initial', amount: '900,00' },
      { label: 'Déploiement production', amount: '1 450,00' },
    ],
  },
  null,
  2
);

type EditorTab = 'html' | 'css' | 'headers' | 'json' | 'layout';

export function TemplateEditorPage({ templateId }: { templateId?: string }) {
  const { notify } = useToast();
  const { navigate } = useRouter();
  const isEditing = Boolean(templateId);

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<EditorTab>('html');

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Facturation');
  const [htmlContent, setHtmlContent] = useState(DEFAULT_HTML);
  const [cssContent, setCssContent] = useState(DEFAULT_CSS);
  const [headerHtml, setHeaderHtml] = useState('');
  const [footerHtml, setFooterHtml] = useState('');
  const [sampleJsonText, setSampleJsonText] = useState(DEFAULT_JSON);
  const [pageFormat, setPageFormat] = useState<'A4' | 'Letter' | 'Legal'>('A4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [margins, setMargins] = useState<TemplateMargins>({
    top: '18mm',
    right: '15mm',
    bottom: '18mm',
    left: '15mm',
  });

  const [previewDoc, setPreviewDoc] = useState<string>('');
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    if (!templateId) return;
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<{ template: PdfTemplate }>(`/api/templates/${templateId}`);
        if (!active) return;
        const t = res.template;
        setName(t.name);
        setDescription(t.description);
        setCategory(t.category);
        setHtmlContent(t.htmlContent);
        setCssContent(t.cssContent);
        setHeaderHtml(t.headerHtml);
        setFooterHtml(t.footerHtml);
        setSampleJsonText(JSON.stringify(t.sampleJson || {}, null, 2));
        setPageFormat(t.pageFormat);
        setOrientation(t.orientation);
        setMargins(t.margins);
      } catch (err) {
        notify('Modèle introuvable', 'error', err instanceof Error ? err.message : undefined);
        navigate('/templates', true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [templateId, navigate, notify]);

  const refreshPreview = useCallback(async () => {
    setPreviewError(null);
    let parsedJson: Record<string, unknown> = {};
    try {
      parsedJson = sampleJsonText.trim() ? JSON.parse(sampleJsonText) : {};
    } catch {
      setPreviewError('Le JSON d’exemple contient une erreur de syntaxe.');
      return;
    }

    try {
      const res = await apiRequest<{ fullDocumentHtml: string }>('/api/templates/preview', {
        method: 'POST',
        body: JSON.stringify({
          htmlContent,
          cssContent,
          headerHtml,
          footerHtml,
          data: parsedJson,
        }),
      });
      setPreviewDoc(res.fullDocumentHtml);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Erreur d’aperçu');
    }
  }, [htmlContent, cssContent, headerHtml, footerHtml, sampleJsonText]);

  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        refreshPreview();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [loading, refreshPreview]);

  const handleSave = async () => {
    if (!name.trim()) {
      notify('Nom requis', 'error', 'Veuillez saisir un nom pour votre modèle.');
      return;
    }
    let parsedJson: Record<string, unknown> = {};
    try {
      parsedJson = sampleJsonText.trim() ? JSON.parse(sampleJsonText) : {};
    } catch {
      notify('JSON invalide', 'error', 'Corrigez la syntaxe JSON avant d’enregistrer.');
      setActiveTab('json');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        category: category.trim() || 'Général',
        htmlContent,
        cssContent,
        headerHtml,
        footerHtml,
        sampleJson: parsedJson,
        pageFormat,
        orientation,
        margins,
      };

      if (isEditing && templateId) {
        await apiRequest(`/api/templates/${templateId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify('Modèle mis à jour', 'success');
      } else {
        const res = await apiRequest<{ template: PdfTemplate }>('/api/templates', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Modèle créé', 'success');
        navigate(`/templates/${res.template.id}/edit`, true);
      }
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Erreur lors de la sauvegarde.';
      notify('Sauvegarde impossible', 'error', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      breadcrumb={isEditing ? 'Éditer le modèle' : 'Nouveau modèle PDF'}
      primaryAction={{
        label: saving ? 'Enregistrement...' : 'Enregistrer',
        onClick: handleSave,
      }}
    >
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 h-96 animate-pulse" />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate('/templates')}
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Retour aux modèles</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={refreshPreview}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Actualiser l’aperçu</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Enregistrement...' : 'Enregistrer le modèle'}</span>
              </button>
            </div>
          </div>

          {/* Metadata fields */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="tpl-name" className="block text-xs font-medium text-slate-700 mb-1">
                Nom du modèle
              </label>
              <input
                id="tpl-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex : Facture client 2026"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="tpl-category" className="block text-xs font-medium text-slate-700 mb-1">
                Catégorie
              </label>
              <input
                id="tpl-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Facturation, Rapports, RH..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="tpl-desc" className="block text-xs font-medium text-slate-700 mb-1">
                Description
              </label>
              <input
                id="tpl-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Usage du document"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Split Editor + Live Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-200 bg-slate-50 flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    ['html', 'HTML'],
                    ['css', 'CSS'],
                    ['headers', 'En-tête / Pied'],
                    ['json', 'Données JSON'],
                    ['layout', 'Mise en page'],
                  ] as [EditorTab, string][]
                ).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === tab
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="p-4">
                {activeTab === 'html' && (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500">
                      Utilisez <code className="font-mono text-slate-800">{'{{variable}}'}</code>,{' '}
                      <code className="font-mono text-slate-800">{'{{#each items}}...{{/each}}'}</code> et{' '}
                      <code className="font-mono text-slate-800">{'{{#if cond}}...{{/if}}'}</code>. Les scripts sont automatiquement neutralisés.
                    </p>
                    <textarea
                      value={htmlContent}
                      onChange={(e) => setHtmlContent(e.target.value)}
                      rows={18}
                      spellCheck={false}
                      aria-label="Code HTML du modèle"
                      className="w-full p-3 font-mono text-xs bg-slate-950 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                )}

                {activeTab === 'css' && (
                  <textarea
                    value={cssContent}
                    onChange={(e) => setCssContent(e.target.value)}
                    rows={19}
                    spellCheck={false}
                    aria-label="Styles CSS du modèle"
                    className="w-full p-3 font-mono text-xs bg-slate-950 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                )}

                {activeTab === 'headers' && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        HTML En-tête (optionnel)
                      </label>
                      <textarea
                        value={headerHtml}
                        onChange={(e) => setHeaderHtml(e.target.value)}
                        rows={7}
                        spellCheck={false}
                        placeholder="<div>{{company.name}}</div>"
                        className="w-full p-3 font-mono text-xs bg-slate-950 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        HTML Pied de page (optionnel)
                      </label>
                      <textarea
                        value={footerHtml}
                        onChange={(e) => setFooterHtml(e.target.value)}
                        rows={7}
                        spellCheck={false}
                        placeholder='<div>Page <span class="pageNumber"></span> / <span class="totalPages"></span></div>'
                        className="w-full p-3 font-mono text-xs bg-slate-950 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'json' && (
                  <textarea
                    value={sampleJsonText}
                    onChange={(e) => setSampleJsonText(e.target.value)}
                    rows={19}
                    spellCheck={false}
                    aria-label="Jeu de données JSON d'exemple"
                    className="w-full p-3 font-mono text-xs bg-slate-950 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                )}

                {activeTab === 'layout' && (
                  <div className="space-y-4 py-2">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Format de page
                        </label>
                        <select
                          value={pageFormat}
                          onChange={(e) => setPageFormat(e.target.value as 'A4' | 'Letter' | 'Legal')}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="A4">A4 (210 × 297 mm)</option>
                          <option value="Letter">Letter (US)</option>
                          <option value="Legal">Legal</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Orientation
                        </label>
                        <select
                          value={orientation}
                          onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="portrait">Portrait</option>
                          <option value="landscape">Paysage</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                        <div key={side}>
                          <label className="block text-xs font-medium text-slate-700 mb-1 capitalize">
                            Marge {side === 'top' ? 'haut' : side === 'right' ? 'droite' : side === 'bottom' ? 'bas' : 'gauche'}
                          </label>
                          <input
                            type="text"
                            value={margins[side]}
                            onChange={(e) => setMargins({ ...margins, [side]: e.target.value })}
                            className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Preview Pane */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                <span className="font-medium">Aperçu sécurisé du rendu</span>
                <span className="font-mono">{pageFormat} · {orientation}</span>
              </div>
              {previewError ? (
                <div className="p-6 text-sm text-red-700 bg-red-50 m-4 rounded-lg border border-red-200">
                  {previewError}
                </div>
              ) : (
                <div className="p-4 bg-slate-100">
                  <iframe
                    title="Aperçu du modèle PDF"
                    sandbox=""
                    srcDoc={previewDoc}
                    className="w-full h-[520px] bg-white border border-slate-200 rounded shadow-sm"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
