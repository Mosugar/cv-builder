import { ImagePlus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Photo } from '../cv/types';
import { useI18n } from '../i18n';
import { stripJpegDataUrlMetadata } from './jpeg';

const VIEW = 240;
const OUTPUT = 400;
/** Photos above this size (as a data URL) are re-encoded at a lower quality. */
const TARGET_BYTES = 90_000;

interface Source {
  image: CanvasImageSource;
  width: number;
  height: number;
}

/** Decodes an image file, applying its EXIF orientation. */
async function decode(file: File): Promise<Source> {
  if ('createImageBitmap' in window) {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { image: bitmap, width: bitmap.width, height: bitmap.height };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { image: img, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

interface Crop {
  zoom: number;
  x: number;
  y: number;
}

/** Draws the cropped square; the image always covers the square, whatever the zoom and offset. */
function draw(ctx: CanvasRenderingContext2D, src: Source, crop: Crop, size: number) {
  const base = Math.max(size / src.width, size / src.height);
  const scale = base * crop.zoom;
  const w = src.width * scale;
  const h = src.height * scale;
  const ratio = size / VIEW;
  const x = Math.min(0, Math.max(size - w, (size - w) / 2 + crop.x * ratio));
  const y = Math.min(0, Math.max(size - h, (size - h) / 2 + crop.y * ratio));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src.image, x, y, w, h);
}

/**
 * Re-encodes the crop as a small JPEG. Drawing to a canvas keeps only the pixels, so EXIF
 * data such as location and camera model is not carried over. Safari adds an EXIF block of
 * its own to the new JPEG, so the metadata segments are removed from it as well.
 */
function encodePhoto(src: Source, crop: Crop): string {
  const canvas = document.createElement('canvas');
  canvas.width = OUTPUT;
  canvas.height = OUTPUT;
  draw(canvas.getContext('2d')!, src, crop, OUTPUT);
  let data = '';
  for (const quality of [0.85, 0.75, 0.65, 0.55]) {
    data = stripJpegDataUrlMetadata(canvas.toDataURL('image/jpeg', quality));
    if (data.length <= TARGET_BYTES) break;
  }
  return data;
}

function CropDialog({
  source,
  initialShape,
  onDone,
  onCancel,
}: {
  source: Source;
  initialShape: Photo['shape'];
  onDone: (photo: Photo) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; crop: Crop } | null>(null);
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 });
  const [shape, setShape] = useState(initialShape);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = VIEW * ratio;
    canvas.height = VIEW * ratio;
    draw(canvas.getContext('2d')!, source, crop, VIEW * ratio);
  }, [source, crop]);

  // Offsets beyond what the image can cover are pulled back, so the crop never shows white.
  const clampCrop = (c: Crop): Crop => {
    const base = Math.max(VIEW / source.width, VIEW / source.height);
    const maxX = Math.max(0, (source.width * base * c.zoom - VIEW) / 2);
    const maxY = Math.max(0, (source.height * base * c.zoom - VIEW) / 2);
    return { zoom: c.zoom, x: Math.max(-maxX, Math.min(maxX, c.x)), y: Math.max(-maxY, Math.min(maxY, c.y)) };
  };

  const onKey = (e: React.KeyboardEvent) => {
    const moves: Record<string, [number, number]> = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    setCrop((c) => clampCrop({ ...c, x: c.x + m[0], y: c.y + m[1] }));
  };

  return (
    <dialog
      ref={ref}
      onClose={onCancel}
      aria-labelledby="crop-title"
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl border border-line bg-surface p-6 text-ink shadow-2xl backdrop:bg-black/40"
    >
      <h2 id="crop-title" className="font-display text-2xl leading-tight">
        {t.photo.cropTitle}
      </h2>
      <p id="crop-hint" className="mt-1 text-sm text-muted">
        {t.photo.cropHint}
      </p>
      <div className="mt-4 flex justify-center">
        <div
          tabIndex={0}
          role="img"
          aria-label={t.photo.alt}
          aria-describedby="crop-hint"
          onKeyDown={onKey}
          className={`relative size-60 cursor-grab touch-none overflow-hidden bg-sunken outline-offset-4 active:cursor-grabbing ${shape === 'round' ? 'rounded-full' : 'rounded-md'}`}
          data-testid="crop-area"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, crop };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            setCrop(clampCrop({ ...d.crop, x: d.crop.x + e.clientX - d.x, y: d.crop.y + e.clientY - d.y }));
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <canvas ref={canvasRef} className="size-full" aria-hidden />
        </div>
      </div>
      <label className="mt-5 block text-sm font-medium">
        {t.photo.zoom}
        <input
          type="range"
          min={1}
          max={3}
          step={0.05}
          value={crop.zoom}
          onChange={(e) => setCrop((c) => clampCrop({ ...c, zoom: Number(e.target.value) }))}
          className="mt-1 block w-full accent-[var(--accent)]"
        />
      </label>
      <fieldset className="mt-4">
        <legend className="text-sm font-medium">{t.photo.shape}</legend>
        <div className="mt-1 flex gap-4">
          {(['round', 'square'] as const).map((s) => (
            <label key={s} className="flex items-center gap-2 text-sm">
              <input type="radio" name="photo-shape" value={s} checked={shape === s} onChange={() => setShape(s)} className="accent-[var(--accent)]" />
              {t.photo[s]}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-4 text-[13px] text-muted">{t.photo.privacy}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn-outline" onClick={() => ref.current?.close()}>
          {t.editor.cancel}
        </button>
        <button type="button" className="btn-primary" onClick={() => onDone({ data: encodePhoto(source, crop), shape })}>
          {t.photo.use}
        </button>
      </div>
    </dialog>
  );
}

/** Optional photo: off until the user adds one. Shown top right of the CV header. */
export function PhotoField({ photo, onChange }: { photo: Photo | null; onChange: (photo: Photo | null) => void }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    try {
      setSource(await decode(file));
      setError(false);
    } catch {
      setError(true);
    }
  };

  return (
    <div className="mt-10 border-t border-line pt-6">
      <h3 className="font-display text-2xl text-ink">{t.photo.title}</h3>
      <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">{t.photo.hint}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {photo ? (
          <img
            src={photo.data}
            alt={t.photo.alt}
            className={`size-16 object-cover ${photo.shape === 'round' ? 'rounded-full' : 'rounded-md'}`}
            data-testid="photo-thumb"
          />
        ) : null}
        <button type="button" className="btn-outline" onClick={() => input.current?.click()}>
          <ImagePlus className="size-4" aria-hidden />
          {photo ? t.photo.change : t.photo.add}
        </button>
        {photo ? (
          <button type="button" className="btn-ghost text-danger" onClick={() => onChange(null)}>
            <Trash2 className="size-4" aria-hidden />
            {t.photo.remove}
          </button>
        ) : null}
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          data-testid="photo-input"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {t.photo.error}
        </p>
      ) : null}
      {source ? (
        <CropDialog
          source={source}
          initialShape={photo?.shape ?? 'round'}
          onCancel={() => setSource(null)}
          onDone={(p) => {
            onChange(p);
            setSource(null);
          }}
        />
      ) : null}
    </div>
  );
}
