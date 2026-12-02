import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { SplitModalSlotContext } from './context/SplitModalSlotContext.js';
import { I18nProvider, useI18n } from './i18n/I18nContext.jsx';
import { useAppTheme } from './hooks/useAppTheme.js';
import { useUiStyle } from './hooks/useUiStyle.js';
import { uiStyleShellClass } from './utils/uiStyle.js';
import { useAppBackNavigation } from './hooks/useAppBackNavigation.js';
import { HomePage } from './pages/HomePage.jsx';
import { UiStyleBackdrop } from './components/UiStyleBackdrop.jsx';
import { SignInPage } from './pages/SignInPage.jsx';
import { OnboardingPage } from './pages/OnboardingPage.jsx';
import { LearnLocaleTitleSync } from './components/LearnLocaleTitleSync.jsx';
import { loadGoogleProfile, saveGoogleProfile } from './platform/googleAuthStore.js';
import { bootstrapGoogleSession, completeGoogleSignIn, whenGoogleSessionReady } from './platform/googleSession.js';
import { hasGoogleSession, consumeSignedOutOnce } from './platform/googleSignIn.js';
import { hasTgLinkSession } from './platform/telegramLinkAuth.js';
import { isPlayDevAuth } from './platform/runtime.js';
import { fetchUserProfile } from './api/userApi.js';

