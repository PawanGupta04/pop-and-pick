/**
 * Convert a standard YouTube watch/share/shorts/live/embed URL into a clean
 * https://www.youtube.com/embed/<id> URL, or return '' if not a YouTube link.
 */
export function getYouTubeEmbedUrl(rawUrl, { autoplay = false, mute = false } = {}) {
  const value = String(rawUrl || '').trim();
  if (!value) return '';

  let videoId = '';
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else if (
        parsed.pathname.startsWith('/shorts/') ||
        parsed.pathname.startsWith('/live/')
      ) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else {
        videoId = parsed.searchParams.get('v') || '';
      }
    }
  } catch {
    return '';
  }

  if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
    return '';
  }

  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    ...(autoplay ? { autoplay: '1' } : {}),
    ...(mute ? { mute: '1' } : {}),
  });

  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

export function isYouTubeUrl(rawUrl) {
  return Boolean(getYouTubeEmbedUrl(rawUrl));
}
