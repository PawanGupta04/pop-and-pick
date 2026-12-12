import { getYouTubeEmbedUrl } from '../utils/video';

export default function VideoPlayer({
  src,
  poster,
  title = 'Video Player',
  autoplay = false,
  mute = false,
  className = 'w-full h-full bg-[#0B0B10]',
}) {
  const youtubeEmbed = getYouTubeEmbedUrl(src, { autoplay, mute });

  if (youtubeEmbed) {
    return (
      <iframe
        src={youtubeEmbed}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        className={`block w-full h-full border-0 bg-[#0B0B10] ${className}`}
      />
    );
  }

  return (
    <video
      src={src}
      poster={poster}
      controls
      autoPlay={autoplay}
      playsInline
      muted={mute}
      className={className}
    />
  );
}
