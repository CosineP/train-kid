/**
 * GTFS Update Checker Service
 * Monitors the MBTA GTFS feed for updates using the Last-Modified header
 */

import { useState, useEffect } from 'react';

// Always use the proxied endpoint to avoid CORS issues
// In development: Vite proxy handles this
// In production: Server must proxy /mbta-gtfs to https://cdn.mbta.com/MBTA_GTFS.zip
const GTFS_URL = '/mbta-gtfs';

const LAST_MODIFIED_FILE = '/gtfs-last-modified.txt';

export interface GTFSUpdateInfo {
  hasUpdate: boolean;
  lastModified?: string;
  error?: string;
}

/**
 * Fetches the last known Last-Modified header from the server file
 */
async function getLastKnownHeader(): Promise<string | null> {
  try {
    const response = await fetch(LAST_MODIFIED_FILE);
    if (response.ok) {
      const text = await response.text();
      return text.trim();
    }
  } catch (error) {
    console.warn('Failed to read last known GTFS header from file:', error);
  }
  return null;
}

/**
 * Checks if the GTFS feed has been updated
 * Returns information about whether an update is available
 */
export async function checkGTFSUpdate(): Promise<GTFSUpdateInfo> {
  try {
    // Get the last known Last-Modified header
    const lastKnownHeader = await getLastKnownHeader();
    
    // Make a HEAD request to check the current Last-Modified header
    // Note: Both fetch() and XMLHttpRequest are subject to CORS restrictions.
    // The MBTA CDN doesn't send CORS headers, so we must use a proxy.
    const response = await fetch(GTFS_URL, {
      method: 'HEAD',
      headers: lastKnownHeader ? {
        'If-Modified-Since': lastKnownHeader
      } : {}
    });

    if (response.status === 304) {
      // No changes - file hasn't been modified
      console.log('GTFS feed is up to date');
      return { hasUpdate: false };
    }

    if (response.status === 200) {
      const currentLastModified = response.headers.get('Last-Modified');
      
      if (currentLastModified && currentLastModified !== lastKnownHeader) {
        // Update available!
        console.log('GTFS update detected!');
        console.log('Previous Last-Modified:', lastKnownHeader);
        console.log('Current Last-Modified:', currentLastModified);
        console.log('=> SSH into server and update /public/gtfs-last-modified.txt with:', currentLastModified);
        
        return { 
          hasUpdate: true, 
          lastModified: currentLastModified 
        };
      }
      
      if (currentLastModified === lastKnownHeader) {
        console.log('GTFS headers match - no update available');
        return { hasUpdate: false };
      }
    }

    // If we get here, something unexpected happened
    console.warn('Unexpected GTFS response:', response.status);
    return { hasUpdate: false };
  } catch (error) {
    console.error('Failed to check GTFS update:', error);
    return { 
      hasUpdate: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}

/**
 * Hook to check GTFS updates on component mount
 */
export function useGTFSChecker() {
  const [updateInfo, setUpdateInfo] = useState<GTFSUpdateInfo | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    const checkUpdate = async () => {
      setIsChecking(true);
      try {
        const info = await checkGTFSUpdate();
        setUpdateInfo(info);
      } finally {
        setIsChecking(false);
      }
    };

    checkUpdate();
  }, []);

  return { updateInfo, isChecking };
}