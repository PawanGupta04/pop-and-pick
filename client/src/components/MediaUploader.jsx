import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Film, ImagePlus, UploadCloud, X } from 'lucide-react';
import api from '../services/api';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/webm'];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export default function MediaUploader({
  accept = 'image',
  folder = '/pop-and-pick',
  label = 'Upload Media',
  currentUrl = '',
  onUploadSuccess,
  onClear,
}) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [uploadedType, setUploadedType] = useState(
    accept === 'video' ? 'video' : 'image'
  );

  const acceptAttr =
    accept === 'video'
      ? 'video/mp4,video/webm'
      : accept === 'both'
      ? 'image/jpeg,image/png,image/webp,video/mp4,video/webm'
      : 'image/jpeg,image/png,image/webp';

  const validateFile = (file) => {
    const isImage = IMAGE_TYPES.includes(file.type);
    const isVideo = VIDEO_TYPES.includes(file.type);

    if (accept === 'image' && !isImage) {
      return 'Only JPG, PNG, or WebP images are supported.';
    }
    if (accept === 'video' && !isVideo) {
      return 'Only MP4 or WebM trailer videos are supported.';
    }
    if (accept === 'both' && !isImage && !isVideo) {
      return 'Unsupported file format. Use JPG/PNG/WebP images or MP4/WebM videos.';
    }
    if (isImage && file.size > MAX_IMAGE_BYTES) {
      return 'Image must be 10 MB or smaller.';
    }
    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      return 'Video trailer must be 50 MB or smaller.';
    }
    return '';
  };

  const uploadFile = async (file) => {
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setUploading(true);
    setProgress(0);
    setUploadedType(VIDEO_TYPES.includes(file.type) ? 'video' : 'image');

    try {
      const auth = await api.media.getUploadAuth();
      const envIkKey = import.meta.env.VITE_IMAGEKIT_PUBLIC_KEY || '';
      const fallbackIkKey = envIkKey && !envIkKey.startsWith('[PASTE_') ? envIkKey : '';
      const publicKey = auth?.publicKey || fallbackIkKey;
      if (!auth?.signature || !auth?.token || !auth?.expire || !publicKey) {
        throw new Error('ImageKit upload authentication parameters were incomplete.');
      }

      const formData = new FormData();
      formData.append('file', file);
      formData.append('fileName', `${Date.now()}-${file.name}`);
      formData.append('publicKey', publicKey);
      formData.append('signature', auth.signature);
      formData.append('expire', String(auth.expire));
      formData.append('token', auth.token);
      formData.append('folder', folder);

      const responseData = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', 'https://upload.imagekit.io/api/v1/files/upload', true);

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && event.total > 0) {
            setProgress(Math.round((event.loaded / event.total) * 100));
          }
        };

        xhr.onload = () => {
          let parsed = null;
          try {
            parsed = JSON.parse(xhr.responseText);
          } catch {
            // ignore JSON parse failure
          }
          if (xhr.status >= 200 && xhr.status < 300 && parsed?.url) {
            resolve(parsed);
          } else {
            reject(new Error(parsed?.message || `Upload failed with status ${xhr.status}.`));
          }
        };

        xhr.onerror = () => {
          reject(new Error('Network error while uploading to ImageKit CDN.'));
        };

        xhr.send(formData);
      });

      setProgress(100);
      if (onUploadSuccess) {
        onUploadSuccess(responseData.url, responseData);
      }
    } catch (err) {
      setError(err?.message || 'Unable to upload file to ImageKit.');
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) uploadFile(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    e.target.value = '';
  };

  const isCurrentVideo =
    uploadedType === 'video' || /\.(mp4|webm)(\?|$)/i.test(currentUrl || '');

  return (
    <div className="flex flex-col gap-gutter-xs">
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="font-label text-label-sm text-graphite">{label}</span>
        {currentUrl && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 font-label text-label-sm text-graphite-muted hover:text-amber-ink"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Remove</span>
          </button>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        onClick={() => !uploading && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!uploading) inputRef.current?.click();
          }
        }}
        className={`cursor-pointer glass-card rounded-xl p-gutter-md flex flex-col items-center justify-center text-center gap-gutter-xs transition-all ${
          dragActive ? 'border-2 border-forest bg-forest-tint/40' : 'hover:border-forest'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={acceptAttr}
          onChange={handleFileChange}
          className="hidden"
        />

        {uploading ? (
          <div className="w-full flex flex-col gap-gutter-xs py-1">
            <div className="flex items-center justify-between font-mono text-mono-sm text-graphite">
              <span>Uploading to ImageKit…</span>
              <span className="tabular-nums">{progress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-mist overflow-hidden">
              <div
                className="h-full bg-forest transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : (
          <>
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-violet-tint text-violet-ink">
              {accept === 'video' ? (
                <Film className="w-4 h-4" aria-hidden="true" />
              ) : accept === 'image' ? (
                <ImagePlus className="w-4 h-4" aria-hidden="true" />
              ) : (
                <UploadCloud className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
            <p className="font-body text-body-sm text-graphite">
              Drag &amp; drop or <span className="text-forest-ink underline">browse file</span>
            </p>
            <p className="font-mono text-mono-sm text-graphite-muted">
              {accept === 'video'
                ? 'MP4 or WebM up to 50 MB'
                : accept === 'image'
                ? 'JPG, PNG, or WebP up to 10 MB'
                : 'Images ≤10 MB or MP4/WebM ≤50 MB'}
            </p>
          </>
        )}
      </div>

      {currentUrl && !uploading && (
        <div className="glass-panel rounded-lg p-gutter-xs flex items-center gap-gutter-sm">
          {isCurrentVideo ? (
            <video
              src={currentUrl}
              controls
              playsInline
              className="w-24 h-14 rounded object-cover bg-off-white shrink-0"
            />
          ) : (
            <img
              src={currentUrl}
              alt="Uploaded preview"
              className="w-14 h-14 rounded object-cover bg-off-white shrink-0"
            />
          )}
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 font-label text-label-sm text-emerald-ink">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Media Attached
            </span>
            <p className="font-mono text-mono-sm text-graphite-muted truncate">{currentUrl}</p>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="inline-flex items-start gap-1.5 font-body text-body-sm text-amber-ink">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
