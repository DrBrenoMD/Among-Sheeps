import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { soundEngine } from './audio/soundEngine';
import { GameCanvas, type NearbyContext } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { HomeScreen } from './components/HomeScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { MeetingModal } from './components/MeetingModal';
import { MinimapModal } from './components/MinimapModal';
import { NotesModal } from './components/NotesModal';
import { TaskModal } from './components/TaskModal';
import { WatchtowerModal } from './components/WatchtowerModal';
import { WolfDeduceModal, WolfSabotageModal } from './components/WolfModals';
import type {
  AreaId,
  BiblicalCharacterId,
  CanvasVisualEffect,
  ChatMessage,
  PlayerCosmetics,
  RoomClientSnapshot,
  RoomPublicListItem,
  RoomSettings,
  SabotageType,
} from './shared/types';

const EMPTY_NEARBY: NearbyContext = {
  taskId: null,
  taskTitle: null,
  nearShofar: false,
  nearWatchtower: false,
  nearBodyId: null,
  nearKillTargetId: null,
  nearKillTargetName: null,
};

const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || '').trim().replace(/\/+$/, '');

function getBackendUnavailableMessage(): string {
  if (SOCKET_URL) {
    return `Sem conexão com o servidor multiplayer (${SOCKET_URL}). Verifique se o servidor Node.js está ativo e tente novamente.`;
  }
  return 'Servidor multiplayer indisponível neste endereço. A Vercel hospeda apenas o frontend estático e não executa o servidor WebSocket (Socket.io); publique o backend Node.js (ex.: Render, Railway ou Cloud Run) e configure VITE_SOCKET_URL na Vercel.';
}

