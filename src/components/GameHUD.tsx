import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  Flame,
  Map as MapIcon,
  Megaphone,
  MessageSquare,
  ScrollText,
  Search,
  Send,
  Skull,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CHARACTER_BY_ID, TASK_BY_ID } from '../shared/biblicalData';
import { getAreaAtPoint } from '../shared/mapData';
import type {
  ChatMessage,
  RoomClientSnapshot,
} from '../shared/types';
import type { NearbyContext } from './GameCanvas';

interface GameHUDProps {
  snapshot: RoomClientSnapshot;
  myId: string;
  nearby: NearbyContext;
  joystickRef: React.MutableRefObject<{ dx: number; dy: number }>;
  muted: boolean;
  volume: number;
  notice: string | null;
  spectatorMessages: ChatMessage[];
  onToggleMute: () => void;
  onVolumeChange: (v: number) => void;
  onOpenMinimap: () => void;
  onOpenNotes: () => void;
  onOpenTask: (taskId: string) => void;
  onOpenWatchtower: () => void;
  onRequestShofar: () => void;
  onSupportShofar: () => void;
  onReportBody: () => void;
  onWolfEliminate: (targetId: string) => void;
  onOpenDeduce: () => void;
  onOpenSabotage: () => void;
  onSendSpectatorChat: (text: string) => void;
}

