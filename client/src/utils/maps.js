/**
 * Builds a standard Google Maps Directions URL for an event or venue.
 * Prefers GeoJSON coordinates ([lng, lat]) or numeric lat/lng, falling back to
 * URL-encoded "venueName, city".
 */
export function getGoogleMapsDirectionsUrl(event) {
  if (!event) {
    return 'https://www.google.com/maps';
  }

  const geoCoords = event.location?.coordinates;
  let lat = null;
  let lng = null;

  if (
    event.lat !== undefined &&
    event.lng !== undefined &&
    event.lat !== null &&
    event.lng !== null &&
    !Number.isNaN(Number(event.lat)) &&
    !Number.isNaN(Number(event.lng))
  ) {
    lat = Number(event.lat);
    lng = Number(event.lng);
  } else if (Array.isArray(geoCoords) && geoCoords.length >= 2) {
    const parsedLng = Number(geoCoords[0]);
    const parsedLat = Number(geoCoords[1]);
    if (!Number.isNaN(parsedLat) && !Number.isNaN(parsedLng)) {
      lat = parsedLat;
      lng = parsedLng;
    }
  }

  let destinationQuery = '';
  if (lat !== null && lng !== null) {
    destinationQuery = `${lat},${lng}`;
  } else {
    const venueParts = [
      event.venueName || event.venue || event.shortVenue || event.title,
      event.city,
    ]
      .filter(Boolean)
      .map((part) => String(part).trim());
    if (venueParts.length === 0) {
      return 'https://www.google.com/maps';
    }
    destinationQuery = encodeURIComponent(venueParts.join(', '));
  }

  let url = `https://www.google.com/maps/dir/?api=1&destination=${destinationQuery}`;
  const placeId = event.destinationPlaceId || event.placeId;
  if (placeId) {
    url += `&destination_place_id=${encodeURIComponent(placeId)}`;
  }

  return url;
}

export function openGoogleMapsDirections(event) {
  const url = getGoogleMapsDirectionsUrl(event);
  window.open(url, '_blank', 'noopener,noreferrer');
}
