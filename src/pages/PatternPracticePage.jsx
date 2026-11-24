import {
  Panel,
  PanelHeader,
  PanelHeaderBack,
  Group,
  GroupHeader,
  Box,
  Text,
  Footnote,
  Input,
  Textarea,
  FormItem,
  Spinner,
  Cell,
  Button,
} from '../components/Ui.jsx';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PracticeLevelPicker } from '../components/PracticeLevelPicker.jsx';
import { SplitModalSlotContext } from '../context/SplitModalSlotContext.js';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AdBanner } from '../components/AdBanner.jsx';
import * as practiceApi from '../api/practiceApi.js';
import { useI18n } from '../i18n/I18nContext.jsx';
import { usePlatformUser } from '../hooks/usePlatformUser.js';
import { usePracticeVoiceInput } from '../hooks/usePracticeVoiceInput.js';
import { useAutofocusInput } from '../hooks/useAutofocusInput.js';
import { usePremium } from '../hooks/usePremium.js';
import { useEscapeBack } from '../hooks/useEscapeBack.js';
import { setCustomBackHandler } from '../utils/backNavigation.js';
import {
  isStudySttSupported,
  isStudyTtsSupported,
  useLearnLocale,
} from '../hooks/useLearnLocale.js';
import { dictMessageForLearn, practiceStudyLangLabel } from '../utils/contentLocale.js';
import { speechLocaleForLearn } from '../utils/studySpeech.js';
import { fetchUserLimits } from '../api/userApi.js';
import { runWithAdRetry, isAdUnavailableError } from '../utils/limitsGate.js';
import { discardEmptyPracticeSession } from '../utils/discardEmptyPracticeSession.js';
import { ListenTtsButton } from '../components/ListenTtsButton.jsx';
import { PracticeVoiceCell } from '../components/PracticeVoiceCell.jsx';
import { getStudyModuleCode } from '../modules/learnModuleSwitch.js';
import {
  loadPatternHistoryCache,
  savePatternHistoryCache,
  upsertPatternHistoryCache,
  removePatternHistoryCache,
  patternHistoryTitle,
  savePatternPracticeSessionId,
} from '../utils/practicePatternHistory.js';

/** Сравнение транскрипта/ответа с эталоном: регистр и пунктуация не важны. */
function normalizeSpeech(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const formatDate = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString();
};