export default function App() {
  const socketRef = useRef<Socket | null>(null);
  const socketConnectFailedRef = useRef(false);
  const joystickRef = useRef({ dx: 0, dy: 0 });
  const effectsRef = useRef<CanvasVisualEffect[]>([]);
  const remotePosRef = useRef(
    new Map<string, { x: number; y: number; vx: number; vy: number; facing: number }>()
  );

  const [myId, setMyId] = useState<string | null>(null);
  const [nickname, setNickname] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem('entre_ovelhas_nick') || '';
  });
  const [rooms, setRooms] = useState<RoomPublicListItem[]>([]);
  const [snapshot, setSnapshot] = useState<RoomClientSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmittingRoom, setIsSubmittingRoom] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // Audio controls
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.6);

  // Gameplay overlays & private notes
  const [nearby, setNearby] = useState<NearbyContext>(EMPTY_NEARBY);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [showMinimap, setShowMinimap] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [watchtowerCounts, setWatchtowerCounts] = useState<Record<AreaId, number> | null>(null);
  const [showDeduceModal, setShowDeduceModal] = useState(false);
  const [showSabotageModal, setShowSabotageModal] = useState(false);
  const [notesText, setNotesText] = useState('');
  const [suspectMarks, setSuspectMarks] = useState<Record<string, 'inocente' | 'suspeito' | ''>>({});
  const [pendingUrlRoom, setPendingUrlRoom] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    return code ? code.trim().toUpperCase().slice(0, 5) : null;
  });

  const prevPhaseRef = useRef<string | null>(null);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 3600);
  }, []);

  // Persist nickname
  const handleNicknameChange = (val: string) => {
    setNickname(val);
    try {
      window.localStorage.setItem('entre_ovelhas_nick', val);
    } catch {
      // ignore storage errors
    }
  };

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => soundEngine.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Connect Socket.io client (same-origin by default, or external VITE_SOCKET_URL)
  useEffect(() => {
    const socketOptions = {
      transports: ['polling', 'websocket'],
      timeout: 10000,
    };
    const socket = SOCKET_URL ? io(SOCKET_URL, socketOptions) : io(socketOptions);
    socketRef.current = socket;

    socket.on('connect', () => {
      socketConnectFailedRef.current = false;
      const nextId = socket.id || null;
      setMyId(nextId);
      setSnapshot((prev) => {
        if (prev && prev.yourId !== nextId) {
          return null;
        }
        return prev;
      });
      socket.emit('rooms:get');

      // Support ?autostart=1 to create a live room straight into Lobby for quick testing
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        const autoNick = window.localStorage.getItem('entre_ovelhas_nick') || 'Davi';
        setNickname(autoNick);
        socket.emit('room:create', {
          nickname: autoNick,
          settings: {
            name: 'Aldeia do Sinai',
            isPrivate: false,
            maxPlayers: 10,
            wolfCount: 1,
            difficulty: 'iniciante',
          },
        });
      }
    });

    socket.on('connect_error', () => {
      socketConnectFailedRef.current = true;
    });

    socket.on('rooms:list', (list: RoomPublicListItem[]) => {
      setRooms(list);
    });

    socket.on('room:state', (nextSnap: RoomClientSnapshot) => {
      setMyId(nextSnap.yourId);
      setSnapshot(nextSnap);
      setIsSubmittingRoom(false);
      setError(null);
      // Update remote positions baseline from authoritative snapshot
      for (const p of nextSnap.players) {
        remotePosRef.current.set(p.id, {
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          facing: p.facing,
        });
      }
    });

    socket.on(
      'player:moved',
      (payload: { id: string; x: number; y: number; vx: number; vy: number; facing: number }) => {
        remotePosRef.current.set(payload.id, payload);
      }
    );

    socket.on('game:effect', (effect: CanvasVisualEffect) => {
      effectsRef.current.push(effect);
      if (effect.type === 'eliminate') soundEngine.playEliminate();
      else if (effect.type === 'sabotage') soundEngine.playSabotage();
      else if (effect.type === 'shofar') soundEngine.playShofar();
    });

    socket.on('game:notice', (payload: { text: string }) => {
      if (payload?.text) flashNotice(payload.text);
    });

    socket.on('chat:history', (history: ChatMessage[]) => {
      setChatMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const merged = [...prev];
        for (const m of history) {
          if (!seen.has(m.id)) merged.push(m);
        }
        return merged.slice(-150);
      });
    });

    socket.on('chat:message', (msg: ChatMessage) => {
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev.slice(-149), msg];
      });
    });

    return () => {
      socket.disconnect();
      soundEngine.setMusicMode('none');
    };
  }, [flashNotice]);

  // Auto-join if URL has ?room=CODE and nickname is present
  useEffect(() => {
    if (!pendingUrlRoom || !myId || snapshot) return;
    const saved = nickname.trim();
    if (!saved) {
      flashNotice(`Informe seu apelido para entrar na sala ${pendingUrlRoom}.`);
      return;
    }
    socketRef.current?.emit(
      'room:join',
      { code: pendingUrlRoom, nickname: saved },
      (res: { ok: boolean; error?: string }) => {
        setPendingUrlRoom(null);
        if (!res?.ok && res?.error) {
          setError(res.error);
        }
      }
    );
  }, [pendingUrlRoom, myId, snapshot, nickname, flashNotice]);

  // Mirror state machine to document.body.dataset.state & control procedural music
  useEffect(() => {
    const phase = snapshot ? snapshot.phase : 'title';
    document.body.dataset.state = phase;

    if (prevPhaseRef.current !== phase) {
      // Close transient gameplay modals when leaving playing phase
      if (phase !== 'playing') {
        setActiveTaskId(null);
        setShowMinimap(false);
        setWatchtowerCounts(null);
        setShowDeduceModal(false);
        setShowSabotageModal(false);
      }
      if (phase === 'lobby') {
        setNotesText('');
        setSuspectMarks({});
        setNearby(EMPTY_NEARBY);
      }
      if (phase === 'meeting') {
        soundEngine.playShofar();
      }
      if (phase === 'gameover' && snapshot?.gameOver) {
        const myRole = snapshot.me?.role;
        const iWon =
          (snapshot.gameOver.winner === 'ovelhas' && myRole === 'ovelha') ||
          (snapshot.gameOver.winner === 'lobos' && myRole === 'lobo');
        soundEngine.playVictory(iWon);
      }
      prevPhaseRef.current = phase;
    }

    // Dynamic procedural soundtrack
    if (!snapshot || snapshot.phase === 'lobby' || snapshot.phase === 'gameover') {
      soundEngine.setMusicMode('none');
    } else if (
      snapshot.phase === 'meeting' ||
      snapshot.phase === 'ejection' ||
      snapshot.activeSabotages.some((s) => s.type === 'trevas_egito')
    ) {
      soundEngine.setMusicMode('tense');
    } else {
      soundEngine.setMusicMode('explore');
    }
  }, [snapshot]);

  // Keyboard shortcuts during gameplay (M for Minimap, Esc to close modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (snapshot?.phase === 'playing') {
        if (e.code === 'KeyM' && !e.repeat) {
          e.preventDefault();
          soundEngine.playClick();
          setShowMinimap((v) => !v);
        } else if (e.code === 'Escape') {
          setActiveTaskId(null);
          setShowMinimap(false);
          setShowNotes(false);
          setWatchtowerCounts(null);
          setShowDeduceModal(false);
          setShowSabotageModal(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snapshot?.phase]);

  // ===================== SOCKET ACTIONS =====================
  const emitWithConnectionCheck = useCallback(
    (
      event: 'room:create' | 'room:join',
      payload: unknown,
      fallbackError: string
    ) => {
      const socket = socketRef.current;
      setError(null);
      setIsSubmittingRoom(true);

      if (!socket) {
        setIsSubmittingRoom(false);
        setError(getBackendUnavailableMessage());
        return;
      }

      const sendNow = () => {
        let settled = false;
        const timeoutId = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          setIsSubmittingRoom(false);
          setError(getBackendUnavailableMessage());
        }, 8000);

        socket.emit(event, payload, (res: { ok: boolean; error?: string }) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          setIsSubmittingRoom(false);
          if (!res?.ok) {
            setError(res?.error || fallbackError);
          }
        });
      };

      if (socket.connected) {
        sendNow();
        return;
      }

      if (socketConnectFailedRef.current) {
        setIsSubmittingRoom(false);
        setError(getBackendUnavailableMessage());
        socket.connect();
        return;
      }

      let resolved = false;
      const cleanup = () => {
        socket.off('connect', onConnect);
        socket.off('connect_error', onConnectError);
        window.clearTimeout(waitTimer);
      };
      const onConnect = () => {
        if (resolved) return;
        resolved = true;
        cleanup();
        sendNow();
      };
      const onConnectError = () => {
        if (resolved) return;
        resolved = true;
        cleanup();
        setIsSubmittingRoom(false);
        setError(getBackendUnavailableMessage());
      };
      const waitTimer = window.setTimeout(onConnectError, 3500);

      socket.once('connect', onConnect);
      socket.once('connect_error', onConnectError);
      socket.connect();
    },
    []
  );

  const handleCreateRoom = (settings: RoomSettings) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setChatMessages([]);
    emitWithConnectionCheck('room:create', { nickname, settings }, 'Não foi possível criar a sala.');
  };

  const handleJoinRoom = (code: string, password?: string) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setChatMessages([]);
    emitWithConnectionCheck(
      'room:join',
      { code, nickname, password },
      'Não foi possível entrar na sala.'
    );
  };

  const handleLeaveRoom = () => {
    soundEngine.playClick();
    socketRef.current?.emit('room:leave');
    setSnapshot(null);
    setChatMessages([]);
    setNearby(EMPTY_NEARBY);
    setError(null);
  };

  const handleUpdateCosmetics = (cosmetics: PlayerCosmetics) => {
    soundEngine.playClick();
    socketRef.current?.emit('lobby:cosmetics', cosmetics);
  };

  const handleUpdateSettings = (patch: Partial<RoomSettings>) => {
    socketRef.current?.emit('lobby:settings', patch);
  };

  const handleStartGame = () => {
    soundEngine.playClick();
    socketRef.current?.emit('game:start', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) setError(res?.error || 'Erro ao iniciar partida.');
    });
  };

  const handlePlayAgain = () => {
    soundEngine.playClick();
    socketRef.current?.emit('game:playAgain', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) setError(res?.error || 'Erro ao reiniciar.');
    });
  };

  const handleEmitMove = useCallback(
    (payload: { x: number; y: number; vx: number; vy: number; facing: number }) => {
      socketRef.current?.emit('player:move', payload);
    },
    []
  );

  const handleInspectWatchtower = useCallback(() => {
    soundEngine.playClick();
    socketRef.current?.emit(
      'watchtower:inspect',
      (res: { ok: boolean; counts?: Record<AreaId, number>; error?: string }) => {
        if (res?.ok && res.counts) {
          setWatchtowerCounts(res.counts);
        } else if (res?.error) {
          flashNotice(res.error);
        }
      }
    );
  }, [flashNotice]);

  const handleRequestShofar = useCallback(() => {
    soundEngine.playClick();
    socketRef.current?.emit('shofar:request', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) flashNotice(res.error);
    });
  }, [flashNotice]);

  const handleSupportShofar = () => {
    soundEngine.playClick();
    socketRef.current?.emit('shofar:support', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) flashNotice(res.error);
    });
  };

  const handleReportBody = useCallback(() => {
    socketRef.current?.emit('body:report', (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) flashNotice(res.error);
    });
  }, [flashNotice]);

  const handleTaskComplete = (taskId: string) => {
    socketRef.current?.emit(
      'task:complete',
      { taskId },
      (res: { ok: boolean; error?: string }) => {
        setActiveTaskId(null);
        if (!res?.ok && res?.error) flashNotice(res.error);
      }
    );
  };

  const handleTaskFail = () => {
    socketRef.current?.emit('task:fail');
  };

  const handleWolfEliminate = (targetId: string) => {
    socketRef.current?.emit(
      'wolf:eliminate',
      { targetId },
      (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) flashNotice(res.error);
      }
    );
  };

  const handleWolfDeduce = (targetId: string, characterId: BiblicalCharacterId) => {
    socketRef.current?.emit(
      'wolf:deduce',
      { targetId, characterId },
      (res: { ok: boolean; correct?: boolean; message?: string; error?: string }) => {
        setShowDeduceModal(false);
        if (res?.ok) {
          if (res.correct) soundEngine.playHarpSuccess();
          else soundEngine.playError();
          if (res.message) flashNotice(res.message);
        } else if (res?.error) {
          flashNotice(res.error);
        }
      }
    );
  };

  const handleWolfSabotage = (type: SabotageType, disguiseTargetId?: string) => {
    socketRef.current?.emit(
      'wolf:sabotage',
      { type, disguiseTargetId },
      (res: { ok: boolean; message?: string; error?: string }) => {
        setShowSabotageModal(false);
        if (res?.ok && res.message) flashNotice(res.message);
        else if (res?.error) flashNotice(res.error);
      }
    );
  };

  const handleVote = (targetId: string) => {
    soundEngine.playClick();
    socketRef.current?.emit('meeting:vote', { targetId });
  };

  const handleSendChat = (channel: ChatMessage['channel'], text: string) => {
    socketRef.current?.emit('chat:send', { channel, text });
  };

  // Spacebar primary contextual interaction
  const handlePrimaryInteract = useCallback(() => {
    if (nearby.nearBodyId) {
      handleReportBody();
    } else if (nearby.taskId) {
      soundEngine.playClick();
      setActiveTaskId(nearby.taskId);
    } else if (nearby.nearWatchtower) {
      handleInspectWatchtower();
    } else if (nearby.nearShofar) {
      handleRequestShofar();
    }
  }, [nearby, handleReportBody, handleInspectWatchtower, handleRequestShofar]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleVolumeChange = (v: number) => {
    setVolume(v);
    soundEngine.setVolume(v);
    if (v > 0 && muted) {
      setMuted(false);
      soundEngine.setMuted(false);
    }
  };

  const handleToggleSuspect = (playerId: string) => {
    setSuspectMarks((prev) => {
      const cur = prev[playerId] || '';
      const next = cur === '' ? 'suspeito' : cur === 'suspeito' ? 'inocente' : '';
      return { ...prev, [playerId]: next };
    });
  };

  // ===================== RENDER SCREENS =====================
  if (!snapshot || !myId) {
    return (
      <HomeScreen
        nickname={nickname}
        onNicknameChange={handleNicknameChange}
        rooms={rooms}
        error={error}
        isSubmitting={isSubmittingRoom}
        muted={muted}
        onToggleMute={handleToggleMute}
        onClearError={() => setError(null)}
        onRefreshRooms={() => {
          if (socketRef.current?.connected) {
            socketRef.current.emit('rooms:get');
          } else {
            setError(getBackendUnavailableMessage());
            socketRef.current?.connect();
          }
        }}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
      />
    );
  }

  if (snapshot.phase === 'lobby') {
    const lobbyMsgs = chatMessages.filter((m) => m.channel === 'lobby');
    return (
      <LobbyScreen
        snapshot={snapshot}
        myId={myId}
        messages={lobbyMsgs}
        muted={muted}
        error={error}
        onToggleMute={handleToggleMute}
        onUpdateCosmetics={handleUpdateCosmetics}
        onUpdateSettings={handleUpdateSettings}
        onSendChat={(text) => handleSendChat('lobby', text)}
        onStartGame={handleStartGame}
        onLeaveRoom={handleLeaveRoom}
      />
    );
  }

  const mePublic = snapshot.players.find((p) => p.id === myId);
  const isHost = Boolean(mePublic?.isHost);
  const isSpectator = Boolean(mePublic && !mePublic.alive);
  const anyOverlayOpen =
    Boolean(activeTaskId) ||
    showMinimap ||
    showNotes ||
    Boolean(watchtowerCounts) ||
    showDeduceModal ||
    showSabotageModal ||
    snapshot.phase !== 'playing';

  const activeAssignedTask = activeTaskId
    ? snapshot.me?.tasks.find((t) => t.taskId === activeTaskId)
    : null;

  const meetingMsgs = chatMessages.filter((m) => m.channel === 'meeting');
  const spectatorMsgs = chatMessages.filter((m) => m.channel === 'spectator');
  const deduceCooldownSecs = snapshot.me
    ? Math.max(0, Math.ceil((snapshot.me.deductionCooldownUntil - Date.now()) / 1000))
    : 0;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#181412]">
      {/* Isolated 60fps Canvas 2D */}
      <GameCanvas
        mode="gameplay"
        snapshot={snapshot}
        myId={myId}
        joystickRef={joystickRef}
        inputLocked={anyOverlayOpen}
        effectsRef={effectsRef}
        remotePosRef={remotePosRef}
        onEmitMove={handleEmitMove}
        onNearbyChange={setNearby}
        onPrimaryInteract={handlePrimaryInteract}
      />

      {/* Gameplay HUD */}
      {snapshot.phase === 'playing' && (
        <GameHUD
          snapshot={snapshot}
          myId={myId}
          nearby={nearby}
          joystickRef={joystickRef}
          muted={muted}
          volume={volume}
          notice={notice}
          spectatorMessages={spectatorMsgs}
          onToggleMute={handleToggleMute}
          onVolumeChange={handleVolumeChange}
          onOpenMinimap={() => {
            soundEngine.playClick();
            setShowMinimap(true);
          }}
          onOpenNotes={() => {
            soundEngine.playClick();
            setShowNotes(true);
          }}
          onOpenTask={(id) => {
            soundEngine.playClick();
            setActiveTaskId(id);
          }}
          onOpenWatchtower={handleInspectWatchtower}
          onRequestShofar={handleRequestShofar}
          onSupportShofar={handleSupportShofar}
          onReportBody={handleReportBody}
          onWolfEliminate={handleWolfEliminate}
          onOpenDeduce={() => {
            soundEngine.playClick();
            setShowDeduceModal(true);
          }}
          onOpenSabotage={() => {
            soundEngine.playClick();
            setShowSabotageModal(true);
          }}
          onSendSpectatorChat={(text) => handleSendChat('spectator', text)}
        />
      )}

      {/* Task Puzzle Modal */}
      {activeTaskId && snapshot.me && (
        <TaskModal
          taskId={activeTaskId}
          difficulty={snapshot.settings.difficulty}
          inherited={Boolean(activeAssignedTask?.inherited)}
          lockoutUntil={snapshot.me.taskLockoutUntil}
          onComplete={handleTaskComplete}
          onFail={handleTaskFail}
          onClose={() => setActiveTaskId(null)}
        />
      )}

      {/* Watchtower Modal */}
      {watchtowerCounts && (
        <WatchtowerModal
          counts={watchtowerCounts}
          onRefresh={handleInspectWatchtower}
          onClose={() => setWatchtowerCounts(null)}
        />
      )}

      {/* Minimap Modal */}
      {showMinimap && mePublic && (
        <MinimapModal
          role={snapshot.me?.role || null}
          tasks={snapshot.me?.tasks || []}
          playerX={mePublic.x}
          playerY={mePublic.y}
          isSpectator={isSpectator}
          onClose={() => setShowMinimap(false)}
        />
      )}

      {/* Personal Notes Modal */}
      {showNotes && (
        <NotesModal
          notes={notesText}
          onChangeNotes={setNotesText}
          suspectMarks={suspectMarks}
          onToggleSuspect={handleToggleSuspect}
          players={snapshot.players}
          onClose={() => setShowNotes(false)}
        />
      )}

      {/* Wolf Deduction Modal */}
      {showDeduceModal && (
        <WolfDeduceModal
          players={snapshot.players}
          myId={myId}
          cooldownSecs={deduceCooldownSecs}
          onSubmit={handleWolfDeduce}
          onClose={() => setShowDeduceModal(false)}
        />
      )}

      {/* Wolf Sabotage Modal */}
      {showSabotageModal && snapshot.me && (
        <WolfSabotageModal
          charges={snapshot.me.sabotageCharges}
          players={snapshot.players}
          myId={myId}
          tasksCompleted={snapshot.tasksCompleted}
          onActivate={handleWolfSabotage}
          onClose={() => setShowSabotageModal(false)}
        />
      )}

      {/* Meeting & Ejection Modal */}
      {(snapshot.phase === 'meeting' || snapshot.phase === 'ejection') && (
        <MeetingModal
          snapshot={snapshot}
          myId={myId}
          meetingMessages={meetingMsgs}
          spectatorMessages={spectatorMsgs}
          onVote={handleVote}
          onSendMeetingChat={(text) => handleSendChat('meeting', text)}
          onSendSpectatorChat={(text) => handleSendChat('spectator', text)}
        />
      )}

      {/* Game Over Victory Summary */}
      {snapshot.phase === 'gameover' && snapshot.gameOver && (
        <GameOverModal
          summary={snapshot.gameOver}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onLeaveRoom={handleLeaveRoom}
        />
      )}
    </div>
  );
}
