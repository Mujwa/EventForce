import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Building2, CheckCircle2, Layers, RefreshCw, Settings, ShieldAlert } from 'lucide-react';
import { eventForceStore } from '../../../services/eventForceStore';
import { hasPermission } from '../../../services/rbac';
import type { Organisation, OrganisationMember } from '../../../types/domain';

interface Props {
  actor: OrganisationMember;
  org: Organisation;
  onNavigateModule: (mod: string) => void;
}

export function ExecutiveOverviewModule({ actor, org, onNavigateModule }: Props) {
  const cap = eventForceStore.getCapacitySummary(org.id);
  const events = eventForceStore.getOrganisationEvents(actor, org.id);
  const attendance = eventForceStore.getOrganisationAttendance(actor, org.id);
  const geoStats = hasPermission(actor, 'geography.read') ? eventForceStore.getGeographicStats(actor, org.id) : [];
  const auditLogs = hasPermission(actor, 'audit.read') ? eventForceStore.getAuditLogs(actor, org.id).slice(0, 5) : [];

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Executive Command Overview</h1>
          <p className="ef-hint" style={{ marginTop: '0.2rem' }}>
            Active Organisation: <strong>{org.name}</strong> · Strict Row-Level Isolation Enforced
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {hasPermission(actor, 'capacity.expand') && (
            <button type="button" className="ef-btn ef-btn-amber ef-btn-sm" onClick={() => onNavigateModule('capacity')}>
              <Layers size={15} aria-hidden="true" /> Expand Capacity
            </button>
          )}
          {hasPermission(actor, 'events.write') && (
            <button type="button" className="ef-btn ef-btn-primary ef-btn-sm" onClick={() => onNavigateModule('events')}>
              + New Event
            </button>
          )}
        </div>
      </div>

      {/* Core Capacity & Attendance KPI Strip */}
      <div className="ef-grid-4">
        <div className="ef-card">
          <div className="ef-hint">Allocated Capacity</div>
          <div className="ef-stat-value">{cap.allocatedCapacity}</div>
          <div className="ef-hint">Initial: {cap.initialAllocation} · Unlimited expansion</div>
        </div>
        <div className="ef-card">
          <div className="ef-hint">Actual Registered</div>
          <div className="ef-stat-value">{cap.actualRegistered}</div>
          <div className="ef-hint">{cap.confirmedCount} confirmed · {cap.pendingCount} pending · {cap.cancelledCount} cancelled</div>
        </div>
        <div className="ef-card">
          <div className="ef-hint">Available Spaces</div>
          <div className="ef-stat-value" style={{ color: cap.availableSpaces <= 3 ? 'var(--ef-amber-600)' : 'var(--ef-forest-900)' }}>
            {cap.availableSpaces}
          </div>
          <div className="ef-hint">Ready for public or bulk registration</div>
        </div>
        <div className="ef-card">
          <div className="ef-hint">Live Check-Ins</div>
          <div className="ef-stat-value">{attendance.length}</div>
          <div className="ef-hint">Across {events.length} organisation event(s)</div>
        </div>
      </div>

      <div className="ef-grid-2">
        <section className="ef-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBlockEnd: '0.75rem' }}>
            <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Top Mobilised Counties / Districts</h2>
            <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={() => onNavigateModule('geography')}>
              Geographic Command
            </button>
          </div>
          {geoStats.length === 0 ? (
            <p className="ef-hint">No geographic registrations recorded yet.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.6rem' }}>
              {geoStats.slice(0, 5).map((g) => (
                <li key={g.countyName} style={{ display: 'grid', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', fontWeight: 600 }}>
                    <span>{g.countyName} ({g.regionName})</span>
                    <span>{g.registered} / {g.target} ({g.completionPct}%)</span>
                  </div>
                  <div style={{ blockSize: '8px', background: 'var(--ef-cream-100)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ inlineSize: `${g.completionPct}%`, blockSize: '100%', background: 'var(--ef-forest-800)' }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ef-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBlockEnd: '0.75rem' }}>
            <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Recent Audit Trail</h2>
            {hasPermission(actor, 'audit.read') && (
              <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={() => onNavigateModule('audit')}>
                Full Security Logs
              </button>
            )}
          </div>
          {auditLogs.length === 0 ? (
            <p className="ef-hint">Audit log view requires auditor/admin permission.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.5rem', fontSize: '0.84rem' }}>
              {auditLogs.map((log) => (
                <li key={log.id} style={{ padding: '0.5rem 0.65rem', background: 'var(--ef-cream-50)', borderRadius: 'var(--ef-radius-sm)' }}>
                  <div style={{ fontWeight: 700 }}>{log.action}</div>
                  <div className="ef-hint">
                    {log.actorName} ({log.actorRole}) · {new Date(log.createdAt).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export function OrganisationManagementModule({ actor, org }: { actor: OrganisationMember; org: Organisation }) {
  const accessibleOrgs = eventForceStore.getOrganisationsForActor(actor);

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Organisation Management</h1>
        <Link to="/organisations/register" className="ef-btn ef-btn-primary ef-btn-sm">
          + Register New Organisation (10 Spaces)
        </Link>
      </div>

      <div className="ef-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBlockEnd: '0.75rem' }}>
          <Building2 size={22} color="var(--ef-forest-900)" aria-hidden="true" />
          <h2 style={{ fontSize: '1.15rem', margin: 0 }}>{org.name}</h2>
          <span className="ef-badge ef-badge-green">{org.status}</span>
        </div>
        <div className="ef-grid-3" style={{ fontSize: '0.9rem' }}>
          <div><strong>Slug:</strong> <span className="ef-mono">{org.slug}</span></div>
          <div><strong>Type:</strong> {org.type.toUpperCase()}</div>
          <div><strong>Fair-Use Tier:</strong> {org.fairUseTier}</div>
          <div><strong>Email:</strong> {org.contactEmail}</div>
          <div><strong>Phone:</strong> <span className="ef-mono">{org.contactPhone}</span></div>
          <div><strong>Data Isolation:</strong> RLS Tenant ID <span className="ef-mono">{org.id}</span></div>
        </div>
      </div>

      <div className="ef-card">
        <h2 style={{ fontSize: '1.1rem', marginBlockEnd: '0.75rem' }}>
          Accessible Organisations ({accessibleOrgs.length})
        </h2>
        <p className="ef-hint" style={{ marginBlockEnd: '0.75rem' }}>
          {actor.role === 'platform_super_admin'
            ? 'As Platform Super Administrator, you can inspect all registered organisations. Organisation Admins are strictly confined to their own tenant.'
            : 'Strict tenant isolation active: your account can only view and manage your own organisation.'}
        </p>
        <div className="ef-table-wrapper">
          <table className="ef-table ef-table-responsive">
            <caption className="visually-hidden">Organisations list</caption>
            <thead>
              <tr>
                <th scope="col">Organisation</th>
                <th scope="col">Type</th>
                <th scope="col">Allocated Capacity</th>
                <th scope="col">Registered</th>
                <th scope="col">Available</th>
              </tr>
            </thead>
            <tbody>
              {accessibleOrgs.map((o) => {
                const cap = eventForceStore.getCapacitySummary(o.id);
                return (
                  <tr key={o.id}>
                    <td data-label="Organisation"><strong>{o.name}</strong></td>
                    <td data-label="Type">{o.type}</td>
                    <td data-label="Allocated Capacity">{cap.allocatedCapacity}</td>
                    <td data-label="Registered">{cap.actualRegistered}</td>
                    <td data-label="Available">{cap.availableSpaces}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function NotificationsModule({ actor, org }: { actor: OrganisationMember; org: Organisation }) {
  const items = eventForceStore.getNotifications(actor, org.id);

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Platform Notifications</h1>
      {items.length === 0 ? (
        <div className="ef-card"><p className="ef-hint">All caught up! No notifications.</p></div>
      ) : (
        items.map((n) => (
          <div key={n.id} className="ef-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'start' }}>
              {n.severity === 'warning' ? (
                <ShieldAlert size={20} color="var(--ef-amber-600)" aria-hidden="true" />
              ) : (
                <Bell size={20} color="var(--ef-forest-900)" aria-hidden="true" />
              )}
              <div>
                <strong>{n.title}</strong>
                <p style={{ margin: '0.2rem 0 0', fontSize: '0.88rem', color: 'var(--ef-charcoal-600)' }}>{n.detail}</p>
              </div>
            </div>
            {!n.read ? (
              <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={() => eventForceStore.markNotificationRead(actor, org.id, n.id)}>
                Mark as Read
              </button>
            ) : (
              <span className="ef-badge ef-badge-green"><CheckCircle2 size={13} aria-hidden="true" /> Read</span>
            )}
          </div>
        ))
      )}
    </div>
  );
}

export function SystemConfigModule({ actor, org }: { actor: OrganisationMember; org: Organisation }) {
  const cfg = eventForceStore.getSystemConfig();
  const [domain, setDomain] = useState(cfg.defaultDomain);
  const [rateLimit, setRateLimit] = useState(cfg.rateLimitPerMinute);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    eventForceStore.updateSystemConfig(actor, org.id, { defaultDomain: domain, rateLimitPerMinute: Number(rateLimit) });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem', maxInlineSize: '760px' }}>
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>System Configuration</h1>

      <form onSubmit={handleSave} className="ef-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBlockEnd: '1rem' }}>
          <Settings size={20} aria-hidden="true" />
          <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Gateway, OTP Domain & Fair-Use Controls</h2>
        </div>

        <div className="ef-grid-2">
          <div className="ef-form-group">
            <label htmlFor="cfg-domain">WebOTP Origin Domain</label>
            <input id="cfg-domain" className="ef-input" value={domain} onChange={(e) => setDomain(e.target.value)} />
          </div>
          <div className="ef-form-group">
            <label htmlFor="cfg-rate">API Rate Limit (req/min)</label>
            <input id="cfg-rate" type="number" min={20} className="ef-input" value={rateLimit} onChange={(e) => setRateLimit(Number(e.target.value))} />
          </div>
        </div>

        <div className="ef-grid-2" style={{ fontSize: '0.88rem', marginBlockEnd: '1rem' }}>
          <div className="ef-card-cream"><strong>WhatsApp Gateway:</strong> {cfg.whatsappProvider}</div>
          <div className="ef-card-cream"><strong>SMS Gateway:</strong> {cfg.smsProvider}</div>
          <div className="ef-card-cream"><strong>M-Pesa Environment:</strong> {cfg.mpesaEnvironment}</div>
          <div className="ef-card-cream"><strong>Card Processor:</strong> {cfg.cardGateway}</div>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="submit" className="ef-btn ef-btn-primary">Save Configuration</button>
          <button
            type="button"
            className="ef-btn ef-btn-outline"
            onClick={() => eventForceStore.resetDemoData()}
          >
            <RefreshCw size={15} aria-hidden="true" /> Reset Seeded Demo State
          </button>
          {saved && <span className="ef-badge ef-badge-green">Saved</span>}
        </div>
      </form>
    </div>
  );
}
