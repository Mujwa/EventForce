import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Calendar,
  CheckSquare,
  CreditCard,
  FileSpreadsheet,
  Globe2,
  Home,
  Layers,
  Lock,
  MapPin,
  Menu,
  MessageSquare,
  QrCode,
  Settings,
  Shield,
  UserCheck,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import { eventForceStore } from '../../services/eventForceStore';
import { hasPermission, ROLE_DEFINITIONS } from '../../services/rbac';
import type { PermissionCode } from '../../types/domain';
import {
  ExecutiveOverviewModule,
  NotificationsModule,
  OrganisationManagementModule,
  SystemConfigModule,
} from './modules/OverviewAndOrgModules';
import { CapacityManagementModule, EventsManagementModule } from './modules/EventsAndCapacityModules';
import { BulkImportsModule, ParticipantsAndRegistrationsModule } from './modules/ParticipantsAndBulkModules';
import {
  CoordinatorsAndEmployeesModule,
  GeographicCommandModule,
  VolunteersModule,
} from './modules/GeographyAndTeamsModules';
import {
  AttendanceManagementModule,
  CommunicationsCentreModule,
  FinanceAndPaymentsModule,
  ReportsAndAnalyticsModule,
  SecurityAndAuditModule,
} from './modules/AttendanceCommsFinanceModules';
import { PoolCampaignModule } from './modules/PoolCampaignModule';

interface ModuleDef {
  id: string;
  label: string;
  icon: typeof Activity;
  requiredPermission?: PermissionCode;
}

const ADMIN_MODULES: ModuleDef[] = [
  { id: 'overview', label: '1. Executive Overview', icon: Activity },
  { id: 'organisations', label: '2. Organisation Management', icon: Building2 },
  { id: 'events', label: '3. Events Management', icon: Calendar, requiredPermission: 'events.read' },
  { id: 'participants', label: '4. Participant Management', icon: Users, requiredPermission: 'participants.read' },
  { id: 'capacity', label: '5. Participant Capacity', icon: Layers, requiredPermission: 'capacity.read' },
  { id: 'geography', label: '6. Geographic Mobilisation', icon: Globe2, requiredPermission: 'geography.read' },
  { id: 'regional', label: '7. Regional Operations', icon: MapPin, requiredPermission: 'geography.read' },
  { id: 'coordinators', label: '8. Coordinator Management', icon: UserCheck, requiredPermission: 'events.read' },
  { id: 'employees', label: '9. Employee Management', icon: UserCog, requiredPermission: 'events.read' },
  { id: 'volunteers', label: '10. Volunteer Management', icon: Users, requiredPermission: 'events.read' },
  { id: 'bulk-imports', label: '11. Bulk Imports', icon: FileSpreadsheet, requiredPermission: 'participants.import' },
  { id: 'registrations', label: '12. Registration Management', icon: CheckSquare, requiredPermission: 'participants.read' },
  { id: 'payments', label: '13. Ticketing & Payments', icon: CreditCard, requiredPermission: 'finance.read' },
  { id: 'attendance', label: '14. Attendance Management', icon: QrCode, requiredPermission: 'attendance.scan' },
  { id: 'communications', label: '15. Communications Centre', icon: MessageSquare, requiredPermission: 'events.read' },
  { id: 'finance', label: '16. Finance & Sponsorship', icon: Wallet, requiredPermission: 'finance.read' },
  { id: 'reports', label: '17. Reports & Analytics', icon: BarChart3, requiredPermission: 'geography.read' },
  { id: 'notifications', label: '18. Notifications', icon: Bell, requiredPermission: 'events.read' },
  { id: 'audit', label: '19. Security & Audit Logs', icon: Shield, requiredPermission: 'audit.read' },
  { id: 'config', label: '20. System Configuration', icon: Settings, requiredPermission: 'organisation.manage' },
];

