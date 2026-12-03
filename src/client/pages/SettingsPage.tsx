import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError, apiRequest } from '../lib/api.ts';
import type { ApiKeyItem, User } from '../types.ts';

export function SettingsPage() {
  const { user, authRequired, setUser, refreshUser } = useAuth();
  const { notify } = useToast();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [company, setCompany] = useState(user?.company || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<string | null>(null);

  const loadKeys = useCallback(async () => {
    try {
      const res = await apiRequest<{ apiKeys: ApiKeyItem[] }>('/api/keys');
      setApiKeys(res.apiKeys);
    } catch (err) {
      notify('Impossible de charger les clés API', 'error', err instanceof Error ? err.message : undefined);
    }
  }, [notify]);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, company }),
      });
      setUser(res.user);
      notify('Profil mis à jour', 'success');
    } catch (err) {
      notify('Mise à jour impossible', 'error', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      await refreshUser();
      notify('Mot de passe modifié', 'success');
    } catch (err) {
      notify('Erreur', 'error', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleCreateKey = async (e: FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    setCreatingKey(true);
    try {
      const res = await apiRequest<{ apiKey: ApiKeyItem; rawKey: string }>('/api/keys', {
        method: 'POST',
        body: JSON.stringify({ name: newKeyName.trim() }),
      });
      setNewKeyName('');
      setNewlyCreatedKey(res.rawKey);
      await loadKeys();
      notify('Clé API créée', 'success', 'Copiez-la maintenant : elle ne sera plus affichée.');
    } catch (err) {
      notify('Création impossible', 'error', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    try {
      await apiRequest(`/api/keys/${id}`, { method: 'DELETE' });
      await loadKeys();
      notify('Clé API révoquée', 'success');
    } catch (err) {
      notify('Révocation impossible', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <AppShell breadcrumb="Profil & Paramètres">
      <div className="space-y-8 max-w-4xl">
        {authRequired && user?.mustChangePassword && (
          <div
            role="alert"
            className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-sm text-amber-950"
          >
            <p className="font-semibold">Changement de mot de passe obligatoire</p>
            <p className="text-xs text-amber-800 mt-1">
              Ce compte temporaire doit définir un nouveau mot de passe personnel dans la section « Sécurité &amp; mot de passe » ci-dessous avant d’accéder au reste de l’application.
            </p>
          </div>
        )}
        {/* Profile */}
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">Informations du compte</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Adresse e-mail : <span className="font-mono text-slate-700">{user?.email}</span>
          </p>

          <form onSubmit={handleSaveProfile} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Nom complet</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Entreprise</label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                {savingProfile ? 'Enregistrement...' : 'Enregistrer le profil'}
              </button>
            </div>
          </form>
        </section>

        {/* Password */}
        {authRequired ? (
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900">Sécurité & mot de passe</h2>
            <form onSubmit={handleChangePassword} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Mot de passe actuel
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nouveau mot de passe (min. 8 caractères)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  {savingPassword ? 'Mise à jour...' : 'Modifier le mot de passe'}
                </button>
              </div>
            </form>
          </section>
        ) : (
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900">Connexion au tableau de bord</h2>
            <p className="text-xs text-slate-500 mt-1">
              L’accès au tableau de bord est actuellement ouvert sans connexion pour vos tests. Vous pourrez réactiver l’authentification avec la variable d’environnement{' '}
              <code className="font-mono text-slate-700">AUTH_REQUIRED=true</code> avant la mise en production finale.
            </p>
          </section>
        )}

        {/* API Keys */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">Clés d’API REST</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Utilisez une clé API via l’en-tête{' '}
              <code className="font-mono">Authorization: Bearer fpdf_live_...</code> pour générer des PDF depuis n8n ou vos backends.
            </p>
          </div>

          <form onSubmit={handleCreateKey} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Nom de la clé (ex : Backend Facturation Production)"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              disabled={creatingKey}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Créer une clé</span>
            </button>
          </form>

          {newlyCreatedKey && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
              <p className="text-xs font-semibold text-amber-950">
                Clé générée (affichée une seule fois) :
              </p>
              <div className="flex items-center justify-between gap-3 bg-white border border-amber-200 rounded px-3 py-2">
                <code className="font-mono text-xs text-slate-900 break-all">{newlyCreatedKey}</code>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(newlyCreatedKey);
                    notify('Clé API copiée', 'success');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copier</span>
                </button>
              </div>
            </div>
          )}

          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {apiKeys.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 text-center">
                Aucune clé API créée pour le moment.
              </p>
            ) : (
              apiKeys.map((k) => (
                <div key={k.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="text-sm font-medium text-slate-900 truncate">{k.name}</span>
                      {k.revokedAt && (
                        <span className="text-xs text-red-600 font-medium">Révoquée</span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">
                      {k.keyPrefix} · Créée le {new Date(k.createdAt).toLocaleDateString('fr-FR')}
                      {k.lastUsedAt
                        ? ` · Dernier appel ${new Date(k.lastUsedAt).toLocaleDateString('fr-FR')}`
                        : ' · Jamais utilisée'}
                    </p>
                  </div>
                  {!k.revokedAt && (
                    <button
                      type="button"
                      onClick={() => handleRevokeKey(k.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Révoquer</span>
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
