import { Link, NavLink, Outlet } from 'react-router-dom';
import { Calendar, Compass, PhoneCall, Shield, UserCheck, Users } from 'lucide-react';

export function PublicLayout() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minBlockSize: '100dvh' }}>
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className="ef-public-header">
        <div className="ef-container ef-header-inner">
          <Link to="/" className="ef-brand">
            <span className="ef-brand-mark" aria-hidden="true">EF</span>
            <div>
              <div style={{ fontFamily: 'var(--ef-font-display)', fontWeight: 800, fontSize: '1.1rem', letterSpacing: '0.02em' }}>
                EVENTFORCE
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--ef-amber-400)', fontWeight: 600 }}>
                Mobilise. Coordinate. Deliver.
              </div>
            </div>
          </Link>

          <nav aria-label="Primary">
            <ul className="ef-nav-links">
              <li>
                <NavLink to="/" end>
                  Home
                </NavLink>
              </li>
              <li>
                <NavLink to="/events">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Calendar size={15} aria-hidden="true" /> Events
                  </span>
                </NavLink>
              </li>
              <li>
                <NavLink to="/join-eventforce">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Users size={15} aria-hidden="true" /> Join EventForce
                  </span>
                </NavLink>
              </li>
              <li>
                <NavLink to="/portal">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <UserCheck size={15} aria-hidden="true" /> Participant Portal
                  </span>
                </NavLink>
              </li>
              <li>
                <NavLink to="/organisations/register">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Compass size={15} aria-hidden="true" /> Register Organisation
                  </span>
                </NavLink>
              </li>
              <li>
                <NavLink to="/contact">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <PhoneCall size={15} aria-hidden="true" /> Contact & Support
                  </span>
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/admin"
                  style={{
                    background: 'var(--ef-amber-500)',
                    color: 'var(--ef-charcoal-950)',
                    fontWeight: 700,
                    borderRadius: 'var(--ef-radius-sm)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Shield size={15} aria-hidden="true" /> Command Portal
                  </span>
                </NavLink>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} style={{ flex: 1 }}>
        <Outlet />
      </main>

      <footer
        style={{
          background: 'var(--ef-charcoal-950)',
          color: '#cbd3ce',
          paddingBlock: '2.25rem',
          borderTop: '3px solid var(--ef-forest-800)',
          marginBlockStart: '3rem',
        }}
      >
        <div className="ef-container" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '1.5rem' }}>
          <div style={{ maxInlineSize: '380px' }}>
            <div style={{ fontFamily: 'var(--ef-font-display)', fontWeight: 800, color: '#fff', fontSize: '1.15rem' }}>
              EVENTFORCE
            </div>
            <p style={{ fontSize: '0.85rem', marginBlock: '0.4rem' }}>
              Mobilise. Coordinate. Deliver. Commercial multi-organisation event mobilisation, geographic command, and attendance platform.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap', fontSize: '0.85rem' }}>
            <div>
              <strong style={{ color: '#fff', display: 'block', marginBlockEnd: '0.4rem' }}>Connected Portals</strong>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.25rem' }}>
                <li><Link to="/events" style={{ color: '#cbd3ce' }}>Public Events</Link></li>
                <li><Link to="/portal" style={{ color: '#cbd3ce' }}>Participant Portal</Link></li>
                <li><Link to="/admin" style={{ color: '#cbd3ce' }}>Administration & Mobilisation</Link></li>
              </ul>
            </div>
            <div>
              <strong style={{ color: '#fff', display: 'block', marginBlockEnd: '0.4rem' }}>Organisations</strong>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.25rem' }}>
                <li><Link to="/organisations/register" style={{ color: '#cbd3ce' }}>Start with 10 Spaces</Link></li>
                <li><Link to="/contact" style={{ color: '#cbd3ce' }}>Support & Privacy</Link></li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
