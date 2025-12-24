import React, { useState, useEffect } from 'react';
import { mbta } from '../../model/global';
import { nearbyStops, firstPrediction, predTime, normalizeRoute } from '../../model/mbta';
import { arrivalTimes } from '../../model/arrival-model';
import { bucketTimesByMinute } from '../viz/arrival-plots';
import QDP from '../viz/QDP';
import { Stop, Route } from 'mbta-client';

type StopWithDistance = {
  stop: Stop;
  distance: number;
};

type RouteWithStops = {
  route: Route;
  stops: StopWithDistance[];
  samples?: Date[];
  buckets?: [string, number][];
  height?: number;
};

const NearbyRoutes: React.FC = () => {
  const [routes, setRoutes] = useState<RouteWithStops[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startAt, setStartAt] = useState<Date | null>(null);

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    // Simple Euclidean distance in degrees (approximate)
    const dx = lat2 - lat1;
    const dy = lon2 - lon1;
    return Math.sqrt(dx * dx + dy * dy);
  };

  const fetchNearbyRoutes = async (lat: number, lon: number) => {
    setLoading(true);
    setError(null);
    try {
      const stops = await nearbyStops(mbta, lat, lon, 0.02); // ~1 mile radius
      
      // Calculate distances and fetch routes for each stop
      const stopsWithDistance: StopWithDistance[] = stops.map(stop => ({
        stop,
        distance: calculateDistance(lat, lon, stop.attributes.latitude, stop.attributes.longitude)
      }));

      // Sort by distance and take 5 nearest
      const nearestStops = stopsWithDistance
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 5);

      // Fetch routes for each stop
      const stopsWithRoutes = await Promise.all(
        nearestStops.map(async ({ stop, distance }) => {
          const routesResponse = await mbta.fetchRoutes({ stop: stop.id });
          return {
            stop,
            distance,
            routes: routesResponse.data
          };
        })
      );

      // Group stops by route
      const routeMap = new Map<string, RouteWithStops>();
      
      for (const { stop, distance, routes: stopRoutes } of stopsWithRoutes) {
        for (const route of stopRoutes) {
          if (!routeMap.has(route.id)) {
            routeMap.set(route.id, {
              route,
              stops: []
            });
          }
          const routeData = routeMap.get(route.id)!;
          // Only add if not already in the list (avoid duplicates)
          if (!routeData.stops.some(s => s.stop.id === stop.id)) {
            routeData.stops.push({ stop, distance });
          }
        }
      }

      // Sort stops within each route by distance
      const routesArray = Array.from(routeMap.values()).map(routeData => ({
        ...routeData,
        stops: routeData.stops.sort((a, b) => a.distance - b.distance)
      }));

      // Sort routes by the distance of their closest stop
      routesArray.sort((a, b) => {
        const minDistA = Math.min(...a.stops.map(s => s.distance));
        const minDistB = Math.min(...b.stops.map(s => s.distance));
        return minDistA - minDistB;
      });

      // Fetch predictions and generate distributions for each route
      const now = new Date();
      setStartAt(now);
      const routesWithPredictions = await Promise.all(
        routesArray.map(async (routeData) => {
          // Get the closest stop for this route
          const closestStop = routeData.stops[0].stop;
          
          // Fetch first prediction
          const prediction = await firstPrediction(mbta, closestStop.id);
          if (!prediction) {
            return routeData;
          }

          // Get route ID (normalized)
          const routeId = normalizeRoute(routeData.route.id);
          const predDate = predTime(prediction);

          // Generate arrival time distribution
          try {
            const samples = arrivalTimes(now, predDate, routeId);
            
            // Create buckets
            const endTime = new Date(Math.max(...samples.map(t => t.getTime())) + 60 * 1000);
            const buckets = bucketTimesByMinute(now, endTime, samples);
            const height = Math.max(...buckets.map(([_, count]) => count), 1);

            return {
              ...routeData,
              samples,
              buckets,
              height
            };
          } catch (err) {
            console.warn(`Failed to generate distribution for route ${routeId}:`, err);
            return routeData;
          }
        })
      );

      setRoutes(routesWithPredictions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch nearby routes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      pos => {
        fetchNearbyRoutes(pos.coords.latitude, pos.coords.longitude);
      },
      err => {
        setError(`Geolocation error: ${err.message}`);
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  if (loading) {
    return <div>Loading nearby routes...</div>;
  }

  if (error) {
    return <div>Error: {error}</div>;
  }

  return (
    <div>
      {routes.map(({ route, stops, buckets, height }) => (
        <div key={route.id} style={{ marginBottom: '2em' }}>
          <div>
            <strong>{route.attributes.short_name || route.attributes.long_name}</strong>
            {' ('}
            {stops.map(({ stop }, idx) => (
              <span key={stop.id}>
                {stop.attributes.name}
                {idx < stops.length - 1 ? ', ' : ''}
              </span>
            ))}
            {')'}
          </div>
          {buckets && height && startAt && (
            <QDP
              scale={height}
              buckets={buckets}
              leaveBy={null}
              startAt={startAt}
            />
          )}
        </div>
      ))}
    </div>
  );
};

export default NearbyRoutes;