export function GameHUD({
  snapshot,
  myId,
  nearby,
  joystickRef,
  muted,
  volume,
  notice,
  spectatorMessages,
  onToggleMute,
  onVolumeChange,
  onOpenMinimap,
  onOpenNotes,
  onOpenTask,
  onOpenWatchtower,
  onRequestShofar,
  onSupportShofar,
  onReportBody,
  onWolfEliminate,
  onOpenDeduce,
  onOpenSabotage,
  onSendSpectatorChat,
}: GameHUDProps) {
  const [now, setNow] = useState(Date.now());
  const [tasksExpanded, setTasksExpanded] = useState(true);
  const [showSpecChat, setShowSpecChat] = useState(true);
  const [specInput, setSpecInput] = useState('');
  const [isTouchViewport, setIsTouchViewport] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const checkTouch = () => {
      const coarse =
        window.matchMedia?.('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        window.innerWidth < 900;
      setIsTouchViewport(coarse);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const mePublic = snapshot.players.find((p) => p.id === myId);
  const mePrivate = snapshot.me;
  const isSpectator = Boolean(mePublic && !mePublic.alive);
  const myArea = mePublic ? getAreaAtPoint(mePublic.x, mePublic.y) : null;
  const myCharacter =
    mePrivate?.characterId ? CHARACTER_BY_ID[mePrivate.characterId] : null;

  const progressPct =
    snapshot.tasksTotal > 0
      ? Math.round((snapshot.tasksCompleted / snapshot.tasksTotal) * 100)
      : 0;

  // Timers
  const killCdSecs = mePrivate
    ? Math.max(0, Math.ceil((mePrivate.killCooldownUntil - now) / 1000))
    : 0;
  const deduceCdSecs = mePrivate
    ? Math.max(0, Math.ceil((mePrivate.deductionCooldownUntil - now) / 1000))
    : 0;
  const shofarCdSecs = Math.max(
    0,
    Math.ceil((snapshot.shofarCooldownUntil - now) / 1000)
  );
  const shofarReq = snapshot.shofarRequest;
  const shofarReqSecs = shofarReq
    ? Math.max(0, Math.ceil((shofarReq.expiresAt - now) / 1000))
    : 0;
  const alreadySupportedShofar = Boolean(
    shofarReq?.supporterIds.includes(myId)
  );

  // Active sabotages affecting UI banner
  const activeSabotageList = snapshot.activeSabotages.filter(
    (s) => s.expiresAt > now
  );
  const darknessActive = activeSabotageList.find((s) => s.type === 'trevas_egito');
  const myPassagem = activeSabotageList.find(
    (s) => s.type === 'passagem_livre' && s.actorId === myId
  );
  const myDisfarce = activeSabotageList.find(
    (s) => s.type === 'disfarce' && s.actorId === myId
  );

  const fellowWolves = snapshot.players.filter(
    (p) => p.isFellowWolf && p.id !== myId
  );

  const canKillNow =
    mePrivate?.role === 'lobo' &&
    !isSpectator &&
    mePrivate.killsThisRound < 1 &&
    killCdSecs === 0 &&
    Boolean(nearby.nearKillTargetId);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* ==================== TOP ROW ==================== */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Role & Task List */}
        <div className="pointer-events-auto max-w-[230px] sm:max-w-[280px] space-y-2">
          {isSpectator ? (
            <div className="cartoon-panel-sm rounded-xl bg-[#263B59] text-[#FAF1DE] px-3.5 py-2.5">
              <div className="text-xs font-extrabold text-[#F5C13B]">
                Modo Espectador
              </div>
              <p className="text-[11px] text-[#E2D9C8] mt-0.5 leading-snug">
                Câmera livre (WASD ou arraste). Você acompanha a aldeia de cima.
              </p>
            </div>
          ) : mePrivate?.role === 'ovelha' ? (
            <div className="cartoon-panel-sm rounded-xl bg-[#FAF1DE]/95 text-[#1A1614] px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[10px] font-extrabold text-[#15803D] uppercase tracking-wider">
                    Ovelha · Identidade Secreta
                  </span>
                  <span className="block font-display text-base font-bold truncate">
                    {myCharacter?.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTasksExpanded((v) => !v)}
                  className="px-2 py-1 rounded-lg bg-[#EFE2C6] border border-[#1A1614] text-[10px] font-extrabold shrink-0"
                >
                  {tasksExpanded ? 'Ocultar' : 'Tarefas'}
                </button>
              </div>
              {tasksExpanded && (
                <ul className="mt-2 pt-2 border-t border-[#1A1614]/15 space-y-1.5">
                  {mePrivate.tasks.map((t) => {
                    const def = TASK_BY_ID[t.taskId];
                    if (!def) return null;
                    return (
                      <li
                        key={t.taskId}
                        className={`text-[11px] leading-tight flex items-start gap-1.5 ${
                          t.completed ? 'line-through text-[#6E6256]' : 'font-bold text-[#1A1614]'
                        }`}
                      >
                        <span className="shrink-0 mt-0.5">{t.completed ? '✓' : '•'}</span>
                        <span>
                          {def.title}
                          {t.inherited && !t.completed && (
                            <span className="ml-1 text-[10px] font-extrabold text-[#7E22CE]">
                              [Tarefa Herdada]
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : mePrivate?.role === 'lobo' ? (
            <div className="cartoon-panel-sm rounded-xl bg-[#4A121C]/95 text-[#FAF1DE] px-3.5 py-2.5">
              <span className="block text-[10px] font-extrabold text-[#FCA5A5] uppercase tracking-wider">
                Lobo (Impostor)
              </span>
              <p className="text-xs font-semibold text-[#FDE68A] mt-0.5">
                {mePrivate.killsThisRound >= 1
                  ? 'Eliminação da rodada já utilizada'
                  : '1 eliminação disponível nesta rodada'}
              </p>
              {fellowWolves.length > 0 && (
                <p className="mt-1 text-[11px] text-[#FCA5A5] font-bold">
                  Aliados: {fellowWolves.map((w) => w.name).join(', ')}
                </p>
              )}
              {(myPassagem || myDisfarce) && (
                <div className="mt-1.5 text-[11px] font-bold text-[#DDD6FE]">
                  {myPassagem && (
                    <div>
                      Passagem Livre: {Math.max(1, Math.ceil((myPassagem.expiresAt - now) / 1000))}s
                    </div>
                  )}
                  {myDisfarce && (
                    <div>
                      Disfarce ({myDisfarce.disguiseName}):{' '}
                      {Math.max(1, Math.ceil((myDisfarce.expiresAt - now) / 1000))}s
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Top-Center: Global Task Progress Bar & Area Indicator */}
        <div className="flex-1 max-w-md flex flex-col items-center gap-1.5">
          <div
            data-testid="global-task-progress"
            className="w-full cartoon-panel-sm rounded-xl bg-[#FAF1DE]/95 text-[#1A1614] px-3.5 py-2"
          >
            <div className="flex items-center justify-between text-xs font-extrabold mb-1">
              <span>Progresso das Tarefas</span>
              <span className="font-mono-tabular">
                {snapshot.tasksCompleted}/{snapshot.tasksTotal} ({progressPct}%)
              </span>
            </div>
            <div className="h-3.5 rounded-lg bg-[#D6C7AE] border-2 border-[#1A1614] overflow-hidden">
              <div
                className="h-full bg-[#16A34A] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {myArea && !isSpectator && (
            <div className="px-3 py-0.5 rounded-lg bg-[#1A1614]/85 text-[#F5C13B] text-xs font-bold tracking-wide">
              {myArea.name}
            </div>
          )}

          {/* Darkness Sabotage Warning */}
          {darknessActive && (
            <div className="px-3 py-1 rounded-lg bg-[#4C1D95] border-2 border-[#1A1614] text-[#FAF1DE] text-xs font-extrabold">
              Trevas do Egito ({Math.max(1, Math.ceil((darknessActive.expiresAt - now) / 1000))}s)
            </div>
          )}

          {/* Shofar Consensus Banner */}
          {shofarReq && (
            <div className="pointer-events-auto cartoon-panel-sm w-full rounded-xl bg-[#FEF3C7] text-[#1A1614] px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#92400E] flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {shofarReq.requesterName} pediu Reunião no Shofar!
                  </span>
                </div>
                <div className="text-[11px] font-bold text-[#5C4E41] font-mono-tabular">
                  Apoios: {shofarReq.supporterIds.length}/{shofarReq.requiredCount} · {shofarReqSecs}s
                </div>
              </div>
              {!isSpectator && (
                <button
                  type="button"
                  disabled={alreadySupportedShofar}
                  onClick={onSupportShofar}
                  className="cartoon-btn px-3 py-1.5 rounded-xl bg-[#D97706] text-white font-extrabold text-xs whitespace-nowrap shrink-0"
                >
                  {alreadySupportedShofar ? 'Apoiado' : 'Apoiar Reunião'}
                </button>
              )}
            </div>
          )}

          {/* Transient feedback toast */}
          {notice && (
            <div className="px-3.5 py-1.5 rounded-xl bg-[#263B59] border-2 border-[#1A1614] text-[#FAF1DE] text-xs font-bold text-center">
              {notice}
            </div>
          )}
        </div>

        {/* Top-Right: Minimap, Notes, Audio Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenMinimap}
            aria-label="Abrir Minimapa (tecla M)"
            className="cartoon-btn h-10 px-2.5 sm:px-3 rounded-xl bg-[#FAF1DE] text-[#1A1614] font-bold text-xs flex items-center gap-1.5 whitespace-nowrap"
          >
            <MapIcon className="w-4 h-4" />
            <span className="hidden sm:inline">Mapa (M)</span>
          </button>
          <button
            type="button"
            onClick={onOpenNotes}
            aria-label="Abrir Pergaminho de Anotações"
            className="cartoon-btn h-10 px-2.5 sm:px-3 rounded-xl bg-[#FAF1DE] text-[#1A1614] font-bold text-xs flex items-center gap-1.5 whitespace-nowrap"
          >
            <ScrollText className="w-4 h-4" />
            <span className="hidden sm:inline">Anotações</span>
          </button>
          <div className="cartoon-panel-sm h-10 px-2 rounded-xl bg-[#FAF1DE] text-[#1A1614] flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
              className="p-1"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              aria-label="Volume do áudio"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="hidden md:block w-16 accent-[#D97706] cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* ==================== BOTTOM ROW ==================== */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Virtual Joystick (touch/mobile) OR Spectator Chat */}
        <div className="pointer-events-auto">
          {isSpectator ? (
            <div className="w-[270px] sm:w-[320px]">
              <button
                type="button"
                onClick={() => setShowSpecChat((v) => !v)}
                className="cartoon-btn mb-2 px-3 py-1.5 rounded-xl bg-[#263B59] text-[#FAF1DE] font-bold text-xs flex items-center gap-1.5"
              >
                <MessageSquare className="w-4 h-4" />
                Chat dos Espectadores ({spectatorMessages.length})
              </button>
              {showSpecChat && (
                <div className="cartoon-panel-sm rounded-xl bg-[#FAF1DE]/95 text-[#1A1614] p-3 flex flex-col h-52">
                  <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 mb-2">
                    {spectatorMessages.map((m) => (
                      <div key={m.id} className="text-xs bg-white rounded-lg px-2.5 py-1.5 border border-[#1A1614]/15">
                        {!m.isSystem && (
                          <strong className="text-[#263B59] mr-1">{m.senderName}:</strong>
                        )}
                        <span className={m.isSystem ? 'italic text-[#5C4E41]' : ''}>{m.text}</span>
                      </div>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!specInput.trim()) return;
                      onSendSpectatorChat(specInput.trim());
                      setSpecInput('');
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={specInput}
                      onChange={(e) => setSpecInput(e.target.value)}
                      placeholder="Chat entre espectadores..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border-2 border-[#1A1614] text-xs font-semibold"
                    />
                    <button
                      type="submit"
                      aria-label="Enviar mensagem no chat de espectadores"
                      className="cartoon-btn w-9 h-9 rounded-lg bg-[#263B59] text-white flex items-center justify-center shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          ) : isTouchViewport ? (
            <VirtualJoystick joystickRef={joystickRef} />
          ) : null}
        </div>

        {/* Bottom-Right: Contextual Action Buttons */}
        {!isSpectator && (
          <div className="pointer-events-auto flex flex-wrap justify-end items-end gap-2 sm:gap-2.5 max-w-[340px]">
            {/* Report Body Button (when near body) */}
            {nearby.nearBodyId && (
              <button
                type="button"
                onClick={onReportBody}
                className="cartoon-btn px-4 py-3 rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] text-white font-extrabold text-sm flex items-center gap-2 whitespace-nowrap"
              >
                <AlertTriangle className="w-5 h-5" />
                Reportar Corpo
              </button>
            )}

            {/* Watchtower Button */}
            {nearby.nearWatchtower && (
              <button
                type="button"
                onClick={onOpenWatchtower}
                className="cartoon-btn px-4 py-3 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-extrabold text-sm flex items-center gap-2 whitespace-nowrap"
              >
                <Eye className="w-5 h-5" />
                Torre do Atalaia
              </button>
            )}

            {/* Shofar Button */}
            {nearby.nearShofar && (
              <button
                type="button"
                disabled={Boolean(shofarReq) || shofarCdSecs > 0}
                onClick={onRequestShofar}
                className="cartoon-btn px-4 py-3 rounded-2xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-sm flex items-center gap-2 whitespace-nowrap"
              >
                <Megaphone className="w-5 h-5" />
                {shofarCdSecs > 0
                  ? `Shofar (${shofarCdSecs}s)`
                  : shofarReq
                  ? 'Pedido Ativo'
                  : 'Tocar Shofar'}
              </button>
            )}

            {/* Sheep Task Interact Button */}
            {mePrivate?.role === 'ovelha' && nearby.taskId && (
              <button
                type="button"
                onClick={() => onOpenTask(nearby.taskId!)}
                className="cartoon-btn px-4 py-3 rounded-2xl bg-[#15803D] hover:bg-[#166534] text-white font-extrabold text-sm flex items-center gap-2 whitespace-nowrap"
              >
                <Sparkles className="w-5 h-5" />
                Fazer Tarefa
              </button>
            )}

            {/* Wolf Actions */}
            {mePrivate?.role === 'lobo' && (
              <>
                <button
                  type="button"
                  onClick={onOpenDeduce}
                  className="cartoon-btn px-3.5 py-2.5 rounded-2xl bg-[#7C2334] hover:bg-[#5A1724] text-[#FAF1DE] font-extrabold text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Search className="w-4 h-4" />
                  {deduceCdSecs > 0
                    ? `Deduzir (${deduceCdSecs}s)`
                    : 'Deduzir Identidade'}
                </button>

                <button
                  type="button"
                  onClick={onOpenSabotage}
                  className="cartoon-btn px-3.5 py-2.5 rounded-2xl bg-[#5F3478] hover:bg-[#432257] text-[#FAF1DE] font-extrabold text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Flame className="w-4 h-4" />
                  Sabotar ({mePrivate.sabotageCharges})
                </button>

                <button
                  type="button"
                  disabled={!canKillNow}
                  onClick={() => {
                    if (nearby.nearKillTargetId) onWolfEliminate(nearby.nearKillTargetId);
                  }}
                  className="cartoon-btn px-4 py-3 rounded-2xl bg-[#B91C1C] hover:bg-[#991B1B] text-white font-extrabold text-sm flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Skull className="w-5 h-5" />
                  {mePrivate.killsThisRound >= 1
                    ? 'Limite (1/rodada)'
                    : killCdSecs > 0
                    ? `Eliminar (${killCdSecs}s)`
                    : nearby.nearKillTargetName
                    ? `Eliminar ${nearby.nearKillTargetName}`
                    : 'Eliminar'}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ==================== VIRTUAL TOUCH JOYSTICK ==================== */
function VirtualJoystick({
  joystickRef,
}: {
  joystickRef: React.MutableRefObject<{ dx: number; dy: number }>;
}) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);
  const maxDist = 36;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxDist) {
      dx = (dx / d) * maxDist;
      dy = (dy / d) * maxDist;
    }
    setKnob({ x: dx, y: dy });
    joystickRef.current = { dx: dx / maxDist, dy: dy / maxDist };
  };

  const reset = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    joystickRef.current = { dx: 0, dy: 0 };
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Joystick de movimento"
      onPointerDown={(e) => {
        activePointerId.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      className="relative w-28 h-28 rounded-full bg-[#FAF1DE]/55 border-3 border-[#1A1614] touch-none select-none flex items-center justify-center"
    >
      <div
        className="w-12 h-12 rounded-full bg-[#D97706] border-3 border-[#1A1614]"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}
