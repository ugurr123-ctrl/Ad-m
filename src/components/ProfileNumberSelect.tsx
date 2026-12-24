import React from 'react';
import { ChevronDown } from 'lucide-react';

export function ProfileNumberSelect({ label, value, min, max, unit = '', emptyLabel, onChange, format = String }: {
  label: string; value: number; min: number; max: number; unit?: string; emptyLabel: string;
  onChange: (value: number) => void; format?: (value: number) => string;
}) {
  const values = Array.from({length: max-min+1}, (_, i) => min+i);
  // Include an existing, valid fractional value so an update doesn't silently round it.
  if (value >= min && value <= max && !values.includes(value)) values.push(value);
  values.sort((a,b) => a-b);
  const selected = values.includes(value) ? value : 0;
  return <label className="ob-number-field">
    <span>{label}</span>
    <div className="ob-number-control">
      <select aria-label={label} value={selected} onChange={e => onChange(Number(e.target.value))}>
        <option value={0}>{emptyLabel}</option>
        {values.map(n => <option key={n} value={n}>{format(n)}{unit ? ' '+unit : ''}</option>)}
      </select>
      <ChevronDown aria-hidden="true" size={17}/>
    </div>
  </label>;
}
