import {useApp} from '../store/AppContext';
import { displayedPace } from '../workout/metrics';
import { useEffect, useRef, useState } from 'react';
import { Camera, Download, ImagePlus, Share2, X } from 'lucide-react';
import { nativeStorySupported, takeStoryPhoto, saveStoryToPhotos, shareStoryNative } from '../native/storyPhoto';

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
  const [notice,setNotice]=useState('');
  const [actionBusy,setActionBusy]=useState(false);
  const {premium}=useApp();
  const [theme,setTheme]=useState<'sport'|'sunset'|'mono'|'midnight'|'cobalt'>('sport');
  const activeTheme=!premium.entitled&&(theme==='midnight'||theme==='cobalt')?'sport':theme;
  const [cropY,setCropY]=useState(50);
  const native=nativeStorySupported();
  const colors = activeTheme==='midnight'?['#2e3450','#101529','#050612','#f9c96f']:activeTheme==='cobalt'?['#1357c2','#10347b','#0a143e','#a7e1ff']:activeTheme==='sunset'?['#6b2545','#34213f','#160f28','#ffe1b5']:activeTheme==='mono'?['#4a4a4a','#242424','#121212','#fff']:['#244c57','#143b40','#071d25','#a3f3da'];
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
      gradient.addColorStop(0, colors[0]);
      gradient.addColorStop(0.48, colors[1]);
      gradient.addColorStop(1, colors[2]);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      if (img) {
        const crop = Math.max(width / img.naturalWidth, height / img.naturalHeight);
        const w = img.naturalWidth * crop;
        const h = img.naturalHeight * crop;
        ctx.drawImage(img, (width - w) / 2, (height - h) * cropY / 100, w, h);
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
      shade.addColorStop(.52, '#041a2240');
      shade.addColorStop(.77, '#041a22dd');
      shade.addColorStop(1, '#041a22fa');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = colors[3];
      ctx.font = '700 35px system-ui, sans-serif';
      ctx.fillText('StepStamp', 80, 145);
      ctx.fillRect(80, 178, 65, 5);

      ctx.fillStyle = '#e9fff9';
      ctx.font = '750 48px system-ui, sans-serif';
      ctx.fillText(title.toLocaleUpperCase(locale), 84, 1105, 910);
      ctx.fillStyle = colors[3];
      ctx.font = '650 32px system-ui, sans-serif';
      ctx.fillText(labels[0], 86, 1180);
      const stats = formatRunStoryStats(distanceM, durationSec, unitSystem, locale);
      ctx.fillStyle = '#fff';
      ctx.font = '900 142px system-ui, sans-serif';
      ctx.fillText(stats[0].value, 78, 1320, 918);
      ctx.fillStyle = '#d7f2e953';
      ctx.fillRect(84, 1384, 912, 3);
      stats.slice(1).forEach(({value}, i) => {
        const x = 84 + i * 475;
        ctx.fillStyle = '#bbdcd5';
        ctx.font = '700 33px system-ui, sans-serif';
        ctx.fillText(labels[i+1], x, 1454, 440);
        ctx.fillStyle = '#fff';
        ctx.font = '800 78px system-ui, sans-serif';
        ctx.fillText(value, x, 1540, 437);
      });
      ctx.fillStyle = colors[3];
      ctx.font = '650 32px system-ui, sans-serif';
      ctx.fillText(tr ? 'Bir adım daha.' : 'One step further.', 84, 1640);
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
  }, [photo, distanceM, durationSec, unitSystem, locale, title, tr, activeTheme, cropY]);

  function usePhoto(file?: File) {
    if (!file) return;
    if ((file.type && !file.type.startsWith('image/')) || file.size > 35 * 1024 * 1024) {
      setError(tr ? '35 MB altında bir fotoğraf seç.' : 'Choose an image under 35 MB.');
      return;
    }
    setExported(null);
    setPhoto(file);
  }

  const save = async () => {
    if (!exported || actionBusy) return;
    if (native) { setActionBusy(true); setError(''); setNotice(''); try {const result=await saveStoryToPhotos(exported); if(result.saved)setNotice(tr?'Fotoğraf galerine kaydedildi. Instagram hikâyesinde galeriden seçebilirsin.':'Saved to Photos. Choose it in your Instagram story.');}catch{setError(tr?'Fotoğraflar’a kaydedilemedi. İzinleri kontrol et.':'Unable to save to Photos. Check permissions.');}finally{setActionBusy(false);}return;}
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
    if (!exported || actionBusy) return;
    const data = { files: [exported] };
    setActionBusy(true);setError('');setNotice('');
    try {
      if(native) {await shareStoryNative(exported); return;}
      if (!navigator.share || !navigator.canShare?.(data)) {
        setNotice(tr?'Bu cihazda paylaşım menüsü yok. PNG’yi kaydet ve Instagram’da seç.':'Sharing is unavailable here. Save the PNG and select it in Instagram.');
        return;
      }
      await navigator.share(data);
    } catch (e) {
      if (!(e instanceof DOMException) || e.name !== 'AbortError') {
        setError(tr ? 'Paylaşım açılamadı. Görseli kaydedebilirsin.' : 'Sharing was unavailable. You can save the image.');
      }
    } finally {setActionBusy(false);}
  };

  const capture = async () => {
    if(actionBusy)return;
    if(!native){cameraInput.current?.click();return;}
    setActionBusy(true);setError('');setNotice('');
    try { const photo=await takeStoryPhoto(); if(photo)usePhoto(photo); }
    catch {setError(tr?'Kamera açılamadı. Kamera iznini kontrol et veya galeriden seç.':'Camera unavailable. Check camera permission or choose a photo.');}
    finally{setActionBusy(false);}
  };

  const button = 'flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)] disabled:opacity-50';
  return (
    <section aria-label={tr ? 'Antrenman hikâyesi' : 'Activity story'} className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] p-4 text-[var(--text-primary)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold">{tr ? 'Antrenman hikâyesi' : 'Activity story'}</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{tr ? 'Instagram hikâyesine uygun 9:16 fotoğrafına mesafe, süre ve temponu ekle.' : 'Add distance, time and pace to a 9:16 Instagram-ready photo.'}</p>
        </div>
        {onClose && <button type="button" className={button} onClick={onClose} aria-label={tr ? 'Kapat' : 'Close'}><X size={18}/></button>}
      </div>
      <canvas ref={canvas} width={width} height={height} role="img" aria-label={tr ? '1080 × 1920 antrenman görseli önizlemesi' : '1080 × 1920 activity image preview'} className="mx-auto block aspect-[9/16] w-full max-w-[240px] rounded-2xl bg-[#143b40]" />
      <input ref={cameraInput} aria-label={tr ? 'Kamera fotoğrafı' : 'Camera photo'} hidden type="file" accept="image/*" capture="environment" onChange={(e) => { usePhoto(e.target.files?.[0]); e.target.value = ''; }}/>
      <input ref={photoInput} aria-label={tr ? 'Galeriden fotoğraf' : 'Photo from library'} hidden type="file" accept="image/*" onChange={(e) => { usePhoto(e.target.files?.[0]); e.target.value = ''; }}/>
      <div className="flex flex-wrap gap-2 justify-center" aria-label={tr?'Tasarım':'Template'}>
        {(['sport','sunset','mono','midnight','cobalt'] as const).map((v,i)=>{const locked=i>=3&&!premium.entitled;return <button key={v} type="button" className={button} aria-pressed={activeTheme===v} disabled={locked} title={locked?(tr?'Premium aboneliği gerekir':'Premium required'):undefined} onClick={()=>{if(!locked)setTheme(v)}} style={{borderColor:activeTheme===v?'var(--accent)':'var(--border-hairline)'}}>{(tr?['Spor','Gün batımı','Sade','Gece','Kobalt']:['Sport','Sunset','Mono','Midnight','Cobalt'])[i]}{locked?' 🔒':''}</button>})}
      </div>
      {photo&&<label className="text-xs block">{tr?'Fotoğraf konumu':'Photo framing'} <input type="range" min={0} max={100} value={cropY} onChange={e=>setCropY(Number(e.target.value))} className="w-full"/></label>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={button} disabled={actionBusy} onClick={()=>void capture()}><Camera size={17}/>{tr ? 'Fotoğraf çek' : 'Take photo'}</button>
        <button type="button" className={button} onClick={() => photoInput.current?.click()}><ImagePlus size={17}/>{tr ? 'Galeriden seç' : 'Choose photo'}</button>
        <button type="button" className={button} disabled={!exported || busy || actionBusy} onClick={()=>void save()}><Download size={17}/>{native?(tr?'Galeriye kaydet':'Save to Photos'):(tr?'PNG kaydet':'Save PNG')}</button>
        <button type="button" className={button} disabled={!exported || busy || actionBusy} onClick={() => void share()}><Share2 size={17}/>{tr ? 'Paylaş' : 'Share'}</button>
      </div>
      {photo && <button type="button" className="min-h-11 text-sm font-semibold underline" onClick={() => { setExported(null); setPhoto(null); }}>{tr ? 'Fotoğrafı kaldır' : 'Remove photo'}</button>}
      <p className="text-xs leading-5 text-[var(--text-secondary)]">{tr ? 'Fotoğraf cihazında işlenir. Görsele konum bilgisi eklenmez.' : 'Your photo stays on this device. No location is added to the export.'}</p>
      {busy && <p role="status" className="text-sm">{tr ? 'Görsel hazırlanıyor…' : 'Preparing image…'}</p>}
      {notice && <p role="status" className="text-sm font-semibold">{notice}</p>}
      {error && <p role="alert" className="text-sm font-semibold text-[var(--text-primary)]">{error}</p>}
    </section>
  );
}
