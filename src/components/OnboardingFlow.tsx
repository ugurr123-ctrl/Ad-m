import React, { useEffect, useState } from 'react';
import { Activity, ArrowRight, Check, ChevronLeft, Compass, Footprints, Heart, Lock, MapPin, Moon, Scale, Target, Trophy, Users } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { translateGender, translatePrimaryGoal } from '../i18n';
import type { LanguageCode } from '../types';
import { BrandMark } from './AmbientBackdrop';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ProfileNumberSelect } from './ProfileNumberSelect';
import { StepPremiumPanel } from './StepPremiumPanel';
import { premiumText } from './premiumCopy';
import './onboarding.css';

const INTRO_TOTAL = 5;
const TOTAL = 6;
const goals = [
 {id:'Adımlarımı takip et', icon:Footprints}, {id:'Daha çok yürü',icon:Trophy},
 {id:'Koşuya hazırlan',icon:Activity}, {id:'Kilo ver',icon:Scale},
 {id:'Genel sağlığını iyileştir',icon:Heart}, {id:'Arkadaşlarınla aktif ol',icon:Users},
 {id:'Başka bir şey',icon:Target},
];
const copy: Record<LanguageCode, string[]> = {
 tr:['Her adım, yeni bir başlangıç.','Hareketini keşfet, rotalarını kaydet ve kendi ritmini yakala.','Sağlığın, tek bir yerde','Apple Sağlık’tan izin verdiğin adım, uyku, kalp ritmi ve antrenman bilgilerini oku. Ölçüm yoksa veri yok olarak görünür.','Apple Sağlık’a bağlan','Bağlanıyor…','Ölçüm bilgileri izin verdiğin sürece okunur. İzinleri Sağlık uygulamasında yönetebilirsin.','iPhone adım sensörü','Apple Sağlık dışında iPhone hareket sensörünü kullanmak istersen etkinleştir.','Yaş','İsteğe bağlı','Kendi ritmini seç','Günlük hedefini kendin belirle.','Hazırsın!','Hedefin belirlendi. Sağlık erişimini ve profilini daha sonra ayarlardan değiştirebilirsin.','StepStamp’i aç','Bağlantı tamamlanamadı veya veri yok. Ayarlardan tekrar deneyebilirsin.','Cihazında kalır','Hareket','Rota','Uyku','Başla','Sağlık bağlantısı','Yalnızca okuma izni','Doğru bilgileri seçerek hesabını kişiselleştir.','Verilerini paylaşmak zorunlu değil.'],
 en:['Every step is a fresh start.','Explore your activity, record routes, and find your rhythm.','Your health, in one place','Read steps, sleep, heart rate and workouts you allow from Apple Health. Missing measurements stay unavailable.','Connect Apple Health','Connecting…','Measurements are read only while allowed. Manage access in the Health app.','iPhone step sensor','Enable the iPhone motion sensor if you want to use it separately from Apple Health.','Age','Optional','Choose your rhythm','Set your own daily goal.','You’re ready!','Your goal is set. You can change health access and your profile later in settings.','Open StepStamp','Connection could not be completed or no data is available. Try again in settings.','Stays on your device','Activity','Routes','Sleep','Get started','Health connection','Read-only access','Choose your own details to personalize your profile.','Sharing your data is optional.'],
 de:['Jeder Schritt ist ein Neuanfang.','Entdecke deine Aktivität, speichere Routen und finde deinen Rhythmus.','Deine Gesundheit an einem Ort','Lies freigegebene Schritte, Schlaf, Herzfrequenz und Trainings aus Apple Health. Fehlende Messwerte bleiben leer.','Apple Health verbinden','Verbinden…','Messwerte werden nur mit Erlaubnis gelesen. Zugriff in Health verwalten.','iPhone-Schrittsensor','Aktiviere optional den iPhone-Bewegungssensor unabhängig von Apple Health.','Alter','Optional','Wähle deinen Rhythmus','Lege dein Tagesziel selbst fest.','Du bist bereit!','Dein Ziel steht fest. Gesundheitszugriff und Profil kannst du später ändern.','StepStamp öffnen','Verbindung fehlgeschlagen oder keine Daten vorhanden. Erneut in den Einstellungen versuchen.','Bleibt auf deinem Gerät','Aktivität','Routen','Schlaf','Loslegen','Gesundheitsverbindung','Nur Lesezugriff','Wähle deine Angaben für dein Profil.','Datenfreigabe ist freiwillig.'],
 fr:['Chaque pas est un nouveau départ.','Explore ton activité, enregistre tes parcours et trouve ton rythme.','Ta santé, au même endroit','Lis les pas, le sommeil, la fréquence cardiaque et les entraînements autorisés dans Apple Santé. Les mesures absentes restent indisponibles.','Connecter Apple Santé','Connexion…','Les mesures sont lues avec ton autorisation. Gère les accès dans Santé.','Capteur de pas iPhone','Active le capteur de mouvement iPhone si tu souhaites l’utiliser séparément.','Âge','Facultatif','Choisis ton rythme','Fixe ton objectif quotidien.','Tout est prêt !','Ton objectif est fixé. Tu peux modifier l’accès santé et ton profil plus tard.','Ouvrir StepStamp','Connexion impossible ou données indisponibles. Réessaie dans les réglages.','Reste sur ton appareil','Activité','Parcours','Sommeil','Commencer','Connexion Santé','Lecture seule','Choisis tes informations pour personnaliser ton profil.','Le partage est facultatif.'],
 es:['Cada paso es un nuevo comienzo.','Explora tu actividad, registra rutas y encuentra tu ritmo.','Tu salud, en un solo lugar','Lee los pasos, sueño, frecuencia cardíaca y entrenamientos autorizados en Apple Salud. Las mediciones ausentes quedan sin datos.','Conectar Apple Salud','Conectando…','Las mediciones se leen con permiso. Gestiona el acceso en Salud.','Sensor de pasos del iPhone','Activa el sensor de movimiento si quieres usarlo aparte de Apple Salud.','Edad','Opcional','Elige tu ritmo','Establece tu objetivo diario.','¡Todo listo!','Tu objetivo está definido. Puedes cambiar el acceso y el perfil en ajustes.','Abrir StepStamp','No se pudo conectar o no hay datos. Inténtalo en ajustes.','Permanece en tu dispositivo','Actividad','Rutas','Sueño','Empezar','Conexión Salud','Solo lectura','Elige tus datos para personalizar tu perfil.','Compartir datos es opcional.'],
 it:['Ogni passo è un nuovo inizio.','Esplora la tua attività, registra percorsi e trova il tuo ritmo.','La tua salute, in un unico posto','Leggi passi, sonno, frequenza cardiaca e allenamenti autorizzati da Apple Salute. Le misurazioni mancanti restano non disponibili.','Collega Apple Salute','Connessione…','Le misurazioni sono lette con il tuo permesso. Gestisci gli accessi in Salute.','Sensore passi iPhone','Attiva il sensore di movimento per utilizzarlo separatamente da Apple Salute.','Età','Facoltativo','Scegli il tuo ritmo','Imposta il tuo obiettivo giornaliero.','Ci sei!','Obiettivo impostato. Puoi modificare accesso e profilo nelle impostazioni.','Apri StepStamp','Connessione non riuscita o dati assenti. Riprova nelle impostazioni.','Resta sul dispositivo','Attività','Percorsi','Sonno','Inizia','Connessione Salute','Sola lettura','Scegli i tuoi dati per personalizzare il profilo.','La condivisione è facoltativa.'],
 ru:['Каждый шаг — новое начало.','Изучай активность, записывай маршруты и находи свой ритм.','Твоё здоровье в одном месте','Читай разрешённые данные о шагах, сне, пульсе и тренировках из Apple Здоровье. Отсутствующие измерения не отображаются.','Подключить Apple Здоровье','Подключение…','Данные читаются только с разрешения. Управляй доступом в приложении Здоровье.','Датчик шагов iPhone','При желании включи датчик движения отдельно от Apple Здоровье.','Возраст','Необязательно','Выбери свой ритм','Установи ежедневную цель.','Всё готово!','Цель установлена. Доступ и профиль можно изменить в настройках.','Открыть StepStamp','Подключение не удалось или нет данных. Повтори в настройках.','Остаётся на устройстве','Активность','Маршруты','Сон','Начать','Подключение здоровья','Только чтение','Выбери свои данные для настройки профиля.','Передача данных необязательна.'],
 ar:['كل خطوة بداية جديدة.','اكتشف نشاطك وسجّل مساراتك واعثر على إيقاعك.','صحتك في مكان واحد','اقرأ الخطوات والنوم ونبض القلب والتمارين التي تسمح بها في صحتي. القياسات المفقودة تبقى غير متاحة.','الاتصال بصحتي من Apple','جارٍ الاتصال…','تُقرأ القياسات بإذنك فقط. تحكم بالوصول في تطبيق صحتي.','مستشعر خطوات iPhone','فعّل مستشعر الحركة إن أردت استخدامه بشكل منفصل عن صحتي.','العمر','اختياري','اختر إيقاعك','حدّد هدفك اليومي.','أنت جاهز!','تم تحديد الهدف. يمكنك تعديل الوصول والملف الشخصي لاحقًا في الإعدادات.','افتح StepStamp','تعذّر الاتصال أو لا توجد بيانات. أعد المحاولة في الإعدادات.','تبقى على جهازك','النشاط','المسارات','النوم','ابدأ','الاتصال بصحتي','قراءة فقط','اختر معلوماتك لتخصيص ملفك الشخصي.','مشاركة بياناتك اختيارية.'],
};

