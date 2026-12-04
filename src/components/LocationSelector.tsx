import { useId, useMemo } from 'react';
import { COUNTRIES, getCountryByIso, getDivisionsForCountry } from '../data/geography';

export interface LocationValue {
  countryIso: string;
  regionName: string;
  countyName: string;
  constituencyName: string;
  wardName: string;
  nearestTown: string;
}

interface LocationSelectorProps {
  value: LocationValue;
  onChange: (next: LocationValue) => void;
  required?: boolean;
}

export function LocationSelector({ value, onChange, required = true }: LocationSelectorProps) {
  const baseId = useId();
  const country = getCountryByIso(value.countryIso);
  const divisions = useMemo(() => getDivisionsForCountry(value.countryIso), [value.countryIso]);

  const filteredDivisions = useMemo(() => {
    if (!value.regionName) return divisions;
    const byRegion = divisions.filter((d) => d.regionName === value.regionName);
    return byRegion.length > 0 ? byRegion : divisions;
  }, [divisions, value.regionName]);

  const selectedCounty = useMemo(
    () => divisions.find((d) => d.name.toLowerCase() === value.countyName.toLowerCase()),
    [divisions, value.countyName],
  );

  const constituencies = selectedCounty?.constituencies ?? [];
  const selectedConstituency = constituencies.find(
    (c) => c.name.toLowerCase() === value.constituencyName.toLowerCase(),
  );
  const wards = selectedConstituency?.wards ?? [];
  const towns = selectedConstituency?.towns ?? [];

  const handleCountryChange = (iso: string) => {
    const nextCountry = getCountryByIso(iso);
    onChange({
      countryIso: nextCountry.isoCode,
      regionName: nextCountry.regions[0]?.name ?? '',
      countyName: '',
      constituencyName: '',
      wardName: '',
      nearestTown: '',
    });
  };

  return (
    <fieldset style={{ border: '1px solid var(--ef-border)', borderRadius: 'var(--ef-radius-md)', padding: '1rem', marginBlockEnd: '1rem' }}>
      <legend style={{ fontWeight: 700, paddingInline: '0.4rem', color: 'var(--ef-forest-900)' }}>
        Geographic Location ({country.name})
      </legend>

      <div className="ef-grid-2">
        <div className="ef-form-group">
          <label htmlFor={`${baseId}-country`}>Country *</label>
          <select
            id={`${baseId}-country`}
            className="ef-select"
            value={value.countryIso}
            onChange={(e) => handleCountryChange(e.target.value)}
            required={required}
          >
            {COUNTRIES.map((c) => (
              <option key={c.isoCode} value={c.isoCode}>
                {c.name} ({c.callingCode})
              </option>
            ))}
          </select>
        </div>

        <div className="ef-form-group">
          <label htmlFor={`${baseId}-region`}>{country.labels.region}</label>
          <input
            id={`${baseId}-region`}
            list={`${baseId}-region-list`}
            className="ef-input"
            value={value.regionName}
            onChange={(e) => onChange({ ...value, regionName: e.target.value })}
            placeholder={`Select or type ${country.labels.region.toLowerCase()}`}
          />
          <datalist id={`${baseId}-region-list`}>
            {country.regions.map((r) => (
              <option key={r.code} value={r.name} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="ef-grid-2">
        <div className="ef-form-group">
          <label htmlFor={`${baseId}-county`}>{country.labels.county} *</label>
          <input
            id={`${baseId}-county`}
            list={`${baseId}-county-list`}
            className="ef-input"
            value={value.countyName}
            onChange={(e) => {
              const name = e.target.value;
              const match = divisions.find((d) => d.name.toLowerCase() === name.toLowerCase());
              onChange({
                ...value,
                countyName: name,
                regionName: match?.regionName ?? value.regionName,
                constituencyName: match ? '' : value.constituencyName,
                wardName: match ? '' : value.wardName,
              });
            }}
            placeholder={
              value.countryIso === 'KE'
                ? 'Search 47 Kenyan counties (e.g. Nairobi, Mombasa, Kisumu)'
                : `Search or enter ${country.labels.county.toLowerCase()}`
            }
            required={required}
          />
          <datalist id={`${baseId}-county-list`}>
            {filteredDivisions.map((d) => (
              <option key={d.code} value={d.name}>
                {d.code} — {d.name} ({d.regionName})
              </option>
            ))}
          </datalist>
        </div>

        <div className="ef-form-group">
          <label htmlFor={`${baseId}-constituency`}>{country.labels.constituency} *</label>
          <input
            id={`${baseId}-constituency`}
            list={`${baseId}-constituency-list`}
            className="ef-input"
            value={value.constituencyName}
            onChange={(e) => onChange({ ...value, constituencyName: e.target.value, wardName: '' })}
            placeholder={`Search or enter ${country.labels.constituency.toLowerCase()}`}
            required={required}
          />
          <datalist id={`${baseId}-constituency-list`}>
            {constituencies.map((c) => (
              <option key={c.code} value={c.name} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="ef-grid-2">
        <div className="ef-form-group">
          <label htmlFor={`${baseId}-ward`}>{country.labels.ward} *</label>
          <input
            id={`${baseId}-ward`}
            list={`${baseId}-ward-list`}
            className="ef-input"
            value={value.wardName}
            onChange={(e) => onChange({ ...value, wardName: e.target.value })}
            placeholder={`Search or enter ${country.labels.ward.toLowerCase()}`}
            required={required}
          />
          <datalist id={`${baseId}-ward-list`}>
            {wards.map((w) => (
              <option key={w} value={w} />
            ))}
          </datalist>
        </div>

        <div className="ef-form-group">
          <label htmlFor={`${baseId}-town`}>{country.labels.town} *</label>
          <input
            id={`${baseId}-town`}
            list={`${baseId}-town-list`}
            className="ef-input"
            value={value.nearestTown}
            onChange={(e) => onChange({ ...value, nearestTown: e.target.value })}
            placeholder="Select suggestion or type any nearest town"
            required={required}
          />
          <datalist id={`${baseId}-town-list`}>
            {towns.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <p className="ef-hint">Supports cascading suggestions and manual town entry.</p>
        </div>
      </div>
    </fieldset>
  );
}
