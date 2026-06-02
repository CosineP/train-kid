import React, { useState, useEffect } from 'react';
import { mbta } from '../../model/global';
import { nearbyStops, predTime, normalizeRoute, routePatternsForRoute, firstPredictionByDirection, TimePrediction } from '../../model/mbta';
import { arrivalTimes } from '../../model/arrival-model';
import { fromMins } from '../../model/util';
import { bucketTimesByMinute, MinuteBuckets } from '../viz/arrival-plots';
import QDP from '../viz/QDP';
import { RoutePattern } from 'mbta-client';
import Expandable from './Expandable';

type PredictionData = {
  routePattern: RoutePattern;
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
    const stops = await nearbyStops(mbta, lat, lon, 0.001); // ~1 mile radius

    // Fetch routes for each stop
    // TODO: i can fetch all the patterns for all the stops in one request, but then i don't know which pattern is for which stop. i'd have to `include` representative_trip, and then rifle through the representative trip to see if it matches the stop
    //mbta.fetchRoutePatterns({ stop: stops.map(s => s.id).join(",") })
    const pData = (await Promise.all(
      stops.map(async (stop) => {
        const routePatterns = await mbta.fetchRoutePatterns({ stop: stop.id });
    
        return (await Promise.all(routePatterns.data.map(async pattern => {
          if (predictionsData.find(p => p.routePattern.id === pattern.id)) {
            return null;
          }

          // Get route ID (normalized)
          const route = pattern.relationships.route.data.id;
          const prediction = await firstPredictionByDirection(mbta, stop.id, route, pattern.attributes.direction_id)
          if (!prediction) {
            // FILL
            throw new Error("no prediction, use schedule. should grab schedules in advance.")
          }
          const predDate = predTime(prediction);

          const now = new Date();

          // Generate arrival time distribution
          const samples = arrivalTimes(now, predDate, normalizeRoute(route))
            .toQuantiles(64).map(fromMins);
        
          // Create buckets
          const endTime = new Date(Math.max(...samples.map(t => t.getTime())) + 60 * 1000);
          const buckets = bucketTimesByMinute(now, endTime, samples);
          const height = buckets.buckets.length ? Math.max(...buckets.buckets, 1) : 0;

          return {
            routePattern: pattern,
            samples,
            buckets,
            height
          };
        }))).filter(p => p !== null);

      }))).flat();

    setPredictionsData(pData);
    setLoading(false);
  };

  useEffect(() => {
    if (!here) return;
    fetchNearbyRoutes(here.lat, here.lon);
  }, [here?.lat, here?.lon]);

  return (
    <Expandable name="Nearby Routes">
      {loading ? <div>Loading nearby predictions...</div> : predictionsData.map(({ routePattern, buckets, height }) => {
        const routeName = routePattern.relationships.route.data.id;
        const directionName = routePattern.attributes.name || 
          (routePattern.attributes.direction_id === 0 ? 'Outbound' : 'Inbound');
        const key = routePattern.id;
        
        return (
          <React.Fragment key={key}>
            <h2 className="glowing">
              {routeName} {directionName && `(${directionName})`}
            </h2>
            <div style={{marginLeft: "1em"}}>
              {buckets && height ? (
                <QDP
                  scale={height}
                  firstMinute={buckets.firstMinute}
                  buckets={buckets.buckets}
                  leaveBy={null}
                />
              ) : null}
            </div>
          </React.Fragment>
        );
      })}
    </Expandable>
  );
};

export default NearbyRoutes;
