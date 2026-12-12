/**
 * Formats an event's date & time window in Asia/Kolkata IST for consistent display
 * across Home, Map Discovery, Map Popup, and Event Details views.
 */
export function formatEventSchedule(event) {
  if (!event) return '';
  if (event.dateTimeLabel && String(event.dateTimeLabel).trim()) {
    return event.dateTimeLabel;
  }

  const start = event.startTime ? new Date(event.startTime) : null;
  const end = event.endTime ? new Date(event.endTime) : null;
  const validStart = start && !Number.isNaN(start.getTime());
  const validEnd = end && !Number.isNaN(end.getTime());

  const dateStr = validStart
    ? start.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      })
    : event.formattedDate || event.date || '';

  const formatTime = (dt) =>
    dt.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });

  const timeStr =
    validStart && validEnd
      ? `${formatTime(start)} – ${formatTime(end)}`
      : validStart
        ? formatTime(start)
        : event.timeWindow || '';

  if (dateStr && timeStr) return `${dateStr} • ${timeStr}`;
  return dateStr || timeStr || '';
}
