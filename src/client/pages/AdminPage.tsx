import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell.tsx';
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
    try {
      const res = await apiRequest<{ user: User }>(`/api/admin/users/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setUsers((prev) => prev.map((u) => (u.id === targetId ? res.user : u)));
      notify('Compte mis à jour', 'success');
    } catch (err) {
      notify('Action refusée', 'error', err instanceof ApiClientError ? err.message : undefined);
    }
  };

  if (currentUser?.role !== 'admin') {
    return (
      <AppShell breadcrumb="Administration">
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">Accès restreint</h2>
          <p className="text-sm text-slate-500 mt-1">
            Cette interface est réservée aux comptes disposant du rôle Administrateur.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell breadcrumb="Administration">
      <div className="space-y-8">
        {/* Global metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            ['Utilisateurs', stats?.totalUsers ?? '—'],
            ['Comptes actifs', stats?.activeUsers ?? '—'],
            ['Modèles créés', stats?.totalTemplates ?? '—'],
            ['PDF générés', stats?.totalGenerations ?? '—'],
            ['Clés API', stats?.totalApiKeys ?? '—'],
          ].map(([label, val]) => (
            <div key={String(label)} className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="font-display text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
                {loading ? '—' : val}
              </p>
            </div>
          ))}
        </div>

        {/* Users table */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Gestion des utilisateurs et quotas
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                  <th className="py-2.5 px-4 font-medium">Utilisateur</th>
                  <th className="py-2.5 px-4 font-medium">Rôle</th>
                  <th className="py-2.5 px-4 font-medium">Statut</th>
                  <th className="py-2.5 px-4 font-medium text-right">Quota mensuel</th>
                  <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{u.fullName}</p>
                      <p className="text-xs text-slate-500 font-mono">{u.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        disabled={u.id === currentUser.id}
                        onChange={(e) =>
                          handleUpdateUser(u.id, { roleName: e.target.value as 'admin' | 'user' })
                        }
                        className="text-xs border border-slate-200 rounded px-2 py-1 bg-white disabled:opacity-60"
                      >
                        <option value="user">Utilisateur</option>
                        <option value="admin">Administrateur</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className={u.isActive ? 'text-emerald-700 font-medium' : 'text-red-600 font-medium'}>
                        {u.isActive ? 'Actif' : 'Suspendu'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      {u.monthlyQuota}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateUser(u.id, { monthlyQuota: u.monthlyQuota + 250 })
                        }
                        className="text-xs text-blue-600 hover:underline"
                      >
                        +250 quota
                      </button>
                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() => handleUpdateUser(u.id, { isActive: !u.isActive })}
                          className={`text-xs font-medium ${
                            u.isActive ? 'text-red-600 hover:underline' : 'text-emerald-700 hover:underline'
                          }`}
                        >
                          {u.isActive ? 'Suspendre' : 'Réactiver'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Audit logs */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Journal d’activité récent
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                  <th className="py-2.5 px-4 font-medium">Horodatage</th>
                  <th className="py-2.5 px-4 font-medium">Action</th>
                  <th className="py-2.5 px-4 font-medium">Ressource</th>
                  <th className="py-2.5 px-4 font-medium">Adresse IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.slice(0, 20).map((log) => (
                  <tr key={log.id}>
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
        </section>
      </div>
    </AppShell>
  );
}
