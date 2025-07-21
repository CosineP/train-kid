import React, { useEffect, useState } from 'react';
import { unreachable } from '../../model/util';

interface TimeSelectorProps {
  value: Date | null;
  onChange: (date: Date) => void;
}

const hours = Array.from({ length: 12 }, (_, i) => i + 1);
const minutes = Array.from({ length: 12 }, (_, i) => i * 5);

const TimeSelector: React.FC<TimeSelectorProps> = ({ value, onChange }) => {
  const date = value;
  const [hour, setHour] = useState(date ? date.getHours() : null);
  const [minute, setMinute] = useState(date ? date.getMinutes() : null);

  const updateTime = () => {
    if (hour === null)
      return;
    if (minute === null) {
      setMinute(0);
      return;
    }
    const now = new Date();
    const today = new Date(now);
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const toTime = (base: Date) => {
      const h24 = hour + (base.getHours() > hour ? 12 : 0);
      const candidate = new Date(base);
      candidate.setHours(h24, minute, 0, 0);
      return candidate;
    };
    let candidate = toTime(today);
    if (candidate <= now) {
      candidate = toTime(tomorrow);
    }
    onChange(candidate);
  }

  useEffect(updateTime, [hour, minute]);

  return (
    <span>
      <select value={hour ?? "--"}
        onChange={(e) => setHour(parseInt(e.target.value))}
        style={{ fontSize: '.9em' }}>
        {hour ?? <option value="--">--</option>}
        {hours.map(h => <option key={h} value={h}>{h}</option>)}
      </select>
      <span style={{ fontSize: '1.2em', fontWeight: 'bold' }}> : </span>
      <select value={minute ?? "--"}
        onChange={(e) => setMinute(parseInt(e.target.value))}
        style={{ fontSize: '.9em' }}>
        {minute ?? <option value="--">--</option>}
        {minutes.map(m => <option key={m} value={m}>{m.toString().padStart(2, '0')}</option>)}
      </select>
    </span>
  );
};

export default TimeSelector; 