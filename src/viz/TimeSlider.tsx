import TimeAxis, { CELL_SIZE, MARGIN } from "./TimeAxis";

const SLIDER_SIZE = 45;

type TimeSliderProps = {
  at: Date;
  atOffset: number;
  setAtOffset: (value: number) => void;
};

const TimeSlider = ({ at, atOffset, setAtOffset }: TimeSliderProps) => {
  return (
    <>
      <input
        type="range"
        id="timeSlider"
        min={0}
        max={SLIDER_SIZE}
        style={{ marginTop: 0, marginBottom: 0, marginLeft: MARGIN.left, padding: 0, width: SLIDER_SIZE * CELL_SIZE }}
        value={atOffset}
        onChange={e => setAtOffset(Number(e.target.value))}
      />
      <svg width={SLIDER_SIZE * CELL_SIZE + MARGIN.left} height={48}>
        <TimeAxis firstMinute={at} count={SLIDER_SIZE} height={10} />
      </svg>
    </>
  );
};

export default TimeSlider;

