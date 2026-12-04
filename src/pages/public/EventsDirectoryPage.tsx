import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Search, Users } from 'lucide-react';
import { eventForceStore } from '../../services/eventForceStore';

export function EventsDirectoryPage() {
  const [, setTick] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');

  useEffect(() => eventForceStore.subscribe(() => setTick((t) => t + 1)), []);

  const events = eventForceStore.getPublicEvents();
  const categories = ['all', ...Array.from(new Set(events.map((e) => e.category)))];

  const filtered = events.filter((e) => {
    const matchesCategory = category === 'all' || e.category === category;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      e.title.toLowerCase().includes(q) ||
      e.organisationName.toLowerCase().includes(q) ||
      e.locations.some((l) => l.countyName.toLowerCase().includes(q) || l.venueName.toLowerCase().includes(q));
    return matchesCategory && matchesQuery;
  });

  return (
    <div className="ef-container" style={{ paddingBlock: '2rem' }}>
      <h1 style={{ fontSize: '2rem', marginBlockEnd: '0.4rem' }}>Upcoming Public Events</h1>
      <p style={{ color: 'var(--ef-charcoal-600)', marginBlockEnd: '1.5rem' }}>
        Browse local, regional, national, and international mobilisation events. Register in seconds using your phone number.
      </p>

      <search>
        <form
          onSubmit={(e) => e.preventDefault()}
          className="ef-card"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'end', marginBlockEnd: '1.5rem' }}
        >
          <div className="ef-form-group" style={{ flex: '1 1 260px', marginBlockEnd: 0 }}>
            <label htmlFor="event-search">Search events, counties, or organisers</label>
            <div style={{ position: 'relative' }}>
              <input
                id="event-search"
                type="search"
                className="ef-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Nairobi, Summit, Kampala, Climate..."
              />
            </div>
          </div>

          <div className="ef-form-group" style={{ flex: '0 1 220px', marginBlockEnd: 0 }}>
            <label htmlFor="event-category">Category</label>
            <select
              id="event-category"
              className="ef-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'all' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>
        </form>
      </search>

      {filtered.length === 0 ? (
        <div className="ef-card" style={{ textAlign: 'center', paddingBlock: '3rem' }}>
          <Search size={32} color="var(--ef-charcoal-500)" aria-hidden="true" />
          <h2 style={{ marginBlockStart: '0.75rem' }}>No matching events found</h2>
          <p style={{ color: 'var(--ef-charcoal-600)' }}>Try clearing your search query or selecting all categories.</p>
        </div>
      ) : (
        <div className="ef-grid-3">
          {filtered.map((evt) => (
            <article key={evt.id} className="ef-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                <span className="ef-badge ef-badge-green">{evt.category}</span>
                <span className="ef-badge ef-badge-amber">
                  {evt.paymentRequired ? `${evt.currency} ${(evt.ticketPriceMinor / 100).toLocaleString()}` : 'Free'}
                </span>
              </div>
              <h2 style={{ fontSize: '1.15rem', margin: 0 }}>{evt.title}</h2>
              <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--ef-forest-800)' }}>
                {evt.organisationName}
              </div>
              <p style={{ fontSize: '0.88rem', color: 'var(--ef-charcoal-600)', margin: 0, flex: 1 }}>
                {evt.description}
              </p>
              <div style={{ fontSize: '0.82rem', display: 'grid', gap: '0.25rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Calendar size={14} aria-hidden="true" />
                  {new Date(evt.startAt).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <MapPin size={14} aria-hidden="true" />
                  {evt.locations.map((l) => `${l.venueName} (${l.countyName})`).join(' · ')}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Users size={14} aria-hidden="true" />
                  {evt.availableSpaces} capacity spaces remaining
                </span>
              </div>
              <Link to={`/events/${evt.slug}`} className="ef-btn ef-btn-primary">
                Event Details & Register
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
