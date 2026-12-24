import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { useApp } from '../store/AppContext';
import {
  canSchedule, formatReminderTime, loadReminderTimes, notificationClient,
  saveReminderTimes, parseReminderTime, type ReminderSlot, type NotificationState
} from '../native/notifications';

const copy = {
  tr: ['Günlük motivasyon', 'Sabah', 'Akşam', 'Hatırlatma saati', 'Etkinleştir', 'Saati güncelle', 'Kapat', 'Bildirim izni ver', 'iPhone ayarlarını aç', 'İzin bekleniyor', 'İzin kapalı', 'Bildirim izni açık', 'Sessiz bildirim izni', 'Bildirim durumu okunamadı', 'Yalnızca iPhone uygulamasında çalışır.', 'Test bildirimi planla', 'Testi iptal et', '10 saniye içinde bildirim planlandı. Uygulamadan çık veya telefonunu kilitle; gösterim iOS ayarlarına bağlıdır.', 'Bu hatırlatma cihazında planlanır; uygulama kapalıyken de iOS tarafından gösterilebilir. Kişisel sağlık verisi bildirimde yer almaz. Arkadaş bildirimleri ve uzaktan bildirimler henüz bağlı değil.', 'Planlanan saat', 'Planlanmadı', 'Bildirim işlemi tamamlanamadı. Tekrar dene.', 'Bildirim durumu kontrol ediliyor…', 'Sistem uyarıları kapalı; bildirimler görünmeyebilir.', 'Durumu yenile'],
  en: ['Daily motivation', 'Morning', 'Evening', 'Reminder time', 'Enable', 'Update time', 'Disable', 'Allow notifications', 'Open iPhone settings', 'Permission not requested', 'Permission denied', 'Notifications authorized', 'Quiet authorization', 'Could not read notification status', 'Available only in the iPhone app.', 'Schedule test notification', 'Cancel test', 'A reminder was scheduled for 10 seconds from now. Leave the app or lock your phone; delivery depends on iOS settings.', 'Reminders are scheduled on your device. iOS can present them when the app is closed. No personal health data is included. Friend notifications and remote push are not connected yet.', 'Scheduled time', 'Not scheduled', 'Notification action could not be completed. Try again.', 'Checking notification status…', 'System alerts are off; notifications may not appear.', 'Refresh status'],
  de: ['Tägliche Motivation','Morgen','Abend','Uhrzeit','Aktivieren','Zeit ändern','Deaktivieren','Mitteilungen erlauben','iPhone-Einstellungen öffnen','Berechtigung ausstehend','Berechtigung verweigert','Mitteilungen erlaubt','Stille Mitteilungen erlaubt','Status nicht verfügbar','Nur in der iPhone-App verfügbar.','Testmitteilung planen','Test abbrechen','Eine Mitteilung ist in 10 Sekunden geplant. Verlasse die App oder sperre das iPhone; die Anzeige hängt von iOS ab.','Erinnerungen werden auf deinem Gerät geplant. iOS kann sie bei geschlossener App anzeigen. Keine persönlichen Gesundheitsdaten. Freundes- und Push-Mitteilungen sind noch nicht verbunden.','Geplante Zeit','Nicht geplant','Aktion fehlgeschlagen. Erneut versuchen.','Status wird geprüft…','Systemhinweise sind deaktiviert.','Status aktualisieren'],
  fr: ['Motivation quotidienne','Matin','Soir','Heure du rappel','Activer','Modifier l’heure','Désactiver','Autoriser les notifications','Ouvrir les réglages iPhone','Autorisation non demandée','Autorisation refusée','Notifications autorisées','Autorisation silencieuse','État indisponible','Disponible uniquement sur iPhone.','Programmer un test','Annuler le test','Un rappel est prévu dans 10 secondes. Quitte l’app ou verrouille ton iPhone ; l’affichage dépend d’iOS.','Rappels programmés sur ton appareil. iOS peut les afficher lorsque l’app est fermée. Aucune donnée de santé personnelle. Les notifications d’amis et à distance ne sont pas encore connectées.','Heure programmée','Non programmé','Échec. Réessaie.','Vérification en cours…','Les alertes système sont désactivées.','Actualiser'],
  es: ['Motivación diaria','Mañana','Tarde','Hora del recordatorio','Activar','Cambiar hora','Desactivar','Permitir notificaciones','Abrir ajustes del iPhone','Permiso no solicitado','Permiso denegado','Notificaciones autorizadas','Autorización silenciosa','Estado no disponible','Solo disponible en iPhone.','Programar prueba','Cancelar prueba','Se programó un aviso en 10 segundos. Sal de la app o bloquea el teléfono; la entrega depende de iOS.','Los recordatorios se programan en tu dispositivo. iOS puede mostrarlos con la app cerrada. Sin datos de salud personales. Las notificaciones de amigos y remotas aún no están conectadas.','Hora programada','Sin programar','Error. Inténtalo de nuevo.','Comprobando estado…','Alertas del sistema desactivadas.','Actualizar estado'],
  it: ['Motivazione quotidiana','Mattina','Sera','Ora del promemoria','Attiva','Cambia ora','Disattiva','Consenti notifiche','Apri impostazioni iPhone','Permesso non richiesto','Permesso negato','Notifiche autorizzate','Autorizzazione silenziosa','Stato non disponibile','Disponibile solo su iPhone.','Programma una prova','Annulla prova','Avviso programmato tra 10 secondi. Esci dall’app o blocca l’iPhone; la consegna dipende da iOS.','Promemoria programmati sul dispositivo. iOS può mostrarli ad app chiusa. Nessun dato sanitario personale. Le notifiche di amici e push non sono ancora collegate.','Ora programmata','Non programmato','Errore. Riprova.','Verifica dello stato…','Avvisi di sistema disattivati.','Aggiorna stato'],
  ru: ['Ежедневная мотивация','Утро','Вечер','Время напоминания','Включить','Изменить время','Выключить','Разрешить уведомления','Открыть настройки iPhone','Разрешение не запрошено','Разрешение отклонено','Уведомления разрешены','Тихие уведомления','Статус недоступен','Только в приложении iPhone.','Запланировать проверку','Отменить проверку','Напоминание запланировано через 10 секунд. Выйдите из приложения или заблокируйте телефон; показ зависит от iOS.','Напоминания настраиваются на устройстве. iOS может показывать их при закрытом приложении. Без личных данных о здоровье. Уведомления друзей и удалённые push пока не подключены.','Запланированное время','Не запланировано','Ошибка. Повторите попытку.','Проверка статуса…','Системные оповещения выключены.','Обновить статус'],
  ar: ['تحفيز يومي','الصباح','المساء','وقت التذكير','تفعيل','تحديث الوقت','إيقاف','السماح بالإشعارات','فتح إعدادات iPhone','لم يُطلب الإذن','الإذن مرفوض','الإشعارات مسموحة','إذن صامت','تعذر قراءة الحالة','متاح فقط في تطبيق iPhone.','جدولة إشعار تجريبي','إلغاء الاختبار','تمت جدولة تذكير بعد 10 ثوانٍ. اخرج من التطبيق أو اقفل الهاتف؛ يعتمد العرض على iOS.','تُجدول التذكيرات على جهازك ويمكن لنظام iOS عرضها عند إغلاق التطبيق. لا بيانات صحية شخصية. إشعارات الأصدقاء والإشعارات البعيدة غير متصلة بعد.','الوقت المجدول','غير مجدول','تعذر إكمال العملية. حاول مجددًا.','جارٍ التحقق…','تنبيهات النظام معطلة.','تحديث الحالة']
};
export default function StepNotificationPanel() {
  const { lang } = useApp();
  const c = copy[lang] ?? copy.en;
  const [state, setState] = useState<NotificationState | null>(null);
  const [times, setTimes] = useState(loadReminderTimes);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(false);
  const actionRef = useRef(false);
  const version = useRef(0);
  const mounted = useRef(false);
  const refresh = useCallback(async () => {
    if (actionRef.current) return;
    const v = ++version.current;
    const result = await notificationClient.status();
    if (mounted.current && v === version.current) setState(result);
  }, []);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    const onVisible = () => { if (!document.hidden) void refresh(); };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      mounted.current = false;
      version.current++;
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);
  useEffect(() => {
    if (!state?.testPending) return;
    const id = window.setInterval(refresh, 3000);
    return () => window.clearInterval(id);
  }, [state?.testPending, refresh]);
  useEffect(() => {
    saveReminderTimes(times);
  }, [times]);
  async function act(work: () => Promise<NotificationState>, verify?: (result: NotificationState) => boolean) {
    if (actionRef.current) return;
    actionRef.current = true;
    version.current++;
    setBusy(true); setActionError(false);
    try {
      const result = await work();
      if (mounted.current) {
        setState(result);
        setActionError(result.permission === 'error' || !!(verify && !verify(result)));
      }
    } finally {
      actionRef.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  const permission = state?.permission;
  const available = !!state && !['unavailable','unknown','error'].includes(state.permission);
  const permitted = !!state && canSchedule(state);
  const permissionText = !state ? c[22] : permission === 'notDetermined' ? c[9] : permission === 'denied' ? c[10] :
    permission === 'authorized' ? c[11] : permission === 'provisional' ? c[12] : permission === 'unavailable' ? c[14] : c[13];
  const button = 'min-h-11 px-4 py-2 rounded-xl surface-card font-semibold text-sm disabled:opacity-40';
  return <section className="space-y-4 min-w-0">
    <div className="flex items-center gap-3"><Bell size={22}/><h3 className="font-display font-bold text-lg">{c[0]}</h3></div>
    <p className="text-sm text-[var(--text-secondary)]">{c[18]}</p>
    <div className="rounded-2xl surface-subtle p-3 space-y-3">
      <p role="status" className="text-sm font-semibold">{permissionText}</p>
      {!!state && permitted && !state.alertsEnabled && <p className="text-xs text-[var(--text-secondary)]">{c[23]}</p>}
      {permission === 'notDetermined' && <button className={button} disabled={busy} onClick={() => act(notificationClient.requestPermission)}>{c[7]}</button>}
      {(permission === 'denied' || (permitted && !state?.alertsEnabled)) && <button className={button} disabled={busy} onClick={async () => setActionError(!(await notificationClient.openSettings()))}>{c[8]}</button>}
      {(!available && permission !== 'unavailable') && <button className={button} disabled={busy} onClick={refresh}>{c[24]}</button>}
    </div>
    {available && (['morning','evening'] as ReminderSlot[]).map((slot,i) => {
      const scheduled = state?.daily[slot];
      return <div key={slot} className="rounded-2xl surface-subtle p-3 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="font-semibold">{c[i+1]}</h4>
          <span className="text-xs text-[var(--text-secondary)]">{scheduled ? c[19] + ': ' + formatReminderTime(scheduled) : c[20]}</span>
        </div>
        <label className="flex items-center justify-between gap-2 text-sm">
          {c[3]}<input type="time" disabled={busy} value={times[slot]} className="rounded-lg surface-card px-3 py-2 text-base min-w-0" onChange={e => { if (parseReminderTime(e.target.value)) setTimes(prev => ({...prev,[slot]:e.target.value})); }}/>
        </label>
        <div className="flex gap-2 flex-wrap">
          <button className={button} disabled={busy || !permitted} onClick={() => act(() => notificationClient.scheduleDaily(slot,times[slot],lang), result => !!result.daily[slot] && formatReminderTime(result.daily[slot]!) === times[slot] && canSchedule(result))}>{scheduled ? c[5] : c[4]}</button>
          {!!scheduled && <button className={button} disabled={busy} onClick={() => act(() => notificationClient.cancel(slot), result => !result.daily[slot])}>{c[6]}</button>}
        </div>
      </div>;
    })}
    {available && <div className="space-y-2">
      <div className="flex gap-2 flex-wrap">
        <button className={button} disabled={busy || !permitted} onClick={() => act(() => notificationClient.scheduleTest(lang), result => result.testPending && canSchedule(result))}>{c[15]}</button>
        {state?.testPending && <button className={button} disabled={busy} onClick={() => act(() => notificationClient.cancel('test'), result => !result.testPending)}>{c[16]}</button>}
      </div>
      {state?.testPending && permitted && <p role="status" className="text-xs text-[var(--text-secondary)]">{c[17]}</p>}
    </div>}
    {actionError && <p role="alert" className="text-sm text-rose-500">{c[21]}</p>}
  </section>;
}
