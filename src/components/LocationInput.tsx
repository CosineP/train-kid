import React, { useState, useEffect, useRef } from 'react';
import { geocode } from '../planning/planning';

export type Located = {
  name: string;
  lat: number;
  lon: number;
};

interface LocationInputProps {
  located: Located | null;
  onSelect: (promise: Promise<Located>) => void;
  placeholder?: string;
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

const LocationInput: React.FC<LocationInputProps> = ({ located, onSelect, placeholder }) => {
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

  // Filtered suggestions
  const shouldFilter = !ignoreInputFilter && input.trim() && input !== CURRENT_LOCATION;
  const filtered = shouldFilter
    ? saved.filter(l => l.name.toLowerCase().includes(input.trim().toLowerCase()))
    : saved;

  // Show 'Current location' only if input is empty, unless we are ignoring input
  const showCurrent = ignoreInputFilter || !input.trim();

  const handleSelectCurrent = () => {
    setShowDropdown(false);
    setInput(CURRENT_LOCATION);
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
            {filtered.map(loc => (
              <button 
                key={loc.name} 
                onClick={() => { 
                  saveLocation(loc);
                  onSelect(Promise.resolve(loc)); 
                  setShowDropdown(false); 
                }}
              >
                {loc.name}
              </button>
            ))}
          </div>
        )}
    </>
  );
};

export default LocationInput;