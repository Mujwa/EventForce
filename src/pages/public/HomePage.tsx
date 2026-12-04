import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Globe2, MapPin, QrCode, ShieldCheck, Users } from 'lucide-react';
import { eventForceStore } from '../../services/eventForceStore';

export function HomePage() {
  const [, setTick] = useState(0);

  useEffect(() => eventForceStore.subscribe(() => setTick((t) => t + 1)), []);

  const events = eventForceStore.getPublicEvents();
  const stats = eventForceStore.getPublicPlatformStats();

  return (
    <div>
      {/* Hero Section */}
      <section
        style={{
          background: 'linear-gradient(135deg, var(--ef-forest-950) 0%, var(--ef-forest-800) 65%, #23593E 100%)',
          color: '#fff',
          paddingBlock: '4rem 3.5rem',
        }}
      >
        <div className="ef-container" style={{ display: 'grid', gap: '2rem', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', alignItems: 'center' }}>
          <div>
            <span className="ef-badge ef-badge-amber" style={{ marginBlockEnd: '1rem' }}>
              Multi-Organisation Mobilisation Infrastructure
            </span>
            <h1 style={{ color: '#fff', fontSize: 'clamp(2rem, 4vw, 3.1rem)', fontWeight: 800, marginBlockEnd: '1rem' }}>
              Mobilise. Coordinate. Deliver.
            </h1>
            <p style={{ fontSize: '1.08rem', color: '#DCE8E1', maxInlineSize: '58ch', marginBlockEnd: '1.75rem' }}>
              EventForce empowers civic alliances, enterprises, NGOs, and regional institutions to launch events, register participants by phone without password friction, coordinate teams across 47 Kenyan counties and international territories, and verify attendance offline or online.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
              <Link to="/events" className="ef-btn ef-btn-amber">
                Browse Upcoming Events <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link to="/organisations/register" className="ef-btn ef-btn-outline" style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.35)' }}>
                Register Organisation (Start with 10 Spaces)
              </Link>
            </div>
          </div>

          <div className="ef-card" style={{ background: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.2)', color: '#fff', backdropFilter: 'blur(8px)' }}>
            <h2 style={{ color: '#fff', fontSize: '1.1rem', marginBlockEnd: '1rem' }}>Live Platform Readiness</h2>
            <div className="ef-grid-2">
              <div style={{ padding: '0.75rem', background: 'rgba(12,39,27,0.55)', borderRadius: 'var(--ef-radius-md)' }}>
                <div style={{ fontSize: '0.78rem', color: '#B7CEC1' }}>Active Organisations</div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--ef-amber-400)' }}>{stats.organisationsCount}</div>
              </div>
              <div style={{ padding: '0.75rem', background: 'rgba(12,39,27,0.55)', borderRadius: 'var(--ef-radius-md)' }}>
                <div style={{ fontSize: '0.78rem', color: '#B7CEC1' }}>Published Events</div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fff' }}>{stats.eventsCount}</div>
              </div>
              <div style={{ padding: '0.75rem', background: 'rgba(12,39,27,0.55)', borderRadius: 'var(--ef-radius-md)' }}>
                <div style={{ fontSize: '0.78rem', color: '#B7CEC1' }}>Counties / Districts Active</div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fff' }}>{stats.countiesCovered}</div>
              </div>
              <div style={{ padding: '0.75rem', background: 'rgba(12,39,27,0.55)', borderRadius: 'var(--ef-radius-md)' }}>
                <div style={{ fontSize: '0.78rem', color: '#B7CEC1' }}>Confirmed Registrations</div>
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--ef-amber-400)' }}>{stats.totalConfirmedParticipants}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Connected Portals */}
      <section className="ef-container" style={{ marginBlockStart: '2.75rem' }}>
        <h2 style={{ fontSize: '1.6rem', marginBlockEnd: '1rem' }}>Three Connected Portals</h2>
        <div className="ef-grid-3">
          <article className="ef-card">
            <Globe2 size={26} color="var(--ef-forest-900)" aria-hidden="true" />
            <h3 style={{ marginBlock: '0.6rem 0.35rem' }}>Public Events & Registration</h3>
            <p style={{ color: 'var(--ef-charcoal-600)', fontSize: '0.92rem' }}>
              Shareable event pages, schedules, multi-location venues, and rapid phone-first registration with OTP verification.
            </p>
            <Link to="/events" className="ef-btn ef-btn-outline ef-btn-sm">Explore Events</Link>
          </article>

          <article className="ef-card">
            <QrCode size={26} color="var(--ef-amber-600)" aria-hidden="true" />
            <h3 style={{ marginBlock: '0.6rem 0.35rem' }}>Participant Self-Service Portal</h3>
            <p style={{ color: 'var(--ef-charcoal-600)', fontSize: '0.92rem' }}>
              Sign in with just your verified phone number to view QR passes, event updates, or manage registration status.
            </p>
            <Link to="/portal" className="ef-btn ef-btn-outline ef-btn-sm">Open Participant Portal</Link>
          </article>

          <article className="ef-card">
            <ShieldCheck size={26} color="var(--ef-forest-900)" aria-hidden="true" />
            <h3 style={{ marginBlock: '0.6rem 0.35rem' }}>Command & Mobilisation Portal</h3>
            <p style={{ color: 'var(--ef-charcoal-600)', fontSize: '0.92rem' }}>
              20 integrated modules: unlimited capacity expansion, 47-county analytics, Excel bulk imports, WhatsApp/SMS, M-Pesa & offline QR check-in.
            </p>
            <Link to="/admin" className="ef-btn ef-btn-primary ef-btn-sm">Launch Command Portal</Link>
          </article>
        </div>
      </section>

      {/* Featured Upcoming Events */}
      <section className="ef-container" style={{ marginBlockStart: '3rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBlockEnd: '1rem' }}>
          <h2 style={{ fontSize: '1.6rem', margin: 0 }}>Upcoming Mobilisation Events</h2>
          <Link to="/events" style={{ fontWeight: 600 }}>View all events →</Link>
        </div>

        <div className="ef-grid-3">
          {events.map((evt) => (
            <article key={evt.id} className="ef-card" style={{ display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
              <img
                src={evt.bannerUrl}
                alt={evt.title}
                style={{ inlineSize: '100%', blockSize: '170px', objectFit: 'cover' }}
              />
              <div style={{ padding: '1.15rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span className="ef-badge ef-badge-green">{evt.category}</span>
                  <span className="ef-badge ef-badge-amber">
                    {evt.paymentRequired ? `${evt.currency} ${(evt.ticketPriceMinor / 100).toLocaleString()}` : 'Free Entry'}
                  </span>
                </div>
                <h3 style={{ fontSize: '1.08rem', marginBlock: '0.25rem 0' }}>{evt.title}</h3>
                <div style={{ fontSize: '0.82rem', color: 'var(--ef-charcoal-600)', fontWeight: 600 }}>
                  {evt.organisationName}
                </div>
                <p style={{ fontSize: '0.88rem', color: 'var(--ef-charcoal-600)', margin: 0, flex: 1 }}>
                  {evt.description.slice(0, 115)}...
                </p>
                <div style={{ display: 'grid', gap: '0.25rem', fontSize: '0.82rem', color: 'var(--ef-charcoal-800)', marginBlockStart: '0.4rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Calendar size={14} aria-hidden="true" />
                    {new Date(evt.startAt).toLocaleDateString('en-KE', { dateStyle: 'medium' })}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <MapPin size={14} aria-hidden="true" />
                    {evt.locations[0]?.venueName} ({evt.locations[0]?.countyName})
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Users size={14} aria-hidden="true" />
                    {evt.registeredCount} registered · {evt.availableSpaces} spaces available
                  </span>
                </div>
                <Link to={`/events/${evt.slug}`} className="ef-btn ef-btn-primary" style={{ marginBlockStart: '0.75rem' }}>
                  View & Register
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
