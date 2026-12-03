import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { AppShell } from '../components/AppShell.tsx';
import {
  Button,
  ConfirmModal,
  EmptyState,
  SELECT_CLASS,
  SectionCard,
} from '../components/ui/Primitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { ApiClientError, apiRequest } from '../lib/api.ts';
import type { AdminStats, AuditLogItem, User } from '../types.ts';

export function AdminPage() {
  const { user: currentUser } = useAuth();
  const { notify } = useToast();

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [userToToggle, setUserToToggle] = useState<User | null>(null);
  const [updatingUser, setUpdatingUser] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        stats: AdminStats;
        users: User[];
        auditLogs: AuditLogItem[];
      }>('/api/admin/overview');
      setStats(res.stats);
      setUsers(res.users);
      setLogs(res.auditLogs);
    } catch (err) {
      notify('Accès administration refusé', 'error', err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleUpdateUser = async (
    targetId: string,
    patch: { roleName?: 'admin' | 'user'; isActive?: boolean; monthlyQuota?: number }
  ) => {
    setUpdatingUser(true);
    try {
      const res = await apiRequest<{ user: User }>(`/api/admin/users/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setUsers((prev) => prev.map((u) => (u.id === targetId ? res.user : u)));
      notify('Compte mis à jour', 'success');
    } catch (err) {
      notify('Action refusée', 'error', err instanceof ApiClientError ? err.message : undefined);
    } finally {
      setUpdatingUser(false);
    }
  };

  if (currentUser?.role !== 'admin') {
    return (
      <AppShell breadcrumb="Administration">
        <SectionCard>
          <EmptyState
            icon={<ShieldAlert className="w-4 h-4" strokeWidth={1.75} />}
            title="Accès restreint"
            description="Cette interface est réservée aux comptes disposant du rôle Administrateur."
          />
        </SectionCard>
      </AppShell>
    );
  }

  return (
    <AppShell breadcrumb="Administration">
      <div className="space-y-5">
        {/* Global metrics strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-slate-200 rounded-[10px] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
          {[
            ['Utilisateurs', stats?.totalUsers ?? '—'],
            ['Comptes actifs', stats?.activeUsers ?? '—'],
            ['Modèles créés', stats?.totalTemplates ?? '—'],
            ['PDF générés', stats?.totalGenerations ?? '—'],
            ['Clés API', stats?.totalApiKeys ?? '—'],
          ].map(([label, val]) => (
            <div key={String(label)} className="p-4">
              <p className="text-xs font-medium text-slate-500">{label}</p>
              <p className="font-display text-2xl font-bold text-slate-900 mt-1.5 tabular-nums tracking-[-0.02em]">
                {loading ? '—' : val}
              </p>
            </div>
          ))}
        </div>

        {/* Users table */}
        <SectionCard title="Gestion des utilisateurs et quotas" noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-medium text-slate-500">
                  <th className="py-2.5 px-4 font-medium">Utilisateur</th>
                  <th className="py-2.5 px-4 font-medium">Rôle</th>
                  <th className="py-2.5 px-4 font-medium">Statut</th>
                  <th className="py-2.5 px-4 font-medium text-right">Quota mensuel</th>
                  <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4">
                      <p className="text-sm font-medium text-slate-900">{u.fullName}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{u.email}</p>
                    </td>
                    <td className="py-2.5 px-4">
                      <select
                        value={u.role}
                        disabled={u.id === currentUser.id}
                        aria-label={`Rôle de ${u.fullName}`}
                        onChange={(e) =>
                          handleUpdateUser(u.id, { roleName: e.target.value as 'admin' | 'user' })
                        }
                        className={`${SELECT_CLASS} h-8 text-xs w-36`}
                      >
                        <option value="user">Utilisateur</option>
                        <option value="admin">Administrateur</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className={u.isActive ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                        {u.isActive ? 'Actif' : 'Suspendu'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {u.monthlyQuota}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            handleUpdateUser(u.id, { monthlyQuota: u.monthlyQuota + 250 })
                          }
                        >
                          +250 quota
                        </Button>
                        {u.id !== currentUser.id && (
                          <Button
                            variant={u.isActive ? 'danger-outline' : 'secondary'}
                            size="sm"
                            onClick={() => setUserToToggle(u)}
                          >
                            {u.isActive ? 'Suspendre' : 'Réactiver'}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        {/* Audit logs */}
        <SectionCard title="Journal d’activité récent" noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-medium text-slate-500">
                  <th className="py-2.5 px-4 font-medium">Horodatage</th>
                  <th className="py-2.5 px-4 font-medium">Action</th>
                  <th className="py-2.5 px-4 font-medium">Ressource</th>
                  <th className="py-2.5 px-4 font-medium">Adresse IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.slice(0, 20).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-900">{log.action}</td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {log.resourceType} {log.resourceId ? `· ${log.resourceId.slice(0, 8)}` : ''}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500">{log.ipAddress || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      <ConfirmModal
        open={Boolean(userToToggle)}
        title={userToToggle?.isActive ? 'Suspendre ce compte ?' : 'Réactiver ce compte ?'}
        description={
          userToToggle?.isActive
            ? `Le compte « ${userToToggle.email} » ne pourra plus se connecter ni appeler l’API tant qu’il est suspendu.`
            : `Le compte « ${userToToggle?.email ?? ''} » retrouvera l’accès à son espace et à ses clés API.`
        }
        confirmLabel={userToToggle?.isActive ? 'Suspendre le compte' : 'Réactiver le compte'}
        variant={userToToggle?.isActive ? 'danger' : 'primary'}
        busy={updatingUser}
        onConfirm={async () => {
          if (!userToToggle) return;
          await handleUpdateUser(userToToggle.id, { isActive: !userToToggle.isActive });
          setUserToToggle(null);
        }}
        onCancel={() => setUserToToggle(null)}
      />
    </AppShell>
  );
}
