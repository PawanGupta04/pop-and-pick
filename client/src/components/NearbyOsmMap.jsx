import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed } from 'lucide-react';
import { handleImageError } from '../utils/image';
import { getGoogleMapsDirectionsUrl } from '../utils/maps';
import { formatEventSchedule } from '../utils/date';

const DEFAULT_INDIA_CENTER = [22.5726, 88.3639]; // Neutral fallback before first location/event

function getZoomForRadius(radiusKm) {
  if (radiusKm <= 5) return 13;
  if (radiusKm <= 10) return 12;
  if (radiusKm <= 25) return 11;
  return 10;
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function NearbyOsmMap({
  isDark,
  events,
  selectedEvent,
  onSelectEvent,
  userLocation,
  radiusKm,
  onRecenter,
  invalidateKey,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const userLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const lastCenteredKeyRef = useRef('');

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const initialCenter =
      userLocation?.lat !== null && userLocation?.lng !== null
        ? [userLocation.lat, userLocation.lng]
        : events?.[0]?.lat && events?.[0]?.lng
        ? [events[0].lat, events[0].lng]
        : DEFAULT_INDIA_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: userLocation?.lat !== null ? getZoomForRadius(radiusKm) : 5,
      zoomControl: false,
      attributionControl: true,
    });

    mapRef.current = map;
    userLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    let observer = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      observer.observe(containerRef.current);
    }

    return () => {
      if (observer) observer.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      userLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Recalculate Leaflet container dimensions whenever mobile view switches or layout resizes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    const timer = setTimeout(() => {
      map.invalidateSize({ animate: false });
      if (events?.length > 1 && (userLocation?.lat === null || userLocation?.lng === null)) {
        const coords = events
          .filter((ev) => typeof ev.lat === 'number' && typeof ev.lng === 'number')
          .map((ev) => [ev.lat, ev.lng]);
        if (coords.length > 1) {
          map.fitBounds(L.latLngBounds(coords), {
            paddingTopLeft: [48, 48],
            paddingBottomRight: [48, 175],
            maxZoom: 12,
          });
        }
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [invalidateKey, events, userLocation?.lat, userLocation?.lng]);

  // Mount standard keyless OpenStreetMap tiles (dark mode styled via CSS filter)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    tileLayerRef.current = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
  }, []);

  // Smoothly recenter map when userLocation changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (userLocation?.lat !== null && userLocation?.lng !== null) {
      const nextKey = `${userLocation.lat.toFixed(4)},${userLocation.lng.toFixed(4)},${radiusKm}`;
      if (lastCenteredKeyRef.current !== nextKey) {
        lastCenteredKeyRef.current = nextKey;
        map.flyTo([userLocation.lat, userLocation.lng], getZoomForRadius(radiusKm), {
          duration: 0.9,
        });
      }
    } else if (events?.length > 0 && !lastCenteredKeyRef.current) {
      const coords = events
        .filter((ev) => typeof ev.lat === 'number' && typeof ev.lng === 'number')
        .map((ev) => [ev.lat, ev.lng]);
      if (coords.length > 1) {
        map.fitBounds(L.latLngBounds(coords), {
          paddingTopLeft: [48, 48],
          paddingBottomRight: [48, 175],
          maxZoom: 12,
        });
      } else if (coords.length === 1) {
        map.setView(coords[0], 12);
      }
    }
  }, [userLocation, radiusKm, events]);

  // Render glowing "You" marker & radius circle
  useEffect(() => {
    const layer = userLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (userLocation?.lat === null || userLocation?.lng === null) return;

    const { lat, lng } = userLocation;

    L.circle([lat, lng], {
      radius: radiusKm * 1000,
      color: isDark ? '#E8C99B' : '#5B3DF5',
      weight: 1.5,
      dashArray: '6 6',
      fillColor: isDark ? '#E8C99B' : '#5B3DF5',
      fillOpacity: 0.08,
    }).addTo(layer);

    const youIcon = L.divIcon({
      className: 'pop-pick-you-marker',
      iconSize: [0, 0],
      iconAnchor: [0, 0],
      html: `
        <div style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;pointer-events:none;">
          <div style="position:relative;width:18px;height:18px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;inset:-6px;border-radius:9999px;background:rgba(232,201,155,0.4);animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
            <span style="width:14px;height:14px;border-radius:9999px;background:#E8C99B;border:2.5px solid #0B0C10;box-shadow:0 0 14px rgba(232,201,155,0.95);"></span>
          </div>
          <span style="margin-top:4px;padding:2px 8px;border-radius:9999px;background:rgba(14,16,22,0.92);color:#F7F5F0;border:1px solid rgba(232,201,155,0.5);font-family:ui-monospace,monospace;font-size:11px;font-weight:600;white-space:nowrap;">
            You
          </span>
        </div>
      `,
    });

    L.marker([lat, lng], { icon: youIcon, zIndexOffset: 900 }).addTo(layer);
  }, [userLocation, radiusKm, isDark]);

  // Render interactive event booth markers
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    (events || []).forEach((ev) => {
      if (typeof ev.lat !== 'number' || typeof ev.lng !== 'number') return;
      const active = selectedEvent?.id === ev.id;
      const boothsCount = ev.boothsCount ?? 0;
      const distText = ev.distanceKm !== undefined ? ` • ${ev.distanceKm} km` : '';

      const bg = active ? '#E8C99B' : 'rgba(18, 20, 28, 0.92)';
      const fg = active ? '#0B0C10' : '#F7F5F0';
      const border = active ? '#F3D9B1' : 'rgba(255,255,255,0.24)';

      const icon = L.divIcon({
        className: 'pop-pick-event-marker',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `
          <div style="transform:translate(-50%,-50%);display:inline-flex;align-items:center;gap:6px;padding:5px 11px;border-radius:9999px;background:${bg};color:${fg};border:1px solid ${border};box-shadow:0 8px 20px rgba(0,0,0,0.45);font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;font-weight:600;white-space:nowrap;cursor:pointer;">
            ${
              ev.status === 'live'
                ? '<span style="width:7px;height:7px;border-radius:9999px;background:#34D399;display:inline-block;"></span>'
                : ''
            }
            <span>${escapeHtml(boothsCount)} Stalls${escapeHtml(distText)}</span>
          </div>
        `,
      });

      const marker = L.marker([ev.lat, ev.lng], {
        icon,
        zIndexOffset: active ? 800 : 400,
      });

      marker.on('click', () => {
        onSelectEvent(ev.id);
      });

      marker.addTo(layer);
    });
  }, [events, selectedEvent, onSelectEvent]);

  const handleZoomIn = () => {
    mapRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut();
  };

  const handleRecenterClick = () => {
    if (userLocation?.lat !== null && userLocation?.lng !== null) {
      mapRef.current?.flyTo([userLocation.lat, userLocation.lng], getZoomForRadius(radiusKm), {
        duration: 0.7,
      });
    } else if (onRecenter) {
      onRecenter();
    }
  };

  return (
    <div className="relative w-full h-[55vh] min-h-[340px] lg:h-[calc(100vh-180px)] rounded-xl border border-mist dark:border-pure-white/15 bg-[#0D0D14] overflow-hidden shadow-subtle">
      <div ref={containerRef} className="w-full h-full z-0" aria-label="Interactive OpenStreetMap venue map" />

      {selectedEvent && (
        <div className="absolute bottom-gutter-md left-3 right-14 sm:left-gutter-md sm:right-auto sm:w-[400px] glass-panel rounded-xl p-2.5 sm:p-gutter-md flex items-center gap-2.5 sm:gap-gutter-md z-20">
          <img
            src={selectedEvent.image}
            alt={selectedEvent.title}
            onError={handleImageError}
            className="w-14 h-14 sm:w-20 sm:h-20 rounded-lg object-cover shrink-0 border border-mist"
          />
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <span
              className={`font-mono text-mono-sm truncate ${
                selectedEvent.status === 'live' ? 'text-emerald-ink' : 'text-forest-ink'
              }`}
            >
              {selectedEvent.status === 'live'
                ? `• LIVE NOW${
                    selectedEvent.distanceKm !== undefined ? ` • ${selectedEvent.distanceKm} km` : ''
                  }`
                : `UPCOMING • ${selectedEvent.date}${
                    selectedEvent.distanceKm !== undefined ? ` • ${selectedEvent.distanceKm} km` : ''
                  }`}
            </span>
            <h3 className="font-title text-title-md text-graphite truncate">
              {selectedEvent.title}
            </h3>
            <p className="font-body text-body-sm text-graphite-muted truncate">
              {selectedEvent.shortVenue || selectedEvent.venue}
            </p>
            {formatEventSchedule(selectedEvent) && (
              <p className="font-mono text-mono-sm text-forest-ink truncate tabular-nums">
                {formatEventSchedule(selectedEvent)}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-gutter-sm pt-1">
              <a
                href={getGoogleMapsDirectionsUrl(selectedEvent)}
                target="_blank"
                rel="noopener noreferrer"
                className="font-label text-label-sm text-graphite hover:text-forest-ink underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                Get Directions ↗
              </a>
              <Link
                to={`/events/${selectedEvent.id}`}
                className="inline-flex items-center gap-1 px-gutter-md py-1 rounded-full bg-forest text-accent-fg font-label text-label-sm hover:bg-forest-hover transition-all whitespace-nowrap shrink-0"
              >
                Open Event →
              </Link>
            </div>
          </div>
        </div>
      )}

      <div className="absolute bottom-gutter-md right-gutter-md flex flex-col gap-1.5 z-20">
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Zoom in map"
          className="w-9 h-9 rounded-lg glass-badge-neutral text-graphite hover:border-forest flex items-center justify-center font-title text-title-md"
        >
          +
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Zoom out map"
          className="w-9 h-9 rounded-lg glass-badge-neutral text-graphite hover:border-forest flex items-center justify-center font-title text-title-md"
        >
          −
        </button>
        <button
          type="button"
          onClick={handleRecenterClick}
          aria-label="Recenter GPS on map"
          title="Recenter on your location"
          className="w-9 h-9 rounded-lg glass-badge-neutral text-forest hover:border-forest flex items-center justify-center"
        >
          <LocateFixed className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
