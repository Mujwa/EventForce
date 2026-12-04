import { type FormEvent, useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone, Shield } from 'lucide-react';

export function ContactSupportPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Enterprise Onboarding');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="ef-container" style={{ paddingBlock: '2.5rem' }}>
      <h1 style={{ fontSize: '2rem', marginBlockEnd: '0.4rem' }}>Contact & Platform Support</h1>
      <p style={{ color: 'var(--ef-charcoal-600)', marginBlockEnd: '1.75rem' }}>
        Reach our mobilisation engineering, enterprise onboarding, and data privacy compliance teams.
      </p>

      <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
        <div style={{ display: 'grid', gap: '1rem', alignContent: 'start' }}>
          <div className="ef-card">
            <h2 style={{ fontSize: '1.15rem', marginBlockEnd: '0.75rem' }}>Regional Support Desks</h2>
            <div style={{ display: 'grid', gap: '0.75rem', fontSize: '0.92rem' }}>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <Phone size={18} color="var(--ef-forest-900)" aria-hidden="true" />
                <span>East Africa Ops: +254 700 000 470 (Mon–Sat, 07:00–20:00 EAT)</span>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <Mail size={18} color="var(--ef-forest-900)" aria-hidden="true" />
                <span>support@eventforce.app</span>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
                <MapPin size={18} color="var(--ef-forest-900)" aria-hidden="true" />
                <span>Upper Hill Enterprise Hub, Nairobi, Kenya</span>
              </div>
            </div>
          </div>

          <div className="ef-card-cream">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBlockEnd: '0.4rem' }}>
              <Shield size={18} color="var(--ef-forest-900)" aria-hidden="true" />
              <strong>Data Privacy & Consent Compliance</strong>
            </div>
            <p style={{ fontSize: '0.88rem', margin: 0, color: 'var(--ef-charcoal-700)' }}>
              Participants can inspect, export, or withdraw registration data anytime from the Participant Portal using verified OTP access. All organisation records are strictly isolated by Row Level Security.
            </p>
          </div>
        </div>

        <section className="ef-card">
          {submitted ? (
            <div role="status" style={{ textAlign: 'center', paddingBlock: '2rem' }}>
              <CheckCircle2 size={40} color="var(--ef-success)" aria-hidden="true" />
              <h2 style={{ marginBlockStart: '0.75rem' }}>Support Ticket Logged</h2>
              <p style={{ color: 'var(--ef-charcoal-600)' }}>
                Thank you, {name}. Our team will respond regarding <strong>{topic}</strong> shortly.
              </p>
              <button
                type="button"
                className="ef-btn ef-btn-outline"
                onClick={() => {
                  setSubmitted(false);
                  setMessage('');
                }}
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <h2 style={{ fontSize: '1.25rem', marginBlockEnd: '1rem' }}>Send an Inquiry</h2>
              <div className="ef-form-group">
                <label htmlFor="sup-name">Full Name *</label>
                <input id="sup-name" className="ef-input" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="ef-form-group">
                <label htmlFor="sup-email">Email Address *</label>
                <input id="sup-email" type="email" className="ef-input" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="ef-form-group">
                <label htmlFor="sup-topic">Topic</label>
                <select id="sup-topic" className="ef-select" value={topic} onChange={(e) => setTopic(e.target.value)}>
                  <option>Enterprise Onboarding</option>
                  <option>WhatsApp / SMS Gateway Integration</option>
                  <option>M-Pesa & Card Payment Setup</option>
                  <option>Data Export / Privacy Request</option>
                  <option>Technical Support</option>
                </select>
              </div>
              <div className="ef-form-group">
                <label htmlFor="sup-msg">Message *</label>
                <textarea id="sup-msg" className="ef-textarea" value={message} onChange={(e) => setMessage(e.target.value)} required />
              </div>
              <button type="submit" className="ef-btn ef-btn-primary">Submit Support Request</button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
