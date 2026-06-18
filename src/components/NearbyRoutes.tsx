import React, { useState, useEffect } from 'react';
import { mbta } from '../../model/global';
import {
  nearbyStops,
  predTime,
  normalizeRoute,
  predictionsForStopWithTrips,
  labelForPrediction,
  headsignGroupKey,
  type TimePrediction,
} from '../../model/mbta';
import { arrivalTimes } from '../../model/arrival-model';
import { fromMins } from '../../model/util';
import { bucketTimesByMinute, MinuteBuckets } from '../viz/arrival-plots';
import QdpPlot from '../viz/QdpPlot';
import Expandable from './Expandable';

type PredictionData = {
  predictionId: string;
  routeId: string;
  label: string;
  predTimeMs: number;
  samples: Date[];
  buckets: MinuteBuckets;
  height: number;
};

type Geolocation = {
  lat: number;
  lon: number;
};

const NearbyRoutes: React.FC<{ here: Geolocation | null }> = ({ here }) => {
  const [predictionsData, setPredictionsData] = useState<PredictionData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNearbyRoutes = async (lat: number, lon: number) => {
    setLoading(true);
    const stops = (await nearbyStops(mbta, lat, lon, 0.004)).slice(0, 8);
    const seenPredIds = new Set<string>();
    const now = new Date();
    const nearestByHeadsign = new Map<string, {
      prediction: TimePrediction;
      routeId: string;
      label: string;
      predTimeMs: number;
    }>();

    for (const stop of stops) {
      const { preds, tripsById } = await predictionsForStopWithTrips(mbta, stop.id);

      for (const prediction of preds) {
        if (seenPredIds.has(prediction.id)) continue;
        const predDate = predTime(prediction);
        const predTimeMs = predDate.getTime();
        if (predTimeMs <= now.getTime()) continue;
        seenPredIds.add(prediction.id);

        const routeId = prediction.relationships.route.data.id;
        const label = labelForPrediction(prediction, tripsById);
        const key = headsignGroupKey(routeId, label);
        const existing = nearestByHeadsign.get(key);
        if (!existing || predTimeMs < existing.predTimeMs) {
          nearestByHeadsign.set(key, { prediction, routeId, label, predTimeMs });
        }
      }
    }

    const items: PredictionData[] = [];
    for (const { prediction, routeId, label, predTimeMs } of nearestByHeadsign.values()) {
      const predDate = predTime(prediction);
      const samples = arrivalTimes(now, predDate, normalizeRoute(routeId))
        .toQuantiles(64).map(fromMins);

      const endTime = new Date(Math.max(...samples.map(t => t.getTime())) + 60 * 1000);
      const buckets = bucketTimesByMinute(now, endTime, samples);
      const height = buckets.buckets.length ? Math.max(...buckets.buckets, 1) : 0;

      items.push({
        predictionId: prediction.id,
        routeId,
        label,
        predTimeMs,
        samples,
        buckets,
        height,
      });
    }

    items.sort((a, b) =>
      a.routeId.localeCompare(b.routeId) || a.predTimeMs - b.predTimeMs,
    );
    setPredictionsData(items);
    setLoading(false);
  };

  useEffect(() => {
    if (!here) {
      setLoading(true);
      return;
    }
    fetchNearbyRoutes(here.lat, here.lon).catch(err => {
      console.error('Nearby routes failed', err);
      setPredictionsData([]);
      setLoading(false);
    });
  }, [here?.lat, here?.lon]);

  return (
    <Expandable name="Nearby Routes">
      {loading ? <div>Loading nearby predictions...</div>
        : !here ? <div>Location needed for nearby routes.</div>
        : predictionsData.length === 0 ? <div>No nearby routes found.</div>
        : predictionsData.map(({ predictionId, routeId, label, buckets, height }) => (
          <React.Fragment key={predictionId}>
            <h2 className="glowing">
              {routeId} {label && `(${label})`}
            </h2>
            <div style={{marginLeft: "1em"}}>
              {buckets && height ? (
                <QdpPlot
                  scale={height}
                  firstMinute={buckets.firstMinute}
                  buckets={buckets.buckets}
                  leaveBy={null}
                />
              ) : null}
            </div>
          </React.Fragment>
        ))}
    </Expandable>
  );
};

export default NearbyRoutes;
