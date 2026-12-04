import { FormEvent, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, MessageSquare, Users } from 'lucide-react';
import { supabase } from '../../../services/supabaseClient';

type Channel = 'whatsapp' | 'sms';
type Scope = 'ward' | 'constituency' | 'county' | 'country' | 'town';
interface EventOption { id: string; title: string; status: string; }

export function PoolCampaignModule({ organisationId }: { organisationId: string }) {
  const [events, setEvents] = useState<EventOption[]>([]);
  const [eventId, setEventId] = useState('');
  const [campaignName, setCampaignName] = useState('');
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [scope, setScope] = useState<Scope>('ward');
  const [messageBody, setMessageBody] = useState('');
  const [eligibleCount, setEligibleCount] = useState<number | null>(null);
  const [previewMessage, setPreviewMessage] = useState('');
  const [resultMessage, setResultMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!supabase) {
        if (active) { setError('Supabase is not configured for this deployment.'); setLoading(false); }
        return;
      }
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) {
        if (active) { setSignedIn(false); setError('Sign in with an authorised EventForce organiser account to load live events and preview the shared participant pool. The current demo role selector is not an authenticated organiser session.'); setLoading(false); }
        return;
      }
      if (active) setSignedIn(true);
      const { data, error: eventError } = await supabase.from('events')
        .select('id,title,status').eq('organisation_id', organisationId).eq('status', 'published').order('start_at', { ascending: true });
      if (!active) return;
      if (eventError) setError(eventError.message);
      else {
        const list = (data ?? []) as EventOption[];
        setEvents(list);
        setEventId(list[0]?.id ?? '');
      }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, []);

  const handlePreview = async () => {
    setError(''); setResultMessage(''); setEligibleCount(null); setPreviewMessage('');
    if (!supabase || !eventId) { setError('Select a published event first.'); return; }
    setBusy(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('preview-eventforce-pool-audience', {
        body: { event_id: eventId, scope, channel },
      });
      if (invokeError || !data?.ok) throw new Error(data?.error || invokeError?.message || 'Audience preview failed.');
      setEligibleCount(Number(data.eligible_count ?? 0));
      setPreviewMessage(data.message ?? 'Preview only. No messages have been sent.');
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  };

  const handleSend = async (event: FormEvent) => {
    event.preventDefault();
    setError(''); setResultMessage('');
    if (!supabase || !eventId || eligibleCount === null || eligibleCount < 1) {
      setError('Preview an eligible audience before launching a campaign.');
      return;
    }
    if (!window.confirm(`Send this ${channel.toUpperCase()} invitation to ${eligibleCount} eligible EventForce pool members?`)) return;
    setBusy(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('send-eventforce-pool-campaign', {
        body: { event_id: eventId, campaign_name: campaignName.trim(), scope, channel, message_body: messageBody.trim() },
      });
      if (invokeError || !data?.ok) throw new Error(data?.error || invokeError?.message || 'Campaign could not be sent.');
      setResultMessage(`Campaign completed: ${data.sent} accepted by provider, ${data.failed} failed. Campaign reference: ${data.campaign_id}`);
      setEligibleCount(null);
      setCampaignName('');
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  };

  if (loading) return <section className="ef-card"><Loader2 size={18} /> Loading live EventForce events…</section>;

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div>
        <h1 style={{ fontSize: '1.6rem', margin: 0 }}>EventForce Pool Campaigns</h1>
        <p className="ef-hint">Select a published event, preview consented participants in its area, then send invitations through the selected channel.</p>
      </div>
      {!signedIn && <div className="ef-card" role="alert"><AlertCircle /> {error}</div>}
      {signedIn && (
        <form className="ef-card" onSubmit={handleSend} style={{ display: 'grid', gap: '1rem' }}>
          <div className="ef-grid-2">
            <div className="ef-form-group">
              <label htmlFor="pool-event">Published event *</label>
              <select id="pool-event" className="ef-select" value={eventId} onChange={e => { setEventId(e.target.value); setEligibleCount(null); }} required>
                <option value="">Choose an event</option>
                {events.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </div>
            <div className="ef-form-group">
              <label htmlFor="pool-campaign-name">Campaign name *</label>
              <input id="pool-campaign-name" className="ef-input" value={campaignName} onChange={e => setCampaignName(e.target.value)} placeholder="e.g. Kisumu community event invitation" required />
            </div>
            <div className="ef-form-group">
              <label htmlFor="pool-channel">Messaging channel *</label>
              <select id="pool-channel" className="ef-select" value={channel} onChange={e => { setChannel(e.target.value as Channel); setEligibleCount(null); }}>
                <option value="whatsapp">WhatsApp</option>
                <option value="sms">SMS</option>
              </select>
            </div>
            <div className="ef-form-group">
              <label htmlFor="pool-scope">Geographic audience *</label>
              <select id="pool-scope" className="ef-select" value={scope} onChange={e => { setScope(e.target.value as Scope); setEligibleCount(null); }}>
                <option value="ward">Exact ward</option>
                <option value="constituency">Entire constituency</option>
                <option value="county">Entire county</option>
                <option value="town">Nearest town</option>
                <option value="country">Entire country</option>
              </select>
            </div>
          </div>
          {channel === 'sms' && <div className="ef-form-group">
            <label htmlFor="pool-sms-body">SMS text (optional)</label>
            <textarea id="pool-sms-body" className="ef-textarea" rows={3} value={messageBody} onChange={e => setMessageBody(e.target.value)} placeholder="Leave blank to use the standard event invitation message." />
          </div>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
            <button type="button" className="ef-btn ef-btn-outline" onClick={handlePreview} disabled={busy || !eventId}>
              <Users size={16} /> Preview eligible audience
            </button>
            {eligibleCount !== null && <strong aria-live="polite">{eligibleCount.toLocaleString()} eligible participants</strong>}
          </div>
          {previewMessage && <p className="ef-hint">{previewMessage}</p>}
          {eligibleCount !== null && eligibleCount > 0 && (
            <div style={{ border: '1px solid var(--ef-border)', borderRadius: 'var(--ef-radius-md)', padding: '1rem' }}>
              <p><strong>Ready to send?</strong> The audience is recalculated by the server at send time. Only verified, active participants who accepted event invitations and opted into {channel.toUpperCase()} will be contacted.</p>
              <button type="submit" className="ef-btn ef-btn-primary" disabled={busy || !campaignName.trim()}>
                <MessageSquare size={16} /> {busy ? 'Processing…' : `Send ${channel.toUpperCase()} invitations`}
              </button>
            </div>
          )}
          {resultMessage && <div role="status" className="ef-card-cream"><CheckCircle2 size={16} /> {resultMessage}</div>}
          {error && <p role="alert" className="ef-error-text">{error}</p>}
        </form>
      )}
      {signedIn && events.length === 0 && <section className="ef-card">No published events are available to this organiser account yet.</section>}
    </div>
  );
}
