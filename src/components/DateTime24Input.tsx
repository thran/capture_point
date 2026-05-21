'use client';

import { useMemo, useState } from 'react';

type DateTime24InputProps = {
  name: string;
  defaultValue: string;
  required?: boolean;
};

const hours = Array.from({ length: 24 }, (_, hour) => hour.toString().padStart(2, '0'));
const minutes = Array.from({ length: 60 }, (_, minute) => minute.toString().padStart(2, '0'));

function parseDateTimeLocal(value: string) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(value);

  if (match) {
    return {
      date: match[1],
      hour: match[2],
      minute: match[3],
    };
  }

  return {
    date: '',
    hour: '00',
    minute: '00',
  };
}

export default function DateTime24Input({ name, defaultValue, required = false }: DateTime24InputProps) {
  const initialValue = useMemo(() => parseDateTimeLocal(defaultValue), [defaultValue]);
  const [date, setDate] = useState(initialValue.date);
  const [hour, setHour] = useState(initialValue.hour);
  const [minute, setMinute] = useState(initialValue.minute);

  return (
    <div className="datetime-24">
      <input type="hidden" name={name} value={date ? `${date}T${hour}:${minute}` : ''} />
      <input
        aria-label="Datum"
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        required={required}
      />
      <select aria-label="Hodina ve 24h formátu" value={hour} onChange={(event) => setHour(event.target.value)} required={required}>
        {hours.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <span className="datetime-24-separator">:</span>
      <select aria-label="Minuta" value={minute} onChange={(event) => setMinute(event.target.value)} required={required}>
        {minutes.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}
