import React, { useState, useEffect } from 'react';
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
  localStorage.setItem(STORAGE_KEY, JSON.stringify([loc, ...existing]));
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

  useEffect(() => {
    setSaved(getSavedLocations());
  }, [showDropdown]);

  // If parent changes located, update input
  useEffect(() => {
    if (located) setInput(located.name);
  }, [located]);

  // Filtered suggestions
  const filtered = input.trim() && input !== CURRENT_LOCATION
    ? saved.filter(l => l.name.toLowerCase().includes(input.trim().toLowerCase()))
    : saved;

  // Show 'Current location' only if input is empty
  const showCurrent = !input.trim();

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
    <div>
      {showDropdown && (
        <div style={overlayStyle} onClick={handleBlur}>
          <input
            type="text"
            placeholder={placeholder}
            value={input === CURRENT_LOCATION ? "" : input}
            onChange={e => {
              setInput(e.target.value);
            }}
            autoComplete="off"
            autoFocus
          />
          {showCurrent && (
            <button 
              onClick={handleSelectCurrent}
            >
              {CURRENT_LOCATION}
            </button>
          )}
          {filtered.map(loc => (
            <button 
              key={loc.name} 
              onClick={() => { onSelect(Promise.resolve(loc)); setShowDropdown(false); }}
            >
              {loc.name}
            </button>
          ))}
        </div>
      )}
      <input
          type="text"
          placeholder={placeholder}
          value={located?.name === CURRENT_LOCATION ? CURRENT_LOCATION : input}
          onFocus={() => setShowDropdown(true)}
          autoComplete="off"
          readOnly
        />
    </div>
  );
};

export default LocationInput; 