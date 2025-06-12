import { memo, useRef, useState } from 'react';
import Arrivals from '../viz/Arrivals';
import Departures from '../viz/Departures';
import Parallax from './Parallax';
import { Exp } from '../../model/prob/syntax';

export type Trip = { exp: Exp, name: string };

function Trips({ from, to, at }: { from: string, to: string, at: Date }) {
  const [departures, setDepartures] = useState<boolean>(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  return <>
    <button onClick={() => setDepartures(!departures)}>
      {departures ? "Show when I'll arrive" : "Show when to leave"}
    </button>
    <div id="plots" ref={scrollRef}>
      <Parallax scrollRef={scrollRef}>
        {departures ?
          <Departures from={from} to={to} at={at} /> :
          <Arrivals from={from} to={to} at={at} />
        }
      </Parallax>
    </div>
  </>;

};

export default memo(Trips);