const LanguagePage = lazy(() => import('./pages/LanguagePage.jsx').then((m) => ({ default: m.LanguagePage })));
const LearnLanguagePage = lazy(() =>
  import('./pages/LearnLanguagePage.jsx').then((m) => ({ default: m.LearnLanguagePage })),
);
const DictionaryPage = lazy(() => import('./pages/DictionaryPage.jsx').then((m) => ({ default: m.DictionaryPage })));
const PracticePage = lazy(() => import('./pages/PracticePage.jsx').then((m) => ({ default: m.PracticePage })));
const PracticeHubPage = lazy(() =>
  import('./pages/PracticeHubPage.jsx').then((m) => ({ default: m.PracticeHubPage })),
);
const ExpertPracticePage = lazy(() =>
  import('./pages/ExpertPracticePage.jsx').then((m) => ({ default: m.ExpertPracticePage })),
);
const WordPracticePage = lazy(() =>
  import('./pages/WordPracticePage.jsx').then((m) => ({ default: m.WordPracticePage })),
);
const PatternPracticePage = lazy(() =>
  import('./pages/PatternPracticePage.jsx').then((m) => ({ default: m.PatternPracticePage })),
);
const TrainersHubPage = lazy(() =>
  import('./pages/TrainersHubPage.jsx').then((m) => ({ default: m.TrainersHubPage })),
);
const PronounTrainerPage = lazy(() =>
  import('./pages/PronounTrainerPage.jsx').then((m) => ({ default: m.PronounTrainerPage })),
);
const SmalltalkTrainerPage = lazy(() =>
  import('./pages/SmalltalkTrainerPage.jsx').then((m) => ({ default: m.SmalltalkTrainerPage })),
);
const QuestionsTrainerPage = lazy(() =>
  import('./pages/QuestionsTrainerPage.jsx').then((m) => ({ default: m.QuestionsTrainerPage })),
);
const PronounTrainerEsPage = lazy(() =>
  import('./pages/PronounTrainerEsPage.jsx').then((m) => ({ default: m.PronounTrainerEsPage })),
);
const SmalltalkTrainerEsPage = lazy(() =>
  import('./pages/SmalltalkTrainerEsPage.jsx').then((m) => ({ default: m.SmalltalkTrainerEsPage })),
);
const IrregularVerbsPage = lazy(() =>
  import('./pages/IrregularVerbsPage.jsx').then((m) => ({ default: m.IrregularVerbsPage })),
);
const ReaderPage = lazy(() => import('./pages/ReaderPage.jsx').then((m) => ({ default: m.ReaderPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage.jsx').then((m) => ({ default: m.PrivacyPage })));
const ReadmePage = lazy(() => import('./pages/ReadmePage.jsx').then((m) => ({ default: m.ReadmePage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx').then((m) => ({ default: m.SettingsPage })));
const PremiumPage = lazy(() => import('./pages/PremiumPage.jsx').then((m) => ({ default: m.PremiumPage })));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx').then((m) => ({ default: m.AdminPage })));

function RouteFallback() {
  return (
    <div className="boot-loader" role="status" aria-label="Loading">
      <span className="boot-shimmer" aria-hidden="true">
        seashell
      </span>
    </div>
  );
}

function profileFromStore() {
  const p = loadGoogleProfile();
  if (!p) return null;
  const name = String(p.displayName || p.name || 'User').trim();
  const parts = name.split(/\s+/);
  return {
    id: p.userId ?? p.id,
    first_name: parts[0] || 'User',
    last_name: parts.slice(1).join(' ') || undefined,
    photo_200: p.picture || undefined,
  };
}

async function refreshProfileState(setUser, setNeedsOnboarding) {
  try {
    const profile = await fetchUserProfile();
    const prev = loadGoogleProfile() || {};
    saveGoogleProfile({
      ...prev,
      userId: profile.userId,
      displayName: profile.displayName,
      name: profile.displayName ?? prev.name ?? null,
      needsOnboarding: Boolean(profile.needsOnboarding),
    });
    setNeedsOnboarding(Boolean(profile.needsOnboarding));
    if (!profile.needsOnboarding) {
      setUser(profileFromStore());
    }
  } catch {
    setNeedsOnboarding(false);
    setUser(profileFromStore());
  }
}

// getLaunchUrl() отдаёт ссылку запуска всё время жизни процесса — обрабатываем её один раз.
let launchUrlHandled = false;

/** Диплинки seashell://reader → /reader?open=last (ярлык «Читалка» на рабочем столе). */
function DeepLinkHandler() {
  const navigate = useNavigate();
  // navigate меняется при каждой смене экрана; эффект с ним в зависимостях
  // заново открывал читалку после выхода на главную.
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  useEffect(() => {
    if (!Capacitor.isNativePlatform?.()) return undefined;
    const openUrl = (url) => {
      try {
        const u = new URL(String(url));
        if (u.protocol === 'seashell:' && u.hostname === 'reader') {
          navigateRef.current('/reader?open=last');
        }
      } catch {
        /* ignore */
      }
    };
    if (!launchUrlHandled) {
      launchUrlHandled = true;
      CapApp.getLaunchUrl()
        .then((r) => r?.url && openUrl(r.url))
        .catch(() => {});
    }
    const sub = CapApp.addListener('appUrlOpen', (d) => openUrl(d?.url));
    return () => {
      sub?.then?.((h) => h.remove()) ?? sub?.remove?.();
    };
  }, []);
  return null;
}

function AppRoutes({ fetchedUser }) {
  const { t } = useI18n();
  const [exitHint, setExitHint] = useState(false);

  useEffect(() => {
    if (!exitHint) return undefined;
    const id = window.setTimeout(() => setExitHint(false), 2000);
    return () => window.clearTimeout(id);
  }, [exitHint]);

  useAppBackNavigation({ onExitHint: () => setExitHint(true) });

  return (
    <>
      {exitHint ? (
        <div className="ss-exit-hint" role="status" aria-live="polite">
          {t('app.pressBackAgainToExit')}
        </div>
      ) : null}
      <LearnLocaleTitleSync />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route index element={<HomePage fetchedUser={fetchedUser} />} />
          <Route path="dictionary" element={<DictionaryPage />} />
          <Route path="irregular-verbs" element={<IrregularVerbsPage />} />
          <Route path="reader" element={<ReaderPage />} />
          <Route path="practice/word/:wordId" element={<WordPracticePage />} />
          <Route path="practice/pattern" element={<PatternPracticePage />} />
          <Route path="practice" element={<PracticeHubPage />} />
          <Route path="trainers" element={<TrainersHubPage />} />
          <Route path="trainers/pronouns" element={<PronounTrainerPage />} />
          <Route path="trainers/smalltalk" element={<SmalltalkTrainerPage />} />
          <Route path="trainers/questions" element={<QuestionsTrainerPage />} />
          <Route path="trainers/pronouns-es" element={<PronounTrainerEsPage />} />
          <Route path="trainers/smalltalk-es" element={<SmalltalkTrainerEsPage />} />
          <Route path="practice/chat" element={<PracticePage />} />
          <Route path="practice/expert" element={<ExpertPracticePage />} />
          <Route path="practice/expert/:expertId" element={<ExpertPracticePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="admin" element={<AdminPage />} />
          <Route path="premium" element={<PremiumPage />} />
          <Route path="language" element={<LanguagePage />} />
          <Route path="learn-language" element={<LearnLanguagePage />} />
          <Route path="readme" element={<ReadmePage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}

export function App() {
  const [authReady, setAuthReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [fetchedUser, setUser] = useState(null);
  const [splitModalMountEl, setSplitModalMountEl] = useState(null);
  const effectiveTheme = useAppTheme();
  const uiStyle = useUiStyle();
  const shellCls = `seashell-crt seashell-theme-${effectiveTheme} ${uiStyleShellClass(uiStyle)}`;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!hasGoogleSession() && !hasTgLinkSession() && isPlayDevAuth() && !consumeSignedOutOnce()) {
        try {
          await completeGoogleSignIn();
        } catch (err) {
          console.warn('[Seashell] dev sign-in failed', err);
        }
      } else if (hasGoogleSession()) {
        try {
          await bootstrapGoogleSession();
        } catch (err) {
          console.warn('[Seashell] session restore failed', err);
        }
      }
      if (cancelled) return;
      const ok = hasGoogleSession() || hasTgLinkSession();
      setSignedIn(ok);
      if (ok) {
        await refreshProfileState(setUser, setNeedsOnboarding);
      }
      setAuthReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSignedIn() {
    await whenGoogleSessionReady();
    setSignedIn(true);
    await refreshProfileState(setUser, setNeedsOnboarding);
  }

  function onOnboardingComplete() {
    setNeedsOnboarding(false);
    setUser(profileFromStore());
  }

  let body = <RouteFallback />;

  if (authReady && !signedIn) {
    body = (
      <div className={shellCls}>
        <UiStyleBackdrop />
        <div className="seashell-crt-content">
          <SignInPage onSignedIn={() => void onSignedIn()} />
        </div>
      </div>
    );
  } else if (authReady && needsOnboarding) {
    body = (
      <div className={shellCls}>
        <UiStyleBackdrop />
        <div className="seashell-crt-content">
          <OnboardingPage onComplete={() => onOnboardingComplete()} />
        </div>
      </div>
    );
  } else if (authReady) {
    body = (
      <SplitModalSlotContext.Provider value={splitModalMountEl}>
        <div className={shellCls}>
          <UiStyleBackdrop />
          <div className="seashell-crt-content">
            <HashRouter>
              <DeepLinkHandler />
              <AppRoutes fetchedUser={fetchedUser} />
              <div
                ref={setSplitModalMountEl}
                className="seashell-global-modal-mount"
                aria-hidden="true"
              />
            </HashRouter>
          </div>
        </div>
      </SplitModalSlotContext.Provider>
    );
  }

  return (
    <ErrorBoundary>
      <I18nProvider>{body}</I18nProvider>
    </ErrorBoundary>
  );
}
