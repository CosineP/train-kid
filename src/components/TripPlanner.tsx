import { FormEvent, useState } from 'react';
import Arrivals from '../viz/Arrivals';
import Departures from '../viz/Departures';
import TimeSelector from './TimeSelector';
import LocationInput, { Located } from './LocationInput';

function TripPlanner() {
  const [from, setFrom] = useState<Located | null>(null);
  const [to, setTo] = useState<Located | null>(null);
  const [arrivalTime, setArrivalTime] = useState<Date | null>(null);
  const [useArrivalTime, setUseArrivalTime] = useState(false);
  const [at, setAt] = useState<Date>(new Date());

  // Previously, we limited planning to times no more than 2 hours in the future.
  // That logic is now removed, but could be re-added here if needed.
  return <>
    <form style={{ marginTop: "20px", display: "contents" }}>
      <LocationInput
        located={from}
        onSelect={promise => {
          setAt(new Date());
          promise.then(setFrom);
        }}
        placeholder="From"
      />
      <LocationInput
        located={to}
        onSelect={promise => {
          setAt(new Date());
          promise.then(setTo);
        }}
        placeholder="To"
      />
      <div style={{ opacity: useArrivalTime ? 1 : 0.5, fontSize: '1.2em', padding: '0.5em' }} className="set-in">
        <input id="useArrivalTime" type="checkbox" checked={useArrivalTime} onChange={(e) => setUseArrivalTime(e.target.checked)} />{' '}
        <label htmlFor="useArrivalTime">
          Arrive by{' '}
          <TimeSelector
            value={arrivalTime}
            onChange={(date: Date) => { setArrivalTime(date); setUseArrivalTime(true); setAt(new Date) }}
          />
        </label>
      </div>
    </form>
    {from && to && (useArrivalTime && arrivalTime
      ? <Departures from={from} to={to} at={at} arrivalTime={arrivalTime} />
      : <Arrivals from={from} to={to} at={at} />
    )}
  </>;
}

export default TripPlanner;