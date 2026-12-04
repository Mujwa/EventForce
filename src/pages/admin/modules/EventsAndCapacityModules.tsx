import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, ExternalLink, Layers, PlusCircle } from 'lucide-react';
import { eventForceStore } from '../../../services/eventForceStore';
import { hasPermission } from '../../../services/rbac';
import { LocationSelector, type LocationValue } from '../../../components/LocationSelector';
import type { CapacityPackType, Organisation, OrganisationMember } from '../../../types/domain';

export function EventsManagementModule({ actor, org }: { actor: OrganisationMember; org: Organisation }) {
  const events = eventForceStore.getOrganisationEvents(actor, org.id);
  const canWrite = hasPermission(actor, 'events.write');
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Regional Forum');
  const [description, setDescription] = useState('');
  const [venueName, setVenueName] = useState('');
  const [startAt, setStartAt] = useState('2026-12-30T09:00');
  const [endAt, setEndAt] = useState('2026-12-30T17:00');
  const [target, setTarget] = useState(250);
  const [paymentRequired, setPaymentRequired] = useState(false);
  const [ticketPrice, setTicketPrice] = useState(500);
  const [requireEmail, setRequireEmail] = useState(false);
  const [location, setLocation] = useState<LocationValue>({
    countryIso: org.countryIso || 'KE',
    regionName: 'Nairobi',
    countyName: 'Nairobi',
    constituencyName: 'Starehe',
    wardName: 'Nairobi Central',
    nearestTown: 'Nairobi CBD',
  });
  const [error, setError] = useState('');

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      eventForceStore.createEvent(actor, org.id, {
        title,
        description,
        category,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        venueName,
        countryIso: location.countryIso,
        regionName: location.regionName,
        countyName: location.countyName,
        constituencyName: location.constituencyName,
        wardName: location.wardName,
        nearestTown: location.nearestTown,
        targetParticipants: Number(target),
        paymentRequired,
        ticketPriceMajor: Number(ticketPrice),
        requireEmail,
      });
      setTitle('');
      setDescription('');
      setVenueName('');
      setShowForm(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Events Management</h1>
        {canWrite && (
          <button type="button" className="ef-btn ef-btn-primary" onClick={() => setShowForm((s) => !s)}>
            <CalendarPlus size={18} aria-hidden="true" /> {showForm ? 'Close Form' : 'Create Event'}
          </button>
        )}
      </div>

      {showForm && canWrite && (
        <form onSubmit={handleCreate} className="ef-card">
          <h2 style={{ fontSize: '1.2rem', marginBlockEnd: '1rem' }}>Create & Publish Event</h2>
          <div className="ef-grid-2">
            <div className="ef-form-group">
              <label htmlFor="ev-title">Event Title *</label>
              <input id="ev-title" className="ef-input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="ef-form-group">
              <label htmlFor="ev-cat">Category *</label>
              <select id="ev-cat" className="ef-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option>National Summit</option>
                <option>Regional Forum</option>
                <option>County Townhall</option>
                <option>Training Workshop</option>
                <option>International Assembly</option>
              </select>
            </div>
          </div>

          <div className="ef-form-group">
            <label htmlFor="ev-desc">Event Description *</label>
            <textarea id="ev-desc" className="ef-textarea" value={description} onChange={(e) => setDescription(e.target.value)} required />
          </div>

          <div className="ef-grid-3">
            <div className="ef-form-group">
              <label htmlFor="ev-venue">Primary Venue *</label>
              <input id="ev-venue" className="ef-input" value={venueName} onChange={(e) => setVenueName(e.target.value)} required />
            </div>
            <div className="ef-form-group">
              <label htmlFor="ev-start">Start Date & Time *</label>
              <input id="ev-start" type="datetime-local" className="ef-input" value={startAt} onChange={(e) => setStartAt(e.target.value)} required />
            </div>
            <div className="ef-form-group">
              <label htmlFor="ev-end">End Date & Time *</label>
              <input id="ev-end" type="datetime-local" className="ef-input" value={endAt} onChange={(e) => setEndAt(e.target.value)} required />
            </div>
          </div>

          <LocationSelector value={location} onChange={setLocation} />

          <div className="ef-grid-3">
            <div className="ef-form-group">
              <label htmlFor="ev-target">Mobilisation Target</label>
              <input id="ev-target" type="number" min={10} className="ef-input" value={target} onChange={(e) => setTarget(Number(e.target.value))} />
            </div>
            <div className="ef-form-group" style={{ justifyContent: 'center' }}>
              <label className="ef-checkbox-row">
                <input type="checkbox" checked={paymentRequired} onChange={(e) => setPaymentRequired(e.target.checked)} />
                <span>Require Ticket Payment (M-Pesa / Card)</span>
              </label>
              <label className="ef-checkbox-row" style={{ marginBlockStart: '0.4rem' }}>
                <input type="checkbox" checked={requireEmail} onChange={(e) => setRequireEmail(e.target.checked)} />
                <span>Require Email on Registration</span>
              </label>
            </div>
            {paymentRequired && (
              <div className="ef-form-group">
                <label htmlFor="ev-price">Ticket Price (KES)</label>
                <input id="ev-price" type="number" min={50} className="ef-input" value={ticketPrice} onChange={(e) => setTicketPrice(Number(e.target.value))} />
              </div>
            )}
          </div>

          {error && <p role="alert" className="ef-error-text">{error}</p>}
          <button type="submit" className="ef-btn ef-btn-primary">Publish Event</button>
        </form>
      )}

      <div className="ef-table-wrapper">
        <table className="ef-table ef-table-responsive">
          <caption>Events in {org.name} ({events.length})</caption>
          <thead>
            <tr>
              <th scope="col">Event</th>
              <th scope="col">Category</th>
              <th scope="col">Primary Venue</th>
              <th scope="col">Schedule</th>
              <th scope="col">Ticketing</th>
              <th scope="col">Public Link</th>
            </tr>
          </thead>
          <tbody>
            {events.map((ev) => (
              <tr key={ev.id}>
                <td data-label="Event">
                  <strong>{ev.title}</strong>
                  <div className="ef-hint">Target: {ev.targetParticipants}</div>
                </td>
                <td data-label="Category"><span className="ef-badge ef-badge-green">{ev.category}</span></td>
                <td data-label="Primary Venue">{ev.locations[0]?.venueName} ({ev.locations[0]?.countyName})</td>
                <td data-label="Schedule">{new Date(ev.startAt).toLocaleDateString('en-KE', { dateStyle: 'medium' })}</td>
                <td data-label="Ticketing">{ev.paymentRequired ? `${ev.currency} ${(ev.ticketPriceMinor / 100).toLocaleString()}` : 'Free'}</td>
                <td data-label="Public Link">
                  <Link to={`/events/${ev.slug}`} className="ef-btn ef-btn-outline ef-btn-sm">
                    <ExternalLink size={14} aria-hidden="true" /> Open Registration
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CapacityManagementModule({ actor, org }: { actor: OrganisationMember; org: Organisation }) {
  const cap = eventForceStore.getCapacitySummary(org.id);
  const transactions = eventForceStore.getCapacityTransactions(actor, org.id);
  const canExpand = hasPermission(actor, 'capacity.expand');

  const [customQty, setCustomQty] = useState('250');
  const [reason, setReason] = useState('Regional mobilisation expansion');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const handleAdd = (qty: number, preset: CapacityPackType) => {
    setError('');
    setFeedback('');
    try {
      const next = eventForceStore.expandCapacity(actor, org.id, qty, preset, reason);
      setFeedback(`Added +${qty} participant spaces. New allocated capacity: ${next.allocatedCapacity} (0 synthetic participants created).`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div>
        <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Unlimited Participant Capacity Management</h1>
        <p className="ef-hint" style={{ marginTop: '0.2rem' }}>
          Every new organiser starts with <strong>10 participant spaces</strong> and can expand repeatedly (+10, +25, +50, +100, or custom) without an arbitrary lifetime ceiling. Adding capacity never creates participant records.
        </p>
      </div>

      {/* Distinct 6-metric capacity breakdown */}
      <div className="ef-grid-3">
        <div className="ef-card">
          <div className="ef-hint">Allocated Participant Capacity</div>
          <div className="ef-stat-value">{cap.allocatedCapacity}</div>
          <div className="ef-hint">Initial baseline: {cap.initialAllocation} spaces</div>
        </div>
        <div className="ef-card">
          <div className="ef-hint">Actual Registered Participants</div>
          <div className="ef-stat-value">{cap.actualRegistered}</div>
          <div className="ef-hint">Confirmed ({cap.confirmedCount}) + Pending ({cap.pendingCount})</div>
        </div>
        <div className="ef-card">
          <div className="ef-hint">Available Spaces Remaining</div>
          <div className="ef-stat-value" style={{ color: 'var(--ef-forest-800)' }}>{cap.availableSpaces}</div>
          <div className="ef-hint">Cancelled (freed): {cap.cancelledCount}</div>
        </div>
      </div>

      {/* Repeatable Expansion Controls */}
      <section className="ef-card">
        <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBlockEnd: '0.85rem' }}>
          <Layers size={20} color="var(--ef-forest-900)" aria-hidden="true" /> Expand Participant Capacity
        </h2>

        {!canExpand ? (
          <p className="ef-hint">Only Organisation Administrators or Platform Super Administrators can expand capacity.</p>
        ) : (
          <div style={{ display: 'grid', gap: '1rem' }}>
            <div className="ef-form-group" style={{ marginBlockEnd: 0, maxInlineSize: '460px' }}>
              <label htmlFor="cap-reason">Expansion Reason / Audit Note</label>
              <input id="cap-reason" className="ef-input" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
              <button type="button" className="ef-btn ef-btn-primary" onClick={() => handleAdd(10, 'pack_10')}>
                <PlusCircle size={16} aria-hidden="true" /> Add 10 Participants
              </button>
              <button type="button" className="ef-btn ef-btn-primary" onClick={() => handleAdd(25, 'pack_25')}>
                <PlusCircle size={16} aria-hidden="true" /> Add 25 Participants
              </button>
              <button type="button" className="ef-btn ef-btn-primary" onClick={() => handleAdd(50, 'pack_50')}>
                <PlusCircle size={16} aria-hidden="true" /> Add 50 Participants
              </button>
              <button type="button" className="ef-btn ef-btn-amber" onClick={() => handleAdd(100, 'pack_100')}>
                <PlusCircle size={16} aria-hidden="true" /> Add 100 Participants
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAdd(Number(customQty), 'custom');
              }}
              style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'end' }}
            >
              <div className="ef-form-group" style={{ marginBlockEnd: 0, inlineSize: '210px' }}>
                <label htmlFor="cap-custom">Custom Quantity</label>
                <input
                  id="cap-custom"
                  type="number"
                  min={1}
                  className="ef-input"
                  value={customQty}
                  onChange={(e) => setCustomQty(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="ef-btn ef-btn-outline">
                Add Custom Spaces
              </button>
            </form>

            {feedback && (
              <div role="status" style={{ padding: '0.7rem', background: 'var(--ef-success-bg)', color: 'var(--ef-success)', borderRadius: 'var(--ef-radius-sm)', fontWeight: 600 }}>
                {feedback}
              </div>
            )}
            {error && <p role="alert" className="ef-error-text">{error}</p>}
          </div>
        )}
      </section>

      {/* Ledger */}
      <div className="ef-table-wrapper">
        <table className="ef-table ef-table-responsive">
          <caption>Capacity Allocation & Expansion Ledger</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Pack</th>
              <th scope="col">Added Spaces</th>
              <th scope="col">Previous → New</th>
              <th scope="col">Performed By</th>
              <th scope="col">Reason</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((tx) => (
              <tr key={tx.id}>
                <td data-label="Date">{new Date(tx.createdAt).toLocaleString()}</td>
                <td data-label="Pack"><span className="ef-badge ef-badge-neutral">{tx.presetType}</span></td>
                <td data-label="Added Spaces"><strong>+{tx.addedSpaces}</strong></td>
                <td data-label="Previous → New">{tx.previousCapacity} → {tx.newCapacity}</td>
                <td data-label="Performed By">{tx.performedBy}</td>
                <td data-label="Reason">{tx.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
