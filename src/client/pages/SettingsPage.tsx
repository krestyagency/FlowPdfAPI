import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Ban,
  Camera,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import { ProfilePhotoModal } from '../components/ProfilePhotoModal.tsx';
import { UserAvatar } from '../components/UserAvatar.tsx';
import {
  AlertBanner,
  Button,
  ConfirmModal,
  EmptyState,
  SectionCard,
  TextInput,
} from '../components/ui/Primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError, apiRequest } from '../lib/api.ts';
import { useRouter } from '../lib/router.tsx';
import type { ApiKeyItem, User } from '../types.ts';

interface FeedbackState {
  variant: 'success' | 'error' | 'info';
  message: string;
}

function maskApiKey(prefix: string, rawKey?: string): string {
  if (rawKey) {
    return `${rawKey.slice(0, 14)}${'•'.repeat(16)}${rawKey.slice(-4)}`;
  }
  const cleanPrefix = prefix.replace(/\.\.\.$/, '');
  return `${cleanPrefix}${'•'.repeat(18)}`;
}

export function SettingsPage() {
  const { user, authRequired, setUser, refreshUser } = useAuth();
  const { notify } = useToast();
  const { search, navigate } = useRouter();

  // Profile state
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [company, setCompany] = useState(user?.company || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<FeedbackState | null>(null);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<FeedbackState | null>(null);

  // API keys state
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(true);
  const [newKeyName, setNewKeyName] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [keysFeedback, setKeysFeedback] = useState<FeedbackState | null>(null);
  const [sessionRawKeys, setSessionRawKeys] = useState<Record<string, string>>({});
  const [revealedKeyIds, setRevealedKeyIds] = useState<Record<string, boolean>>({});
  const [keyToRegenerate, setKeyToRegenerate] = useState<ApiKeyItem | null>(null);
  const [keyToRevoke, setKeyToRevoke] = useState<ApiKeyItem | null>(null);
  const [keyToDelete, setKeyToDelete] = useState<ApiKeyItem | null>(null);
  const [keyActionBusy, setKeyActionBusy] = useState(false);

  useEffect(() => {
    setFullName(user?.fullName || '');
    setCompany(user?.company || '');
  }, [user?.fullName, user?.company]);

  const loadKeys = useCallback(async () => {
    try {
      const res = await apiRequest<{ apiKeys: ApiKeyItem[] }>('/api/keys');
      setApiKeys(res.apiKeys);
    } catch (err) {
      setKeysFeedback({
        variant: 'error',
        message: err instanceof Error ? err.message : 'Impossible de charger les clés API.',
      });
    } finally {
      setLoadingKeys(false);
    }
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  useEffect(() => {
    const params = new URLSearchParams(search);
    if (
      params.has('subscribe') ||
      (params.has('payment_id') &&
        (params.get('saspay_return') === '1' || params.get('saspay_cancel') === '1'))
    ) {
      navigate(`/dashboard/subscription${search}`, true);
    }
  }, [search, navigate]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, company }),
      });
      setUser(res.user);
      setProfileFeedback({ variant: 'success', message: 'Informations du compte enregistrées.' });
      notify('Profil mis à jour', 'success');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Mise à jour impossible.';
      setProfileFeedback({ variant: 'error', message: msg });
      notify('Mise à jour impossible', 'error', msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setAuthFeedback(null);
    setSavingPassword(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      await refreshUser();
      setAuthFeedback({ variant: 'success', message: 'Mot de passe mis à jour.' });
      notify('Mot de passe modifié', 'success');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Modification impossible.';
      setAuthFeedback({ variant: 'error', message: msg });
      notify('Erreur', 'error', msg);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleCreateKey = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newKeyName.trim();
    if (!trimmed) return;
    setKeysFeedback(null);
    setCreatingKey(true);
    try {
      const res = await apiRequest<{ apiKey: ApiKeyItem; rawKey: string }>('/api/keys', {
        method: 'POST',
        body: JSON.stringify({ name: trimmed }),
      });
      setNewKeyName('');
      setSessionRawKeys((prev) => ({ ...prev, [res.apiKey.id]: res.rawKey }));
      setKeysFeedback({
        variant: 'success',
        message: `Clé « ${res.apiKey.name} » créée. Copiez-la maintenant : la valeur complète n’est disponible que durant cette session.`,
      });
      await loadKeys();
      notify('Clé API créée', 'success');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Création impossible.';
      setKeysFeedback({ variant: 'error', message: msg });
      notify('Création impossible', 'error', msg);
    } finally {
      setCreatingKey(false);
    }
  };

  const handleCopyKey = async (k: ApiKeyItem) => {
    const full = sessionRawKeys[k.id];
    if (full) {
      await navigator.clipboard.writeText(full);
      notify('Clé API copiée', 'success');
      return;
    }
    await navigator.clipboard.writeText(k.keyPrefix);
    notify(
      'Préfixe copié',
      'info',
      'La clé complète n’est plus lisible après création. Cliquez sur Régénérer pour obtenir une nouvelle clé.'
    );
  };

  const confirmRegenerateKey = async () => {
    if (!keyToRegenerate) return;
    setKeyActionBusy(true);
    setKeysFeedback(null);
    try {
      await apiRequest(`/api/keys/${keyToRegenerate.id}`, { method: 'DELETE' });
      const res = await apiRequest<{ apiKey: ApiKeyItem; rawKey: string }>('/api/keys', {
        method: 'POST',
        body: JSON.stringify({ name: keyToRegenerate.name }),
      });
      setSessionRawKeys((prev) => {
        const next = { ...prev };
        delete next[keyToRegenerate.id];
        next[res.apiKey.id] = res.rawKey;
        return next;
      });
      setKeysFeedback({
        variant: 'success',
        message: `Clé « ${res.apiKey.name} » régénérée. Copiez la nouvelle clé ci-dessous.`,
      });
      setKeyToRegenerate(null);
      await loadKeys();
      notify('Clé API régénérée', 'success');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Régénération impossible.';
      setKeysFeedback({ variant: 'error', message: msg });
      notify('Régénération impossible', 'error', msg);
    } finally {
      setKeyActionBusy(false);
    }
  };

  const confirmRevokeKey = async () => {
    if (!keyToRevoke) return;
    setKeyActionBusy(true);
    setKeysFeedback(null);
    try {
      await apiRequest(`/api/keys/${keyToRevoke.id}`, { method: 'DELETE' });
      setSessionRawKeys((prev) => {
        const next = { ...prev };
        delete next[keyToRevoke.id];
        return next;
      });
      setKeysFeedback({ variant: 'info', message: `Clé « ${keyToRevoke.name} » révoquée.` });
      setKeyToRevoke(null);
      await loadKeys();
      notify('Clé API révoquée', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Révocation impossible.';
      setKeysFeedback({ variant: 'error', message: msg });
      notify('Révocation impossible', 'error', msg);
    } finally {
      setKeyActionBusy(false);
    }
  };

  const confirmDeleteKey = async () => {
    if (!keyToDelete) return;
    setKeyActionBusy(true);
    setKeysFeedback(null);
    try {
      await apiRequest(`/api/keys/${keyToDelete.id}/permanent`, { method: 'DELETE' });
      setSessionRawKeys((prev) => {
        const next = { ...prev };
        delete next[keyToDelete.id];
        return next;
      });
      setRevealedKeyIds((prev) => {
        const next = { ...prev };
        delete next[keyToDelete.id];
        return next;
      });
      setKeysFeedback({ variant: 'info', message: `Clé « ${keyToDelete.name} » supprimée.` });
      setKeyToDelete(null);
      await loadKeys();
      notify('Clé API supprimée', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Suppression impossible.';
      setKeysFeedback({ variant: 'error', message: msg });
      notify('Suppression impossible', 'error', msg);
    } finally {
      setKeyActionBusy(false);
    }
  };

  return (
    <AppShell breadcrumb="Profil & Paramètres">
      <div className="space-y-5 max-w-4xl">
        {authRequired && user?.mustChangePassword && (
          <AlertBanner variant="warning" title="Changement de mot de passe obligatoire">
            Ce compte temporaire doit définir un nouveau mot de passe personnel ci-dessous avant d’utiliser le reste de l’application.
          </AlertBanner>
        )}

        {/* 1. Informations du compte */}
        <SectionCard id="account-info" title="Informations du compte">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EAF1F1]">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar fullName={user?.fullName} avatarUrl={user?.avatarUrl} size="md" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0D2B30] truncate">{user?.fullName}</p>
                  <p className="text-xs text-[#59777C]">Photo de profil affichée dans votre espace</p>
                </div>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setPhotoModalOpen(true)}>
                <Camera className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{user?.avatarUrl ? 'Modifier ma photo' : 'Ajouter une photo'}</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pb-4 border-b border-[#EAF1F1] text-xs">
              <div className="min-w-0">
                <p className="text-[#59777C]">Adresse e-mail</p>
                <p className="font-mono text-[#0D2B30] font-medium mt-0.5 truncate">{user?.email}</p>
              </div>
              <div>
                <p className="text-[#59777C]">Rôle</p>
                <p className="text-[#0D2B30] font-medium mt-0.5">
                  {user?.role === 'admin' ? 'Administrateur' : 'Utilisateur'}
                </p>
              </div>
              <div>
                <p className="text-[#59777C]">Quota mensuel</p>
                <p className="font-mono tabular-nums text-[#0D2B30] font-medium mt-0.5">
                  {user?.monthlyUsed ?? 0} / {user?.monthlyQuota ?? 250} PDF
                </p>
              </div>
              <div>
                {user?.role === 'admin' || user?.trial?.status === 'exempt' ? (
                  <>
                    <p className="text-[#59777C]">Statut du compte</p>
                    <p className="text-[#0D2B30] font-medium mt-0.5">
                      {user?.role === 'admin'
                        ? 'Accès permanent (Admin)'
                        : 'Accès permanent (Exempté)'}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[#59777C]">Essai gratuit (7 jours)</p>
                    {user?.trial ? (
                      <p
                        className={`font-medium mt-0.5 ${
                          user.trial.isExpired ? 'text-amber-700' : 'text-[#0D2B30]'
                        }`}
                      >
                        {user.trial.isExpired
                          ? `Expiré le ${new Date(user.trial.endsAt).toLocaleDateString('fr-FR')}`
                          : `${user.trial.daysRemaining} j restant(s) · fin le ${new Date(
                              user.trial.endsAt
                            ).toLocaleDateString('fr-FR')}`}
                      </p>
                    ) : (
                      <p className="text-[#0D2B30] font-medium mt-0.5">Actif</p>
                    )}
                  </>
                )}
              </div>
            </div>

            {profileFeedback && (
              <AlertBanner
                variant={profileFeedback.variant}
                onDismiss={() => setProfileFeedback(null)}
              >
                {profileFeedback.message}
              </AlertBanner>
            )}

            <form
              onSubmit={handleSaveProfile}
              className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end"
            >
              <div>
                <label htmlFor="profile-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nom complet
                </label>
                <TextInput
                  id="profile-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="profile-company" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Entreprise
                </label>
                <TextInput
                  id="profile-company"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Optionnel"
                />
              </div>
              <Button type="submit" variant="primary" size="md" disabled={savingProfile}>
                {savingProfile ? 'Enregistrement...' : 'Enregistrer'}
              </Button>
            </form>
          </div>
        </SectionCard>

        {/* 2. Authentification */}
        <SectionCard id="auth-section" title="Authentification">
          {authRequired ? (
            <div className="space-y-4">
              {user?.googleLinked && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAF1F1] text-xs">
                  <span className="text-[#4B6B70] font-medium">Connexion Google (OAuth 2.0)</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#0F766E]">
                    Compte Google lié
                  </span>
                </div>
              )}

              {user?.hasPassword === false && (
                <AlertBanner variant="info">
                  Votre compte utilise actuellement la connexion Google. Vous pouvez définir un mot de passe ci-dessous si vous souhaitez aussi vous connecter par e-mail.
                </AlertBanner>
              )}

              {authFeedback && (
                <AlertBanner
                  variant={authFeedback.variant}
                  onDismiss={() => setAuthFeedback(null)}
                >
                  {authFeedback.message}
                </AlertBanner>
              )}

              <form
                onSubmit={handleChangePassword}
                className={`grid grid-cols-1 ${
                  user?.hasPassword === false
                    ? 'sm:grid-cols-[1fr_auto]'
                    : 'sm:grid-cols-[1fr_1fr_auto]'
                } gap-3 items-end`}
              >
                {user?.hasPassword !== false && (
                  <div>
                    <label htmlFor="pwd-current" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Mot de passe actuel
                    </label>
                    <TextInput
                      id="pwd-current"
                      type="password"
                      required
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="pwd-new" className="block text-xs font-medium text-slate-700 mb-1.5">
                    {user?.hasPassword === false
                      ? 'Définir un mot de passe (min. 8 car.)'
                      : 'Nouveau mot de passe (min. 8 car.)'}
                  </label>
                  <TextInput
                    id="pwd-new"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="secondary" size="md" disabled={savingPassword}>
                  {savingPassword
                    ? 'Enregistrement...'
                    : user?.hasPassword === false
                      ? 'Définir le mot de passe'
                      : 'Mettre à jour'}
                </Button>
              </form>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              <div className="pb-2.5 flex items-center justify-between gap-4">
                <span className="text-slate-500">Accès au tableau de bord</span>
                <span className="font-medium text-slate-900">Mode ouvert (sans connexion)</span>
              </div>
              <div className="pt-2.5 flex items-center justify-between gap-4">
                <span className="text-slate-500">Réactivation en production</span>
                <code className="font-mono text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                  AUTH_REQUIRED=true
                </code>
              </div>
            </div>
          )}
        </SectionCard>

        {/* 3. Clés d'API REST */}
        <SectionCard
          id="api-keys"
          title="Clés d’API REST"
          description="En-tête requis : Authorization: Bearer fpdf_live_..."
          noPadding
        >
          <div className="p-5 space-y-4 border-b border-[#EAF1F1]">
            <form onSubmit={handleCreateKey} className="flex flex-col sm:flex-row gap-2.5">
              <TextInput
                type="text"
                required
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                placeholder="Nom de la clé (ex : Workflow n8n Facturation)"
                aria-label="Nom de la nouvelle clé API"
                className="flex-1"
              />
              <Button type="submit" variant="primary" size="md" disabled={creatingKey}>
                <Plus className="w-4 h-4" strokeWidth={1.75} />
                <span>{creatingKey ? 'Création...' : 'Créer une clé'}</span>
              </Button>
            </form>

            {keysFeedback && (
              <AlertBanner
                variant={keysFeedback.variant}
                onDismiss={() => setKeysFeedback(null)}
              >
                {keysFeedback.message}
              </AlertBanner>
            )}
          </div>

          {loadingKeys ? (
            <div className="p-4 space-y-2.5">
              {[1, 2].map((n) => (
                <div key={n} className="h-10 bg-[#EAF2F2] rounded-xl animate-pulse" />
              ))}
            </div>
          ) : apiKeys.length === 0 ? (
            <EmptyState
              icon={<KeyRound className="w-4 h-4" strokeWidth={1.75} />}
              title="Aucune clé API active"
              description="Créez une clé pour authentifier vos requêtes POST /api/v1/pdfs/generate."
            />
          ) : (
            <div className="divide-y divide-[#EAF1F1]">
              {apiKeys.map((k) => {
                const rawKey = sessionRawKeys[k.id];
                const isRevealed = Boolean(rawKey && revealedKeyIds[k.id]);
                const displayedSecret = isRevealed && rawKey ? rawKey : maskApiKey(k.keyPrefix, rawKey);

                return (
                  <div
                    key={k.id}
                    className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <KeyRound className="w-3.5 h-3.5 text-[#6B888D] shrink-0" strokeWidth={1.75} />
                        <span className="text-sm font-medium text-[#0D2B30] truncate">{k.name}</span>
                        {k.revokedAt ? (
                          <span className="text-[11px] font-medium text-red-600 shrink-0">Révoquée</span>
                        ) : (
                          <span className="text-[11px] font-semibold text-[#0F766E] shrink-0">Active</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <code className="font-mono text-[#163B40] bg-[#EAF2F2] px-2 py-0.5 rounded-md break-all">
                          {displayedSecret}
                        </code>
                        <span className="text-[11px] text-[#59777C] tabular-nums">
                          Créée le {new Date(k.createdAt).toLocaleDateString('fr-FR')}
                          {k.lastUsedAt
                            ? ` · Dernier appel ${new Date(k.lastUsedAt).toLocaleDateString('fr-FR')}`
                            : ' · Jamais utilisée'}
                        </span>
                      </div>
                    </div>

                    {k.revokedAt ? (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button
                          variant="danger-outline"
                          size="sm"
                          onClick={() => setKeyToDelete(k)}
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Supprimer</span>
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {rawKey && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setRevealedKeyIds((prev) => ({ ...prev, [k.id]: !prev[k.id] }))
                            }
                            title={isRevealed ? 'Masquer la clé' : 'Afficher la clé'}
                            aria-label={isRevealed ? 'Masquer la clé' : 'Afficher la clé'}
                          >
                            {isRevealed ? (
                              <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                            ) : (
                              <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                            )}
                          </Button>
                        )}
                        <Button variant="secondary" size="sm" onClick={() => handleCopyKey(k)}>
                          <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Copier</span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setKeyToRegenerate(k)}
                        >
                          <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Régénérer</span>
                        </Button>
                        <Button
                          variant="danger-outline"
                          size="sm"
                          onClick={() => setKeyToRevoke(k)}
                        >
                          <Ban className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Révoquer</span>
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>

        {/* 4. Paramètres de sécurité */}
        <SectionCard id="security-settings" title="Paramètres de sécurité">
          <div className="divide-y divide-[#EAF1F1] text-xs">
            <div className="pb-2.5 flex items-center justify-between gap-4">
              <span className="text-[#4B6B70] flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" strokeWidth={1.75} />
                <span>Isolation HTML &amp; protection SSRF</span>
              </span>
              <span className="font-mono text-[#0D2B30] font-medium">Actif</span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-[#4B6B70]">Stockage des clés API</span>
              <span className="font-mono text-[#0D2B30] font-medium">Hachage SHA-256</span>
            </div>
            <div className="pt-2.5 flex items-center justify-between gap-4">
              <span className="text-[#4B6B70]">Liens de partage PDF temporaires</span>
              <span className="font-mono text-[#0D2B30] font-medium">Expiration 15 min · Purge auto</span>
            </div>
          </div>
        </SectionCard>
      </div>

      <ConfirmModal
        open={Boolean(keyToRegenerate)}
        title="Régénérer cette clé API ?"
        description={`L’ancienne clé « ${keyToRegenerate?.name ?? ''} » sera immédiatement révoquée et remplacée par une nouvelle clé. Pensez à mettre à jour vos intégrations (n8n, backend).`}
        confirmLabel="Régénérer la clé"
        variant="primary"
        busy={keyActionBusy}
        onConfirm={confirmRegenerateKey}
        onCancel={() => setKeyToRegenerate(null)}
      />

      <ConfirmModal
        open={Boolean(keyToRevoke)}
        title="Révoquer cette clé API ?"
        description={`La clé « ${keyToRevoke?.name ?? ''} » cessera immédiatement de fonctionner pour tous les appels REST. Cette action est irréversible.`}
        confirmLabel="Révoquer définitivement"
        variant="danger"
        busy={keyActionBusy}
        onConfirm={confirmRevokeKey}
        onCancel={() => setKeyToRevoke(null)}
      />

      <ConfirmModal
        open={Boolean(keyToDelete)}
        title="Supprimer définitivement cette clé API ?"
        description={`La clé révoquée « ${keyToDelete?.name ?? ''} » sera supprimée définitivement de votre liste. Cette action est irréversible.`}
        confirmLabel="Supprimer définitivement"
        variant="danger"
        busy={keyActionBusy}
        onConfirm={confirmDeleteKey}
        onCancel={() => setKeyToDelete(null)}
      />

      <ProfilePhotoModal open={photoModalOpen} onClose={() => setPhotoModalOpen(false)} />
    </AppShell>
  );
}
