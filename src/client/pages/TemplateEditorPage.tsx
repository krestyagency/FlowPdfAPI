import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Barcode, Eye, QrCode, Save, Scissors } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import {
  AlertBanner,
  Button,
  SectionCard,
  SelectInput,
  TextInput,
} from '../components/ui/Primitives.tsx';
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

const DEFAULT_CSS = `body { font-family: Arial, sans-serif; color: #0d2b30; font-size: 12px; line-height: 1.6; }
.doc-header { border-bottom: 2px solid #0d4a52; padding-bottom: 12px; margin-bottom: 18px; }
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

  const [previewWatermark, setPreviewWatermark] = useState<string>('');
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
        navigate('/dashboard/templates', true);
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
          ...(previewWatermark ? { watermark: previewWatermark } : {}),
          title: name.trim() || 'Aperçu modèle',
        }),
      });
      setPreviewDoc(res.fullDocumentHtml);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Erreur d’aperçu');
    }
  }, [htmlContent, cssContent, headerHtml, footerHtml, sampleJsonText, previewWatermark, name]);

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
        navigate(`/dashboard/templates/${res.template.id}/edit`, true);
      }
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Erreur lors de la sauvegarde.';
      notify('Sauvegarde impossible', 'error', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell breadcrumb={isEditing ? 'Éditer le modèle' : 'Nouveau modèle PDF'}>
      {loading ? (
        <div className="bg-white border border-[#DCE7E7] rounded-2xl p-8 h-96 animate-pulse" />
      ) : (
        <div className="space-y-5">
          {/* Action bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard/templates#templates-library')}>
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Retour aux modèles</span>
            </Button>

            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={refreshPreview}>
                <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Actualiser l’aperçu</span>
              </Button>
              <Button variant="primary" size="sm" disabled={saving} onClick={handleSave}>
                <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{saving ? 'Enregistrement...' : 'Enregistrer le modèle'}</span>
              </Button>
            </div>
          </div>

          {/* Metadata fields */}
          <SectionCard id="template-editor">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="tpl-name" className="block text-xs font-medium text-[#244348] mb-1.5">
                  Nom du modèle
                </label>
                <TextInput
                  id="tpl-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : Facture client 2026"
                />
              </div>

              <div>
                <label htmlFor="tpl-category" className="block text-xs font-medium text-[#244348] mb-1.5">
                  Catégorie
                </label>
                <TextInput
                  id="tpl-category"
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Facturation, Commercial & Contrats, Rapports & Certificats, CV..."
                />
              </div>

              <div>
                <label htmlFor="tpl-desc" className="block text-xs font-medium text-[#244348] mb-1.5">
                  Description
                </label>
                <TextInput
                  id="tpl-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Usage du document"
                />
              </div>
            </div>
          </SectionCard>

          {/* Split Editor + Live Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <div className="bg-white border border-[#DCE7E7] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(11,49,55,0.03)]">
              <div className="px-3 py-2 border-b border-[#E3ECEC] bg-[#F7FAFA] flex items-center gap-1 overflow-x-auto">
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
                    className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === tab
                        ? 'bg-white text-[#0D2B30] border border-[#DCE7E7] shadow-xs'
                        : 'text-[#557075] hover:text-[#0D2B30] border border-transparent'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="p-4">
                {activeTab === 'html' && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[#557075]">
                        Variables : <code className="font-mono text-[#0D2B30]">{'{{var}}'}</code> ·{' '}
                        <code className="font-mono text-[#0D2B30]">{'{{qr url}}'}</code> ·{' '}
                        <code className="font-mono text-[#0D2B30]">{'{{barcode code}}'}</code>
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setHtmlContent((prev) => `${prev}\n<div class="avoid-break" style="margin-top:12px;">\n  {{qr "https://exemple.fr/verification" size=92}}\n</div>`)
                          }
                          className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#0D4A52] bg-[#E8F3F1] hover:bg-[#D8ECE9] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <QrCode className="w-3 h-3" strokeWidth={1.75} />
                          <span>+ QR Code</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setHtmlContent((prev) => `${prev}\n<div class="avoid-break" style="margin-top:12px;">\n  {{barcode "3760012345678" format="code128"}}\n</div>`)
                          }
                          className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#0D4A52] bg-[#E8F3F1] hover:bg-[#D8ECE9] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Barcode className="w-3 h-3" strokeWidth={1.75} />
                          <span>+ Code-barres</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setHtmlContent((prev) => `${prev}\n<div class="page-break"></div>\n`)
                          }
                          className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#3F6368] bg-[#F1F6F6] hover:bg-[#E4EFEF] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Scissors className="w-3 h-3" strokeWidth={1.75} />
                          <span>+ Saut de page</span>
                        </button>
                      </div>
                    </div>
                    <textarea
                      value={htmlContent}
                      onChange={(e) => setHtmlContent(e.target.value)}
                      rows={18}
                      spellCheck={false}
                      aria-label="Code HTML du modèle"
                      className="w-full p-3.5 font-mono text-xs bg-[#082429] text-[#E6F4F1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#10B981]"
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
                    className="w-full p-3.5 font-mono text-xs bg-[#082429] text-[#E6F4F1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                )}

                {activeTab === 'headers' && (
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="block text-xs font-medium text-[#244348]">
                          HTML En-tête répété sur chaque page (optionnel)
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setHeaderHtml(
                              '<div style="width:100%;font-family:Arial,sans-serif;font-size:8.5px;color:#59777C;padding:0 15mm;display:flex;justify-content:space-between;border-bottom:1px solid #DCE7E7;padding-bottom:4px;"><span>{{company.name}}</span><span>Document confidentiel</span></div>'
                            )
                          }
                          className="text-[11px] font-medium text-[#0F766E] hover:underline whitespace-nowrap"
                        >
                          Insérer modèle en-tête
                        </button>
                      </div>
                      <textarea
                        value={headerHtml}
                        onChange={(e) => setHeaderHtml(e.target.value)}
                        rows={7}
                        spellCheck={false}
                        placeholder="<div>{{company.name}}</div>"
                        className="w-full p-3.5 font-mono text-xs bg-[#082429] text-[#E6F4F1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="block text-xs font-medium text-[#244348]">
                          HTML Pied de page avec pagination (optionnel)
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setFooterHtml(
                              '<div style="width:100%;font-family:Arial,sans-serif;font-size:8.5px;color:#59777C;padding:0 15mm;display:flex;justify-content:space-between;"><span>Document généré via FlowPDF API</span><span>Page {{pageNumber}} / {{totalPages}}</span></div>'
                            )
                          }
                          className="text-[11px] font-medium text-[#0F766E] hover:underline whitespace-nowrap"
                        >
                          Insérer Page X / Y
                        </button>
                      </div>
                      <textarea
                        value={footerHtml}
                        onChange={(e) => setFooterHtml(e.target.value)}
                        rows={7}
                        spellCheck={false}
                        placeholder='<div>Page {{pageNumber}} / {{totalPages}}</div>'
                        className="w-full p-3.5 font-mono text-xs bg-[#082429] text-[#E6F4F1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#10B981]"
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
                    className="w-full p-3.5 font-mono text-xs bg-[#082429] text-[#E6F4F1] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                )}

                {activeTab === 'layout' && (
                  <div className="space-y-4 py-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-[#244348] mb-1.5">
                          Format de page
                        </label>
                        <SelectInput
                          value={pageFormat}
                          onChange={(e) => setPageFormat(e.target.value as 'A4' | 'Letter' | 'Legal')}
                        >
                          <option value="A4">A4 (210 × 297 mm)</option>
                          <option value="Letter">Letter (US)</option>
                          <option value="Legal">Legal</option>
                        </SelectInput>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#244348] mb-1.5">
                          Orientation
                        </label>
                        <SelectInput
                          value={orientation}
                          onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                        >
                          <option value="portrait">Portrait</option>
                          <option value="landscape">Paysage</option>
                        </SelectInput>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                        <div key={side}>
                          <label className="block text-xs font-medium text-[#244348] mb-1.5">
                            Marge {side === 'top' ? 'haut' : side === 'right' ? 'droite' : side === 'bottom' ? 'bas' : 'gauche'}
                          </label>
                          <TextInput
                            type="text"
                            value={margins[side]}
                            onChange={(e) => setMargins({ ...margins, [side]: e.target.value })}
                            className="font-mono"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-[#EAF1F1]">
                      <label className="block text-xs font-medium text-[#244348] mb-1.5">
                        Simuler un filigrane dans l’aperçu
                      </label>
                      <SelectInput
                        value={previewWatermark}
                        onChange={(e) => setPreviewWatermark(e.target.value)}
                      >
                        <option value="">Aucun filigrane</option>
                        <option value="BROUILLON">BROUILLON</option>
                        <option value="PAYÉ">PAYÉ</option>
                        <option value="CONFIDENTIEL">CONFIDENTIEL</option>
                      </SelectInput>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Preview Pane */}
            <div className="bg-white border border-[#DCE7E7] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(11,49,55,0.03)]">
              <div className="px-4 py-2.5 border-b border-[#E3ECEC] bg-[#F7FAFA] flex items-center justify-between text-xs text-[#436166]">
                <span className="font-medium text-[#0D2B30]">Aperçu sécurisé du rendu</span>
                <span className="font-mono text-[#557075]">{pageFormat} · {orientation}</span>
              </div>
              {previewError ? (
                <div className="p-4">
                  <AlertBanner variant="error">{previewError}</AlertBanner>
                </div>
              ) : (
                <div className="p-3 bg-[#EAF2F2]">
                  <iframe
                    title="Aperçu du modèle PDF"
                    sandbox=""
                    srcDoc={previewDoc}
                    className="w-full h-[520px] bg-white border border-[#DCE7E7] rounded-xl"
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
