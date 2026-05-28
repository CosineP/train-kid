import { FormEvent, useState } from 'react';
import Itineraries from './Itineraries';
import TimeSelector from './TimeSelector';
import LocationInput, { Located } from './LocationInput';
import TimeSlider from '../viz/TimeSlider';
import { fromMins, mins } from '../../model/util';

type Geolocation = {
  lat: number;
  lon: number;
};

function Trip({ here }: { here: Geolocation | null }) {
  const [from, setFrom] = useState<Located | null>(null);
  const [to, setTo] = useState<Located | null>(null);
  const [arrivalTime, setArrivalTime] = useState<Date | null>(null);
  const [useArrivalTime, setUseArrivalTime] = useState(false);
  const [at, setAt] = useState<Date>(new Date());
  const [atOffset, setAtOffset] = useState(0);

 return <>
    <form style={{ marginTop: "20px", display: "contents" }}>
      <LocationInput
        located={from}
        onSelect={loc => {
          setAt(new Date());
          setAtOffset(0);
          setFrom(loc);
        }}
        placeholder="From"
        here={here}
      />
      <LocationInput
        located={to}
        onSelect={loc => {
          setAt(new Date());
          setAtOffset(0);
          setTo(loc);
        }}
        placeholder="To"
        here={here}
      />
      <div className="settings">
        <button
          type="button"
          style={{ float: 'right', marginRight: '0', fontSize: '1.5em', padding: '0', lineHeight: 1.9, borderRadius: '50%', width: '1.75em', height: '1.75em', zIndex: 100 }}
          onClick={() => { setAt(new Date()); setAtOffset(0); }}
          aria-label="Refresh results"
        >
          ⟳
        </button>
        <input id="useArrivalTime" type="checkbox" checked={useArrivalTime} onChange={(e) => setUseArrivalTime(e.target.checked)} style={{ opacity: useArrivalTime ? 1 : 0.5, margin: '0 .3em' }} />{' '}
        <label htmlFor="useArrivalTime" style={{ opacity: useArrivalTime ? 1 : 0.5 }}>
          Arrive by{' '}
          <TimeSelector
            value={arrivalTime}
            onChange={(date: Date) => { setArrivalTime(date); setUseArrivalTime(true); setAt(new Date()); setAtOffset(0); }}
          />
        </label>
        {(!useArrivalTime || !arrivalTime) && <>
          <p><label htmlFor="timeSlider">Leaving at...</label></p>
          <TimeSlider at={at} atOffset={atOffset} setAtOffset={setAtOffset} />
        </>}
      </div>
    </form>
    {from && to && <>
      <Itineraries
        from={from}
        to={to}
        baseAt={at}
        atOffset={atOffset}
        arrivalTime={useArrivalTime && arrivalTime ? arrivalTime : null}
      />
      <hr />
    </>}
  </>;
}

export default Trip;
