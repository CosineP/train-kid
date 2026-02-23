import React from 'react';
import TripPlanner from './TripPlanner';
import FlashMessage from './FlashMessage';
import { useGTFSChecker } from '../services/gtfsChecker';
import NearbyRoutes from './NearbyRoutes';

type Geolocation = {
  lat: number;
  lon: number;
};

const App: React.FC = () => {
  const { updateInfo } = useGTFSChecker();
  const [showFlashMessage, setShowFlashMessage] = React.useState(false);
  const [geolocation, setGeolocation] = React.useState<Geolocation | null>(null);
  const [hasAcquiredOnMount, setHasAcquiredOnMount] = React.useState(false);

  // Show flash message when GTFS update is available
  React.useEffect(() => {
    if (updateInfo?.hasUpdate) {
      setShowFlashMessage(true);
    }
  }, [updateInfo]);

  // Check if location change is significant (>= 0.0005 lat/lon)
  const isLocationSignificant = React.useCallback((loc1: Geolocation | null, loc2: Geolocation): boolean => {
    if (!loc1) return true;
    return Math.abs(loc1.lat - loc2.lat) >= 0.0005 || Math.abs(loc1.lon - loc2.lon) >= 0.0005;
  }, []);

  // Get geolocation on mount
  React.useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      pos => {
        const newLoc = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        };
        setGeolocation(newLoc);
        setHasAcquiredOnMount(true);
      },
      () => {
        // Geolocation failed - don't update state
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []); // Only run on mount

  // Get geolocation every minute
  React.useEffect(() => {
    const interval = setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        pos => {
          const newLoc = {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
          };
          // Only update if the change is significant
          setGeolocation(prev => {
            if (prev && !isLocationSignificant(prev, newLoc)) {
              return prev; // No significant change
            }
            return newLoc;
          });
        },
        () => {
          // Geolocation failed - don't update state
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }, 60000); // 60 seconds

    return () => clearInterval(interval);
  }, [isLocationSignificant]);

  const handleDismissFlashMessage = () => {
    setShowFlashMessage(false);
  };

  return <>
    <TripPlanner geolocation={geolocation} />
    {/* These are pathetically broken, so */}
    {hasAcquiredOnMount && geolocation && <NearbyRoutes geolocation={geolocation} />}
    {showFlashMessage && (
      <FlashMessage
        message="Hey, Luna, if you're seeing this, GTFS is out of date."
        type="warning"
        onDismiss={handleDismissFlashMessage}
      />
    )}
  </>;
};

export default App;