export function AdminDashboardPage() {
  const [, setTick] = useState(0);
  const [activeModule, setActiveModule] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const allMembers = eventForceStore.getAllMembersForLoginDemo();
  const [activeMemberId, setActiveMemberId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.sessionStorage.getItem('eventforce_active_member_id');
      if (saved && allMembers.some((m) => m.id === saved)) return saved;
    }
    return 'mem-org1-admin';
  });

  const actor = allMembers.find((m) => m.id === activeMemberId) ?? allMembers[0];
  const accessibleOrgs = eventForceStore.getOrganisationsForActor(actor);
  const [selectedOrgId, setSelectedOrgId] = useState<string>(actor.organisationId);

  useEffect(() => eventForceStore.subscribe(() => setTick((t) => t + 1)), []);

  useEffect(() => {
    if (!accessibleOrgs.some((o) => o.id === selectedOrgId)) {
      setSelectedOrgId(actor.organisationId);
    }
  }, [actor.id, actor.organisationId, accessibleOrgs, selectedOrgId]);

  const activeOrg = accessibleOrgs.find((o) => o.id === selectedOrgId) ?? accessibleOrgs[0];

  const handleMemberSwitch = (memberId: string) => {
    setActiveMemberId(memberId);
    const next = allMembers.find((m) => m.id === memberId);
    if (next) setSelectedOrgId(next.organisationId);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('eventforce_active_member_id', memberId);
    }
    setActiveModule('overview');
  };

  const renderModule = () => {
    if (!activeOrg) {
      return <div className="ef-card">No active organisation found for this account.</div>;
    }

    const modDef = ADMIN_MODULES.find((m) => m.id === activeModule);
    if (modDef?.requiredPermission && !hasPermission(actor, modDef.requiredPermission)) {
      return (
        <div className="ef-card" role="alert">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--ef-danger)' }}>
            <Lock size={22} aria-hidden="true" />
            <h1 style={{ fontSize: '1.35rem', margin: 0 }}>403 Forbidden — Insufficient Permissions</h1>
          </div>
          <p style={{ marginBlockStart: '0.65rem' }}>
            Your current role (<strong>{ROLE_DEFINITIONS[actor.role].name}</strong>) does not hold the required permission (<code>{modDef.requiredPermission}</code>) to access <strong>{modDef.label}</strong>.
          </p>
        </div>
      );
    }

    switch (activeModule) {
      case 'overview':
        return <ExecutiveOverviewModule actor={actor} org={activeOrg} onNavigateModule={setActiveModule} />;
      case 'organisations':
        return <OrganisationManagementModule actor={actor} org={activeOrg} />;
      case 'events':
        return <EventsManagementModule actor={actor} org={activeOrg} />;
      case 'participants':
        return <ParticipantsAndRegistrationsModule actor={actor} org={activeOrg} mode="participants" />;
      case 'capacity':
        return <CapacityManagementModule actor={actor} org={activeOrg} />;
      case 'geography':
        return <GeographicCommandModule actor={actor} org={activeOrg} mode="geography" />;
      case 'regional':
        return <GeographicCommandModule actor={actor} org={activeOrg} mode="regional" />;
      case 'coordinators':
        return <CoordinatorsAndEmployeesModule actor={actor} org={activeOrg} mode="coordinators" />;
      case 'employees':
        return <CoordinatorsAndEmployeesModule actor={actor} org={activeOrg} mode="employees" />;
      case 'volunteers':
        return <VolunteersModule actor={actor} org={activeOrg} />;
      case 'bulk-imports':
        return <BulkImportsModule actor={actor} org={activeOrg} />;
      case 'registrations':
        return <ParticipantsAndRegistrationsModule actor={actor} org={activeOrg} mode="registrations" />;
      case 'payments':
        return <FinanceAndPaymentsModule actor={actor} org={activeOrg} mode="payments" />;
      case 'attendance':
        return <AttendanceManagementModule actor={actor} org={activeOrg} />;
      case 'communications':
        return <PoolCampaignModule />;
      case 'finance':
        return <FinanceAndPaymentsModule actor={actor} org={activeOrg} mode="finance" />;
      case 'reports':
        return <ReportsAndAnalyticsModule actor={actor} org={activeOrg} />;
      case 'notifications':
        return <NotificationsModule actor={actor} org={activeOrg} />;
      case 'audit':
        return <SecurityAndAuditModule actor={actor} org={activeOrg} />;
      case 'config':
        return <SystemConfigModule actor={actor} org={activeOrg} />;
      default:
        return <ExecutiveOverviewModule actor={actor} org={activeOrg} onNavigateModule={setActiveModule} />;
    }
  };

  return (
    <div className="ef-admin-shell">
      <aside className={`ef-admin-sidebar ${mobileMenuOpen ? 'is-open' : ''}`} aria-label="Administration Modules">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.5rem', borderBottom: '1px solid var(--ef-charcoal-800)' }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', color: '#fff', textDecoration: 'none' }}>
            <span className="ef-brand-mark" style={{ inlineSize: '32px', blockSize: '32px', fontSize: '0.85rem' }}>EF</span>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>EVENTFORCE</div>
              <div style={{ fontSize: '0.68rem', color: 'var(--ef-amber-400)' }}>Command Portal</div>
            </div>
          </Link>
          {mobileMenuOpen && (
            <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={() => setMobileMenuOpen(false)}>
              Close
            </button>
          )}
        </div>

        <nav aria-label="20 Command Modules" style={{ display: 'grid', gap: '0.2rem', overflowY: 'auto' }}>
          {ADMIN_MODULES.map((mod) => {
            const Icon = mod.icon;
            const allowed = !mod.requiredPermission || hasPermission(actor, mod.requiredPermission);
            return (
              <button
                key={mod.id}
                type="button"
                className="ef-sidebar-btn"
                aria-current={activeModule === mod.id ? 'page' : undefined}
                style={{ opacity: allowed ? 1 : 0.45 }}
                onClick={() => {
                  setActiveModule(mod.id);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={16} aria-hidden="true" />
                <span style={{ flex: 1 }}>{mod.label}</span>
                {!allowed && <Lock size={12} aria-hidden="true" />}
              </button>
            );
          })}
        </nav>

        <div style={{ marginBlockStart: 'auto', paddingTop: '0.75rem', borderTop: '1px solid var(--ef-charcoal-800)' }}>
          <Link to="/" className="ef-sidebar-btn" style={{ textDecoration: 'none' }}>
            <Home size={16} aria-hidden="true" /> Public Website
          </Link>
        </div>
      </aside>

      <div className="ef-admin-main">
        <header className="ef-admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ef-btn ef-btn-outline ef-btn-sm"
              aria-label="Toggle navigation modules"
              onClick={() => setMobileMenuOpen((o) => !o)}
            >
              <Menu size={16} aria-hidden="true" /> Modules
            </button>
            <div>
              <strong style={{ color: 'var(--ef-forest-900)' }}>{activeOrg?.name}</strong>
              <span className="ef-badge ef-badge-amber" style={{ marginInlineStart: '0.5rem' }}>
                {ROLE_DEFINITIONS[actor.role].name}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <label htmlFor="actor-switcher" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Session Role:</label>
              <select
                id="actor-switcher"
                className="ef-select"
                style={{ minBlockSize: '36px', inlineSize: 'auto', fontSize: '0.82rem', paddingBlock: '0.25rem' }}
                value={actor.id}
                onChange={(e) => handleMemberSwitch(e.target.value)}
              >
                {allMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} — {ROLE_DEFINITIONS[m.role].name} ({m.organisationId})
                  </option>
                ))}
              </select>
            </div>

            {accessibleOrgs.length > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <label htmlFor="org-switcher" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Tenant:</label>
                <select
                  id="org-switcher"
                  className="ef-select"
                  style={{ minBlockSize: '36px', inlineSize: 'auto', fontSize: '0.82rem', paddingBlock: '0.25rem' }}
                  value={activeOrg?.id ?? ''}
                  onChange={(e) => setSelectedOrgId(e.target.value)}
                >
                  {accessibleOrgs.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </header>

        <main className="ef-admin-content">{renderModule()}</main>
      </div>
    </div>
  );
}
