import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  FileWarning,
  Hash,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { VybeLogo } from '../components/living-ui/VybeLogo';
import { Badge } from '../components/ui/Badge';
import { Panel } from '../components/ui/Panel';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { adminApi } from '../services/adminApi';
import { useAuthStore } from '../store/authStore';

type AdminTab = 'overview' | 'users' | 'reports' | 'rooms' | 'audit';

export function AdminPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [userSearch, setUserSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const isPrivileged = user?.role === 'ADMIN' || user?.role === 'MODERATOR';

  const { data: overview } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: adminApi.getOverview,
    enabled: isPrivileged,
  });

  const { data: users = [] } = useQuery({
    queryKey: ['admin-users', userSearch],
    queryFn: () => adminApi.listUsers(userSearch.trim() || undefined),
    enabled: isPrivileged && tab === 'users',
  });

  const { data: reports = [] } = useQuery({
    queryKey: ['admin-reports'],
    queryFn: adminApi.listReports,
    enabled: isPrivileged && tab === 'reports',
  });

  const { data: rooms = [] } = useQuery({
    queryKey: ['admin-rooms'],
    queryFn: adminApi.listRooms,
    enabled: isPrivileged && tab === 'rooms',
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['admin-audit'],
    queryFn: adminApi.listAuditLogs,
    enabled: isPrivileged && tab === 'audit',
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  if (!isPrivileged) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <Panel variant="solid" className="max-w-md rounded-3xl p-8 text-center">
          <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-400" />
          <h1 className="font-display text-xl font-bold">Restricted Access</h1>
          <p className="mt-2 text-xs leading-relaxed text-[var(--vybe-muted)]">
            Administrator or Moderator role is required to view the VYBE Operations Console.
          </p>
          <Link
            to="/dashboard"
            className="vybe-btn-primary mt-5 inline-block rounded-xl px-5 py-2.5 text-xs"
          >
            Return to Dashboard
          </Link>
        </Panel>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      <header className="sticky top-0 z-30 border-b border-[var(--vybe-border)] bg-[var(--vybe-bg)]/85 px-4 py-3.5 backdrop-blur-xl sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              aria-label="Return to dashboard"
              className="rounded-xl p-1.5 text-[var(--vybe-muted)] transition hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <VybeLogo size="sm" />
            <Badge tone="accent" mono>
              ADMIN CONSOLE ({user?.role})
            </Badge>
          </div>

          <div className="overflow-x-auto">
            <SegmentedControl<AdminTab>
              layoutId="admin-tab-pill"
              value={tab}
              onChange={setTab}
              options={[
                { id: 'overview', label: 'Health & Metrics' },
                { id: 'users', label: 'Users' },
                { id: 'reports', label: 'Reports' },
                { id: 'rooms', label: 'Rooms' },
                { id: 'audit', label: 'Audit Logs' },
              ]}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-8">
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Total Users', val: overview?.metrics.totalUsers ?? 0, icon: Users },
                { label: 'Online Now', val: overview?.metrics.onlineUsers ?? 0, icon: Activity },
                { label: 'Messages (24h)', val: overview?.metrics.messages24h ?? 0, icon: Server },
                {
                  label: 'Open Reports',
                  val: overview?.metrics.openReports ?? 0,
                  icon: FileWarning,
                },
              ].map((card) => (
                <Panel key={card.label} className="p-5">
                  <div className="flex items-center justify-between text-xs text-[var(--vybe-muted)]">
                    <span>{card.label}</span>
                    <card.icon className="h-4 w-4 text-[var(--vybe-accent)]" />
                  </div>
                  <p className="mt-2 font-display text-2xl font-bold">{card.val}</p>
                </Panel>
              ))}
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Panel className="space-y-3 p-6 text-xs">
                <h2 className="font-display text-base font-semibold">System Infrastructure</h2>
                <div className="flex items-center justify-between border-b border-[var(--vybe-border)] py-2">
                  <span className="text-[var(--vybe-muted)]">PostgreSQL</span>
                  <span className="font-mono text-emerald-400">{overview?.health.postgres}</span>
                </div>
                <div className="flex items-center justify-between border-b border-[var(--vybe-border)] py-2">
                  <span className="text-[var(--vybe-muted)]">Redis Cache & Pub/Sub</span>
                  <span className="font-mono text-[var(--vybe-accent)]">
                    {overview?.health.redis}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[var(--vybe-muted)]">Process Memory</span>
                  <span className="font-mono">{overview?.health.memoryMb ?? 0} MB</span>
                </div>
              </Panel>

              <Panel className="space-y-3 p-6 text-xs">
                <h2 className="font-display text-base font-semibold">Rate-Limit Telemetry</h2>
                {overview && Object.keys(overview.rateLimitHits).length > 0 ? (
                  Object.entries(overview.rateLimitHits).map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between border-b border-[var(--vybe-border)] py-2 last:border-b-0"
                    >
                      <span className="font-mono text-[var(--vybe-muted)]">{k}</span>
                      <Badge tone="warn" mono>
                        {v} blocked
                      </Badge>
                    </div>
                  ))
                ) : (
                  <p className="py-4 text-[var(--vybe-muted)]">No rate-limit triggers recorded.</p>
                )}
              </Panel>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <Panel className="p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold">User Management</h2>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--vybe-muted)]" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search username or email…"
                  className="vybe-input py-2 pl-8 pr-3 text-xs"
                />
              </div>
            </div>

            <div className="divide-y divide-[var(--vybe-border)] text-xs">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div>
                    <p className="font-semibold text-[var(--vybe-text)]">
                      {u.profile?.displayName || u.username}{' '}
                      <span className="font-mono text-[var(--vybe-muted)]">@{u.username}</span>
                    </p>
                    <p className="mt-0.5 text-[var(--vybe-muted)]">
                      {u.email} · {u.role} · {u.status}
                    </p>
                  </div>
                  {user?.role === 'ADMIN' && u.role !== 'ADMIN' && (
                    <div className="flex gap-2">
                      {u.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminApi.updateUserStatus(u.id, 'SUSPENDED', 'Moderation action');
                            await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
                            notify(`Suspended @${u.username}`);
                          }}
                          className="vybe-alert-danger rounded-lg px-3 py-1.5 font-medium"
                        >
                          Suspend
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminApi.updateUserStatus(u.id, 'ACTIVE', 'Reinstated');
                            await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
                            notify(`Reinstated @${u.username}`);
                          }}
                          className="vybe-alert-success rounded-lg px-3 py-1.5 font-medium"
                        >
                          Activate
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Panel>
        )}

        {tab === 'reports' && (
          <Panel className="space-y-3 p-6 text-xs">
            <h2 className="font-display text-lg font-semibold">Content & User Reports</h2>
            {reports.length === 0 ? (
              <p className="py-4 text-[var(--vybe-muted)]">No user reports in queue.</p>
            ) : (
              reports.map((rep) => (
                <div
                  key={rep.id}
                  className="vybe-inset flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
                >
                  <div>
                    <p className="font-semibold">
                      @{rep.reportedUser.username} reported by @{rep.reporter.username}
                    </p>
                    <p className="mt-1 text-[var(--vybe-accent)]">{rep.reason}</p>
                    {rep.details && <p className="mt-1 text-[var(--vybe-muted)]">{rep.details}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral" mono>
                      {rep.status}
                    </Badge>
                    {rep.status === 'OPEN' && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminApi.resolveReport(rep.id, 'RESOLVED');
                            await queryClient.invalidateQueries({ queryKey: ['admin-reports'] });
                            notify('Report resolved');
                          }}
                          className="vybe-alert-success inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminApi.resolveReport(rep.id, 'DISMISSED');
                            await queryClient.invalidateQueries({ queryKey: ['admin-reports'] });
                            notify('Report dismissed');
                          }}
                          className="vybe-inset rounded-lg px-3 py-1.5 hover:bg-[var(--vybe-hover)]"
                        >
                          Dismiss
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </Panel>
        )}

        {tab === 'rooms' && (
          <Panel className="space-y-2.5 p-6 text-xs">
            <h2 className="font-display text-lg font-semibold">Rooms & Channels</h2>
            <div className="divide-y divide-[var(--vybe-border)]">
              {rooms.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-3.5">
                  <div className="flex items-center gap-2.5">
                    <Hash className="h-4 w-4 text-[var(--vybe-accent)]" />
                    <div>
                      <p className="font-semibold">{r.name || 'Unnamed Room'}</p>
                      <p className="text-[var(--vybe-muted)]">
                        {r.type} · {r.isPrivate ? 'Private' : 'Public'} · {r.universeTheme}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[var(--vybe-muted)]">
                    {r._count.members} members · {r._count.messages} msgs
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {tab === 'audit' && (
          <Panel className="space-y-2 p-6 text-xs">
            <h2 className="font-display text-lg font-semibold">Security Audit Trail</h2>
            <div className="divide-y divide-[var(--vybe-border)]">
              {auditLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between py-3">
                  <div>
                    <span className="font-mono font-semibold text-[var(--vybe-accent)]">
                      {log.action}
                    </span>
                    <span className="ml-2 text-[var(--vybe-muted)]">
                      by @{log.actor?.username || 'system'}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[var(--vybe-muted)]">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        )}
      </main>

      {toast && (
        <div className="vybe-panel-solid fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-medium shadow-vybe-glow">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
