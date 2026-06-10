import React, { useState, useEffect, useRef } from 'react';
import { getCurrentPosition } from '../geolocation';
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
  onSelect: (located: Located) => void;
  placeholder?: string;
  here?: Geolocation | null;
}

const STORAGE_KEY = 'locations-v1';
export const CURRENT_LOCATION = '📍 Current location';

function stripParens(name: string): string {
  const m = name.match(/^\((.*)\)$/);
  return m ? m[1] : name;
}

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

const LocationInput: React.FC<LocationInputProps> = ({ located, onSelect, placeholder, here }) => {
  const [input, setInput] = useState(located && located.name !== CURRENT_LOCATION ? located.name : '');
  const [showDropdown, setShowDropdown] = useState(false);
  const [saved, setSaved] = useState<Located[]>([]);
  const [ignoreInputFilter, setIgnoreInputFilter] = useState(false);
  const [geocodeError, setGeocodeError] = useState(false);
  const overlayInputRef = useRef<HTMLInputElement>(null);
  const geocodeGeneration = useRef(0);
  const hereWhenOpenedRef = useRef<Geolocation | null>(null);

  useEffect(() => {
    setSaved(getSavedLocations());
  }, [showDropdown]);

  // If parent changes located, update input
  useEffect(() => {
    if (located) setInput(stripParens(located.name));
  }, [located]);

  useEffect(() => {
    if (showDropdown) {
      hereWhenOpenedRef.current = here ?? null;
      geocodeGeneration.current += 1;
      setGeocodeError(false);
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

  // Find matching location if here is available
  const matchingLocation = here
    ? filtered.find(loc => isLocationClose(loc, here))
    : null;

  const hadHereOnOpen = hereWhenOpenedRef.current != null;

  type ListItem = { loc: Located; displayName: string; isPinnedMatch: boolean };
  let listItems: ListItem[];
  if (matchingLocation) {
    const cleanName = stripParens(matchingLocation.name);
    const others = filtered.filter(loc => loc !== matchingLocation);
    if (hadHereOnOpen) {
      listItems = [
        { loc: matchingLocation, displayName: cleanName, isPinnedMatch: true },
        ...others.map(loc => ({ loc, displayName: stripParens(loc.name), isPinnedMatch: false })),
      ];
    } else {
      listItems = [
        { loc: matchingLocation, displayName: cleanName, isPinnedMatch: true },
        ...filtered.map(loc => ({
          loc,
          displayName: loc === matchingLocation ? `(${cleanName})` : stripParens(loc.name),
          isPinnedMatch: false,
        })),
      ];
    }
  } else {
    listItems = filtered.map(loc => ({
      loc,
      displayName: stripParens(loc.name),
      isPinnedMatch: false,
    }));
  }

  // Show 'Current location' only if input is empty, unless we are ignoring input, and no matching location
  const showCurrent = (ignoreInputFilter || !input.trim()) && !matchingLocation;

  const selectLocated = (loc: Located) => {
    setGeocodeError(false);
    onSelect(loc);
  };

  const handleSelectCurrent = () => {
    setShowDropdown(false);
    setInput(CURRENT_LOCATION);
    if (here) {
      selectLocated({
        name: CURRENT_LOCATION,
        lat: here.lat,
        lon: here.lon,
      });
      return;
    }
    const gen = geocodeGeneration.current;
    getCurrentPosition(
      pos => {
        if (gen !== geocodeGeneration.current) return;
        selectLocated({
          name: CURRENT_LOCATION,
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
      },
      () => {
        if (gen !== geocodeGeneration.current) return;
        setGeocodeError(true);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleBlur = (e: React.MouseEvent) => {
    // Click on the "background" element, not one of the buttons
    if (e.target === e.currentTarget) {
      setShowDropdown(false);
      const query = input.trim();
      if (query && query !== located?.name) {
        const gen = geocodeGeneration.current;
        void (async () => {
          try {
            const result = await geocode(query);
            if (gen !== geocodeGeneration.current) return;
            saveLocation(result);
            selectLocated(result);
          } catch {
            if (gen !== geocodeGeneration.current) return;
            setGeocodeError(true);
          }
        })();
      }
    }
  }

  const fieldValue = located?.name === CURRENT_LOCATION ? CURRENT_LOCATION : input;

  return (
    <>
      <div className="full set-in" style={{ display: 'flex', alignItems: 'center', gap: '0.25em', paddingRight: '0.5em' }}>
        <input
          type="text"
          placeholder={placeholder}
          value={(geocodeError ? "⚠️  " : "") + fieldValue}
          onFocus={() => setShowDropdown(true)}
          autoComplete="off"
          style={{ flex: 1, minWidth: 0, margin: 0, width: 'auto' }}
          readOnly
        />
      </div>
        {showDropdown && (
          <div style={overlayStyle} onClick={handleBlur}>
            <input
              type="text"
              placeholder={placeholder}
              value={input === CURRENT_LOCATION ? "" : input}
              ref={overlayInputRef}
              onChange={e => {
                setInput(e.target.value);
                setGeocodeError(false);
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
            {listItems.map(({ loc, displayName, isPinnedMatch }, i) => (
              <button 
                key={`${loc.lat},${loc.lon}-${isPinnedMatch ? 'pin' : i}`}
                onClick={() => { 
                  const selected = { ...loc, name: stripParens(loc.name) };
                  saveLocation(selected);
                  selectLocated(selected);
                  setShowDropdown(false); 
                }}
              >
                {isPinnedMatch ? `📍 ${displayName}` : displayName}
              </button>
            ))}
            {input && !ignoreInputFilter && <button onClick={handleBlur}>{input}</button>}
          </div>
        )}
    </>
  );
};

export default LocationInput;