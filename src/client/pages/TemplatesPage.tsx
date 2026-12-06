import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Eye,
  FileCode2,
  FilePlus2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { Button, ConfirmModal, EmptyState, INPUT_CLASS } from '../components/ui/Primitives.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import { buildTemplatePreviewHtml } from '../lib/templatePreview.ts';
import type { CatalogTemplate, PdfTemplate } from '../types.ts';

type TemplatesTab = 'mine' | 'catalog';

interface PreviewTarget {
  kind: 'mine' | 'catalog';
  name: string;
  description: string;
  category: string;
  pageFormat: 'A4' | 'Letter' | 'Legal';
  orientation: 'portrait' | 'landscape';
  htmlDoc: string;
  mineTemplate?: PdfTemplate;
  catalogTemplate?: CatalogTemplate;
}

function TemplateThumbnail({
  htmlContent,
  cssContent,
  sampleJson,
  orientation,
  onClick,
}: {
  htmlContent: string;
  cssContent: string;
  sampleJson: Record<string, unknown>;
  orientation: 'portrait' | 'landscape';
  onClick?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(340);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = el.clientWidth;
      if (next > 0) setContainerWidth(next);
    };
    updateWidth();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const srcDoc = useMemo(
    () => buildTemplatePreviewHtml({ htmlContent, cssContent, sampleJson, orientation }),
    [htmlContent, cssContent, sampleJson, orientation]
  );

  const pageWidth = orientation === 'landscape' ? 1122 : 794;
  const pageHeight = orientation === 'landscape' ? 794 : 1122;
  const sidePadding = 20;
  const targetWidth = Math.max(200, containerWidth - sidePadding);
  const scale = targetWidth / pageWidth;
  const scaledHeight = Math.round(pageHeight * scale);

  return (
    <div
      ref={containerRef}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      title={onClick ? 'Cliquer pour agrandir l’aperçu' : undefined}
      className={`relative h-56 bg-[#EAF2F2] border-b border-[#DCE7E7] overflow-hidden select-none px-2.5 pt-2.5 flex justify-center ${
        onClick ? 'cursor-pointer group' : ''
      }`}
    >
      <div
        className="relative shrink-0 bg-white border border-[#D4E2E2] rounded-t-md shadow-[0_4px_16px_rgba(7,33,38,0.08)] overflow-hidden transition-transform duration-200 group-hover:-translate-y-0.5"
        style={{
          width: `${targetWidth}px`,
          height: `${scaledHeight}px`,
        }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left pointer-events-none"
          style={{
            width: `${pageWidth}px`,
            height: `${pageHeight}px`,
            transform: `scale(${scale})`,
          }}
        >
          <iframe
            title="Aperçu miniature du modèle"
            sandbox=""
            srcDoc={srcDoc}
            tabIndex={-1}
            className="w-full h-full border-0 pointer-events-none block"
          />
        </div>
      </div>
    </div>
  );
}

export function TemplatesPage() {
  const { notify } = useToast();
  const { navigate, search: routeSearch } = useRouter();

  const [activeTab, setActiveTab] = useState<TemplatesTab>(() =>
    new URLSearchParams(routeSearch).get('tab') === 'catalog' ? 'catalog' : 'mine'
  );
  const [templates, setTemplates] = useState<PdfTemplate[]>([]);
  const [catalog, setCatalog] = useState<CatalogTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Tous');
  const [templateToDelete, setTemplateToDelete] = useState<PdfTemplate | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [importingSlug, setImportingSlug] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);

  useEffect(() => {
    const requestedTab = new URLSearchParams(routeSearch).get('tab');
    if (requestedTab === 'catalog' || requestedTab === 'mine') {
      setActiveTab(requestedTab);
    }
  }, [routeSearch]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [mineRes, catalogRes] = await Promise.all([
        apiRequest<{ templates: PdfTemplate[] }>('/api/templates'),
        apiRequest<{ catalog: CatalogTemplate[] }>('/api/templates/catalog'),
      ]);
      setTemplates(mineRes.templates);
      setCatalog(catalogRes.catalog);
    } catch (err) {
      notify('Erreur de chargement', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!previewTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewTarget]);

  const activeItems = activeTab === 'mine' ? templates : catalog;
  const categories = ['Tous', ...Array.from(new Set(activeItems.map((t) => t.category)))];

  useEffect(() => {
    if (!categories.includes(categoryFilter)) {
      setCategoryFilter('Tous');
    }
  }, [activeTab, categories, categoryFilter]);

  const filteredMine = templates.filter((tpl) => {
    const matchesCategory = categoryFilter === 'Tous' || tpl.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      tpl.name.toLowerCase().includes(q) ||
      tpl.description.toLowerCase().includes(q) ||
      tpl.category.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  const filteredCatalog = catalog.filter((tpl) => {
    const matchesCategory = categoryFilter === 'Tous' || tpl.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      tpl.name.toLowerCase().includes(q) ||
      tpl.description.toLowerCase().includes(q) ||
      tpl.category.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  const handleDuplicate = async (id: string) => {
    try {
      await apiRequest(`/api/templates/${id}/duplicate`, { method: 'POST' });
      notify('Modèle dupliqué', 'success');
      await loadAll();
    } catch (err) {
      notify('Impossible de dupliquer', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleImportCatalog = async (item: CatalogTemplate, openGenerate: boolean) => {
    setImportingSlug(item.slug);
    try {
      const res = await apiRequest<{ template: PdfTemplate }>(
        `/api/templates/catalog/${encodeURIComponent(item.slug)}/import`,
        { method: 'POST' }
      );
      setTemplates((prev) => [res.template, ...prev]);
      setPreviewTarget(null);
      if (openGenerate) {
        notify('Modèle prêt à l’emploi importé', 'success', item.name);
        navigate(`/dashboard/generate?templateId=${res.template.id}`);
      } else {
        notify('Ajouté à vos modèles', 'success', item.name);
        setActiveTab('mine');
      }
    } catch (err) {
      notify('Import impossible', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setImportingSlug(null);
    }
  };

  const confirmDelete = async () => {
    if (!templateToDelete) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/templates/${templateToDelete.id}`, { method: 'DELETE' });
      notify('Modèle supprimé', 'success', templateToDelete.name);
      setTemplates((prev) => prev.filter((t) => t.id !== templateToDelete.id));
      setTemplateToDelete(null);
    } catch (err) {
      notify('Suppression impossible', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setDeleting(false);
    }
  };

  const openMinePreview = (tpl: PdfTemplate) => {
    setPreviewTarget({
      kind: 'mine',
      name: tpl.name,
      description: tpl.description,
      category: tpl.category,
      pageFormat: tpl.pageFormat,
      orientation: tpl.orientation,
      htmlDoc: buildTemplatePreviewHtml(tpl),
      mineTemplate: tpl,
    });
  };

  const openCatalogPreview = (tpl: CatalogTemplate) => {
    setPreviewTarget({
      kind: 'catalog',
      name: tpl.name,
      description: tpl.description,
      category: tpl.category,
      pageFormat: tpl.pageFormat,
      orientation: tpl.orientation,
      htmlDoc: buildTemplatePreviewHtml(tpl),
      catalogTemplate: tpl,
    });
  };

  return (
    <AppShell breadcrumb="Modèles PDF">
      <div id="templates-library" className="scroll-mt-24 space-y-5">
        {/* Top segmented view switcher + CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#E4EFEF] border border-[#DCE7E7] rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('mine')}
              className={`h-8 px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'mine'
                  ? 'bg-white text-[#0B3137] border border-[#D4E2E2] shadow-xs'
                  : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
              }`}
            >
              Mes modèles ({templates.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className={`h-8 px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeTab === 'catalog'
                  ? 'bg-white text-[#0B3137] border border-[#D4E2E2] shadow-xs'
                  : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
              }`}
            >
              Bibliothèque prête à l’emploi ({catalog.length})
            </button>
          </div>

          <Button variant="secondary" size="md" onClick={() => navigate('/dashboard/templates/new')}>
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            <span>Nouveau modèle</span>
          </Button>
        </div>

        {/* Search & Category filters */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-[#6B888D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un modèle..."
              className={`${INPUT_CLASS} pl-9`}
            />
          </div>

          <div className="flex items-center gap-0.5 p-0.5 bg-[#E4EFEF] border border-[#DCE7E7] rounded-xl overflow-x-auto w-fit max-w-full">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`h-7 px-2.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-white text-[#0B3137] border border-[#D4E2E2]'
                    : 'text-[#527075] hover:text-[#0B3137] border border-transparent'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-72 bg-white border border-[#DCE7E7] rounded-2xl p-4 animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === 'mine' ? (
          filteredMine.length === 0 ? (
            <div className="bg-white border border-[#DCE7E7] rounded-2xl">
              <EmptyState
                icon={<FileCode2 className="w-4 h-4" strokeWidth={1.75} />}
                title="Aucun modèle trouvé"
                description="Importez un modèle prêt à l’emploi depuis la bibliothèque ou créez votre propre gabarit HTML."
                action={
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button variant="primary" size="sm" onClick={() => setActiveTab('catalog')}>
                      <span>Explorer la bibliothèque</span>
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => navigate('/dashboard/templates/new')}>
                      <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Créer un modèle</span>
                    </Button>
                  </div>
                }
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredMine.map((tpl, idx) => (
                <article
                  key={tpl.id}
                  style={{ animationDelay: `${Math.min(idx, 5) * 45}ms` }}
                  className="flow-enter flow-card bg-white border border-[#DCE7E7] rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <TemplateThumbnail
                      htmlContent={tpl.htmlContent}
                      cssContent={tpl.cssContent}
                      sampleJson={tpl.sampleJson}
                      orientation={tpl.orientation}
                      onClick={() => openMinePreview(tpl)}
                    />
                    <div className="p-4 pb-0">
                      <div className="text-[11px] font-medium text-[#59777C] flex items-center gap-1.5">
                        <span>{tpl.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{tpl.pageFormat}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tpl.orientation === 'landscape' ? 'Paysage' : 'Portrait'}</span>
                      </div>
                      <h3 className="font-display text-sm font-semibold text-[#0D2B30] mt-1.5 truncate">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-[#4B6B70] mt-1 line-clamp-2 leading-relaxed">
                        {tpl.description || 'Aucune description renseignée.'}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 pt-3 mt-4 border-t border-[#EAF1F1] flex items-center justify-between gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/dashboard/generate?templateId=${tpl.id}`)}
                    >
                      <FilePlus2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Utiliser</span>
                    </Button>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openMinePreview(tpl)}
                        title="Aperçu"
                        aria-label={`Aperçu ${tpl.name}`}
                        className="p-1.5 text-[#527075] hover:text-[#0B3137] hover:bg-[#EAF2F2] rounded-lg transition-colors"
                      >
                        <Eye className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/dashboard/templates/${tpl.id}/edit`)}
                        title="Modifier"
                        aria-label={`Modifier ${tpl.name}`}
                        className="p-1.5 text-[#527075] hover:text-[#0B3137] hover:bg-[#EAF2F2] rounded-lg transition-colors"
                      >
                        <Edit3 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(tpl.id)}
                        title="Dupliquer"
                        aria-label={`Dupliquer ${tpl.name}`}
                        className="p-1.5 text-[#527075] hover:text-[#0B3137] hover:bg-[#EAF2F2] rounded-lg transition-colors"
                      >
                        <Copy className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTemplateToDelete(tpl)}
                        title="Supprimer"
                        aria-label={`Supprimer ${tpl.name}`}
                        className="p-1.5 text-[#527075] hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : filteredCatalog.length === 0 ? (
          <div className="bg-white border border-[#DCE7E7] rounded-2xl">
            <EmptyState
              icon={<FileCode2 className="w-4 h-4" strokeWidth={1.75} />}
              title="Aucun modèle dans cette catégorie"
              description="Essayez un autre filtre ou une autre recherche."
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCatalog.map((tpl, idx) => {
              const busy = importingSlug === tpl.slug;
              return (
                <article
                  key={tpl.slug}
                  style={{ animationDelay: `${Math.min(idx, 5) * 45}ms` }}
                  className="flow-enter flow-card bg-white border border-[#DCE7E7] rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <TemplateThumbnail
                      htmlContent={tpl.htmlContent}
                      cssContent={tpl.cssContent}
                      sampleJson={tpl.sampleJson}
                      orientation={tpl.orientation}
                      onClick={() => openCatalogPreview(tpl)}
                    />
                    <div className="p-4 pb-0">
                      <div className="text-[11px] font-medium text-[#59777C] flex items-center gap-1.5">
                        <span>{tpl.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{tpl.pageFormat}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tpl.orientation === 'landscape' ? 'Paysage' : 'Portrait'}</span>
                      </div>
                      <h3 className="font-display text-sm font-semibold text-[#0D2B30] mt-1.5 truncate">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-[#4B6B70] mt-1 line-clamp-2 leading-relaxed">
                        {tpl.description}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 pt-3 mt-4 border-t border-[#EAF1F1] flex items-center justify-between gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleImportCatalog(tpl, true)}
                    >
                      <FilePlus2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{busy ? 'Import...' : 'Utiliser'}</span>
                    </Button>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() => openCatalogPreview(tpl)}
                      >
                        <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Aperçu</span>
                      </Button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleImportCatalog(tpl, false)}
                        title="Ajouter à Mes modèles"
                        aria-label={`Ajouter ${tpl.name} à Mes modèles`}
                        className="p-1.5 text-[#527075] hover:text-[#0B3137] hover:bg-[#EAF2F2] rounded-lg transition-colors disabled:opacity-50"
                      >
                        <Download className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Full Preview Modal */}
      {previewTarget && (
        <div
          className="flow-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#072126]/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tpl-preview-title"
          onClick={() => setPreviewTarget(null)}
        >
          <div
            className="flow-modal-in w-full max-w-4xl bg-white border border-[#DCE7E7] rounded-2xl overflow-hidden flex flex-col max-h-[90vh] shadow-[0_16px_40px_rgba(7,33,38,0.22)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#DCE7E7] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 id="tpl-preview-title" className="font-display text-sm font-semibold text-[#0D2B30] truncate">
                  {previewTarget.name}
                </h3>
                <p className="text-xs text-[#59777C] mt-0.5 truncate">
                  {previewTarget.category} · {previewTarget.pageFormat} ·{' '}
                  {previewTarget.orientation === 'landscape' ? 'Paysage' : 'Portrait'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTarget(null)}
                aria-label="Fermer l’aperçu"
                className="p-1.5 text-[#6B888D] hover:text-[#0D2B30] hover:bg-[#EAF2F2] rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 bg-[#EAF2F2] p-4 overflow-y-auto">
              <iframe
                title={`Aperçu complet ${previewTarget.name}`}
                sandbox=""
                srcDoc={previewTarget.htmlDoc}
                className="w-full h-[65vh] bg-white border border-[#DCE7E7] rounded-xl"
              />
            </div>

            <div className="px-5 py-3 border-t border-[#DCE7E7] bg-white flex items-center justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setPreviewTarget(null)}>
                Fermer
              </Button>
              {previewTarget.kind === 'mine' && previewTarget.mineTemplate ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const id = previewTarget.mineTemplate!.id;
                      setPreviewTarget(null);
                      navigate(`/dashboard/templates/${id}/edit`);
                    }}
                  >
                    <Edit3 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Modifier</span>
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      const id = previewTarget.mineTemplate!.id;
                      setPreviewTarget(null);
                      navigate(`/dashboard/generate?templateId=${id}`);
                    }}
                  >
                    <FilePlus2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Utiliser ce modèle</span>
                  </Button>
                </>
              ) : previewTarget.catalogTemplate ? (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={importingSlug === previewTarget.catalogTemplate.slug}
                  onClick={() => handleImportCatalog(previewTarget.catalogTemplate!, true)}
                >
                  <FilePlus2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Importer et utiliser</span>
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(templateToDelete)}
        title="Supprimer ce modèle PDF ?"
        description={`Le modèle « ${templateToDelete?.name ?? ''} » sera définitivement supprimé. Cette action est irréversible.`}
        confirmLabel="Supprimer définitivement"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setTemplateToDelete(null)}
      />
    </AppShell>
  );
}
