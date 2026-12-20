import { displayedPace } from '../workout/metrics';
import { useEffect, useRef, useState } from 'react';
import { Camera, Download, ImagePlus, Share2, X } from 'lucide-react';

type Props = {
  distanceM: number;
  durationSec: number;
  activity?: string;
  unitSystem?: 'metric' | 'imperial';
  locale?: string;
  onClose?: () => void;
};

const width = 1080;
const height = 1920;

function clock(value: number) {
  const s = Math.max(0, Math.round(value));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
      .slice(s < 3600 ? 1 : 0).map((x) => String(x).padStart(2, '0')).join(':');
}

export function formatRunStoryStats(distanceM: number, durationSec: number, unit: Props['unitSystem'], locale: string) {
  const meters = Number.isFinite(distanceM) ? Math.max(0, distanceM) : 0;
  const seconds = Number.isFinite(durationSec) ? Math.max(0, durationSec) : 0;
  const imperial = unit === 'imperial';
  const distance = meters / (imperial ? 1609.344 : 1000);
  const distanceLabel = imperial ? 'mi' : 'km';
  const pace = displayedPace(meters, seconds, imperial ? 1609.344 : 1000);
  return [
    { value: meters > 0 ? `${new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(distance)} ${distanceLabel}` : '—', key: 'distance' },
    { value: clock(seconds), key: 'time' },
    { value: pace === '—' ? pace : `${pace} /${distanceLabel}`, key: 'pace' },
  ];
}

