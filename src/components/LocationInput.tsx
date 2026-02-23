import React, { useState, useEffect, useRef } from 'react';
import { geocode } from '../planning/planning';

export type Located = {
  name: string;
  lat: number;
  lon: number;
};

type Geolocation = {
  lat: number;
  lon: number;
};

interface LocationInputProps {
  located: Located | null;
  onSelect: (promise: Promise<Located>) => void;
  placeholder?: string;
  geolocation?: Geolocation | null;
}

const STORAGE_KEY = 'locations-v1';
export const CURRENT_LOCATION = '📍 Current location';

function getSavedLocations(): Located[] {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
}

function saveLocation(loc: Located) {
  const existing = getSavedLocations();
  // Move this location to the front, removing any previous entry with same name
  const deduped = [loc, ...existing.filter(l => l.name !== loc.name)];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(deduped));
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  left: 0,
  right: 0,
  top: 0,
  zIndex: 1000,
  background: 'rgba(0, 0, 0, 0.8)',
  height: "100%",
  padding: '20px',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.5em',
};

const LocationInput: React.FC<LocationInputProps> = ({ located, onSelect, placeholder, geolocation }) => {
  const [input, setInput] = useState(located && located.name !== CURRENT_LOCATION ? located.name : '');
  const [showDropdown, setShowDropdown] = useState(false);
  const [saved, setSaved] = useState<Located[]>([]);
  const [ignoreInputFilter, setIgnoreInputFilter] = useState(false);
  const overlayInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSaved(getSavedLocations());
  }, [showDropdown]);

  // If parent changes located, update input
  useEffect(() => {
    if (located) setInput(located.name);
  }, [located]);

  useEffect(() => {
    if (showDropdown) {
      setIgnoreInputFilter(true);
      // Delay select to ensure element is mounted
      requestAnimationFrame(() => {
        overlayInputRef.current?.focus();
        overlayInputRef.current?.select();
      });
    } else {
      setIgnoreInputFilter(false);
    }
  }, [showDropdown]);

  // Check if two locations are close (within 0.001 lat/lon)
  const isLocationClose = (loc1: { lat: number; lon: number }, loc2: { lat: number; lon: number }): boolean => {
    return Math.abs(loc1.lat - loc2.lat) < 0.001 && Math.abs(loc1.lon - loc2.lon) < 0.001;
  };

  // Filtered suggestions
  const shouldFilter = !ignoreInputFilter && input.trim() && input !== CURRENT_LOCATION;
  const filtered = shouldFilter
    ? saved.filter(l => l.name.toLowerCase().includes(input.trim().toLowerCase()))
    : saved;

  // Find matching location if geolocation is available
  const matchingLocation = geolocation
    ? filtered.find(loc => isLocationClose(loc, geolocation))
    : null;

  // Sort filtered list to put matching location first
  const sortedFiltered = matchingLocation
    ? [matchingLocation, ...filtered.filter(loc => loc.name !== matchingLocation.name)]
    : filtered;

  // Show 'Current location' only if input is empty, unless we are ignoring input, and no matching location
  const showCurrent = (ignoreInputFilter || !input.trim()) && !matchingLocation;

  const handleSelectCurrent = () => {
    setShowDropdown(false);
    setInput(CURRENT_LOCATION);
    if (geolocation) {
      const currentLoc = {
        name: CURRENT_LOCATION,
        lat: geolocation.lat,
        lon: geolocation.lon,
      };
      onSelect(Promise.resolve(currentLoc));
    } else {
      // Fallback to geolocation API if prop not available
      const promise = new Promise<Located>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          pos => {
            const currentLoc = {
              name: CURRENT_LOCATION,
              lat: pos.coords.latitude,
              lon: pos.coords.longitude,
            };
            resolve(currentLoc);
          },
          err => {
            reject(new Error(`${err}`));
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      });
      onSelect(promise);
    }
  };

  const handleBlur = (e: React.MouseEvent) => {
    // Click on the "background" element, not one of the buttons
    if (e.target === e.currentTarget) {
      setShowDropdown(false);
      if (input && input !== located?.name) {
        const promise = (async () => {
          const located = await geocode(input);
          saveLocation(located);
          return located;
        })();
        onSelect(promise);
      }
    }
  }

  return (
    <>
      <input
          type="text"
          placeholder={placeholder}
          value={located?.name === CURRENT_LOCATION ? CURRENT_LOCATION : input}
          onFocus={() => setShowDropdown(true)}
          autoComplete="off"
          className="full set-in"
          readOnly
        />
        {showDropdown && (
          <div style={overlayStyle} onClick={handleBlur}>
            <input
              type="text"
              placeholder={placeholder}
              value={input === CURRENT_LOCATION ? "" : input}
              ref={overlayInputRef}
              onChange={e => {
                setInput(e.target.value);
                setIgnoreInputFilter(false);
              }}
              autoComplete="off"
              autoFocus
            />
            {showCurrent && (
              <button 
                onClick={handleSelectCurrent}
              >
                {located?.name === CURRENT_LOCATION && ignoreInputFilter ? '📍 Refresh location' : CURRENT_LOCATION}
              </button>
            )}
            {sortedFiltered.map(loc => (
              <button 
                key={loc.name} 
                onClick={() => { 
                  saveLocation(loc);
                  onSelect(Promise.resolve(loc)); 
                  setShowDropdown(false); 
                }}
              >
                {loc === matchingLocation ? `📍 ${loc.name}` : loc.name}
              </button>
            ))}
          </div>
        )}
    </>
  );
};

export default LocationInput;