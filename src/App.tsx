import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Compass,
  Home,
  MessageCircle,
  Plus,
  Settings,
} from 'lucide-react';
import { AmbientBackdrop, BrandMark } from './components/AmbientBackdrop';
import { ExploreView } from './components/ExploreView';
import { FriendsDialog } from './components/FriendsDialog';
import { clearFriendHash, readFriendToken } from './friends/api';
import { HomeView } from './components/HomeView';
import { InsightsAwardsView } from './components/InsightsAwardsView';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { OnboardingFlow } from './components/OnboardingFlow';
import { ActionModal, QuickAddMenu } from './components/QuickAddMenu';
import { SettingsDrawer } from './components/SettingsDrawer';
import { ShareCardStudio } from './components/ShareCardStudio';
import { SocialView } from './components/SocialView';
import { AppProvider, useApp } from './store/AppContext';
import { MainTab, QuickActionType } from './types';

const AppShell: React.FC = () => {
  const { state, toastMessage, t, formatNum } = useApp();
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [insightsInitialSub, setInsightsInitialSub] = useState<'insights' | 'awards'>('insights');
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [activeAction, setActiveAction] = useState<QuickActionType>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const closeAction=useCallback(()=>setActiveAction(null),[]);
  const [friendToken,setFriendToken] = useState(()=>readFriendToken(window.location.hash));
  const [friendsOpen,setFriendsOpen] = useState(friendToken !== null);
  const openFriends = useCallback(()=>setFriendsOpen(true),[]);
  const closeFriends = useCallback(()=>{
    clearFriendHash();
    setFriendToken(null);
    setFriendsOpen(false);
  },[]);
  const openAction = useCallback((action:QuickActionType)=>{
    if (action === 'inviteFriend') openFriends();
    else setActiveAction(action);
  },[openFriends]);

  useEffect(()=>{
    const updateInvite = ()=>{
      const token = readFriendToken(window.location.hash);
      if (token !== null) {
        setFriendToken(token);
        setFriendsOpen(true);
      } else if (friendToken !== null) closeFriends();
    };
    window.addEventListener('hashchange',updateInvite);
    return ()=>window.removeEventListener('hashchange',updateInvite);
  },[friendToken,closeFriends]);
  const friendsDialog = friendsOpen ? <FriendsDialog key={friendToken ?? 'friends'} token={friendToken} onClose={closeFriends} onInvite={token=>setFriendToken(token)}/> : null;

  // Lock only the underlying page while an overlay is open. The overlay keeps
  // its own scroll surface, and the original scroll position is preserved.
  const overlayOpen = quickMenuOpen || activeAction !== null || settingsOpen || shareOpen || friendsOpen;
  useEffect(() => {
    document.documentElement.toggleAttribute('data-step-overlay',overlayOpen);
    return () => document.documentElement.removeAttribute('data-step-overlay');
  }, [overlayOpen]);
  const unreadCount = state.messages.filter((m) => m.unread).length;

  const handleNavigateTab = (tab: MainTab, subTab?: 'insights' | 'awards') => {
    if (subTab) setInsightsInitialSub(subTab);
    if (tab !== activeTab) window.scrollTo({top:0,left:0,behavior:'instant'});
    setActiveTab(tab);
  };

  if (!state.onboardingCompleted) {
    return (
      <>
        <AmbientBackdrop />
        <OnboardingFlow onOpenFriends={openFriends} />
        {friendsDialog}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-surface-solid)] text-xs font-semibold shadow-lg max-w-[90vw] text-center"
          >
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  const navItems: { id: MainTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'home', label: t('nav.home'), icon: Home },
    { id: 'explore', label: t('nav.explore'), icon: Compass },
    { id: 'social', label: t('nav.social'), icon: MessageCircle, badge: unreadCount },
    { id: 'insights', label: t('nav.insights'), icon: BarChart3 },
  ];

  return (
    <div className="step-app-shell min-h-dvh bg-transparent text-[var(--text-primary)] flex relative">
      <AmbientBackdrop />

      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:w-64 xl:w-72 flex-col justify-between sticky top-0 h-screen surface-card border-y-0 border-l-0 p-5 shrink-0">
        <div className="space-y-6">
          {/* Brand Wordmark with Original Cadence Emblem */}
          <div className="flex items-center gap-3 px-2 pt-1">
            <div
              className="w-10 h-10 rounded-xl surface-subtle border border-[var(--border-hairline)] flex items-center justify-center"
              style={{ color: 'var(--accent)' }}
            >
              <BrandMark className="w-6 h-6" />
            </div>
            <span className="font-display text-xl font-semibold tracking-tight whitespace-nowrap text-[var(--text-primary)]">
              StepStamp
            </span>
          </div>

          {/* Primary Navigation */}
          <nav className="space-y-1.5" aria-label="Ana gezinme">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigateTab(item.id)}
                  className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between text-sm font-semibold transition-all ${
                    active
                      ? 'glass-nav-active text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className="w-4 h-4 shrink-0"
                      style={active ? { color: 'var(--accent)' } : undefined}
                    />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className="min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-mono-num font-bold text-[#082028] flex items-center justify-center"
                      style={{ backgroundColor: 'var(--accent-gold)' }}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Primary Quick Add Button */}
          <button
            type="button"
            onClick={() => setQuickMenuOpen(true)}
            className="w-full min-h-[48px] px-4 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <Plus className="w-4 h-4" />
            <span>{t('nav.quickAdd')}</span>
          </button>
        </div>

        {/* Bottom Compact Summary + Language + Settings */}
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl surface-subtle space-y-1.5">
            <div className="flex justify-between text-xs text-[var(--text-muted)]">
              <span>{t('nav.todayGoal')}</span>
              <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                {Math.min(100, Math.round((state.todaySteps / state.profile.dailyStepGoal) * 100))}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--border-hairline)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(100, (state.todaySteps / state.profile.dailyStepGoal) * 100)}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
            <p className="text-[11px] font-mono-num text-[var(--text-muted)]">
              {formatNum(state.todaySteps)} / {formatNum(state.profile.dailyStepGoal)}{' '}
              {t('nav.stepUnit')}
            </p>
          </div>

          <LanguageSwitcher align="left" dropUp />

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full p-2.5 rounded-2xl hover:bg-[var(--bg-subtle)] transition-colors flex items-center justify-between gap-2 text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-full surface-card flex items-center justify-center font-display font-bold text-xs shrink-0">
                {state.profile.initials}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{state.profile.name}</p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {state.profile.isPro ? t('nav.proMember') : t('nav.settings')}
                </p>
              </div>
            </div>
            <Settings className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 pb-24 lg:pb-8">
        <div className="max-w-7xl mx-auto">
          {activeTab === 'home' && (
            <HomeView
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenShare={() => setShareOpen(true)}
              onOpenAction={openAction}
              onNavigateTab={handleNavigateTab}
            />
          )}
          {activeTab === 'explore' && (
            <ExploreView
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenAction={openAction}
            />
          )}
          {activeTab === 'social' && (
            <SocialView
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenAction={openAction}
            />
          )}
          {activeTab === 'insights' && (
            <InsightsAwardsView
              key={insightsInitialSub}
              initialSubTab={insightsInitialSub}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar + Quick-Add + Trigger */}
      <nav
        aria-label="Alt gezinme"
        className="step-bottom-nav lg:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none"
      >
        <div className="max-w-md mx-auto flex items-center gap-2.5 pointer-events-auto">
          <div className="flex-1 min-w-0 h-16 rounded-2xl bg-[var(--bg-surface)]/92 backdrop-blur-md border border-[var(--border-hairline)] shadow-lg grid grid-cols-4 items-center px-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigateTab(item.id)}
                  className="relative h-full flex flex-col items-center justify-center gap-1 transition-colors"
                  style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                >
                  <span className="relative">
                    <Icon className="w-5 h-5" />
                    {item.badge && item.badge > 0 ? (
                      <span
                        className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono-num font-bold flex items-center justify-center"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </span>
                  <span className="max-w-full truncate px-0.5 text-[10px] font-semibold tracking-tight whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setQuickMenuOpen(true)}
            aria-label={t('nav.quickAdd')}
            className="w-14 h-14 rounded-2xl shadow-lg flex items-center justify-center shrink-0 transition-transform active:scale-95"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>
      </nav>

      {/* Overlays & Studios */}
      <QuickAddMenu
        open={quickMenuOpen}
        onClose={() => setQuickMenuOpen(false)}
        onSelect={openAction}
      />

      <ActionModal action={activeAction} onClose={closeAction} />
      {friendsDialog}

      <ShareCardStudio open={shareOpen} onClose={() => setShareOpen(false)} />

      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl bg-[var(--text-primary)] text-[var(--bg-surface-solid)] text-xs font-semibold shadow-lg max-w-[90vw] text-center"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
