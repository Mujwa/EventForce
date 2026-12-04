import { useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { supabase } from '../services/supabaseClient';

interface OtpVerificationBoxProps {
  callingCode: string;
  phoneRaw: string;
  verified: boolean;
  onVerified: (phoneE164: string) => void;
}

export function OtpVerificationBox({ callingCode, phoneRaw, verified, onVerified }: OtpVerificationBoxProps) {
  const inputId = useId();
  const hintId = useId();
  const [channel, setChannel] = useState<'sms' | 'whatsapp'>('sms');
  const [challenge, setChallenge] = useState<{ phoneE164: string; channel: 'sms' | 'whatsapp' } | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const stopWebOtp = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopWebOtp();
  }, []);

  const startWebOtpListener = async () => {
    if (typeof window === 'undefined' || !('OTPCredential' in window)) return;
    stopWebOtp();
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const otp = (await navigator.credentials.get({
        // @ts-expect-error WebOTP API option
        otp: { transport: ['sms'] },
        signal: ac.signal,
      })) as { code?: string } | null;
      if (otp?.code) {
        setCode(otp.code);
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        // Ignore unsupported runtime errors
      }
    }
  };

  const phoneE164 = `${callingCode}${phoneRaw.replace(/^0+/, '').replace(/\\D/g, '')}`;

  const handleSendOtp = async () => {
    setError('');
    if (!supabase) {
      setError('EventForce phone verification is not configured yet.');
      return;
    }
    if (!/^\\+[1-9]\\d{6,14}$/.test(phoneE164)) {
      setError('Enter a valid phone number including its country calling code.');
      return;
    }
    const { error: sendError } = await supabase.functions.invoke('send-otp', {
      body: { phone_e164: phoneE164, channel },
    });
    if (sendError) {
      setError(sendError.message || 'Unable to send verification code.');
      return;
    }
    setChallenge({ phoneE164, channel });
    setCode('');
    void startWebOtpListener();
  };

  const handleVerify = async () => {
    stopWebOtp();
    setError('');
    if (!challenge || !supabase) {
      setError('Request a verification code first.');
      return;
    }
    if (!/^\\d{6}$/.test(code)) {
      setError('Enter the six-digit verification code.');
      return;
    }
    const { data, error: verifyError } = await supabase.functions.invoke('verify-otp', {
      body: { phone_e164: challenge.phoneE164, code },
    });
    if (verifyError || data?.verified !== true) {
      setError(data?.error || verifyError?.message || 'Verification failed.');
      return;
    }
    onVerified(challenge.phoneE164);
  };

  if (verified) {
    return (
      <div
        role="status"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          padding: '0.75rem 1rem',
          borderRadius: 'var(--ef-radius-md)',
          background: 'var(--ef-success-bg)',
          color: 'var(--ef-success)',
          fontWeight: 600,
          marginBlockEnd: '1rem',
        }}
      >
        <CheckCircle2 size={20} aria-hidden="true" />
        <span>Phone number verified via OTP ({callingCode} {phoneRaw}).</span>
      </div>
    );
  }

  return (
    <div className="ef-card-cream" style={{ marginBlockEnd: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldCheck size={20} color="var(--ef-forest-900)" aria-hidden="true" />
          <strong>Phone Verification (OTP Required)</strong>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor={`${inputId}-channel`} className="visually-hidden">OTP Delivery Channel</label>
          <select
            id={`${inputId}-channel`}
            className="ef-select"
            style={{ minBlockSize: '38px', inlineSize: 'auto', fontSize: '0.85rem' }}
            value={channel}
            onChange={(e) => setChannel(e.target.value as 'sms' | 'whatsapp')}
          >
            <option value="sms">SMS Gateway</option>
            <option value="whatsapp">WhatsApp Cloud</option>
          </select>
          <button type="button" className="ef-btn ef-btn-primary ef-btn-sm" onClick={handleSendOtp}>
            {challenge ? 'Resend OTP' : 'Send OTP Code'}
          </button>
        </div>
      </div>

      {challenge && (
        <div style={{ marginBlockStart: '0.85rem' }}>
          <div
            role="status"
            style={{
              background: '#fff',
              border: '1px solid var(--ef-forest-700)',
              borderRadius: 'var(--ef-radius-sm)',
              padding: '0.65rem 0.85rem',
              marginBlockEnd: '0.85rem',
              fontSize: '0.82rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: 'var(--ef-forest-900)' }}>
              <MessageSquare size={15} aria-hidden="true" />
              <span>Origin-Bound {challenge.channel.toUpperCase()} Delivery Preview ({challenge.phoneE164})</span>
            </div>
            <pre className="ef-mono" style={{ margin: '0.35rem 0 0', whiteSpace: 'pre-wrap', fontSize: '0.78rem' }}>
              {challenge.formattedSms}
            </pre>
          </div>

          <div className="ef-form-group" style={{ marginBlockEnd: '0.5rem' }}>
            <label htmlFor={inputId}>Verification Code</label>
            <p id={hintId} className="ef-hint">
              Enter the 6-digit code sent to your phone (supports SMS autofill).
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
              <input
                id={inputId}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                aria-describedby={hintId}
                className="ef-input ef-otp-input"
                value={code}
                onChange={(e) => {
                  setError('');
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                }}
                placeholder="••••••"
              />
              <button type="button" className="ef-btn ef-btn-amber" onClick={handleVerify}>
                Verify Phone
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="ef-error-text" style={{ marginBlockStart: '0.5rem' }}>
          {error}
        </p>
      )}
    </div>
  );
}