export function RunStoryCard({ distanceM, durationSec, activity, unitSystem = 'metric', locale = 'tr', onClose }: Props) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [exported, setExported] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const tr = locale.toLowerCase().startsWith('tr');
  const labels = tr ? ['MESAFE', 'SÜRE', 'ORT. TEMPO'] : ['DISTANCE', 'DURATION', 'AVG. PACE'];
  const title = activity || (tr ? 'Koşu' : 'Run');

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    const ctx = canvas.current?.getContext('2d', { alpha: false });
    const target = canvas.current;
    if (!ctx || !target) return;
    setExported(null);
    setBusy(true);
    setError('');

    const paint = (img?: HTMLImageElement) => {
      if (!active) return;
      const gradient = ctx.createLinearGradient(40, 100, width, height);
      gradient.addColorStop(0, '#244c57');
      gradient.addColorStop(0.48, '#143b40');
      gradient.addColorStop(1, '#071d25');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      if (img) {
        const crop = Math.max(width / img.naturalWidth, height / img.naturalHeight);
        const w = img.naturalWidth * crop;
        const h = img.naturalHeight * crop;
        ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
      } else {
        ctx.strokeStyle = '#7ddacd4b';
        ctx.lineWidth = 5;
        for (let i = 0; i < 7; i++) {
          ctx.beginPath();
          ctx.moveTo(-70, 1030 - i * 105);
          ctx.bezierCurveTo(290, 380 - i * 105, 570, 1290 - i * 105, 1160, 280 - i * 105);
          ctx.stroke();
        }
      }

      const shade = ctx.createLinearGradient(0, 0, 0, height);
      shade.addColorStop(0, '#041a22b0');
      shade.addColorStop(.20, '#041a2228');
      shade.addColorStop(.52, '#041a221a');
      shade.addColorStop(.77, '#041a22dd');
      shade.addColorStop(1, '#041a22fa');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#a3f3da';
      ctx.font = '700 35px system-ui, sans-serif';
      ctx.fillText('StepStamp', 80, 145);
      ctx.fillRect(80, 178, 65, 5);

      ctx.fillStyle = '#fff';
      ctx.font = '800 82px system-ui, sans-serif';
      ctx.fillText(title, 80, 1305, 920);
      ctx.fillStyle = '#c8f5e7';
      ctx.font = '600 31px system-ui, sans-serif';
      ctx.fillText(tr ? 'ANTRENMAN ÖZETİ' : 'ACTIVITY RECAP', 84, 1364);
      ctx.fillStyle = '#d7f2e953';
      ctx.fillRect(84, 1435, 912, 3);
      const stats = formatRunStoryStats(distanceM, durationSec, unitSystem, locale);
      stats.forEach(({value}, i) => {
        const x = 84 + i * 310;
        ctx.fillStyle = '#bbdcd5';
        ctx.font = '650 27px system-ui, sans-serif';
        ctx.fillText(labels[i], x, 1504, 270);
        ctx.fillStyle = '#fff';
        ctx.font = '800 51px system-ui, sans-serif';
        ctx.fillText(value, x, 1581, 268);
      });
      ctx.fillStyle = '#a3f3da';
      ctx.font = '650 32px system-ui, sans-serif';
      ctx.fillText(tr ? 'Bir adım daha.' : 'One step further.', 84, 1730);
      target.toBlob((blob) => {
        if (!active) return;
        if (blob) setExported(new File([blob], 'stepstamp-aktivite-hikayesi.png', { type: 'image/png' }));
        else setError(tr ? 'Görsel hazırlanamadı.' : 'The image could not be generated.');
        setBusy(false);
      }, 'image/png');
    };

    if (!photo) paint();
    else {
      url = URL.createObjectURL(photo);
      const img = new Image();
      img.onload = () => paint(img);
      img.onerror = () => {
        if (!active) return;
        paint();
        setError(tr ? 'Bu fotoğraf açılamadı. JPEG veya PNG dene.' : 'Could not open this photo. Try JPEG or PNG.');
      };
      img.src = url;
    }
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  // labels are derived solely from locale
  }, [photo, distanceM, durationSec, unitSystem, locale, title, tr]);

  function usePhoto(file?: File) {
    if (!file) return;
    if ((file.type && !file.type.startsWith('image/')) || file.size > 35 * 1024 * 1024) {
      setError(tr ? '35 MB altında bir fotoğraf seç.' : 'Choose an image under 35 MB.');
      return;
    }
    setExported(null);
    setPhoto(file);
  }

  const save = () => {
    if (!exported) return;
    const url = URL.createObjectURL(exported);
    const a = document.createElement('a');
    a.href = url;
    a.download = exported.name;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  const share = async () => {
    if (!exported) return;
    const data = { files: [exported] };
    try {
      if (!navigator.share || !navigator.canShare?.(data)) { save(); return; }
      await navigator.share(data);
    } catch (e) {
      if (!(e instanceof DOMException) || e.name !== 'AbortError') {
        setError(tr ? 'Paylaşım açılamadı. PNG’yi kaydedebilirsin.' : 'Sharing was unavailable. You can save the PNG.');
      }
    }
  };

  const button = 'flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)] disabled:opacity-50';
  return (
    <section aria-label={tr ? 'Antrenman hikâyesi' : 'Activity story'} className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] p-4 text-[var(--text-primary)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold">{tr ? 'Antrenman hikâyesi' : 'Activity story'}</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{tr ? 'Fotoğrafına mesafe, süre ve temponu ekle.' : 'Add distance, time and pace to a photo.'}</p>
        </div>
        {onClose && <button type="button" className={button} onClick={onClose} aria-label={tr ? 'Kapat' : 'Close'}><X size={18}/></button>}
      </div>
      <canvas ref={canvas} width={width} height={height} role="img" aria-label={tr ? '1080 × 1920 antrenman görseli önizlemesi' : '1080 × 1920 activity image preview'} className="mx-auto block aspect-[9/16] w-full max-w-56 rounded-2xl bg-[#143b40]" />
      <input ref={cameraInput} aria-label={tr ? 'Kamera fotoğrafı' : 'Camera photo'} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { usePhoto(e.target.files?.[0]); e.target.value = ''; }}/>
      <input ref={photoInput} aria-label={tr ? 'Galeriden fotoğraf' : 'Photo from library'} hidden type="file" accept="image/*" onChange={(e) => { usePhoto(e.target.files?.[0]); e.target.value = ''; }}/>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={button} onClick={() => cameraInput.current?.click()}><Camera size={17}/>{tr ? 'Fotoğraf çek' : 'Take photo'}</button>
        <button type="button" className={button} onClick={() => photoInput.current?.click()}><ImagePlus size={17}/>{tr ? 'Galeriden seç' : 'Choose photo'}</button>
        <button type="button" className={button} disabled={!exported || busy} onClick={save}><Download size={17}/>{tr ? 'PNG kaydet' : 'Save PNG'}</button>
        <button type="button" className={button} disabled={!exported || busy} onClick={() => void share()}><Share2 size={17}/>{tr ? 'Paylaş' : 'Share'}</button>
      </div>
      {photo && <button type="button" className="min-h-11 text-sm font-semibold underline" onClick={() => { setExported(null); setPhoto(null); }}>{tr ? 'Fotoğrafı kaldır' : 'Remove photo'}</button>}
      <p className="text-xs leading-5 text-[var(--text-secondary)]">{tr ? 'Fotoğraf cihazında işlenir. Görsele konum bilgisi eklenmez.' : 'Your photo stays on this device. No location is added to the export.'}</p>
      {busy && <p role="status" className="text-sm">{tr ? 'Görsel hazırlanıyor…' : 'Preparing image…'}</p>}
      {error && <p role="alert" className="text-sm font-semibold text-[var(--text-primary)]">{error}</p>}
    </section>
  );
}
