import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const LocationContext = createContext(null);
const STORAGE_KEY = 'pop-pick-user-location';

const EMPTY_LOCATION = {
  lat: null,
  lng: null,
  cityLabel: '',
};

function loadStoredLocation() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_LOCATION;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      !Number.isNaN(parsed.lat) &&
      !Number.isNaN(parsed.lng) &&
      parsed.cityLabel
    ) {
      return parsed;
    }
  } catch {
    // Ignore sessionStorage errors
  }
  return EMPTY_LOCATION;
}

function buildCityLabelFromNominatim(data, fallbackLat, fallbackLng) {
  const addr = data?.address || {};
  const neighborhood =
    addr.suburb ||
    addr.neighbourhood ||
    addr.city_district ||
    addr.town ||
    addr.village ||
    '';
  const city = addr.city || addr.state_district || addr.county || '';
  const state = addr.state || '';

  const parts = [];
  const pushUnique = (val) => {
    const clean = String(val || '').trim();
    if (!clean) return;
    if (!parts.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      parts.push(clean);
    }
  };

  if (city && state && city.toLowerCase() !== state.toLowerCase()) {
    if (neighborhood && neighborhood.toLowerCase() !== city.toLowerCase()) {
      pushUnique(neighborhood);
      pushUnique(city);
    } else {
      pushUnique(city);
      pushUnique(state);
    }
  } else {
    pushUnique(neighborhood);
    pushUnique(city);
    pushUnique(state);
  }

  if (parts.length > 0) {
    return parts.slice(0, 2).join(', ');
  }

  if (data?.display_name) {
    return data.display_name
      .split(',')
      .slice(0, 2)
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');
  }

  return `${Number(fallbackLat).toFixed(3)}, ${Number(fallbackLng).toFixed(3)}`;
}

export function LocationProvider({ children }) {
  const [userLocation, setUserLocation] = useState(loadStoredLocation);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [searchingCity, setSearchingCity] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [toastOpen, setToastOpen] = useState(false);

  useEffect(() => {
    try {
      if (userLocation.lat !== null && userLocation.lng !== null) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(userLocation));
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore sessionStorage errors
    }
  }, [userLocation]);

  const clearLocation = useCallback(() => {
    setUserLocation(EMPTY_LOCATION);
    setLocationError('');
    setToastOpen(false);
  }, []);

  const dismissToast = useCallback(() => {
    setToastOpen(false);
  }, []);

  const detectNearMe = useCallback(() => {
    return new Promise((resolve) => {
      setLocationError('');

      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        const msg =
          'Geolocation is not supported by this browser. Enter your city manually below.';
        setLocationError(msg);
        setToastOpen(true);
        resolve(null);
        return;
      }

      setDetectingLocation(true);

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = Number(position.coords.latitude);
          const lng = Number(position.coords.longitude);
          let cityLabel = `${lat.toFixed(3)}, ${lng.toFixed(3)}`;

          try {
            const res = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
                lat
              )}&lon=${encodeURIComponent(lng)}`,
              {
                headers: {
                  Accept: 'application/json',
                },
              }
            );
            if (res.ok) {
              const data = await res.json();
              cityLabel = buildCityLabelFromNominatim(data, lat, lng);
            }
          } catch {
            // Keep coordinate label if Nominatim reverse geocode fails
          }

          const nextLoc = { lat, lng, cityLabel };
          setUserLocation(nextLoc);
          setLocationError('');
          setToastOpen(false);
          setDetectingLocation(false);
          resolve(nextLoc);
        },
        (geoErr) => {
          let msg = 'Unable to detect your location. Enter your city manually below.';
          if (geoErr?.code === 1) {
            msg =
              'Location permission denied. Type any city name below to find nearby events.';
          } else if (geoErr?.code === 3) {
            msg =
              'Location request timed out. Enter your city manually below or try again.';
          }
          setLocationError(msg);
          setToastOpen(true);
          setDetectingLocation(false);
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000,
        }
      );
    });
  }, []);

  const searchCityManually = useCallback(async (cityQuery) => {
    const trimmed = String(cityQuery || '').trim();
    if (!trimmed) {
      throw new Error('Please enter a city or neighborhood name.');
    }

    setSearchingCity(true);
    setLocationError('');

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&q=${encodeURIComponent(
          trimmed
        )}`,
        {
          headers: {
            Accept: 'application/json',
          },
        }
      );
      if (!res.ok) {
        throw new Error('Location lookup failed. Please try again.');
      }

      const results = await res.json();
      const first = Array.isArray(results) ? results[0] : null;
      if (!first) {
        throw new Error(`No location found for "${trimmed}". Try a city like Kolkata or Mumbai.`);
      }

      const lat = Number(first.lat);
      const lng = Number(first.lon);
      const cityLabel = buildCityLabelFromNominatim(first, lat, lng) || trimmed;

      const nextLoc = { lat, lng, cityLabel };
      setUserLocation(nextLoc);
      setLocationError('');
      setToastOpen(false);
      return nextLoc;
    } finally {
      setSearchingCity(false);
    }
  }, []);

  return (
    <LocationContext.Provider
      value={{
        userLocation,
        hasLocation: userLocation.lat !== null && userLocation.lng !== null,
        detectingLocation,
        searchingCity,
        locationError,
        toastOpen,
        detectNearMe,
        searchCityManually,
        clearLocation,
        dismissToast,
        setToastOpen,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext() {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocationContext must be used inside LocationProvider');
  }
  return ctx;
}
