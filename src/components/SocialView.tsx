import React, { useEffect, useState } from 'react';
import { Bell, Send, UserPlus, Users } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { QuickActionType } from '../types';
import { friendCopy } from '../friends/copy';

interface SocialViewProps {
  onOpenSettings: () => void;
  onOpenAction: (action: QuickActionType) => void;
}

export const SocialView: React.FC<SocialViewProps> = ({
  onOpenSettings,
  onOpenAction,
}) => {
  const { state, lang, t, markMessagesRead, addSocialMessage } = useApp();
  const [note, setNote] = useState('');

  const hasUnread = state.messages.some((m) => m.unread);

  useEffect(() => {
    if (hasUnread) {
      markMessagesRead();
    }
  }, [hasUnread, markMessagesRead]);

  const local = state.friends.filter(entry=>!entry.isUser);
  const c = friendCopy(lang);

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    addSocialMessage(note);
    setNote('');
  };

  return (
    <div className="space-y-6 pb-8">
      <header className="sticky top-0 z-20 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-[var(--bg-surface)]/70 backdrop-blur-xl border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-10 h-10 rounded-full surface-card flex items-center justify-center font-display font-bold text-sm"
            aria-label={t('nav.settings')}
          >
            {state.profile.initials}
          </button>

          <h1 className="font-display text-lg font-bold tracking-tight">{t('soc.title')}</h1>

          <button
            type="button"
            onClick={() => onOpenAction('inviteFriend')}
            className="min-w-[44px] min-h-[44px] px-3 rounded-xl surface-card hover:border-[var(--border-strong)] flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors"
            aria-label={t('soc.invite')}
          >
            <UserPlus className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span className="hidden sm:inline">{t('soc.invite')}</span>
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 surface-card rounded-3xl p-4 space-y-3">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Users className="w-4 h-4" style={{ color: 'var(--accent)' }} aria-hidden />
            {c.title}
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">{c.intro}</p>
          <button
            type="button"
            onClick={() => onOpenAction('inviteFriend')}
            className="w-full min-h-[46px] rounded-xl px-3 text-sm font-semibold flex items-center gap-2 justify-center"
            style={{backgroundColor:'var(--accent)',color:'var(--accent-contrast)'}}
          >
            <UserPlus className="w-4 h-4" aria-hidden />
            {lang === 'tr' ? 'Arkadaşları aç' : 'Open friends'}
          </button>
          {local.length > 0 && (
            <details className="rounded-xl surface-subtle p-3">
              <summary className="text-sm cursor-pointer font-semibold">{lang === 'tr' ? 'Bu cihazdaki eski kayıtlar' : 'Old local contacts'}</summary>
              <p className="pt-2 text-xs text-[var(--text-secondary)]">{lang === 'tr' ? 'Bu adlar yalnızca bu cihazda saklıdır, bağlantı veya davet değildir.' : 'These names are only saved on this device; they are not connections or invites.'}</p>
              <ul className="pt-2 space-y-1">{local.map(entry=><li key={entry.id} className="break-words text-sm">{entry.name}</li>)}</ul>
            </details>
          )}
        </section>

        {/* Notifications & Activity Stream Column */}
        <section className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Bell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>{lang === 'tr' ? 'Bu cihazdaki notlar' : 'Notes on this device'}</span>
          </h2>

          {/* Quick Status Update Box */}
          <form onSubmit={handlePost} className="surface-card rounded-2xl p-3 flex gap-2">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={lang === 'tr' ? 'Kendine bir not bırak…' : 'Leave yourself a note…'}
              className="flex-1 min-h-[42px] px-3 bg-transparent text-sm focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t('soc.send')}</span>
            </button>
          </form>

          <div className="space-y-3">
            {state.messages.map((msg) => (
              <article
                key={msg.id}
                className="surface-card rounded-2xl p-4 flex items-start gap-3.5"
              >
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-xs shrink-0"
                  style={{
                    backgroundColor:
                      msg.type === 'system' ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    color: msg.type === 'system' ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  {msg.initials}
                </div>
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{msg.sender}</p>
                    <span className="text-xs text-[var(--text-muted)] font-mono-num">
                      {msg.time === 'Şimdi' ? t('nav.now') : msg.time}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{msg.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
