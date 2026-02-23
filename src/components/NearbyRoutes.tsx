import React, { useState, useEffect } from 'react';
import { mbta } from '../../model/global';
import { nearbyStops, firstPrediction, predTime, normalizeRoute, routePatternsForRoute, firstPredictionByDirection, TimePrediction } from '../../model/mbta';
import { arrivalTimes } from '../../model/arrival-model';
import { bucketTimesByMinute, MinuteBuckets } from '../viz/arrival-plots';
import QDP from '../viz/QDP';
import { Stop, Route, RoutePattern } from 'mbta-client';

type StopWithDistance = {
  stop: Stop;
  distance: number;
};

type RouteDirectionWithStops = {
  route: Route;
  routePattern: RoutePattern;
  stops: StopWithDistance[];
  samples?: Date[];
  buckets?: MinuteBuckets;
  height?: number;
};

const NearbyRoutes: React.FC = () => {
  const [routeDirections, setRouteDirections] = useState<RouteDirectionWithStops[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      console.log('Nearby stops found:', stops.length);
      
      // Calculate distances and fetch routes for each stop
      const stopsWithDistance: StopWithDistance[] = stops.map(stop => ({
        stop,
        distance: calculateDistance(lat, lon, stop.attributes.latitude, stop.attributes.longitude)
      }));

      // Sort by distance and take 5 nearest
      const nearestStops = stopsWithDistance
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 5);
      console.log('Nearest stops:', nearestStops.length, nearestStops.map(s => s.stop.attributes.name));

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
      type TempRouteWithStops = {
        route: Route;
        stops: StopWithDistance[];
      };
      const routeMap = new Map<string, TempRouteWithStops>();
      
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
          if (!routeData.stops.some((s: StopWithDistance) => s.stop.id === stop.id)) {
            routeData.stops.push({ stop, distance });
          }
        }
      }

      // Sort stops within each route by distance
      const routesArray = Array.from(routeMap.values()).map(routeData => ({
        ...routeData,
        stops: routeData.stops.sort((a: StopWithDistance, b: StopWithDistance) => a.distance - b.distance)
      }));

      // Sort routes by the distance of their closest stop
      routesArray.sort((a: TempRouteWithStops, b: TempRouteWithStops) => {
        const minDistA = Math.min(...a.stops.map((s: StopWithDistance) => s.distance));
        const minDistB = Math.min(...b.stops.map((s: StopWithDistance) => s.distance));
        return minDistA - minDistB;
      });
      
      console.log('Routes found:', routesArray.length, routesArray.map(r => `${r.route.attributes.short_name || r.route.attributes.long_name} (${r.route.id})`));

      // Fetch route patterns for each route and group by direction
      const now = new Date();
      const routeDirectionsList: RouteDirectionWithStops[] = [];
      
      console.log('Routes array:', routesArray.length, routesArray.map(r => r.route.id));
      
      for (const routeData of routesArray) {
        try {
          // Fetch route patterns for this route
          const patterns = await routePatternsForRoute(mbta, routeData.route.id);
          console.log(`Route ${routeData.route.id} patterns:`, patterns.length);
          
          if (patterns.length === 0) {
            console.warn(`No route patterns found for route ${routeData.route.id}`);
            // Still add the route without direction info
            routeDirectionsList.push({
              route: routeData.route,
              routePattern: { id: '', attributes: { name: '', direction_id: 0 }, relationships: { route: { data: { id: routeData.route.id } } } },
              stops: routeData.stops,
            });
            continue;
          }
          
          // Group by direction_id
          const patternsByDirection = new Map<number, RoutePattern[]>();
          for (const pattern of patterns) {
            const dirId = pattern.attributes.direction_id;
            if (!patternsByDirection.has(dirId)) {
              patternsByDirection.set(dirId, []);
            }
            patternsByDirection.get(dirId)!.push(pattern);
          }
          
          console.log(`Route ${routeData.route.id} directions:`, Array.from(patternsByDirection.keys()));

          // For each direction, create a RouteDirectionWithStops entry
          for (const [directionId, dirPatterns] of patternsByDirection) {
            // Use the first pattern for this direction (they should be similar)
            const pattern = dirPatterns[0];
            
            // Try stops in order of distance to find one with predictions for this direction
            let prediction: TimePrediction | null = null;
            for (const { stop } of routeData.stops) {
              prediction = await firstPredictionByDirection(mbta, stop.id, routeData.route.id, directionId);
              if (prediction) {
                break; // Found a prediction for this direction
              }
            }
            
            if (!prediction) {
              // No predictions found for this direction - still add the entry but without QDP
              console.log(`No predictions found for route ${routeData.route.id} direction ${directionId}`);
              routeDirectionsList.push({
                route: routeData.route,
                routePattern: pattern,
                stops: routeData.stops,
              });
              continue;
            }

            // Get route ID (normalized)
            const routeId = normalizeRoute(routeData.route.id);
            const predDate = predTime(prediction);
            
            // Check if prediction is in the past
            const predMinutesFromNow = (predDate.getTime() - now.getTime()) / 60000;
            if (predMinutesFromNow < 0) {
              console.warn(`Prediction is ${Math.abs(predMinutesFromNow).toFixed(1)} minutes in the past for route ${routeId} direction ${directionId}`);
            }

            // Generate arrival time distribution
            try {
              const samples = arrivalTimes(now, predDate, routeId);
              
              // Filter out samples that are in the past (historical deltas can push them back)
              const futureSamples = samples.filter(s => s.getTime() >= now.getTime());
              const pastSamplesCount = samples.length - futureSamples.length;
              
              if (pastSamplesCount > 0) {
                console.log(`Filtered out ${pastSamplesCount} past samples (pred was ${predMinutesFromNow.toFixed(1)} min from now)`);
              }
              
              // Use future samples only, or fall back to all samples if none are in the future
              const samplesToUse = futureSamples.length > 0 ? futureSamples : samples;
              
              // Create buckets
              const endTime = new Date(Math.max(...samplesToUse.map(t => t.getTime())) + 60 * 1000);
              const buckets = bucketTimesByMinute(now, endTime, samplesToUse);
              const height = buckets.buckets.length ? Math.max(...buckets.buckets, 1) : 0;

              routeDirectionsList.push({
                route: routeData.route,
                routePattern: pattern,
                stops: routeData.stops,
                samples,
                buckets,
                height
              });
            } catch (err) {
              console.warn(`Failed to generate distribution for route ${routeId} direction ${directionId}:`, err);
              routeDirectionsList.push({
                route: routeData.route,
                routePattern: pattern,
                stops: routeData.stops,
              });
            }
          }
        } catch (err) {
          console.warn(`Failed to fetch route patterns for route ${routeData.route.id}:`, err);
          // Fallback: add route without direction info
          routeDirectionsList.push({
            route: routeData.route,
            routePattern: { id: '', attributes: { name: '', direction_id: 0 }, relationships: { route: { data: { id: routeData.route.id } } } },
            stops: routeData.stops,
          });
        }
      }

      // Sort by route, then by direction
      routeDirectionsList.sort((a, b) => {
        const routeCompare = a.route.id.localeCompare(b.route.id);
        if (routeCompare !== 0) return routeCompare;
        return a.routePattern.attributes.direction_id - b.routePattern.attributes.direction_id;
      });
      console.log(routeDirectionsList);

      setRouteDirections(routeDirectionsList);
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
    <>
      <h2>Nearby Routes</h2>
      {routeDirections.map(({ route, routePattern, buckets, height }) => {
        const routeName = route.attributes.short_name || route.attributes.long_name;
        const directionName = routePattern.attributes.name || 
          (routePattern.attributes.direction_id === 0 ? 'Outbound' : 'Inbound');
        const key = `${route.id}-${routePattern.attributes.direction_id}`;
        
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
    </>
  );
};

export default NearbyRoutes;
