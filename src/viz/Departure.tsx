import DeparturePlot from "./DeparturePlot";

type DepartureData = {
  name: string;
  samples: [Date, number][];
};

function refineSamples(data: DepartureData[]): DepartureData[] {
  const maxLength = data.reduce((max, { samples }) => Math.max(max, samples.length), 0) + 1;
  return data.map(({ name, samples }) => {
    if (samples.length === 0) return { name, samples };
    const extendedSamples = [...samples];
    const lastSample = samples[samples.length - 1];
    const lastDate = lastSample[0];
    for (let i = 1; i < maxLength; i++) {
      if (i < extendedSamples.length) {
        if (extendedSamples[i][1] > extendedSamples[i - 1][1]) {
          extendedSamples[i][1] = extendedSamples[i - 1][1];
        }
      } else {
        const newDate = new Date(lastDate);
        newDate.setMinutes(newDate.getMinutes() + (i - samples.length + 1));
        extendedSamples.push([newDate, 0]);
      }
    }
    return { name, samples: extendedSamples };
  });
}

const Departure = ({ itinerary }: { itinerary: DepartureData }) => {
  // refineSamples expects an array, so we pass a singleton
  const refined = refineSamples([itinerary]);
  const { name, samples } = refined[0];

  return <DeparturePlot name={name} probs={samples} />;
};

export default Departure;

