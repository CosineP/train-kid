import React from 'react';
import { getCurrentPosition } from '../geolocation';
import Trip from './Trip';
import FlashMessage from './FlashMessage';
import { useGTFSChecker } from '../services/gtfsChecker';
import NearbyRoutes from './NearbyRoutes';
import Feedback from './Feedback';
import Debug from './Debug';

type Geolocation = {
  lat: number;
  lon: number;
};

const App: React.FC = () => {
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('debug')) {
    return <Debug />;
  }

  const { updateInfo } = useGTFSChecker();
  const [showFlashMessage, setShowFlashMessage] = React.useState(false);
  const [here, setHere] = React.useState<Geolocation | null>(null);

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
    getCurrentPosition(
      pos => {
        const newLoc = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        };
        setHere(newLoc);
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
      getCurrentPosition(
        pos => {
          const newLoc = {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
          };
          // Only update if the change is significant
          setHere(prev => {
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
    <Trip here={here} />
    <hr style={{ position: 'sticky', left: 0 }} />
    <NearbyRoutes here={here} />
    <hr style={{ position: 'sticky', left: 0 }} />
    <Feedback />
    {showFlashMessage && (
      <FlashMessage
        message="Hey, Luna, if you're seeing this, GTFS is out of date."
        type="warning"
        onDismiss={handleDismissFlashMessage}
      />
    )}
    <hr style={{ position: 'sticky', left: 0 }} />
    <p className="set-in">Version {import.meta.env.VITE_APP_VERSION}</p>
  </>;
};

export default App;