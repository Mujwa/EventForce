import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, CheckCircle2, Layers } from 'lucide-react';
import { COUNTRIES } from '../../data/geography';
import { eventForceStore } from '../../services/eventForceStore';
import type { Organisation } from '../../types/domain';

export function OrganisationRegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [type, setType] = useState<Organisation['type']>('civic');
  const [countryIso, setCountryIso] = useState('KE');
  const [contactEmail, setContactEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminPhoneRaw, setAdminPhoneRaw] = useState('');
  const [error, setError] = useState('');
  const [created, setCreated] = useState<ReturnType<typeof eventForceStore.registerOrganisation> | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const result = eventForceStore.registerOrganisation({
        name,
        type,
        countryIso,
        contactEmail,
        contactPhone: adminPhoneRaw,
        adminName,
        adminPhoneRaw,
      });
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem('eventforce_active_member_id', result.adminMember.id);
      }
      setCreated(result);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="ef-container" style={{ paddingBlock: '2.5rem', maxInlineSize: '780px' }}>
      <h1 style={{ fontSize: '2rem', marginBlockEnd: '0.4rem' }}>Register a New Organisation</h1>
      <p style={{ color: 'var(--ef-charcoal-600)', marginBlockEnd: '1.5rem' }}>
        Launch an isolated EventForce workspace. Every new organiser receives an initial capacity allocation of <strong>10 participant spaces</strong> and can expand repeatedly (+10, +25, +50, +100, or custom) at any time.
      </p>

      {created ? (
        <div className="ef-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBlockEnd: '1rem' }}>
            <CheckCircle2 size={32} color="var(--ef-success)" aria-hidden="true" />
            <div>
              <h2 style={{ margin: 0 }}>{created.organisation.name} is Ready</h2>
              <div className="ef-hint">Slug: <span className="ef-mono">{created.organisation.slug}</span></div>
            </div>
          </div>

          <div className="ef-grid-3" style={{ marginBlockEnd: '1.25rem' }}>
            <div className="ef-card-cream">
              <div className="ef-hint">Initial Capacity</div>
              <div className="ef-stat-value">{created.capacity.allocatedCapacity}</div>
              <div className="ef-hint">Participant spaces</div>
            </div>
            <div className="ef-card-cream">
              <div className="ef-hint">Actual Registered</div>
              <div className="ef-stat-value">{created.capacity.actualRegistered}</div>
              <div className="ef-hint">0 auto-created records</div>
            </div>
            <div className="ef-card-cream">
              <div className="ef-hint">Available Spaces</div>
              <div className="ef-stat-value">{created.capacity.availableSpaces}</div>
              <div className="ef-hint">Expandable anytime</div>
            </div>
          </div>

          <button type="button" className="ef-btn ef-btn-primary" onClick={() => navigate('/admin')}>
            Enter Organisation Command Portal
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="ef-card">
          <div className="ef-grid-2">
            <div className="ef-form-group">
              <label htmlFor="org-name">Organisation Name *</label>
              <input
                id="org-name"
                type="text"
                className="ef-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rift Valley Youth Network"
                required
              />
            </div>

            <div className="ef-form-group">
              <label htmlFor="org-type">Organisation Type *</label>
              <select id="org-type" className="ef-select" value={type} onChange={(e) => setType(e.target.value as Organisation['type'])}>
                <option value="civic">Civic / Community Mobilisation</option>
                <option value="ngo">NGO / Non-Profit</option>
                <option value="corporate">Corporate / Enterprise</option>
                <option value="education">Education / University</option>
                <option value="faith">Faith-Based Institution</option>
                <option value="sports">Sports / Association</option>
              </select>
            </div>
          </div>

          <div className="ef-grid-2">
            <div className="ef-form-group">
              <label htmlFor="org-country">Primary Country *</label>
              <select id="org-country" className="ef-select" value={countryIso} onChange={(e) => setCountryIso(e.target.value)}>
                {COUNTRIES.map((c) => (
                  <option key={c.isoCode} value={c.isoCode}>{c.name} ({c.callingCode})</option>
                ))}
              </select>
            </div>

            <div className="ef-form-group">
              <label htmlFor="org-email">Official Contact Email *</label>
              <input
                id="org-email"
                type="email"
                className="ef-input"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="admin@organisation.org"
                required
              />
            </div>
          </div>

          <div className="ef-grid-2">
            <div className="ef-form-group">
              <label htmlFor="org-admin-name">Primary Administrator Full Name *</label>
              <input
                id="org-admin-name"
                type="text"
                className="ef-input"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="e.g. Jane Wambui"
                required
              />
            </div>

            <div className="ef-form-group">
              <label htmlFor="org-admin-phone">Administrator Phone Number *</label>
              <input
                id="org-admin-phone"
                type="tel"
                className="ef-input"
                value={adminPhoneRaw}
                onChange={(e) => setAdminPhoneRaw(e.target.value)}
                placeholder="e.g. 0712345678 or +254712345678"
                required
              />
            </div>
          </div>

          <div className="ef-card-cream" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBlockEnd: '1rem' }}>
            <Layers size={22} color="var(--ef-forest-900)" aria-hidden="true" />
            <div style={{ fontSize: '0.88rem' }}>
              <strong>Capacity Guarantee:</strong> Starts with 10 allocated spaces. Adding +10, +25, +50, +100, or custom capacity never creates synthetic participant records.
            </div>
          </div>

          {error && (
            <p role="alert" className="ef-error-text" style={{ marginBlockEnd: '0.75rem' }}>
              {error}
            </p>
          )}

          <button type="submit" className="ef-btn ef-btn-primary">
            <Building2 size={18} aria-hidden="true" /> Create Organisation Workspace
          </button>
        </form>
      )}
    </div>
  );
}
