import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeDisplayProps {
  value: string;
  size?: number;
  label?: string;
}

export function QrCodeDisplay({ value, size = 180, label }: QrCodeDisplayProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      color: { dark: '#143D2B', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <figure style={{ margin: 0, display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={label ? `QR code for ${label}` : `QR code for ${value}`}
          width={size}
          height={size}
          style={{ border: '1px solid var(--ef-border)', borderRadius: '0.5rem', background: '#fff' }}
        />
      ) : (
        <div
          style={{
            width: size,
            height: size,
            display: 'grid',
            placeItems: 'center',
            background: 'var(--ef-cream-100)',
            borderRadius: '0.5rem',
            fontSize: '0.75rem',
          }}
        >
          Generating QR...
        </div>
      )}
      <figcaption className="ef-mono" style={{ fontSize: '0.72rem', color: 'var(--ef-charcoal-600)', textAlign: 'center' }}>
        {label ?? value}
      </figcaption>
    </figure>
  );
}
