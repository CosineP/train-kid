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
  const [confirmedFrom, setConfirmedFrom] = useState<Located | null>(null);
  const [confirmedTo, setConfirmedTo] = useState<Located | null>(null);
  const [confirmedArrival, setConfirmedArrival] = useState<Date | null>(null);
  const [fromPromise, setFromPromise] = useState<Promise<Located> | null>(null);
  const [toPromise, setToPromise] = useState<Promise<Located> | null>(null);

  // Previously, we limited planning to times no more than 2 hours in the future.
  // That logic is now removed, but could be re-added here if needed.

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Wait for any pending geocoding operations to complete
    const finalFrom = fromPromise ? await fromPromise : from;
    const finalTo = toPromise ? await toPromise : to;
    setConfirmedFrom(finalFrom);
    setConfirmedTo(finalTo);
    setConfirmedArrival(useArrivalTime ? arrivalTime : null);
    setAt(new Date());
  }
  return <>
    <form onSubmit={submit} style={{ marginTop: "20px", display: "contents" }}>
      <LocationInput
        located={from}
        onSelect={promise => {
          setFromPromise(promise);
          promise.then(loc => setFrom(loc));
        }}
        placeholder="From"
      />
      <LocationInput
        located={to}
        onSelect={promise => {
          setToPromise(promise);
          promise.then(loc => setTo(loc));
        }}
        placeholder="To"
      />
      <div style={{ opacity: useArrivalTime ? 1 : 0.5, fontSize: '1.2em', padding: '0.5em' }} className="set-in">
        <input id="useArrivalTime" type="checkbox" checked={useArrivalTime} onChange={(e) => setUseArrivalTime(e.target.checked)} />{' '}
        <label htmlFor="useArrivalTime">
          Arrive by{' '}
          <TimeSelector
            value={arrivalTime}
            onChange={(date: Date) => { setArrivalTime(date); setUseArrivalTime(true); }}
          />
        </label>
      </div>
      <button type="submit" className="set-in">Plan my trip.</button>
    </form>
    {confirmedFrom && confirmedTo && (confirmedArrival
      ? <Departures from={confirmedFrom} to={confirmedTo} at={at} arrivalTime={confirmedArrival} />
      : <Arrivals from={confirmedFrom} to={confirmedTo} at={at} />
    )}
  </>;
}

export default TripPlanner;