export function OnboardingFlow({onOpenFriends}: {onOpenFriends:()=>void}) {
  const { state, t, lang, formatNum, setOnboardingStep, completeOnboarding, updateProfile, updateSettings, deviceSteps, connectHealth, healthStatus, premium }=useApp();
  const step=Math.min(TOTAL, Math.max(1,state.onboardingStep));
  const {profile}=state;
  const c=copy[lang] ?? copy.en;
  const year=new Date().getFullYear();
  const age=profile.birthYear>0?year-profile.birthYear:0;
  const [motionBusy,setMotionBusy]=useState(false);
  const [motionAttempted,setMotionAttempted]=useState(false);
  const busy=healthStatus==='loading';
  const next=()=>setOnboardingStep(Math.min(TOTAL,step+1));
  const [privacyOpen,setPrivacyOpen]=useState(false);
  const isPaywall=step===TOTAL;
  const paidCopy=(key:Parameters<typeof premiumText>[1])=>premiumText(lang,key);
  useEffect(()=>{window.scrollTo(0,0)},[step]);
  const finish=()=>completeOnboarding(false,'free'); // Native entitlement, not profile flags, authorizes Premium.
  // Restored/verified subscribers never have to dismiss or buy again.
  useEffect(()=>{ if (isPaywall && premium.entitled) finish(); },[isPaywall,premium.entitled]);
  const advance=()=>{
    if (isPaywall || (step===INTRO_TOTAL && premium.entitled)) finish();
    else next();
  };
  const [customGoal,setCustomGoal]=useState(![3000,5000,8000,10000].includes(profile.dailyStepGoal));
  return <div className="ob-shell">
      <header className="ob-header">
        <div className="ob-brand">{step>1?<button type="button" className="ob-back" aria-label={t('nav.back')} onClick={()=>setOnboardingStep(step-1)}><ChevronLeft size={21}/></button>:<BrandMark className="w-6 h-6"/>}<span>StepStamp</span></div>
        <LanguageSwitcher compact align="right"/>
        <div className="ob-progress" aria-label={t('ob.stepLabel',{step,total:TOTAL})}><div className="ob-progress-track">{Array.from({length:TOTAL},(_,i)=><span key={i} className={i<step?'filled':''}/>)}</div><span>{step}/{TOTAL}</span></div>
      </header>
      <main className="ob-main">
        {step===1 && <section className="ob-section ob-welcome">
          <div className="ob-hero">
            <div className="ob-hero-ring ob-ring-1"/><div className="ob-hero-ring ob-ring-2"/>
            <div className="ob-hero-logo"><Footprints size={60} strokeWidth={1.9}/></div>
            <div className="ob-hero-chip ob-chip-heart"><Heart size={19}/></div>
            <div className="ob-hero-chip ob-chip-route"><MapPin size={19}/></div>
            <div className="ob-hero-chip ob-chip-moon"><Moon size={19}/></div>
          </div>
          <div className="ob-heading"><h1>{c[0]}</h1><p>{c[1]}</p></div>
          <div className="ob-features">{[[Activity,c[18]],[Compass,c[19]],[Moon,c[20]]].map(([Icon,label])=>{const Feature=Icon as typeof Activity;return <div key={String(label)}><Feature size={23}/><span>{String(label)}</span></div>})}</div>
          <div className="ob-note"><Lock size={16}/>{c[25]}</div>
        </section>}
        {step===2 && <section className="ob-section">
          <div className="ob-icon ob-heart"><Heart size={30} fill="currentColor"/></div>
          <div className="ob-heading"><h1>{c[2]}</h1><p>{c[3]}</p></div>
          <div className="ob-panel">
            <div className="ob-panel-title"><Heart size={22}/><div><strong>{c[22]}</strong><small>{c[23]}</small></div></div>
            <button type="button" onClick={()=>void connectHealth()} disabled={busy} className="ob-primary ob-inline">{busy?c[5]:c[4]}</button>
            {healthStatus==='ready'?<p className="ob-status"><Check size={16}/>{c[6]}</p>:['error','unavailable'].includes(healthStatus)?<p className="ob-status">{c[16]}</p>:null}
          </div>
          <div className="ob-panel">
            <div className="ob-panel-title"><Footprints size={22}/><div><strong>{c[7]}</strong><small>{c[8]}</small></div></div>
            <button type="button" className="ob-secondary" disabled={motionBusy||deviceSteps.enabled} onClick={async()=>{setMotionBusy(true);try{const granted=await deviceSteps.enable();updateSettings({motionPermissionGranted:granted});}finally{setMotionBusy(false);setMotionAttempted(true);}}}>{deviceSteps.enabled?t('ob.active'):motionBusy?c[5]:t('ob.s1Allow')}</button>
            {motionAttempted&&!deviceSteps.enabled&&<p className="ob-status">{c[16]}</p>}
          </div>
        </section>}
        {step===3 && <section className="ob-section">
          <div className="ob-icon"><Scale size={31}/></div>
          <div className="ob-heading"><h1>{t('ob.s3Heading')}</h1><p>{c[24]}</p></div>
          <div className="ob-panel ob-profile">
            <label className="ob-number-field"><span>{t('ob.gender')} <small>{c[10]}</small></span><div className="ob-number-control"><select aria-label={t('ob.gender')} value={profile.gender} onChange={e=>updateProfile({gender:e.target.value as typeof profile.gender})}><option value="">{t('ob.select')}</option>{(['Erkek','Kadın','Belirtmek İstemiyorum'] as const).map(g=><option key={g} value={g}>{translateGender(lang,g)}</option>)}</select></div></label>
            <ProfileNumberSelect label={c[9]} value={age} min={13} max={120} emptyLabel={t('ob.select')} onChange={n=>updateProfile({birthYear:n?year-n:0})}/>
            <ProfileNumberSelect label={t('home.weight')} value={profile.weightKg} min={20} max={300} unit="kg" emptyLabel={t('ob.select')} onChange={n=>updateProfile({weightKg:n})} format={n=>formatNum(n,Number.isInteger(n)?0:1)}/>
            <ProfileNumberSelect label={t('ob.height')} value={profile.heightCm} min={80} max={250} unit="cm" emptyLabel={t('ob.select')} onChange={n=>updateProfile({heightCm:n})}/>
          </div>
          <div className="ob-note"><Lock size={16}/>{c[10]} · {c[25]}</div>
        </section>}
        {step===4 && <section className="ob-section ob-goal">
          <div className="ob-heading"><h1>{c[11]}</h1><p>{c[12]}</p></div>
          <div className="ob-panel">
            <strong>{t('ob.s8DailyGoal')}</strong>
            <div className="ob-goal-number">{formatNum(profile.dailyStepGoal)} <span>{t('nav.stepUnit')}</span></div>
            <div className="ob-choice-grid">{[3000,5000,8000,10000].map(n=><button type="button" key={n} aria-pressed={profile.dailyStepGoal===n&&!customGoal} onClick={()=>{updateProfile({dailyStepGoal:n});setCustomGoal(false)}}>{formatNum(n)}</button>)}</div>
            <button type="button" className="ob-secondary" onClick={()=>setCustomGoal(v=>!v)}>{t('ob.s5Custom')}</button>
            {customGoal&&<input type="range" aria-label={t('ob.s5Custom')} value={profile.dailyStepGoal} min={500} max={30000} step={500} onChange={e=>updateProfile({dailyStepGoal:Number(e.target.value)})}/>}
          </div>
          <div className="ob-panel">
            <strong>{t('ob.s4Heading')}</strong>
            <div className="ob-goal-options">{goals.map(({id,icon:Icon})=><button type="button" key={id} aria-pressed={profile.primaryGoal===id} onClick={()=>updateProfile({primaryGoal:id})}><Icon size={17}/><span>{translatePrimaryGoal(lang,id)}</span>{profile.primaryGoal===id&&<Check size={17}/>}</button>)}</div>
          </div>
        </section>}
        {step===INTRO_TOTAL && <section className="ob-section ob-summary">
          <div className="ob-icon ob-big"><Check size={48}/></div>
          <div className="ob-heading"><h1>{c[13]}</h1><p>{c[14]}</p></div>
          <div className="ob-panel ob-summary-card"><Target size={24}/><div><small>{t('ob.s8DailyGoal')}</small><strong>{formatNum(profile.dailyStepGoal)} {t('nav.stepUnit')}</strong></div></div>
          <div className="ob-panel ob-summary-card"><Footprints size={24}/><div><small>{t('ob.primaryFocus')}</small><strong>{translatePrimaryGoal(lang,profile.primaryGoal)}</strong></div></div>
          <button className="ob-secondary" onClick={onOpenFriends} type="button"><Users size={18}/>{t('qa.inviteFriend')}</button>
        </section>}
        {isPaywall && !premium.entitled && <section className="ob-section ob-premium" aria-label="StepStamp Premium">
          <div className="ob-heading">
            <h1>{premium.products.some(product=>product.trialDays===7) ? paidCopy('trialTitle') : paidCopy('opening')}</h1>
          </div>
          <StepPremiumPanel premium={premium} lang={lang} onPrivacy={()=>setPrivacyOpen(v=>!v)}/>
          {privacyOpen && <div className="ob-panel" role="region" aria-label={paidCopy('privacy')}>
            <strong>{paidCopy('privacy')}</strong>
            <p className="text-sm text-[var(--text-secondary)]">{lang==='tr'?'Apple Sağlık ölçümleri yalnızca izninle cihazda okunur; sunucuya, yedek dosyasına ve sosyal paylaşımlara aktarılmaz. Arkadaşlık için hesap ve davet verileri sunucuda tutulur. Yalnızca onayladığın arkadaşlara ayrıca seçtiğin adım toplamı veya yaklaşık konum gönderilir; bunları kaldırabilir ve hesabını silebilirsin. Kamera ve antrenman fotoğrafları cihazda işlenir. Etkinleştirilen widget sadece izinli iPhone hareket sensörü günlük toplamını cihazda paylaşır. Destek e-postası yalnızca sen göndermeyi seçersen iletilir.':'Apple Health measurements are read only with permission on your device; they are not sent to the server, backups, or social posts. The optional friends service stores account and invitation data. Steps or approximate location are shared separately only when you confirm for an accepted friend; you can revoke sharing or delete your account. Camera and workout photos are processed on your device. The opt-in widget shares only an authorized iPhone motion-sensor daily total on your device. Support email is sent only if you choose to send it.'}</p>
          </div>}
        </section>}
      </main>
      <footer className="ob-footer">
        <button type="button" className="ob-primary" disabled={busy||motionBusy||premium.action!==null} onClick={advance}><span>{isPaywall?(premium.entitled?c[15]:paidCopy('continueFree')):step===1?c[21]:step===INTRO_TOTAL&&premium.entitled?c[15]:t('nav.continue')}</span><ArrowRight size={20}/></button>
      </footer>
    </div>;
}
