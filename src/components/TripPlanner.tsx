import { FormEvent, useState } from 'react';
import Trips from './Trips';

function TripPlanner() {
  const [from, setFrom] = useState<string>("");
  const [to, setTo] = useState<string>("");
  const [confirmedFrom, setConfirmedFrom] = useState<string>("");
  const [confirmedTo, setConfirmedTo] = useState<string>("");
  const [at, setAt] = useState<Date>(new Date());
  const submit = (e: FormEvent) => {
    setConfirmedFrom(from);
    setConfirmedTo(to);
    setAt(new Date());
    e.preventDefault();
  }
  return <>
    <form onSubmit={submit}>
      <input type="text" placeholder="From" value={from} onChange={(e) => setFrom(e.target.value)} name="location" autoComplete="location search" />
      <input type="text" placeholder="To" value={to} onChange={(e) => setTo(e.target.value)} name="location" autoComplete="location search" />
      <button type="submit">Get me there fast</button>
    </form>
    <Trips from={confirmedFrom} to={confirmedTo} at={at} />
  </>;
}

export default TripPlanner;