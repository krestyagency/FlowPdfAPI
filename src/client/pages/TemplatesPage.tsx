import { useCallback, useEffect, useState } from 'react';
import { Copy, Edit3, FileCode2, FilePlus2, Plus, Search, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { Button, ConfirmModal, EmptyState, INPUT_CLASS } from '../components/ui/Primitives.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiRequest } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { PdfTemplate } from '../types.ts';

export function TemplatesPage() {
  const { notify } = useToast();
  const { navigate } = useRouter();

  const [templates, setTemplates] = useState<PdfTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Tous');
  const [templateToDelete, setTemplateToDelete] = useState<PdfTemplate | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ templates: PdfTemplate[] }>('/api/templates');
      setTemplates(res.templates);
    } catch (err) {
      notify('Erreur de chargement', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const categories = ['Tous', ...Array.from(new Set(templates.map((t) => t.category)))];

  const filtered = templates.filter((tpl) => {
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
      await loadTemplates();
    } catch (err) {
      notify('Impossible de dupliquer', 'error', err instanceof Error ? err.message : undefined);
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

  return (
    <AppShell breadcrumb="Modèles PDF">
      <div className="space-y-5">
        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
            <div className="relative flex-1 max-w-sm">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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

            <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 border border-slate-200 rounded-lg overflow-x-auto w-fit max-w-full">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`h-7 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-white text-slate-900 border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900 border border-transparent'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <Button variant="secondary" size="md" onClick={() => navigate('/templates/new')}>
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            <span>Nouveau modèle</span>
          </Button>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-44 bg-white border border-slate-200 rounded-[10px] p-4 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-[10px]">
            <EmptyState
              icon={<FileCode2 className="w-4 h-4" strokeWidth={1.75} />}
              title="Aucun modèle trouvé"
              description="Créez votre premier modèle HTML avec variables JSON pour générer des documents PDF."
              action={
                <Button variant="primary" size="sm" onClick={() => navigate('/templates/new')}>
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Créer un modèle</span>
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((tpl) => (
              <article
                key={tpl.id}
                className="bg-white border border-slate-200 rounded-[10px] p-4 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                    <span>{tpl.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{tpl.pageFormat}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.orientation === 'landscape' ? 'Paysage' : 'Portrait'}</span>
                  </div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 mt-1.5 truncate">
                    {tpl.name}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                    {tpl.description || 'Aucune description renseignée.'}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate(`/generate?templateId=${tpl.id}`)}
                  >
                    <FilePlus2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Utiliser</span>
                  </Button>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => navigate(`/templates/${tpl.id}/edit`)}
                      title="Modifier"
                      aria-label={`Modifier ${tpl.name}`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                    >
                      <Edit3 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(tpl.id)}
                      title="Dupliquer"
                      aria-label={`Dupliquer ${tpl.name}`}
                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                    >
                      <Copy className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTemplateToDelete(tpl)}
                      title="Supprimer"
                      aria-label={`Supprimer ${tpl.name}`}
                      className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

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
