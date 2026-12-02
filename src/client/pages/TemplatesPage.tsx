import { useCallback, useEffect, useState } from 'react';
import { Copy, Edit3, FilePlus2, Plus, Search, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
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

  const handleDelete = async (tpl: PdfTemplate) => {
    try {
      await apiRequest(`/api/templates/${tpl.id}`, { method: 'DELETE' });
      notify('Modèle supprimé', 'success', tpl.name);
      setTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
    } catch (err) {
      notify('Suppression impossible', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <AppShell
      breadcrumb="Modèles PDF"
      primaryAction={{ label: 'Nouveau modèle', onClick: () => navigate('/templates/new') }}
    >
      <div className="space-y-6">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un modèle par nom ou catégorie..."
              className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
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
              <div key={n} className="h-48 bg-white border border-slate-200 rounded-xl p-5 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <p className="text-sm font-medium text-slate-900">Aucun modèle trouvé</p>
            <p className="text-xs text-slate-500 mt-1">
              Créez votre premier modèle HTML avec variables JSON pour générer des documents PDF.
            </p>
            <button
              type="button"
              onClick={() => navigate('/templates/new')}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Créer un modèle</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((tpl) => (
              <article
                key={tpl.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <span>{tpl.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.pageFormat}</span>
                    <span aria-hidden="true">·</span>
                    <span>{tpl.orientation === 'landscape' ? 'Paysage' : 'Portrait'}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 mt-1.5">
                    {tpl.name}
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 line-clamp-2">
                    {tpl.description || 'Aucune description renseignée.'}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/generate?templateId=${tpl.id}`)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span>Utiliser</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/templates/${tpl.id}/edit`)}
                      title="Modifier"
                      aria-label={`Modifier ${tpl.name}`}
                      className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(tpl.id)}
                      title="Dupliquer"
                      aria-label={`Dupliquer ${tpl.name}`}
                      className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(tpl)}
                      title="Supprimer"
                      aria-label={`Supprimer ${tpl.name}`}
                      className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