export function PatternPracticePage() {
  const splitModalMount = useContext(SplitModalSlotContext);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const querySessionId = searchParams.get('session');
  const { t: tr, tb } = useI18n();
  const learnLocale = useLearnLocale();
  const studyTtsSupported = isStudyTtsSupported(learnLocale);
  const studySttSupported = isStudySttSupported(learnLocale);
  const { error: userError, ready: vkReady } = usePlatformUser();

  const [sessionId, setSessionId] = useState(null);
  const [patternSeed, setPatternSeed] = useState('');
  const [patternMeta, setPatternMeta] = useState(null);
  const [seedDraft, setSeedDraft] = useState('');
  const [view, setView] = useState('learn'); // 'learn' | 'practice'
  const [turns, setTurns] = useState([]);
  const [repeatResults, setRepeatResults] = useState({}); // idx → {ok, heard}
  const [blankInputs, setBlankInputs] = useState({}); // idx → string
  const [blankResults, setBlankResults] = useState({}); // idx → 'ok' | 'miss' | 'shown'
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [booting, setBooting] = useState(true);
  const [historySessions, setHistorySessions] = useState(() => loadPatternHistoryCache(learnLocale));
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);
  const [, setLimits] = useState(null);
  const restoreGenRef = useRef(0);
  const repeatExampleRef = useRef(-1);
  const repeatResultsRef = useRef({});

  const { premium } = usePremium();
  const examples = useMemo(
    () => (Array.isArray(patternMeta?.examples) ? patternMeta.examples : []),
    [patternMeta],
  );
  const blanks = useMemo(
    () => (Array.isArray(patternMeta?.blanks) ? patternMeta.blanks : []),
    [patternMeta],
  );
  // turns[0] — сид-обмен (якорь); попытки — всё после него.
  const attempts = useMemo(
    () =>
      turns
        .filter((t) => !t.opening)
        .slice(1)
        .map((t) => ({
          text: t.userText,
          verdict: t.corrections ? 'miss' : 'match',
          hint: t.corrections ?? null,
          fixedSentence: t.echo ?? null,
        })),
    [turns],
  );
  const matchedCount = attempts.filter((a) => a.verdict === 'match').length;
  const inSession = Boolean(sessionId);

  useEffect(() => {
    if (vkReady && !premium) {
      fetchUserLimits().then(setLimits).catch(console.error);
    }
  }, [vkReady, premium]);

  useEffect(() => {
    if (userError) setError(userError);
  }, [userError]);

  useEffect(() => {
    setHistorySessions(loadPatternHistoryCache(learnLocale));
  }, [learnLocale]);

  const applyTurnData = useCallback(
    (data) => {
      if (data.sessionId) {
        setSessionId(data.sessionId);
        savePatternPracticeSessionId(learnLocale, data.sessionId);
      }
      if (data.patternSeed) setPatternSeed(data.patternSeed);
      if (data.patternMeta) setPatternMeta(data.patternMeta);
      if (Array.isArray(data.turns)) setTurns(data.turns.filter((t) => !t.opening));
    },
    [learnLocale],
  );

  const cacheSession = useCallback(
    (extra = {}) => {
      if (!sessionId && !extra.id) return;
      upsertPatternHistoryCache(learnLocale, {
        id: extra.id ?? sessionId,
        patternSeed: extra.patternSeed ?? patternSeed,
        patternLabel: extra.patternLabel ?? patternMeta?.patternLabel ?? null,
        targetLang: learnLocale,
        updatedAt: Date.now(),
        userTurnCount: attempts.length,
        lastPreview: extra.lastPreview ?? null,
      });
    },
    [sessionId, learnLocale, patternSeed, patternMeta, attempts.length],
  );

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    const cached = loadPatternHistoryCache(learnLocale);
    if (cached.length) setHistorySessions(cached);
    try {
      const data = await practiceApi.fetchPracticeSessionsList('pattern');
      const study = getStudyModuleCode(learnLocale);
      const sessions = Array.isArray(data?.sessions)
        ? data.sessions.filter((s) => getStudyModuleCode(s.targetLang) === study).slice(0, 10)
        : [];
      setHistorySessions(sessions);
      savePatternHistoryCache(learnLocale, sessions);
    } catch (e) {
      console.error(e);
      if (!cached.length) {
        setHistorySessions([]);
        setHistoryError(e?.message || tr('errors.generic'));
      }
    } finally {
      setHistoryLoading(false);
    }
  }, [learnLocale, tr]);

  const resetAttemptState = useCallback(() => {
    setRepeatResults({});
    repeatResultsRef.current = {};
    setBlankInputs({});
    setBlankResults({});
    setView('learn');
  }, []);

  const resetPracticeState = useCallback(() => {
    setTurns([]);
    setPatternMeta(null);
    resetAttemptState();
  }, [resetAttemptState]);

  const restoreSession = useCallback(
    async (targetId) => {
      const gen = ++restoreGenRef.current;
      setSessionId(targetId);
      setBooting(true);
      setError(null);
      try {
        const bundle = await practiceApi.fetchPracticeSession(targetId);
        if (restoreGenRef.current !== gen) return;
        const study = getStudyModuleCode(learnLocale);
        if (
          !bundle ||
          bundle.session.mode !== 'pattern' ||
          getStudyModuleCode(bundle.session.targetLang) !== study
        ) {
          setSessionId(null);
          setPatternSeed('');
          savePatternPracticeSessionId(learnLocale, null);
          return;
        }
        applyTurnData({
          sessionId: targetId,
          patternSeed: bundle.session.patternSeed,
          patternMeta: bundle.session.patternMeta ?? null,
          turns: bundle.turns ?? [],
        });
        resetAttemptState();
      } catch {
        if (restoreGenRef.current === gen) setError(tr('errors.loadFailed'));
      } finally {
        if (restoreGenRef.current === gen) setBooting(false);
      }
    },
    [learnLocale, applyTurnData, resetAttemptState, tr],
  );

  useEscapeBack();
  useEffect(() => {
    if (!vkReady) return;
    if (querySessionId) {
      void restoreSession(querySessionId);
      return;
    }
    void loadHistory();
    setBooting(false);
    setSessionId(null);
    setPatternSeed('');
    resetPracticeState();
  }, [vkReady, learnLocale, querySessionId, restoreSession, loadHistory, resetPracticeState]);

  const submitSeed = useCallback(async () => {
    const seed = seedDraft.trim();
    if (!seed || loading) return;
    setLoading(true);
    setError(null);
    resetPracticeState();
    const sendTurn = async () => {
      const data = await practiceApi.postPatternPracticeTurn({ userText: seed, sessionId: null });
      applyTurnData(data);
      upsertPatternHistoryCache(learnLocale, {
        id: data.sessionId,
        patternSeed: data.patternSeed ?? seed,
        patternLabel: data.patternMeta?.patternLabel ?? null,
        targetLang: learnLocale,
        updatedAt: Date.now(),
        userTurnCount: 0,
      });
      const fresh = await fetchUserLimits().catch(() => null);
      if (fresh) setLimits(fresh);
    };
    try {
      const result = await runWithAdRetry({
        type: 'practice',
        action: sendTurn,
        confirm: () => window.confirm(tr('practice.limitAdConfirm')),
        onLimitsUpdate: setLimits,
      });
      if (result === null) return;
      setSeedDraft('');
      setView('learn');
    } catch (e) {
      setError(
        isAdUnavailableError(e) ? tr('ads.unavailable') : e.message || tr('errors.sendFailed'),
      );
    } finally {
      setLoading(false);
    }
  }, [seedDraft, loading, learnLocale, applyTurnData, resetPracticeState, tr]);

  const submitAttempt = useCallback(
    async (raw) => {
      const userText = String(raw).trim();
      if (!userText || loading || !sessionId) return;
      setLoading(true);
      setError(null);
      setInput('');
      const sendTurn = async () => {
        const data = await practiceApi.postPatternPracticeTurn({ userText, sessionId });
        applyTurnData(data);
        cacheSession({
          patternSeed: data.patternSeed,
          patternLabel: data.patternMeta?.patternLabel,
          lastPreview: userText,
        });
        const fresh = await fetchUserLimits().catch(() => null);
        if (fresh) setLimits(fresh);
      };
      try {
        const result = await runWithAdRetry({
          type: 'practice',
          action: sendTurn,
          confirm: () => window.confirm(tr('practice.limitAdConfirm')),
          onLimitsUpdate: setLimits,
        });
        if (result === null) setInput(userText);
      } catch (e) {
        setError(
          isAdUnavailableError(e) ? tr('ads.unavailable') : e.message || tr('errors.sendFailed'),
        );
        setInput(userText);
      } finally {
        setLoading(false);
      }
    },
    [loading, sessionId, applyTurnData, cacheSession, tr],
  );

  const repeatVoice = usePracticeVoiceInput({
    onTranscript: (text) => {
      const i = repeatExampleRef.current;
      const ex = examples[i];
      if (i < 0 || !ex) return;
      const ok = normalizeSpeech(text) === normalizeSpeech(ex);
      const next = { ...repeatResultsRef.current, [i]: { ok, heard: ok ? null : text } };
      repeatResultsRef.current = next;
      setRepeatResults(next);
    },
    blockStart: loading || !inSession || !studySttSupported,
    speechLang: speechLocaleForLearn(learnLocale),
    t: tr,
  });

  const practiceVoice = usePracticeVoiceInput({
    onTranscript: (text) => void submitAttempt(text),
    blockStart:
      loading || booting || !inSession || !studySttSupported || view !== 'practice',
    speechLang: speechLocaleForLearn(learnLocale),
    t: tr,
  });

  const dialogInputReady =
    vkReady && !booting && inSession && !loading && !practiceVoice.voiceBusy;
  const replyInputRef = useAutofocusInput(dialogInputReady && view === 'practice', [
    vkReady,
    booting,
    inSession,
    loading,
    practiceVoice.voiceBusy,
    sessionId,
    view,
  ]);

  const handleReplyKeyDown = useCallback(
    (e) => {
      if (e.key !== 'Enter' || e.shiftKey) return;
      e.preventDefault();
      if (!input.trim() || loading || booting || practiceVoice.voiceBusy || !inSession) return;
      void submitAttempt(input);
    },
    [input, loading, booting, practiceVoice.voiceBusy, inSession, submitAttempt],
  );

  useEffect(() => {
    const msg = repeatVoice.voiceError || practiceVoice.voiceError;
    if (msg) setError(msg);
  }, [repeatVoice.voiceError, practiceVoice.voiceError]);

  const startNewPattern = useCallback(() => {
    restoreGenRef.current += 1;
    repeatVoice.stopVoice();
    practiceVoice.stopVoice();
    void discardEmptyPracticeSession(sessionId, turns);
    savePatternPracticeSessionId(learnLocale, null);
    setSessionId(null);
    setPatternSeed('');
    setSeedDraft('');
    setInput('');
    resetPracticeState();
    void loadHistory();
  }, [sessionId, turns, learnLocale, repeatVoice, practiceVoice, resetPracticeState, loadHistory]);

  const openHistorySession = useCallback(
    (targetId) => {
      restoreGenRef.current += 1;
      setError(null);
      savePatternPracticeSessionId(learnLocale, targetId);
      void restoreSession(targetId);
      navigate(`/practice/pattern?session=${targetId}`, { replace: true });
    },
    [navigate, restoreSession, learnLocale],
  );

  const removeHistorySession = useCallback(
    async (targetId, e) => {
      e?.stopPropagation?.();
      e?.preventDefault?.();
      try {
        await practiceApi.deletePracticeSession(targetId);
        setHistorySessions((prev) => prev.filter((s) => s.id !== targetId));
        removePatternHistoryCache(learnLocale, targetId);
        if (sessionId === targetId) {
          savePatternPracticeSessionId(learnLocale, null);
          setSessionId(null);
          setPatternSeed('');
          resetPracticeState();
        }
      } catch (err) {
        console.error(err);
      }
    },
    [learnLocale, sessionId, resetPracticeState],
  );

  const handleBack = useCallback(() => {
    void discardEmptyPracticeSession(sessionId, turns);
    savePatternPracticeSessionId(learnLocale, null);
    navigate('/', { replace: true });
  }, [navigate, sessionId, turns, learnLocale]);

  useEffect(() => {
    setCustomBackHandler(handleBack);
    return () => setCustomBackHandler(null);
  }, [handleBack]);

  const checkBlank = useCallback(
    (i) => {
      const blank = blanks[i];
      if (!blank) return;
      const ok = normalizeSpeech(blankInputs[i]) === normalizeSpeech(blank.answer);
      setBlankResults((prev) => ({ ...prev, [i]: ok ? 'ok' : 'miss' }));
    },
    [blanks, blankInputs],
  );

  const repeatMicHandlers = (i) =>
    repeatVoice.voiceMode === 'hold'
      ? {
          onPointerDown: (e) => {
            repeatExampleRef.current = i;
            repeatVoice.onVoicePointerDown(e);
          },
          onPointerUp: repeatVoice.onVoicePointerUp,
          onPointerLeave: repeatVoice.onVoicePointerUp,
          onPointerCancel: repeatVoice.onVoicePointerCancel,
          onTouchStart: (e) => {
            repeatExampleRef.current = i;
            repeatVoice.onVoiceTouchStart(e);
          },
          onTouchEnd: repeatVoice.onVoiceTouchEnd,
        }
      : {
          onClick: () => {
            repeatExampleRef.current = i;
            repeatVoice.toggleVoice();
          },
        };

  if (!vkReady || booting) {
    return (
      <Panel>
        <Box className="ss-center-load">
          <Spinner size="l" />
        </Box>
      </Panel>
    );
  }

  const seedPlaceholder = dictMessageForLearn(
    tr,
    'practice.patternSeedPlaceholder',
    learnLocale,
  );

  const seedScreen = (
    <>
      <Group header={<GroupHeader mode="secondary">{practiceStudyLangLabel(tr, learnLocale)}</GroupHeader>}>
        <FormItem top={tr('practice.patternSeedLabel')}>
          <Input
            ltr
            value={seedDraft}
            onChange={(e) => setSeedDraft(e.target.value)}
            placeholder={seedPlaceholder}
            disabled={loading}
            enterKeyHint="done"
            autoComplete="off"
          />
        </FormItem>
        <FormItem>
          <Button
            stretched
            mode="primary"
            disabled={!seedDraft.trim() || loading}
            loading={loading}
            onClick={() => void submitSeed()}
          >
            {tr('practice.patternAnalyze')}
          </Button>
        </FormItem>
        {!premium ? (
          <Box className="ss-practice-limits">
            <AdBanner />
          </Box>
        ) : null}
      </Group>
      {historyLoading ? (
        <Box className="ss-center-load">
          <Spinner />
        </Box>
      ) : historyError ? (
        <Box className="ss-vpad-cell">
          <Footnote
            style={{ textAlign: 'center', color: 'var(--ss-color-text-negative, #e64646)' }}
          >
            {historyError}
          </Footnote>
        </Box>
      ) : historySessions.length ? (
        <Group header={<GroupHeader mode="secondary">{tb('practice.history')}</GroupHeader>}>
          {historySessions.map((s) => (
            <Cell
              key={s.id}
              chevron
              subtitle={s.patternLabel ?? formatDate(s.updatedAt)}
              onClick={() => openHistorySession(s.id)}
              after={
                <button
                  type="button"
                  className="ss-flat-link seashell-dict-delete-btn"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => void removeHistorySession(s.id, e)}
                >
                  {tb('dict.delete')}
                </button>
              }
            >
              <span dir="auto">{patternHistoryTitle(s.patternSeed)}</span>
            </Cell>
          ))}
        </Group>
      ) : null}
    </>
  );

  const learnTab = (
    <>
      {patternMeta?.skeleton ? (
        <Box>
          <Text className="ss-pattern-skeleton" weight="2">
            {patternMeta.skeleton}
          </Text>
        </Box>
      ) : null}
      {patternMeta?.explanation ? (
        <Box>
          <Text className="ss-pattern-explanation">{patternMeta.explanation}</Text>
        </Box>
      ) : null}
      {examples.length ? (
        <Group
          header={<GroupHeader mode="secondary">{tr('practice.patternExamples')}</GroupHeader>}
        >
          {examples.map((ex, i) => {
            const rep = repeatResults[i];
            const recording = repeatVoice.listening && repeatExampleRef.current === i;
            return (
              <Box key={`${i}-${ex.slice(0, 12)}`} className="ss-pattern-example">
                <Text className="ss-pattern-example__text" dir="auto">
                  {ex}
                </Text>
                <div className="ss-pattern-example__actions">
                  {studyTtsSupported ? (
                    <ListenTtsButton
                      text={ex}
                      ttsLocale={learnLocale}
                      labelKey="dict.listen"
                      size="s"
                    />
                  ) : null}
                  {studySttSupported ? (
                    <button
                      type="button"
                      className={`ss-flat-link ss-pattern-mic${recording ? ' ss-pattern-mic--rec' : ''}`}
                      disabled={
                        !repeatVoice.voiceAvailable ||
                        repeatVoice.transcribing ||
                        (repeatVoice.listening && !recording)
                      }
                      {...repeatMicHandlers(i)}
                    >
                      {repeatVoice.transcribing && repeatExampleRef.current === i
                        ? tr('common.loading')
                        : recording
                          ? '●'
                          : tr('practice.patternRepeat')}
                    </button>
                  ) : null}
                </div>
                {rep ? (
                  <Footnote
                    className={
                      rep.ok ? 'ss-pattern-repeat ss-pattern-repeat--ok' : 'ss-pattern-repeat'
                    }
                  >
                    {rep.ok
                      ? tr('practice.repeatMatch')
                      : tr('practice.repeatHeard', { text: rep.heard })}
                  </Footnote>
                ) : null}
              </Box>
            );
          })}
        </Group>
      ) : null}
      {!patternMeta ? (
        <Box>
          <Footnote>{tr('practice.patternLegacyNote')}</Footnote>
        </Box>
      ) : null}
      <Box className="ss-vpad-cell">
        <Button stretched mode="primary" onClick={() => setView('practice')}>
          {tr('practice.patternGoPractice')}
        </Button>
      </Box>
    </>
  );

  const blankParts = (prompt) => {
    const idx = prompt.indexOf('___');
    if (idx < 0) return [prompt, ''];
    return [prompt.slice(0, idx), prompt.slice(idx + 3)];
  };

  const practiceTab = (
    <>
      {blanks.length ? (
        <Group header={<GroupHeader mode="secondary">{tr('practice.patternBlanks')}</GroupHeader>}>
          {blanks.map((b, i) => {
            const res = blankResults[i];
            const [before, after] = blankParts(b.prompt);
            return (
              <Box
                key={`${i}-${b.prompt.slice(0, 12)}`}
                className={`ss-pattern-blank${res ? ` ss-pattern-blank--${res}` : ''}`}
              >
                <div className="ss-pattern-blank__text" dir="auto">
                  {before}
                  <input
                    className="ss-pattern-blank__input"
                    value={blankInputs[i] ?? ''}
                    placeholder="…"
                    disabled={res === 'ok' || res === 'shown'}
                    onChange={(e) =>
                      setBlankInputs((prev) => ({ ...prev, [i]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        checkBlank(i);
                      }
                    }}
                  />
                  {after}
                </div>
                <div className="ss-pattern-blank__row">
                  {res !== 'ok' && res !== 'shown' ? (
                    <Button
                      mode="secondary"
                      size="s"
                      onClick={() => checkBlank(i)}
                      disabled={!String(blankInputs[i] ?? '').trim()}
                    >
                      {tr('practice.patternCheck')}
                    </Button>
                  ) : null}
                  {res === 'miss' ? (
                    <Button
                      mode="secondary"
                      size="s"
                      onClick={() => setBlankResults((prev) => ({ ...prev, [i]: 'shown' }))}
                    >
                      {tr('practice.patternShowAnswer')}
                    </Button>
                  ) : null}
                  {res === 'ok' ? (
                    <Footnote className="ss-pattern-blank__ok">{tr('practice.repeatMatch')}</Footnote>
                  ) : null}
                  {res === 'shown' ? (
                    <Footnote className="ss-pattern-blank__answer">→ {b.answer}</Footnote>
                  ) : null}
                </div>
              </Box>
            );
          })}
        </Group>
      ) : null}

      {attempts.length ? (
        <Group
          header={
            <GroupHeader mode="secondary">
              {tr('practice.patternProgress', {
                total: attempts.length,
                matched: matchedCount,
              })}
            </GroupHeader>
          }
        >
          {[...attempts].reverse().map((a, idx) => (
            <Box
              key={attempts.length - 1 - idx}
              className={`ss-pattern-attempt ss-pattern-attempt--${a.verdict === 'match' ? 'ok' : 'miss'}`}
            >
              <div className="ss-pattern-attempt__row">
                <span className="ss-pattern-attempt__text" dir="auto">
                  {a.text}
                </span>
                <span
                  className={`ss-pattern-attempt__verdict ss-pattern-attempt__verdict--${a.verdict === 'match' ? 'ok' : 'miss'}`}
                  aria-hidden="true"
                >
                  {a.verdict === 'match' ? '✓' : '✗'}
                </span>
              </div>
              {a.verdict !== 'match' && a.hint ? (
                <Footnote className="ss-pattern-attempt__hint">{a.hint}</Footnote>
              ) : null}
              {a.fixedSentence ? (
                <Footnote className="ss-pattern-attempt__fixed" dir="auto">
                  → {a.fixedSentence}
                </Footnote>
              ) : null}
            </Box>
          ))}
        </Group>
      ) : null}

      <Group
        header={<GroupHeader mode="secondary">{tr('practice.patternWriteHint')}</GroupHeader>}
        className="ss-practice-compose-bar"
      >
        <FormItem top={practiceStudyLangLabel(tr, learnLocale)}>
          <Textarea
            ref={replyInputRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleReplyKeyDown}
            className="ss-textarea ss-textarea--ltr ss-textarea--compact"
            disabled={loading || practiceVoice.voiceBusy}
            enterKeyHint="send"
          />
        </FormItem>
        <FormItem>
          <Button
            stretched
            mode="primary"
            disabled={!input.trim() || loading || practiceVoice.voiceBusy}
            loading={loading}
            onClick={() => void submitAttempt(input)}
          >
            {tr('practice.patternCheck')}
          </Button>
          {studySttSupported ? (
            <PracticeVoiceCell
              tr={tr}
              tb={tb}
              voiceMode={practiceVoice.voiceMode}
              voiceAvailable={practiceVoice.voiceAvailable}
              transcribing={practiceVoice.transcribing}
              listening={practiceVoice.listening}
              voiceBusy={practiceVoice.voiceBusy}
              blockStart={loading || booting || !inSession}
              toggleVoice={practiceVoice.toggleVoice}
              onVoicePointerDown={practiceVoice.onVoicePointerDown}
              onVoicePointerUp={practiceVoice.onVoicePointerUp}
              onVoicePointerCancel={practiceVoice.onVoicePointerCancel}
              onVoiceTouchStart={practiceVoice.onVoiceTouchStart}
              onVoiceTouchEnd={practiceVoice.onVoiceTouchEnd}
            />
          ) : null}
        </FormItem>
        {!premium ? (
          <Box className="ss-practice-limits">
            <AdBanner />
          </Box>
        ) : null}
      </Group>
    </>
  );

  const sessionScreen = (
    <>
      <Group>
        <Box className="ss-pattern-anchor">
          <Footnote>{tr('practice.patternAnchor', { sentence: patternSeed })}</Footnote>
          <div className="ss-pattern-anchor__row">
            <Text className="ss-pattern-anchor__seed" weight="2" dir="auto">
              {patternSeed}
            </Text>
            {studyTtsSupported ? (
              <ListenTtsButton
                text={patternSeed}
                ttsLocale={learnLocale}
                labelKey="dict.listen"
                size="s"
              />
            ) : null}
          </div>
          {patternMeta?.patternLabel ? (
            <Text className="ss-pattern-label">{patternMeta.patternLabel}</Text>
          ) : null}
        </Box>
      </Group>
      <Group className="ss-practice-action">
        <div className="ss-segmented">
          <Button
            mode={view === 'learn' ? 'primary' : 'secondary'}
            stretched
            onClick={() => setView('learn')}
          >
            {tr('practice.patternLearnTab')}
          </Button>
          <Button
            mode={view === 'practice' ? 'primary' : 'secondary'}
            stretched
            onClick={() => setView('practice')}
          >
            {tr('practice.patternPracticeTab')}
          </Button>
        </div>
      </Group>
      {view === 'learn' ? learnTab : practiceTab}
      <Group className="ss-practice-action">
        <Cell i18nKey="practice.patternNew" onClick={startNewPattern} />
      </Group>
    </>
  );

  return (
    <Panel>
      <PanelHeader
        before={<PanelHeaderBack onClick={handleBack} />}
        after={
          <div className="ss-panel-header__tools">
            <PracticeLevelPicker modalMount={splitModalMount} />
          </div>
        }
      >
        {tr('practice.patternTitle')}
      </PanelHeader>

      {error ? (
        <Group>
          <Box>
            <Text>{error}</Text>
          </Box>
        </Group>
      ) : null}

      {inSession ? sessionScreen : seedScreen}
    </Panel>
  );
}
