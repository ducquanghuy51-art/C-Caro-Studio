import {
  Pause,
  Play,
  PlusCircle,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomDock } from './components/BottomDock';
import { CustomizeDrawer } from './components/CustomizeDrawer';
import { HistoryDrawer } from './components/HistoryDrawer';
import { Minimap } from './components/Minimap';
import { StatusModal } from './components/StatusModal';
import { ThreatBanner } from './components/ThreatBanner';
import { TitleOverlay } from './components/TitleOverlay';
import { computeBestAIMove } from './game/ai';
import type { AIWorkerRequest, AIWorkerResponse } from './game/aiWorker';
import { caroAudio } from './game/audio';
import {
  applyMove,
  createInitialGameState,
  jumpToMove,
  redoMove,
  undoMove,
} from './game/engine';
import { DEFAULT_PIECE_COLORS, THEMES } from './game/themes';
import type {
  AIDifficulty,
  CameraMode,
  GameMode,
  GameRule,
  GameState,
  PieceColors,
  PieceStyle,
  Player,
  ThemeId,
  ViewportRect,
} from './game/types';
import { CaroScene3D } from './three/CaroScene3D';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useTouchLayout } from './platform/layout';
import { setSystemBarTheme } from './platform/systemBars';
import { MobileCaro, type MobilePanel } from './components/MobileCaro';
import { feedback } from './platform/feedback';
import { readSession, writeSession, readOptions, writeOptions, readRecords, saveRecord, newMatchId,
  type CaroOptions, type CaroRecord, type CaroSession } from './platform/caroSession';

type ScreenPhase = 'title' | 'playing' | 'paused' | 'gameover';

