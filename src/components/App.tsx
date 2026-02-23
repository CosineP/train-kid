import React from 'react';
import TripPlanner from './TripPlanner';
import FlashMessage from './FlashMessage';
import { useGTFSChecker } from '../services/gtfsChecker';
import NearbyRoutes from './NearbyRoutes';

const App: React.FC = () => {
  const { updateInfo } = useGTFSChecker();
  const [showFlashMessage, setShowFlashMessage] = React.useState(false);

  // Show flash message when GTFS update is available
  React.useEffect(() => {
    if (updateInfo?.hasUpdate) {
      setShowFlashMessage(true);
    }
  }, [updateInfo]);

  const handleDismissFlashMessage = () => {
    setShowFlashMessage(false);
  };

  return <>
    <TripPlanner />
    {/* These are pathetically broken, so */}
    <NearbyRoutes />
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