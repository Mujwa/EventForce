import { KENYA_COUNTIES } from '../data/geography';

interface CountyStatPoint {
  countyName: string;
  registered: number;
  target: number;
  completionPct: number;
}

interface KenyaCountyMapProps {
  stats: CountyStatPoint[];
  selectedCounty?: string;
  onSelectCounty?: (countyName: string) => void;
}

// Projects Kenya lat/lng bounds (-4.8 to 4.7 lat, 33.9 to 41.9 lng) onto SVG 500x540
function project(lat: number, lng: number): { x: number; y: number } {
  const minLng = 33.6;
  const maxLng = 42.2;
  const minLat = -4.9;
  const maxLat = 5.2;
  const x = ((lng - minLng) / (maxLng - minLng)) * 460 + 20;
  const y = 520 - ((lat - minLat) / (maxLat - minLat)) * 500;
  return { x, y };
}

export function KenyaCountyMap({ stats, selectedCounty, onSelectCounty }: KenyaCountyMapProps) {
  const statMap = new Map(stats.map((s) => [s.countyName, s]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      <svg
        viewBox="0 0 500 540"
        role="img"
        aria-label="Kenya 47-County Geographic Mobilisation Map"
        style={{
          inlineSize: '100%',
          maxBlockSize: '420px',
          background: '#F4F7F5',
          border: '1px solid var(--ef-border)',
          borderRadius: 'var(--ef-radius-md)',
        }}
      >
        {/* Stylized Kenya geographic silhouette */}
        <path
          d="M125 90 L220 65 L350 75 L445 125 L415 215 L430 330 L330 480 L255 445 L175 415 L105 335 L78 235 L95 145 Z"
          fill="#E5EDE8"
          stroke="#8FA89B"
          strokeWidth="2"
        />

        {KENYA_COUNTIES.map((county) => {
          const { x, y } = project(county.lat, county.lng);
          const stat = statMap.get(county.name);
          const reg = stat?.registered ?? 0;
          const isSelected = selectedCounty === county.name;
          const radius = reg > 0 ? Math.min(18, 7 + reg * 2) : 5;
          const fill =
            isSelected
              ? '#D98A1C'
              : reg > 0
                ? '#143D2B'
                : '#7F968A';

          return (
            <g
              key={county.code}
              style={{ cursor: onSelectCounty ? 'pointer' : 'default' }}
              onClick={() => onSelectCounty?.(county.name)}
            >
              <circle
                cx={x}
                cy={y}
                r={radius}
                fill={fill}
                fillOpacity={reg > 0 ? 0.88 : 0.45}
                stroke={isSelected ? '#181D1B' : '#FFFFFF'}
                strokeWidth={isSelected ? 2.5 : 1.2}
              >
                <title>
                  {county.code} {county.name} ({county.regionName}): {reg} registered / {stat?.target ?? county.targetDefault} target
                </title>
              </circle>
              {(reg > 0 || isSelected || ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Uasin Gishu', 'Garissa', 'Turkana'].includes(county.name)) && (
                <text
                  x={x}
                  y={y - radius - 4}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={reg > 0 ? '700' : '500'}
                  fill="#181D1B"
                >
                  {county.name}
                  {reg > 0 ? ` (${reg})` : ''}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', fontSize: '0.8rem', color: 'var(--ef-charcoal-600)' }}>
        <span>● Forest Green: Active mobilised counties ({stats.length})</span>
        <span>● Safari Amber: Selected county filter</span>
        <span>● Grey: Remaining of 47 Kenyan counties</span>
      </div>
    </div>
  );
}
