import React, { useRef } from 'react';
import { Heart, Upload } from 'lucide-react';
import { useApp } from '../store/AppContext';

interface HealthAccessPanelProps {
  onConfirm: () => void;
  onDeny?: () => void;
  compact?: boolean;
}

const importHints = {
  tr: 'Yalnızca bugünün adımları aktarılır. XML’de tek kaynağın çakışmayan ölçümleri, JSON’da tarih ve adım toplamı olmalı.',
  en: 'Only today’s steps are imported. Use one source with nonoverlapping samples in XML, or a dated step total in JSON.',
  de: 'Nur die heutigen Schritte werden importiert. XML benötigt eine Quelle ohne überlappende Messungen; JSON eine datierte Schrittzahl.',
  fr: 'Seuls les pas d’aujourd’hui sont importés. Utilisez un XML d’une source sans chevauchement ou un total daté en JSON.',
  es: 'Solo se importan los pasos de hoy. Usa un XML de una fuente sin solapamientos o un total fechado en JSON.',
  it: 'Si importano solo i passi di oggi. Usa un XML di una fonte senza sovrapposizioni o un totale datato in JSON.',
  ru: 'Импортируются только шаги за сегодня. Используйте XML одного источника без пересечений или JSON с датой и итогом.',
  ar: 'تُستورد خطوات اليوم فقط. استخدم XML من مصدر واحد دون تداخل أو إجمالي خطوات مؤرخًا بتنسيق JSON.',
};

export const HealthAccessPanel: React.FC<HealthAccessPanelProps> = ({ onConfirm, onDeny, compact = false }) => {
  const { lang, t, importHealthExportFile } = useApp();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-5">
      <div className="w-14 h-14 rounded-2xl surface-card flex items-center justify-center mx-auto">
        <Heart className="w-7 h-7 text-rose-500 fill-rose-500" />
      </div>
      <div className="text-center space-y-2">
        <h2 className="font-display text-2xl font-bold">{t('health.title')}</h2>
        <p className="text-sm text-[var(--text-secondary)]">{t('health.readDesc')}</p>
        <p className="text-xs text-[var(--text-muted)]">{importHints[lang]}</p>
      </div>
      <input ref={input} type="file" accept=".xml,.json,application/xml,text/xml,application/json"
        className="hidden" onChange={async (event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file && file.size <= 30_000_000) importHealthExportFile(await file.text(), file.name);
          else if (file) importHealthExportFile('', file.name);
        }} />
      <button type="button" onClick={() => input.current?.click()}
        className="w-full min-h-[48px] rounded-xl px-4 py-2 font-semibold surface-card flex items-center justify-center gap-2">
        <Upload className="w-4 h-4" />
        {t('health.importFile')}
      </button>
      <button type="button" onClick={onDeny ?? onConfirm}
        className={compact ? 'w-full min-h-[44px] rounded-xl surface-subtle font-semibold' : 'w-full min-h-[48px] rounded-xl surface-subtle font-semibold'}>
        {onDeny ? t('nav.skip') : t('nav.continue')}
      </button>
    </div>
  );
};
