import { type FormEvent, useState } from 'react';
import { Globe2, MapPin, UserCheck, Users } from 'lucide-react';
import { KENYA_COUNTIES } from '../../../data/geography';
import { eventForceStore } from '../../../services/eventForceStore';
import { hasPermission, ROLE_DEFINITIONS } from '../../../services/rbac';
import { KenyaCountyMap } from '../../../components/KenyaCountyMap';
import type { Organisation, OrganisationMember, RoleSlug } from '../../../types/domain';

export function GeographicCommandModule({
  actor,
  org,
  mode,
}: {
  actor: OrganisationMember;
  org: Organisation;
  mode: 'geography' | 'regional';
}) {
  const events = eventForceStore.getOrganisationEvents(actor, org.id);
  const [eventFilter, setEventFilter] = useState('');
  const [countyFilter, setCountyFilter] = useState('');
  const [attendanceOnly, setAttendanceOnly] = useState(false);

  const stats = eventForceStore.getGeographicStats(actor, org.id, {
    eventId: eventFilter || undefined,
    countyName: countyFilter || undefined,
    attendanceOnly,
  });

  // Regional rollup
  const regionalMap = new Map<string, { region: string; counties: number; registered: number; target: number; checkedIn: number }>();
  for (const row of stats) {
    const cur = regionalMap.get(row.regionName) ?? { region: row.regionName, counties: 0, registered: 0, target: 0, checkedIn: 0 };
    cur.counties += 1;
    cur.registered += row.registered;
    cur.target += row.target;
    cur.checkedIn += row.checkedIn;
    regionalMap.set(row.regionName, cur);
  }
  const regionalRows = Array.from(regionalMap.values());

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div>
        <h1 style={{ fontSize: '1.6rem', margin: 0 }}>
          {mode === 'geography' ? 'Geographic Mobilisation Command Centre' : 'Regional Operations & Territory Coverage'}
        </h1>
        <p className="ef-hint">
          Structured hierarchy: Country → Region → County (47 Kenyan Counties supported) → Constituency → Ward → Nearest Town.
        </p>
      </div>

      <div className="ef-card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'end' }}>
        <div className="ef-form-group" style={{ flex: '1 1 220px', marginBlockEnd: 0 }}>
          <label htmlFor="geo-ev">Filter by Event</label>
          <select id="geo-ev" className="ef-select" value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}>
            <option value="">All Organisation Events</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.title}</option>
            ))}
          </select>
        </div>

        <div className="ef-form-group" style={{ flex: '1 1 200px', marginBlockEnd: 0 }}>
          <label htmlFor="geo-cty">Filter by County / District</label>
          <input
            id="geo-cty"
            list="geo-cty-list"
            className="ef-input"
            value={countyFilter}
            onChange={(e) => setCountyFilter(e.target.value)}
            placeholder="All counties / districts"
          />
          <datalist id="geo-cty-list">
            {KENYA_COUNTIES.map((c) => (
              <option key={c.code} value={c.name} />
            ))}
          </datalist>
        </div>

        <label className="ef-checkbox-row" style={{ paddingBottom: '0.65rem' }}>
          <input type="checkbox" checked={attendanceOnly} onChange={(e) => setAttendanceOnly(e.target.checked)} />
          <span>Checked-In Attendees Only</span>
        </label>

        {countyFilter && (
          <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={() => setCountyFilter('')}>
            Clear County Filter
          </button>
        )}
      </div>

      <div className="ef-grid-2" style={{ alignItems: 'start' }}>
        <section className="ef-card">
          <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.45rem', marginBlockEnd: '0.75rem' }}>
            <Globe2 size={19} color="var(--ef-forest-900)" aria-hidden="true" /> 47-County Mobilisation Map
          </h2>
          <KenyaCountyMap
            stats={stats}
            selectedCounty={countyFilter}
            onSelectCounty={(name) => setCountyFilter((prev) => (prev === name ? '' : name))}
          />
        </section>

        <section className="ef-card">
          <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.45rem', marginBlockEnd: '0.75rem' }}>
            <MapPin size={19} color="var(--ef-amber-600)" aria-hidden="true" /> Regional Performance Rollup
          </h2>
          {regionalRows.length === 0 ? (
            <p className="ef-hint">No regional registrations match the selected filters.</p>
          ) : (
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.75rem' }}>
              {regionalRows.map((reg) => {
                const pct = Math.min(100, Math.round((reg.registered / Math.max(reg.target, 1)) * 100));
                return (
                  <li key={reg.region} className="ef-card-cream" style={{ padding: '0.85rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                      <span>{reg.region}</span>
                      <span>{reg.registered} / {reg.target} ({pct}%)</span>
                    </div>
                    <div className="ef-hint">
                      {reg.counties} active county(s) · {reg.checkedIn} checked in
                    </div>
                    <div style={{ blockSize: '8px', background: '#fff', borderRadius: '999px', overflow: 'hidden', marginBlockStart: '0.4rem' }}>
                      <div style={{ inlineSize: `${pct}%`, blockSize: '100%', background: 'var(--ef-forest-800)' }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <div className="ef-table-wrapper">
        <table className="ef-table ef-table-responsive">
          <caption>County / District Mobilisation Breakdown</caption>
          <thead>
            <tr>
              <th scope="col">County / District</th>
              <th scope="col">Region</th>
              <th scope="col">Country</th>
              <th scope="col">Constituencies</th>
              <th scope="col">Wards</th>
              <th scope="col">Registered / Target</th>
              <th scope="col">Confirmed</th>
              <th scope="col">Checked In</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((row) => (
              <tr key={row.countyName}>
                <td data-label="County"><strong>{row.countyName}</strong></td>
                <td data-label="Region">{row.regionName}</td>
                <td data-label="Country">{row.countryName}</td>
                <td data-label="Constituencies">{row.constituencyCount}</td>
                <td data-label="Wards">{row.wardCount}</td>
                <td data-label="Registered / Target">{row.registered} / {row.target} ({row.completionPct}%)</td>
                <td data-label="Confirmed">{row.confirmed}</td>
                <td data-label="Checked In">{row.checkedIn}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CoordinatorsAndEmployeesModule({
  actor,
  org,
  mode,
}: {
  actor: OrganisationMember;
  org: Organisation;
  mode: 'coordinators' | 'employees';
}) {
  const members = eventForceStore.getOrganisationMembers(actor, org.id);
  const canManage = hasPermission(actor, 'staff.manage');
  const [showAdd, setShowAdd] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneRaw, setPhoneRaw] = useState('');
  const [role, setRole] = useState<RoleSlug>(mode === 'coordinators' ? 'county_coordinator' : 'team_leader');
  const [department, setDepartment] = useState('Field Mobilisation');
  const [countyName, setCountyName] = useState('Nairobi');
  const [target, setTarget] = useState(300);
  const [error, setError] = useState('');

  const filtered = members.filter((m) =>
    mode === 'coordinators'
      ? m.role.includes('coordinator')
      : true,
  );

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      eventForceStore.addOrganisationMember(actor, org.id, {
        fullName,
        email,
        phoneRaw,
        role,
        department,
        countyName,
        mobilisationTarget: Number(target),
      });
      setFullName('');
      setEmail('');
      setPhoneRaw('');
      setShowAdd(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', margin: 0 }}>
            {mode === 'coordinators' ? 'Coordinator Hierarchy Management' : 'Employee & Staff Directory'}
          </h1>
          <p className="ef-hint">Backend-enforced 10-tier RBAC with geographic territory assignment.</p>
        </div>
        {canManage && (
          <button type="button" className="ef-btn ef-btn-primary ef-btn-sm" onClick={() => setShowAdd((s) => !s)}>
            <UserCheck size={15} aria-hidden="true" /> {showAdd ? 'Close' : '+ Assign Staff / Coordinator'}
          </button>
        )}
      </div>

      {showAdd && canManage && (
        <form onSubmit={handleAdd} className="ef-card">
          <h2 style={{ fontSize: '1.15rem', marginBlockEnd: '0.85rem' }}>Assign Staff & Geographic Scope</h2>
          <div className="ef-grid-3">
            <div className="ef-form-group">
              <label htmlFor="st-name">Full Name *</label>
              <input id="st-name" className="ef-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div className="ef-form-group">
              <label htmlFor="st-email">Email *</label>
              <input id="st-email" type="email" className="ef-input" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="ef-form-group">
              <label htmlFor="st-phone">Phone *</label>
              <input id="st-phone" type="tel" className="ef-input" value={phoneRaw} onChange={(e) => setPhoneRaw(e.target.value)} placeholder="0712345678" required />
            </div>
          </div>
          <div className="ef-grid-4">
            <div className="ef-form-group">
              <label htmlFor="st-role">Role Tier *</label>
              <select id="st-role" className="ef-select" value={role} onChange={(e) => setRole(e.target.value as RoleSlug)}>
                {Object.values(ROLE_DEFINITIONS)
                  .filter((r) => r.slug !== 'platform_super_admin' && r.slug !== 'participant')
                  .map((r) => (
                    <option key={r.slug} value={r.slug}>{r.name}</option>
                  ))}
              </select>
            </div>
            <div className="ef-form-group">
              <label htmlFor="st-dept">Department</label>
              <input id="st-dept" className="ef-input" value={department} onChange={(e) => setDepartment(e.target.value)} />
            </div>
            <div className="ef-form-group">
              <label htmlFor="st-county">Assigned County</label>
              <select id="st-county" className="ef-select" value={countyName} onChange={(e) => setCountyName(e.target.value)}>
                {KENYA_COUNTIES.map((c) => (
                  <option key={c.code} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="ef-form-group">
              <label htmlFor="st-target">Mobilisation Target</label>
              <input id="st-target" type="number" className="ef-input" value={target} onChange={(e) => setTarget(Number(e.target.value))} />
            </div>
          </div>
          {error && <p role="alert" className="ef-error-text">{error}</p>}
          <button type="submit" className="ef-btn ef-btn-primary">Assign Member</button>
        </form>
      )}

      <div className="ef-table-wrapper">
        <table className="ef-table ef-table-responsive">
          <caption>Staff & Coordinators ({filtered.length})</caption>
          <thead>
            <tr>
              <th scope="col">Code</th>
              <th scope="col">Name</th>
              <th scope="col">Role</th>
              <th scope="col">Territory Scope</th>
              <th scope="col">Target</th>
              <th scope="col">Phone</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => (
              <tr key={m.id}>
                <td data-label="Code" className="ef-mono">{m.employeeCode ?? '—'}</td>
                <td data-label="Name">
                  <strong>{m.fullName}</strong>
                  <div className="ef-hint">{m.email}</div>
                </td>
                <td data-label="Role"><span className="ef-badge ef-badge-green">{ROLE_DEFINITIONS[m.role].name}</span></td>
                <td data-label="Territory">{m.geoScope?.countyName || m.geoScope?.countryIso || 'Organisation-wide'}</td>
                <td data-label="Target">{m.mobilisationTarget ?? '—'}</td>
                <td data-label="Phone" className="ef-mono">{m.phoneE164}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function VolunteersModule({ actor, org }: { actor: OrganisationMember; org: Organisation }) {
  const teams = eventForceStore.getTeams(actor, org.id);
  const volunteers = eventForceStore.getVolunteers(actor, org.id);
  const canManage = hasPermission(actor, 'volunteers.manage');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleAssignment, setRoleAssignment] = useState('QR Gate Scanner');
  const [countyName, setCountyName] = useState('Nairobi');

  const handleAddVolunteer = (e: FormEvent) => {
    e.preventDefault();
    eventForceStore.addVolunteer(actor, org.id, {
      fullName,
      phoneE164: phone.startsWith('+') ? phone : `+254${phone.replace(/^0+/, '')}`,
      roleAssignment,
      countyName,
      teamId: teams[0]?.id,
      status: 'active',
      hoursLogged: 0,
    });
    setFullName('');
    setPhone('');
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Volunteers & Field Mobilisation Teams</h1>

      <div className="ef-grid-2">
        <section className="ef-card">
          <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Users size={18} aria-hidden="true" /> Active Mobilisation Teams ({teams.length})
          </h2>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.6rem' }}>
            {teams.map((t) => (
              <li key={t.id} className="ef-card-cream" style={{ padding: '0.75rem' }}>
                <strong>{t.name}</strong> · Lead: {t.leaderName}
                <div className="ef-hint">{t.countyName} · {t.memberCount} members · Target: {t.targetCount}</div>
              </li>
            ))}
          </ul>
        </section>

        {canManage && (
          <form onSubmit={handleAddVolunteer} className="ef-card">
            <h2 style={{ fontSize: '1.15rem', marginBlockEnd: '0.75rem' }}>Register Field Volunteer</h2>
            <div className="ef-grid-2">
              <div className="ef-form-group">
                <label htmlFor="vol-name">Full Name *</label>
                <input id="vol-name" className="ef-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div className="ef-form-group">
                <label htmlFor="vol-phone">Phone *</label>
                <input id="vol-phone" type="tel" className="ef-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712345678" required />
              </div>
              <div className="ef-form-group">
                <label htmlFor="vol-role">Assignment</label>
                <input id="vol-role" className="ef-input" value={roleAssignment} onChange={(e) => setRoleAssignment(e.target.value)} />
              </div>
              <div className="ef-form-group">
                <label htmlFor="vol-county">County</label>
                <input id="vol-county" className="ef-input" value={countyName} onChange={(e) => setCountyName(e.target.value)} />
              </div>
            </div>
            <button type="submit" className="ef-btn ef-btn-primary">Add Volunteer</button>
          </form>
        )}
      </div>

      <div className="ef-table-wrapper">
        <table className="ef-table ef-table-responsive">
          <caption>Volunteer Roster ({volunteers.length})</caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Phone</th>
              <th scope="col">Assignment</th>
              <th scope="col">County</th>
              <th scope="col">Hours</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {volunteers.map((v) => (
              <tr key={v.id}>
                <td data-label="Name"><strong>{v.fullName}</strong></td>
                <td data-label="Phone" className="ef-mono">{v.phoneE164}</td>
                <td data-label="Assignment">{v.roleAssignment}</td>
                <td data-label="County">{v.countyName}</td>
                <td data-label="Hours">{v.hoursLogged}h</td>
                <td data-label="Status"><span className="ef-badge ef-badge-green">{v.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
