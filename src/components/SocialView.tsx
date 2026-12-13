import React, { useEffect, useState } from 'react';
import { Bell, Heart, Send, UserPlus, Users } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { QuickActionType } from '../types';

interface SocialViewProps {
  onOpenSettings: () => void;
  onOpenAction: (action: QuickActionType) => void;
}

export const SocialView: React.FC<SocialViewProps> = ({
  onOpenSettings,
  onOpenAction,
}) => {
  const { state, t, formatNum, markMessagesRead, cheerFriend, addSocialMessage } = useApp();
  const [note, setNote] = useState('');

  const hasUnread = state.messages.some((m) => m.unread);

  useEffect(() => {
    if (hasUnread) {
      markMessagesRead();
    }
  }, [hasUnread, markMessagesRead]);

  const rankedFriends = [...state.friends].sort((a, b) => b.stepsToday - a.stepsToday);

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
        {/* Friends Ranking Column */}
        <section className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Users className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span>{t('soc.dailyRanking')}</span>
            </h2>
            <span className="text-xs text-[var(--text-muted)] font-mono-num">
              {t('soc.peopleCount', { count: rankedFriends.length })}
            </span>
          </div>

          <div className="surface-card rounded-3xl divide-y divide-[var(--border-hairline)] overflow-hidden">
            {rankedFriends.map((f, idx) => (
              <div key={f.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-5 text-xs font-mono-num font-bold text-[var(--text-muted)]">
                    {idx + 1}
                  </span>
                  <span
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-xs shrink-0 ${
                      f.isUser ? '' : 'surface-subtle'
                    }`}
                    style={
                      f.isUser
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                        : undefined
                    }
                  >
                    {f.initials}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {f.name} {f.isUser ? `· ${t('nav.me')}` : ''}
                    </p>
                    <p className="text-xs font-mono-num text-[var(--text-muted)]">
                      {formatNum(f.stepsToday)} {t('nav.stepUnit')} ·{' '}
                      {f.lastActive === 'Şimdi' ? t('nav.now') : f.lastActive}
                    </p>
                  </div>
                </div>
                {!f.isUser && (
                  <button
                    type="button"
                    onClick={() => cheerFriend(f.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      f.cheered ? '' : 'surface-subtle text-[var(--text-secondary)]'
                    }`}
                    style={
                      f.cheered
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                        : undefined
                    }
                  >
                    <Heart className={`w-3.5 h-3.5 ${f.cheered ? 'fill-current' : ''}`} />
                    <span>{f.cheered ? t('soc.cheered') : t('soc.cheer')}</span>
                  </button>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onOpenAction('inviteFriend')}
            className="w-full min-h-[46px] rounded-2xl border border-dashed border-[var(--border-strong)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors flex items-center justify-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t('soc.addFriendBtn')}</span>
          </button>
        </section>

        {/* Notifications & Activity Stream Column */}
        <section className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Bell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span>{t('soc.activityFeed')}</span>
          </h2>

          {/* Quick Status Update Box */}
          <form onSubmit={handlePost} className="surface-card rounded-2xl p-3 flex gap-2">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('soc.notePlaceholder')}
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