function loadSavedPreference<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const touchLayout = useTouchLayout();
  const [restored] = useState(readSession);
  const [savedOptions] = useState(readOptions);
  const [records, setRecords] = useState<CaroRecord[]>(readRecords);
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>(null);
  const [hasSaved, setHasSaved] = useState(!!restored && !restored.game.win && restored.game.currentIndex >= 0);
  const matchIdRef = useRef(restored?.id ?? newMatchId());
  const sessionRef = useRef<CaroSession | null>(restored);
  // Query parameter support (?autostart=1, optional ?mode=pvp)
  const initialQuery = (() => {
    if (typeof window === 'undefined') {
      return { autostart: false, mode: 'ai' as GameMode, rule: 'vietnamese' as GameRule };
    }
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const mode = params.get('mode') === 'pvp' ? ('pvp' as GameMode) : ('ai' as GameMode);
    const rule =
      params.get('rule') === 'freestyle' ? ('freestyle' as GameRule) : ('vietnamese' as GameRule);
    return { autostart, mode, rule };
  })();

  const [phase, setPhase] = useState<ScreenPhase>(initialQuery.autostart ? 'playing' : 'title');
  const [setupMode, setSetupMode] = useState<GameMode>(initialQuery.autostart ? initialQuery.mode : savedOptions.mode);
  const [setupDifficulty, setSetupDifficulty] = useState<AIDifficulty>(savedOptions.difficulty);
  const [setupRule, setSetupRule] = useState<GameRule>(initialQuery.autostart ? initialQuery.rule : savedOptions.rule);

  const [gameState, setGameState] = useState<GameState>(() =>
    (!initialQuery.autostart && restored?.game) || createInitialGameState({
      mode: initialQuery.mode,
      difficulty: savedOptions.difficulty,
      rule: initialQuery.rule,
      aiPlayer: 'O',
    }),
  );

  // Visual customization preferences (persisted in localStorage)
  const [themeId, setThemeId] = useState<ThemeId>(() =>
    loadSavedPreference<ThemeId>('caro3d_theme', 'hinoki'),
  );
  const [pieceStyle, setPieceStyle] = useState<PieceStyle>(() =>
    loadSavedPreference<PieceStyle>('caro3d_piece_style', 'sculpted'),
  );
  const [pieceColors, setPieceColors] = useState<PieceColors>(() =>
    loadSavedPreference<PieceColors>('caro3d_piece_colors', DEFAULT_PIECE_COLORS),
  );
  const [cameraMode, setCameraMode] = useState<CameraMode>('3d');
  const [autoFit, setAutoFit] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  // Drawers
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [customizeOpen, setCustomizeOpen] = useState<boolean>(false);
  const [victoryModalDismissed, setVictoryModalDismissed] = useState<boolean>(false);

  // Audio state mirror
  const [muted, setMuted] = useState<boolean>(() => caroAudio.isMuted());
  const [volume, setVolume] = useState<number>(() => caroAudio.getVolume());

  // AI worker status & match timer
  const [aiThinking, setAiThinking] = useState<boolean>(false);
  const [aiRetry, setAiRetry] = useState(0);
  const recordedResultRef = useRef('');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(restored?.seconds ?? 0);
  const [viewport, setViewport] = useState<ViewportRect>({
    centerX: 0,
    centerY: 0,
    spanX: 16,
    spanY: 12,
  });

  // Refs for stable Three.js lifecycle & AI worker cancellation
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CaroScene3D | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const aiReqIdRef = useRef<number>(0);

  // Latest state refs read by stable callbacks inside Three.js
  const stateRef = useRef(gameState);
  stateRef.current = gameState;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const blockingRef = useRef(false);
  blockingRef.current = !!mobilePanel || historyOpen || customizeOpen;
  const aiThinkingRef = useRef(aiThinking);
  aiThinkingRef.current = aiThinking;
  const themeIdRef = useRef(themeId);
  themeIdRef.current = themeId;
  const pieceStyleRef = useRef(pieceStyle);
  pieceStyleRef.current = pieceStyle;

  const theme = THEMES[themeId];
  useEffect(() => { setSystemBarTheme(theme.isDark); }, [theme.isDark]);
  const lastMoveRecord =
    gameState.currentIndex >= 0 ? gameState.moves[gameState.currentIndex] : null;

  // Mirror game phase directly onto document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  // Persist theme, piece style, and custom colors
  useEffect(() => {
    try {
      window.localStorage.setItem('caro3d_theme', JSON.stringify(themeId));
      window.localStorage.setItem('caro3d_piece_style', JSON.stringify(pieceStyle));
      window.localStorage.setItem('caro3d_piece_colors', JSON.stringify(pieceColors));
    } catch {
      // Ignore storage failures
    }
  }, [themeId, pieceStyle, pieceColors]);

  // Match timer (ticks only while actively playing)
  useEffect(() => {
    if (phase !== 'playing' || gameState.win || mobilePanel || historyOpen || customizeOpen) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, gameState.win, mobilePanel, historyOpen, customizeOpen]);

  useEffect(() => { writeOptions({mode: setupMode, difficulty: setupDifficulty, rule: setupRule}); },
    [setupMode, setupDifficulty, setupRule]);
  const lastSavedGame = useRef<GameState | null>(null);
  if (phase !== 'title') sessionRef.current = {version: 1, id: matchIdRef.current, game: gameState, seconds: elapsedSeconds};
  useEffect(() => {
    if (phase === 'title' || !sessionRef.current) return;
    if (lastSavedGame.current !== gameState || elapsedSeconds % 5 === 0 || phase !== 'playing') {
      writeSession(sessionRef.current); lastSavedGame.current = gameState;
    }
    setHasSaved(!gameState.win && gameState.currentIndex >= 0);
  }, [gameState, phase, elapsedSeconds]);
  useEffect(() => {
    if (!gameState.win || phase === 'title') return;
    const key = matchIdRef.current + ':' + gameState.currentIndex + ':' + gameState.win.winner;
    if (recordedResultRef.current === key) return;
    recordedResultRef.current = key;
    setRecords(saveRecord({id: matchIdRef.current, winner: gameState.win.winner,
      moves: gameState.currentIndex + 1, seconds: elapsedSeconds, mode: gameState.mode,
      rule: gameState.rule, finishedAt: new Date().toISOString()}));
  }, [gameState.win, phase, elapsedSeconds]);

  // Delay the result until the winning move is visible, and cancel it on navigation.
  useEffect(() => {
    if (phase !== 'playing' || !gameState.win || victoryModalDismissed || mobilePanel || historyOpen || customizeOpen) return;
    const timer = window.setTimeout(() => setPhase('gameover'), 550);
    return () => window.clearTimeout(timer);
  }, [phase, gameState.win, victoryModalDismissed, mobilePanel, historyOpen, customizeOpen]);

  // Core move executor (used by human clicks and AI worker responses)
  const commitMove = useCallback((x: number, y: number) => {
    const cur = stateRef.current;
    const next = applyMove(cur, x, y, Date.now());
    if (!next) return;

    setGameState(next);
    if (Capacitor.isNativePlatform()) feedback('place');
    caroAudio.playPlace(themeIdRef.current, pieceStyleRef.current);

    if (next.win) {
      feedback(next.mode === 'ai' && next.win.winner === next.aiPlayer ? 'loss' : 'win');
      caroAudio.playVictory();
      setVictoryModalDismissed(false);
    } else if (next.threats.maxLevel > 0) {
      caroAudio.playThreatAlert(next.threats.maxLevel);
    }
  }, []);

  // Initialize Web Worker for non-blocking AI search
  useEffect(() => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('./game/aiWorker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<AIWorkerResponse>) => {
        const { requestId, x, y } = event.data;
        if (requestId !== aiReqIdRef.current) return; // stale request cancelled
        setAiThinking(false);
        if (phaseRef.current === 'playing' && !blockingRef.current && !stateRef.current.win) {
          commitMove(x, y);
        }
      };
      worker.onerror = () => {
        worker?.terminate();
        workerRef.current = null;
        setAiThinking(false);
        setAiRetry(n => n + 1);
      };
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }

    return () => {
      worker?.terminate();
      workerRef.current = null;
    };
  }, [commitMove]);

  // Trigger AI move whenever it's AI's turn in an active game
  useEffect(() => {
    const isAITurn =
      phase === 'playing' && !mobilePanel && !historyOpen && !customizeOpen &&
      gameState.mode === 'ai' &&
      !gameState.win &&
      gameState.currentTurn === gameState.aiPlayer;

    if (!isAITurn) {
      aiReqIdRef.current++;
      setAiThinking(false);
      return;
    }

    const reqId = ++aiReqIdRef.current;
    setAiThinking(true);

    // Slight natural pause so human placement animation settles before AI replies
    const delayId = window.setTimeout(() => {
      if (reqId !== aiReqIdRef.current) return;
      const cur = stateRef.current;
      const entries = Array.from(cur.board.entries());

      if (workerRef.current) {
        const msg: AIWorkerRequest = {
          requestId: reqId,
          entries,
          aiPlayer: cur.aiPlayer,
          rule: cur.rule,
          difficulty: cur.difficulty,
        };
        workerRef.current.postMessage(msg);
      } else {
        // Fallback synchronous computation if Web Worker unavailable
        const move = computeBestAIMove(cur.board, cur.aiPlayer, cur.rule, cur.difficulty);
        if (reqId === aiReqIdRef.current) {
          setAiThinking(false);
          commitMove(move.x, move.y);
        }
      }
    }, 220);

    return () => {
      window.clearTimeout(delayId);
      aiReqIdRef.current++;
    };
  }, [
    phase, mobilePanel, historyOpen, customizeOpen, aiRetry,
    gameState.mode,
    gameState.win,
    gameState.currentTurn,
    gameState.aiPlayer,
    gameState.currentIndex,
    commitMove,
  ]);

  // Mount Three.js WebGL scene ONCE on an isolated container ref
  useEffect(() => {
    const container = canvasMountRef.current;
    if (touchLayout || !container) return;

    const scene = new CaroScene3D(container, {
      onCellClick: (x, y) => {
        if (phaseRef.current !== 'playing') return;
        const cur = stateRef.current;
        if (cur.win) return;
        if (cur.mode === 'ai' && (aiThinkingRef.current || cur.currentTurn === cur.aiPlayer)) {
          return;
        }
        commitMove(x, y);
      },
      onAutoFitBroken: () => {
        setAutoFit(false);
      },
      onViewportChange: (rect) => {
        setViewport(rect);
      },
    });

    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [commitMove, touchLayout]);

  // Push discrete state updates into Three.js controller (never tears down WebGL)
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const canInteract =
      phase === 'playing' &&
      !gameState.win &&
      !(gameState.mode === 'ai' && (aiThinking || gameState.currentTurn === gameState.aiPlayer));

    scene.syncState({
      isTitle: phase === 'title',
      board: gameState.board,
      bounds: gameState.bounds,
      piecesBounds: gameState.piecesBounds,
      lastMove: lastMoveRecord ? { x: lastMoveRecord.x, y: lastMoveRecord.y } : null,
      currentTurn: gameState.currentTurn,
      threats: gameState.threats,
      win: gameState.win,
      themeId,
      pieceStyle,
      pieceColors,
      cameraMode,
      autoFit,
      canInteract,
    });
  }, [
    phase,
    gameState,
    lastMoveRecord,
    themeId,
    pieceStyle,
    pieceColors,
    cameraMode,
    autoFit,
    aiThinking,
    touchLayout,
  ]);

  // Actions
  const startWithOptions = useCallback((options: CaroOptions) => {
    aiReqIdRef.current++; matchIdRef.current = newMatchId();
    setSetupMode(options.mode); setSetupDifficulty(options.difficulty); setSetupRule(options.rule);
    setAiThinking(false); setVictoryModalDismissed(false); setElapsedSeconds(0); setAutoFit(true);
    setGameState(createInitialGameState({...options, aiPlayer: 'O'}));
    setHasSaved(false); setMobilePanel(null); setPhase('playing');
    document.body.dataset.state = 'playing';
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }, []);
  const handleStartGame = useCallback(() => {
    startWithOptions({mode: setupMode, difficulty: setupDifficulty, rule: setupRule});
  }, [startWithOptions, setupMode, setupDifficulty, setupRule]);
  const handleResumeGame = useCallback(() => {
    const s = sessionRef.current;
    if (!s || s.game.win) return;
    setGameState(s.game); setElapsedSeconds(s.seconds); matchIdRef.current = s.id;
    setSetupMode(s.game.mode); setSetupDifficulty(s.game.difficulty); setSetupRule(s.game.rule);
    setMobilePanel(null); setPhase('playing'); setAutoFit(true);
  }, []);

  const handleRestartMatch = useCallback(() => {
    aiReqIdRef.current++;
    matchIdRef.current = newMatchId();
    setAiThinking(false);
    setVictoryModalDismissed(false);
    setElapsedSeconds(0);
    setAutoFit(true);
    setGameState((prev) =>
      createInitialGameState({
        mode: prev.mode,
        difficulty: prev.difficulty,
        rule: prev.rule,
        aiPlayer: prev.aiPlayer,
      }),
    );
    document.body.dataset.state = 'playing';
    setPhase('playing');
  }, []);

  const handleReturnTitle = useCallback(() => {
    if (sessionRef.current) writeSession(sessionRef.current);
    setMobilePanel(null);
    aiReqIdRef.current++;
    setAiThinking(false);
    setHistoryOpen(false);
    setCustomizeOpen(false);
    setVictoryModalDismissed(false);
    setPhase('title');
  }, []);

  const handleTogglePause = useCallback(() => {
    setPhase((p) => p === 'paused' ? 'playing' : p === 'playing' ? 'paused' : p);
  }, []);

  const handleUndo = useCallback(() => {
    aiReqIdRef.current++;
    setAiThinking(false);
    setVictoryModalDismissed(false);
    setGameState((prev) => {
      const steps =
        prev.mode === 'ai' && prev.currentTurn !== prev.aiPlayer && prev.currentIndex >= 1
          ? 2
          : 1;
      return undoMove(prev, steps);
    });
    setPhase('playing');
    caroAudio.playUndo();
  }, []);

  const handleRedo = useCallback(() => {
    aiReqIdRef.current++;
    setAiThinking(false);
    setGameState((prev) => {
      const remaining = prev.moves.length - 1 - prev.currentIndex;
      const steps = prev.mode === 'ai' && remaining >= 2 ? 2 : 1;
      return redoMove(prev, steps);
    });
    setPhase('playing');
    caroAudio.playUndo();
  }, []);

  const handleJumpToMove = useCallback((index: number) => {
    aiReqIdRef.current++;
    setAiThinking(false);
    setVictoryModalDismissed(false);
    setGameState((prev) => jumpToMove(prev, index));
    setPhase('playing');
    setAutoFit(true);
    caroAudio.playUndo();
  }, []);

  const handleFitAll = useCallback(() => {
    setAutoFit(true);
    sceneRef.current?.fitAll();
  }, []);

  const handleFocusLastMove = useCallback(() => {
    if (!lastMoveRecord) return;
    setAutoFit(false);
    sceneRef.current?.focusCell(lastMoveRecord.x, lastMoveRecord.y, 12.5);
  }, [lastMoveRecord]);

  const handleMinimapNavigate = useCallback((x: number, y: number) => {
    setAutoFit(false);
    sceneRef.current?.focusCell(x, y);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !caroAudio.isMuted();
    if (!next && caroAudio.getVolume() <= 0) {
      caroAudio.setVolume(0.7);
      setVolume(0.7);
    }
    caroAudio.setMuted(next);
    setMuted(next);
  }, []);

  const handleVolumeChange = useCallback((val: number) => {
    caroAudio.setVolume(val);
    if (val <= 0) caroAudio.setMuted(true);
    setVolume(val);
    setMuted(caroAudio.isMuted());
  }, []);

  const handlePieceColorChange = useCallback((side: Player, hex: string) => {
    setPieceColors((prev) => ({ ...prev, [side]: hex }));
  }, []);

  const backRef = useRef<() => void>(() => {});
  backRef.current = () => {
    if (mobilePanel) setMobilePanel(null);
    else if (historyOpen || customizeOpen) { setHistoryOpen(false); setCustomizeOpen(false); }
    else if (phaseRef.current === 'gameover') { setVictoryModalDismissed(true); setPhase('playing'); }
    else if (phaseRef.current === 'playing') setPhase('paused');
    else if (phaseRef.current !== 'title') handleReturnTitle();
    else if (Capacitor.isNativePlatform()) void NativeApp.exitApp();
  };
  useEffect(() => {
    const suspend = () => {
      if (phaseRef.current === 'title') return;
      if (sessionRef.current) writeSession(sessionRef.current);
      if (phaseRef.current === 'playing') setPhase('paused');
    };
    const visibility = () => { if (document.hidden) suspend(); };
    document.addEventListener('visibilitychange', visibility);
    const listeners = Capacitor.isNativePlatform() ? [
      NativeApp.addListener('appStateChange', ({isActive}) => { if (!isActive) suspend(); }),
      NativeApp.addListener('backButton', () => backRef.current()),
    ] : [];
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      listeners.forEach(p => { void p.then(h => h.remove()); });
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    if (touchLayout) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (phase === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartGame();
        }
        return;
      }

      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (historyOpen || customizeOpen) {
          setHistoryOpen(false);
          setCustomizeOpen(false);
          return;
        }
        if (phase === 'playing') setPhase('paused');
        else if (phase === 'paused') setPhase('playing');
        return;
      }

      if (phase !== 'playing') return;

      const k = e.key.toLowerCase();
      if (k === 'h') {
        setDockCollapsed((c) => !c);
      } else if (k === 'm') {
        handleToggleMute();
      } else if (k === 'l') {
        setCustomizeOpen(false);
        setHistoryOpen((o) => !o);
      } else if (k === 't') {
        setHistoryOpen(false);
        setCustomizeOpen((o) => !o);
      } else if (k === 'f') {
        handleFitAll();
      } else if ((e.ctrlKey || e.metaKey) && k === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (k === 'z' && !e.ctrlKey && !e.metaKey) {
        handleUndo();
      } else if (k === 'y') {
        handleRedo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    historyOpen,
    customizeOpen,
    touchLayout,
    gameState.mode,
    handleStartGame,
    handleToggleMute,
    handleFitAll,
    handleUndo,
    handleRedo,
  ]);

  const showMinimap =
    phase !== 'title' &&
    !historyOpen &&
    !customizeOpen &&
    (gameState.bounds.width > 20 || gameState.bounds.height > 20);

  const activeModalKind =
    phase === 'gameover' && gameState.win && !victoryModalDismissed ? 'victory' : null;

  const winnerLabel =
    gameState.win?.winner === 'X'
      ? gameState.mode === 'ai'
        ? 'Bạn (Bên X)'
        : 'Người chơi X'
      : gameState.mode === 'ai'
        ? 'AI (Bên O)'
        : 'Người chơi O';

  const turnLabel = gameState.win
    ? `${winnerLabel} thắng`
    : phase === 'paused'
      ? 'Đang tạm dừng'
      : aiThinking
        ? 'AI đang tính nước...'
        : gameState.mode === 'ai'
          ? gameState.currentTurn === 'X'
            ? 'Lượt của bạn (X)'
            : 'Lượt AI (O)'
          : `Lượt Bên ${gameState.currentTurn}`;

  const ruleText = gameState.rule === 'vietnamese' ? 'Caro VN' : 'Gomoku Tự do';
  const difficultyText =
    gameState.difficulty === 'easy'
      ? 'AI Dễ'
      : gameState.difficulty === 'medium'
        ? 'AI Trung bình'
        : 'AI Cao thủ';

  if (touchLayout) return <MobileCaro phase={phase} game={gameState}
    options={{mode: setupMode, difficulty: setupDifficulty, rule: setupRule}}
    theme={theme} themeId={themeId} colors={pieceColors} seconds={elapsedSeconds}
    muted={muted} volume={volume} hasSaved={hasSaved} records={records} aiThinking={aiThinking} panel={mobilePanel}
    onPanel={setMobilePanel} onOptions={v => {setSetupMode(v.mode); setSetupDifficulty(v.difficulty); setSetupRule(v.rule);}}
    onStart={startWithOptions} onResume={handleResumeGame}
    onPlace={(x,y) => { const g = stateRef.current;
      if (phaseRef.current === 'playing' && !g.win && !(g.mode === 'ai' && g.currentTurn === g.aiPlayer)) commitMove(x,y); }}
    onUndo={handleUndo} onJump={handleJumpToMove} onPause={handleTogglePause} onRestart={handleRestartMatch} onHome={handleReturnTitle}
    onInspect={() => { setVictoryModalDismissed(true); setPhase('playing'); }} onMute={handleToggleMute} onVolume={handleVolumeChange} onTheme={setThemeId}
  />;

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      style={{ backgroundColor: theme.bgHex }}
    >
      {/* Dedicated isolated Three.js WebGL Mount Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen Overlay */}
      {phase === 'title' && hasSaved && <button className="fixed top-4 right-4 z-50 rounded-xl px-4 py-2" style={{background: theme.uiSurface, color: theme.uiText}} onClick={handleResumeGame}>Tiếp tục ván</button>}

      {phase === 'title' && (
        <TitleOverlay
          theme={theme}
          mode={setupMode}
          difficulty={setupDifficulty}
          rule={setupRule}
          onModeChange={setSetupMode}
          onDifficultyChange={setSetupDifficulty}
          onRuleChange={setSetupRule}
          onStart={handleStartGame}
        />
      )}

      {/* Active Playing / Inspect HUD (keeps >= 85% viewport unobstructed) */}
      {phase !== 'title' && (
        <>
          {/* Top Perimeter Row: Left Turn Card + Right Requested Controls (Audio, Pause/Resume, Restart, New Game) */}
          <div className="fixed top-3 inset-x-3 sm:top-4 sm:inset-x-4 z-50 flex items-center justify-between gap-2 pointer-events-none">
            {/* Top-Left Compact Turn & Match Readout */}
            <div
              data-testid="hud-turn-card"
              data-move-count={gameState.currentIndex + 1}
              data-board-size={`${gameState.bounds.width}x${gameState.bounds.height}`}
              data-autofit={String(autoFit)}
              className="pointer-events-auto rounded-2xl px-2.5 sm:px-3.5 py-2 shadow-xl flex items-center gap-2 sm:gap-3 min-w-0 max-w-[210px] sm:max-w-[380px]"
              style={{
                backgroundColor: theme.uiSurface,
                border: `1px solid ${theme.uiBorder}`,
                color: theme.uiText,
              }}
            >
              {/* Active side emblem matching 3D piece color */}
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center text-sm font-extrabold shrink-0"
                style={{
                  backgroundColor: gameState.win
                    ? pieceColors[gameState.win.winner]
                    : pieceColors[gameState.currentTurn],
                  color: '#ffffff',
                  boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.28)',
                }}
              >
                {gameState.win ? gameState.win.winner : gameState.currentTurn}
              </div>

              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold leading-tight truncate">
                  {turnLabel}
                </div>
                <div
                  className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-medium mt-0.5 truncate font-mono-num"
                  style={{ color: theme.uiTextMuted }}
                >
                  <span>{ruleText}</span>
                  <span aria-hidden="true">·</span>
                  <span className="hidden xl:inline">
                    {gameState.mode === 'ai' ? difficultyText : '2 Người'}
                  </span>
                  <span aria-hidden="true" className="hidden xl:inline">
                    ·
                  </span>
                  <span>{gameState.currentIndex + 1} nước</span>
                  <span aria-hidden="true" className="hidden lg:inline">
                    ·
                  </span>
                  <span className="hidden lg:inline">
                    {gameState.bounds.width}×{gameState.bounds.height}
                  </span>
                </div>
              </div>
            </div>

            {/* Top-Right Compact Action Row: Âm thanh, Tạm dừng/Tiếp tục, Chơi lại, Ván mới */}
            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* 1. Âm thanh (Mute button + inline volume slider) */}
              <div
                className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-full shadow-lg flex items-center gap-2 shrink-0"
                style={{
                  backgroundColor: theme.uiSurface,
                  border: `1px solid ${theme.uiBorder}`,
                  color: theme.uiText,
                }}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleToggleMute();
                  }}
                  title={muted ? 'Bật âm thanh (M)' : 'Tắt âm thanh (M)'}
                  aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                  className="flex items-center justify-center transition-opacity hover:opacity-80 cursor-pointer shrink-0"
                  style={{ color: muted || volume <= 0.01 ? theme.uiTextMuted : theme.uiText }}
                >
                  {muted || volume <= 0.01 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>

                <input
                  type="range"
                  aria-label="Âm lượng"
                  min={0}
                  max={100}
                  value={muted ? 0 : Math.round(volume * 100)}
                  onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                  className="hidden sm:block w-16 md:w-20 studio-slider rounded-full"
                  style={{
                    background: `linear-gradient(to right, ${theme.uiAccent} 0%, ${theme.uiAccent} ${
                      muted ? 0 : Math.round(volume * 100)
                    }%, ${theme.uiControlBg} ${
                      muted ? 0 : Math.round(volume * 100)
                    }%, ${theme.uiControlBg} 100%)`,
                  }}
                />
              </div>

              {/* 2. Tạm dừng / Tiếp tục */}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleTogglePause();
                }}
                aria-label={phase === 'paused' ? 'Tiếp tục ván đấu' : 'Tạm dừng ván đấu'}
                className="h-9 sm:h-10 px-2.5 sm:px-4 rounded-full shadow-lg flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                style={{
                  backgroundColor: phase === 'paused' ? theme.uiAccent : theme.uiSurface,
                  color: phase === 'paused' ? theme.uiAccentText : theme.uiText,
                  border: `1px solid ${theme.uiBorder}`,
                }}
              >
                {phase === 'paused' ? (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span className="hidden md:inline">Tiếp tục</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden md:inline">Tạm dừng</span>
                  </>
                )}
              </button>

              {/* 3. Chơi lại (Restart current match immediately) */}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleRestartMatch();
                }}
                title="Đánh lại ván hiện tại từ nước đầu tiên"
                aria-label="Chơi lại"
                className="h-9 sm:h-10 px-2.5 sm:px-4 rounded-full shadow-lg flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                style={{
                  backgroundColor: theme.uiSurface,
                  color: theme.uiText,
                  border: `1px solid ${theme.uiBorder}`,
                }}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">Chơi lại</span>
              </button>

              {/* 4. Ván mới (Return to setup for a brand-new game) */}
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleReturnTitle();
                }}
                title="Chọn chế độ, trình độ AI và luật chơi cho ván mới"
                aria-label="Ván mới"
                className="h-9 sm:h-10 px-2.5 sm:px-4 rounded-full shadow-lg flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                style={{
                  backgroundColor: theme.uiSurface,
                  color: theme.uiText,
                  border: `1px solid ${theme.uiBorder}`,
                }}
              >
                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">Ván mới</span>
              </button>
            </div>
          </div>

          {/* Top-Center Dramatic Threat Banner */}
          <ThreatBanner threats={gameState.threats} hasWin={Boolean(gameState.win)} />

          {/* Interactive Minimap (auto-appears when board expands beyond 20x20) */}
          <Minimap
            visible={showMinimap}
            theme={theme}
            board={gameState.board}
            bounds={gameState.bounds}
            lastMove={lastMoveRecord ? { x: lastMoveRecord.x, y: lastMoveRecord.y } : null}
            pieceColors={pieceColors}
            viewport={viewport}
            onNavigate={handleMinimapNavigate}
          />

          {/* Slide-out Unified History & Move Navigation Drawer */}
          <HistoryDrawer
            open={historyOpen}
            theme={theme}
            moves={gameState.moves}
            currentIndex={gameState.currentIndex}
            pieceColors={pieceColors}
            canUndo={gameState.currentIndex >= 0}
            canRedo={gameState.currentIndex < gameState.moves.length - 1}
            hasLastMove={Boolean(lastMoveRecord)}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onFocusLastMove={handleFocusLastMove}
            onJumpToMove={handleJumpToMove}
            onClose={() => setHistoryOpen(false)}
          />

          {/* Slide-out Theme & Color Studio Drawer */}
          <CustomizeDrawer
            open={customizeOpen}
            theme={theme}
            themeId={themeId}
            pieceStyle={pieceStyle}
            pieceColors={pieceColors}
            onThemeChange={setThemeId}
            onPieceStyleChange={setPieceStyle}
            onPieceColorChange={handlePieceColorChange}
            onClose={() => setCustomizeOpen(false)}
          />

          {/* Streamlined 4-Control Collapsible Bottom Dock */}
          <BottomDock
            theme={theme}
            collapsed={dockCollapsed}
            moveCount={gameState.currentIndex + 1}
            cameraMode={cameraMode}
            autoFit={autoFit}
            historyOpen={historyOpen}
            customizeOpen={customizeOpen}
            onToggleCollapse={() => setDockCollapsed((c) => !c)}
            onToggleCameraMode={() =>
              setCameraMode((m) => (m === '3d' ? '2d' : '3d'))
            }
            onFitAll={handleFitAll}
            onToggleHistory={() => {
              setCustomizeOpen(false);
              setHistoryOpen((o) => !o);
            }}
            onToggleCustomize={() => {
              setHistoryOpen(false);
              setCustomizeOpen((o) => !o);
            }}
          />
        </>
      )}

      {/* Pause & Victory Status Modal */}
      <StatusModal
        kind={activeModalKind}
        theme={theme}
        winner={gameState.win?.winner ?? null}
        winnerLabel={winnerLabel}
        pieceColors={pieceColors}
        moveCount={gameState.currentIndex + 1}
        bounds={gameState.bounds}
        elapsedSeconds={elapsedSeconds}
        onResumeOrInspect={() => {
          if (activeModalKind === 'victory') {
            setVictoryModalDismissed(true);
            setPhase('playing');
          } else {
            setPhase('playing');
          }
        }}
        onRestart={handleRestartMatch}
        onReturnTitle={handleReturnTitle}
      />
    </div>
  );
}
