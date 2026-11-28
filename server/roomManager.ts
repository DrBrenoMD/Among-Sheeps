import type { Server, Socket } from 'socket.io';
import { CHARACTER_BY_ID, TASK_BY_ID } from '../src/shared/biblicalData';
import {
  assignRolesAndTasks,
  canWolfEliminate,
  checkWinCondition,
  DEDUCTION_FAIL_COOLDOWN_MS,
  EJECTION_DURATION_MS,
  generateRoomCode,
  getShofarRequiredSupport,
  KILL_COOLDOWN_MS,
  MEETING_DURATION_MS,
  redistributePendingTasks,
  revertOneCompletedTask,
  SABOTAGE_DURATIONS_MS,
  SHOFAR_COOLDOWN_MS,
  SHOFAR_REQUEST_DURATION_MS,
  tallyVotes,
  TASK_FAIL_LOCKOUT_MS,
} from '../src/shared/gameLogic';
import {
  getAreaAtPoint,
  getSpawnPosition,
  INTERACT_RADIUS,
  KILL_RADIUS,
  MAP_AREAS,
  movePlayerWithCollisions,
  REPORT_RADIUS,
  SHOFAR_STATION,
  WATCHTOWER_STATION,
} from '../src/shared/mapData';
import {
  ACCESSORIES,
  TUNIC_COLORS,
  type AccessoryId,
  type ActiveSabotage,
  type AreaId,
  type AssignedTask,
  type BiblicalCharacterId,
  type CanvasVisualEffect,
  type ChatMessage,
  type FallenBody,
  type GameOverSummary,
  type MeetingState,
  type PlayerCosmetics,
  type PlayerRole,
  type RoomClientSnapshot,
  type RoomPhase,
  type RoomPublicListItem,
  type RoomSettings,
  type SabotageType,
  type ShofarRequest,
  type TunicColorId,
} from '../src/shared/types';

interface ServerPlayer {
  id: string;
  name: string;
  cosmetics: PlayerCosmetics;
  isHost: boolean;
  connected: boolean;
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  role: PlayerRole;
  characterId: BiblicalCharacterId | null;
  killCooldownUntil: number;
  killsThisRound: number;
  deductionCooldownUntil: number;
  sabotageCharges: number;
  deducedTargetIds: Set<string>;
  taskLockoutUntil: number;
  lastMoveAt: number;
}

interface ServerRoom {
  code: string;
  settings: RoomSettings;
  phase: RoomPhase;
  players: Map<string, ServerPlayer>;
  tasks: AssignedTask[];
  bodies: FallenBody[];
  shofarRequest: ShofarRequest | null;
  shofarCooldownUntil: number;
  activeSabotages: ActiveSabotage[];
  meeting: MeetingState | null;
  gameOver: GameOverSummary | null;
  chatHistory: ChatMessage[];
  timers: {
    shofar?: ReturnType<typeof setTimeout>;
    meeting?: ReturnType<typeof setTimeout>;
    ejection?: ReturnType<typeof setTimeout>;
  };
}

const VALID_COLORS = new Set<TunicColorId>(TUNIC_COLORS.map((c) => c.id));
const VALID_ACCESSORIES = new Set<AccessoryId>(ACCESSORIES.map((a) => a.id));

function sanitizeName(raw: string): string {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned || 'Peregrino';
}

function defaultCosmeticsForIndex(idx: number): PlayerCosmetics {
  const color = TUNIC_COLORS[idx % TUNIC_COLORS.length].id;
  return { color, accessories: [] };
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

export class RoomManager {
  private rooms = new Map<string, ServerRoom>();
  private socketToRoom = new Map<string, string>();
  private io: Server;
  private maintenanceTimer: ReturnType<typeof setInterval>;

  constructor(io: Server) {
    this.io = io;
    // Periodically clean up expired sabotages so clients stay synchronized
    this.maintenanceTimer = setInterval(() => {
      const now = Date.now();
      for (const room of this.rooms.values()) {
        const before = room.activeSabotages.length;
        room.activeSabotages = room.activeSabotages.filter((s) => s.expiresAt > now);
        if (room.activeSabotages.length !== before) {
          this.broadcastRoomState(room);
        }
      }
    }, 1000);
  }

  public dispose() {
    clearInterval(this.maintenanceTimer);
    for (const room of this.rooms.values()) {
      this.clearRoomTimers(room);
    }
  }

  public getPublicRoomList(): RoomPublicListItem[] {
    const list: RoomPublicListItem[] = [];
    for (const room of this.rooms.values()) {
      if (room.players.size === 0) continue;
      list.push({
        code: room.code,
        name: room.settings.name,
        isPrivate: room.settings.isPrivate,
        playerCount: room.players.size,
        maxPlayers: room.settings.maxPlayers,
        wolfCount: room.settings.wolfCount,
        difficulty: room.settings.difficulty,
        phase: room.phase,
      });
    }
    return list;
  }

  private broadcastRoomList() {
    this.io.emit('rooms:list', this.getPublicRoomList());
  }

  private clearRoomTimers(room: ServerRoom) {
    if (room.timers.shofar) clearTimeout(room.timers.shofar);
    if (room.timers.meeting) clearTimeout(room.timers.meeting);
    if (room.timers.ejection) clearTimeout(room.timers.ejection);
    room.timers = {};
  }

  private buildSnapshotFor(room: ServerRoom, viewerId: string): RoomClientSnapshot {
    const now = Date.now();
    const viewer = room.players.get(viewerId);
    const viewerIsWolf = viewer?.role === 'lobo' && room.phase !== 'lobby';
    const activeSabotages = room.activeSabotages.filter((s) => s.expiresAt > now);

    const disguiseByActor = new Map<string, ActiveSabotage>();
    for (const sab of activeSabotages) {
      if (sab.type === 'disfarce') {
        disguiseByActor.set(sab.actorId, sab);
      }
    }

    const players = Array.from(room.players.values()).map((p) => {
      const disguise = disguiseByActor.get(p.id);
      return {
        id: p.id,
        name: p.name,
        cosmetics: p.cosmetics,
        isHost: p.isHost,
        connected: p.connected,
        alive: p.alive,
        x: p.x,
        y: p.y,
        vx: p.vx,
        vy: p.vy,
        facing: p.facing,
        isFellowWolf: viewerIsWolf && p.role === 'lobo' ? true : undefined,
        displayCosmetics: disguise?.disguiseCosmetics,
        displayName: disguise?.disguiseName,
      };
    });

    const tasksCompleted = room.tasks.filter((t) => t.completed).length;
    const tasksTotal = room.tasks.length;

    const me =
      viewer && room.phase !== 'lobby'
        ? {
            role: viewer.role,
            characterId: viewer.characterId,
            tasks: room.tasks.filter((t) => t.assignedToId === viewer.id),
            killCooldownUntil: viewer.killCooldownUntil,
            killsThisRound: viewer.killsThisRound,
            deductionCooldownUntil: viewer.deductionCooldownUntil,
            sabotageCharges: viewer.sabotageCharges,
            taskLockoutUntil: viewer.taskLockoutUntil,
          }
        : null;

    return {
      yourId: viewerId,
      code: room.code,
      settings: {
        name: room.settings.name,
        isPrivate: room.settings.isPrivate,
        maxPlayers: room.settings.maxPlayers,
        wolfCount: room.settings.wolfCount,
        difficulty: room.settings.difficulty,
      },
      phase: room.phase,
      players,
      me,
      bodies: room.bodies,
      tasksCompleted,
      tasksTotal,
      shofarRequest: room.shofarRequest,
      shofarCooldownUntil: room.shofarCooldownUntil,
      activeSabotages,
      meeting: room.meeting,
      gameOver: room.gameOver,
      serverNow: now,
    };
  }

  private broadcastRoomState(room: ServerRoom) {
    for (const playerId of room.players.keys()) {
      const sock = this.io.sockets.sockets.get(playerId);
      if (sock) {
        sock.emit('room:state', this.buildSnapshotFor(room, playerId));
      }
    }
  }

  private emitEffect(room: ServerRoom, effect: Omit<CanvasVisualEffect, 'id' | 'createdAt'>) {
    const payload: CanvasVisualEffect = {
      ...effect,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
    };
    this.io.to(room.code).emit('game:effect', payload);
  }

  private pushSystemMessage(room: ServerRoom, channel: ChatMessage['channel'], text: string) {
    const msg: ChatMessage = {
      id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      channel,
      senderId: 'system',
      senderName: 'Aldeia',
      senderColor: 'mostarda',
      text,
      timestamp: Date.now(),
      isSystem: true,
    };
    room.chatHistory.push(msg);
    if (room.chatHistory.length > 150) room.chatHistory.shift();

    if (channel === 'spectator') {
      for (const p of room.players.values()) {
        if (!p.alive) {
          this.io.to(p.id).emit('chat:message', msg);
        }
      }
    } else {
      this.io.to(room.code).emit('chat:message', msg);
    }
  }

  public registerSocket(socket: Socket) {
    socket.emit('rooms:list', this.getPublicRoomList());

    socket.on('rooms:get', () => {
      socket.emit('rooms:list', this.getPublicRoomList());
    });

    socket.on(
      'room:create',
      (
        payload: {
          nickname: string;
          settings: Partial<RoomSettings>;
        },
        ack?: (res: { ok: boolean; code?: string; error?: string }) => void
      ) => {
        const nickname = sanitizeName(payload?.nickname);
        if (!payload?.nickname?.trim()) {
          ack?.({ ok: false, error: 'Digite um apelido para entrar.' });
          return;
        }
        this.leaveCurrentRoom(socket);

        const code = generateRoomCode(new Set(this.rooms.keys()));
        const maxPlayers = Math.max(4, Math.min(15, Number(payload.settings?.maxPlayers) || 10));
        const wolfCount = Math.max(1, Math.min(3, Number(payload.settings?.wolfCount) || 1));
        const difficulty = payload.settings?.difficulty === 'avancado' ? 'avancado' : 'iniciante';
        const isPrivate = Boolean(payload.settings?.isPrivate);
        const password = isPrivate ? String(payload.settings?.password || '').trim().slice(0, 24) : undefined;
        const roomName =
          String(payload.settings?.name || '').trim().slice(0, 32) || `Aldeia ${code}`;

        if (isPrivate && !password) {
          ack?.({ ok: false, error: 'Informe uma senha para criar uma sala fechada.' });
          return;
        }

        const room: ServerRoom = {
          code,
          settings: { name: roomName, isPrivate, password, maxPlayers, wolfCount, difficulty },
          phase: 'lobby',
          players: new Map(),
          tasks: [],
          bodies: [],
          shofarRequest: null,
          shofarCooldownUntil: 0,
          activeSabotages: [],
          meeting: null,
          gameOver: null,
          chatHistory: [],
          timers: {},
        };

        const spawn = getSpawnPosition(0, 1);
        const hostPlayer: ServerPlayer = {
          id: socket.id,
          name: nickname,
          cosmetics: defaultCosmeticsForIndex(0),
          isHost: true,
          connected: true,
          alive: true,
          x: spawn.x,
          y: spawn.y,
          vx: 0,
          vy: 0,
          facing: 1,
          role: 'ovelha',
          characterId: null,
          killCooldownUntil: 0,
          killsThisRound: 0,
          deductionCooldownUntil: 0,
          sabotageCharges: 0,
          deducedTargetIds: new Set(),
          taskLockoutUntil: 0,
          lastMoveAt: Date.now(),
        };

        room.players.set(socket.id, hostPlayer);
        this.rooms.set(code, room);
        this.socketToRoom.set(socket.id, code);
        socket.join(code);

        this.pushSystemMessage(room, 'lobby', `${nickname} fundou a sala ${roomName}.`);
        this.broadcastRoomState(room);
        this.broadcastRoomList();
        ack?.({ ok: true, code });
      }
    );

    socket.on(
      'room:join',
      (
        payload: { code: string; nickname: string; password?: string },
        ack?: (res: { ok: boolean; code?: string; error?: string; needsPassword?: boolean }) => void
      ) => {
        const code = String(payload?.code || '').trim().toUpperCase();
        const nickname = sanitizeName(payload?.nickname);
        if (!payload?.nickname?.trim()) {
          ack?.({ ok: false, error: 'Digite seu apelido antes de entrar.' });
          return;
        }
        const room = this.rooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: `Sala "${code}" não encontrada.` });
          return;
        }
        if (room.phase !== 'lobby') {
          ack?.({ ok: false, error: 'Esta partida já está em andamento.' });
          return;
        }
        if (room.players.size >= room.settings.maxPlayers) {
          ack?.({ ok: false, error: 'A sala está cheia.' });
          return;
        }
        if (room.settings.isPrivate && room.settings.password !== String(payload?.password || '').trim()) {
          ack?.({
            ok: false,
            error: payload?.password ? 'Senha incorreta.' : 'Esta sala exige senha.',
            needsPassword: true,
          });
          return;
        }

        this.leaveCurrentRoom(socket);

        const spawn = getSpawnPosition(room.players.size, room.players.size + 1);
        const player: ServerPlayer = {
          id: socket.id,
          name: nickname,
          cosmetics: defaultCosmeticsForIndex(room.players.size),
          isHost: room.players.size === 0,
          connected: true,
          alive: true,
          x: spawn.x,
          y: spawn.y,
          vx: 0,
          vy: 0,
          facing: 1,
          role: 'ovelha',
          characterId: null,
          killCooldownUntil: 0,
          killsThisRound: 0,
          deductionCooldownUntil: 0,
          sabotageCharges: 0,
          deducedTargetIds: new Set(),
          taskLockoutUntil: 0,
          lastMoveAt: Date.now(),
        };

        room.players.set(socket.id, player);
        this.socketToRoom.set(socket.id, code);
        socket.join(code);

        // Send existing lobby chat history to newly joined player
        const lobbyHistory = room.chatHistory.filter((m) => m.channel === 'lobby');
        socket.emit('chat:history', lobbyHistory);

        this.pushSystemMessage(room, 'lobby', `${nickname} entrou na sala.`);
        this.broadcastRoomState(room);
        this.broadcastRoomList();
        ack?.({ ok: true, code });
      }
    );

    socket.on('room:leave', () => {
      this.leaveCurrentRoom(socket);
    });

    socket.on('lobby:cosmetics', (cosmetics: Partial<PlayerCosmetics>) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.phase !== 'lobby') return;
      const player = room.players.get(socket.id);
      if (!player) return;

      if (cosmetics.color && VALID_COLORS.has(cosmetics.color)) {
        player.cosmetics.color = cosmetics.color;
      }
      if (Array.isArray(cosmetics.accessories)) {
        const cleanAcc = Array.from(
          new Set(cosmetics.accessories.filter((a): a is AccessoryId => VALID_ACCESSORIES.has(a)))
        );
        player.cosmetics.accessories = cleanAcc;
      }
      this.broadcastRoomState(room);
    });

    socket.on('lobby:settings', (patch: Partial<RoomSettings>) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.phase !== 'lobby') return;
      const player = room.players.get(socket.id);
      if (!player?.isHost) return;

      if (typeof patch.name === 'string' && patch.name.trim()) {
        room.settings.name = patch.name.trim().slice(0, 32);
      }
      if (typeof patch.maxPlayers === 'number') {
        room.settings.maxPlayers = Math.max(4, Math.min(15, Math.round(patch.maxPlayers)));
      }
      if (typeof patch.wolfCount === 'number') {
        room.settings.wolfCount = Math.max(1, Math.min(3, Math.round(patch.wolfCount)));
      }
      if (patch.difficulty === 'iniciante' || patch.difficulty === 'avancado') {
        room.settings.difficulty = patch.difficulty;
      }
      if (typeof patch.isPrivate === 'boolean') {
        room.settings.isPrivate = patch.isPrivate;
        if (patch.isPrivate && typeof patch.password === 'string' && patch.password.trim()) {
          room.settings.password = patch.password.trim().slice(0, 24);
        }
        if (!patch.isPrivate) {
          room.settings.password = undefined;
        }
      }
      this.broadcastRoomState(room);
      this.broadcastRoomList();
    });

    socket.on('game:start', (ack?: (res: { ok: boolean; error?: string }) => void) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.phase !== 'lobby') {
        ack?.({ ok: false, error: 'Sala não está no lobby.' });
        return;
      }
      const host = room.players.get(socket.id);
      if (!host?.isHost) {
        ack?.({ ok: false, error: 'Apenas o anfitrião pode iniciar a partida.' });
        return;
      }
      if (room.players.size < 4) {
        ack?.({ ok: false, error: 'São necessários pelo menos 4 jogadores para iniciar.' });
        return;
      }

      this.startMatch(room);
      ack?.({ ok: true });
    });

    socket.on('game:playAgain', (ack?: (res: { ok: boolean; error?: string }) => void) => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.phase !== 'gameover') {
        ack?.({ ok: false, error: 'A partida ainda não terminou.' });
        return;
      }
      const player = room.players.get(socket.id);
      if (!player?.isHost) {
        ack?.({ ok: false, error: 'Apenas o anfitrião pode reiniciar para o lobby.' });
        return;
      }
      this.resetToLobby(room);
      ack?.({ ok: true });
    });

    socket.on(
      'player:move',
      (payload: { x: number; y: number; vx: number; vy: number; facing: number }) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room || room.phase !== 'playing') return;
        const player = room.players.get(socket.id);
        if (!player || !player.alive) return;

        const now = Date.now();
        const canPassWalls = room.activeSabotages.some(
          (s) => s.type === 'passagem_livre' && s.actorId === player.id && s.expiresAt > now
        );

        // Server-side sanity clamp on movement delta
        const dx = Math.max(-90, Math.min(90, Number(payload.x) - player.x));
        const dy = Math.max(-90, Math.min(90, Number(payload.y) - player.y));
        const resolved = movePlayerWithCollisions(player.x, player.y, dx, dy, canPassWalls);

        player.x = resolved.x;
        player.y = resolved.y;
        player.vx = Number(payload.vx) || 0;
        player.vy = Number(payload.vy) || 0;
        player.facing = payload.facing < 0 ? -1 : 1;
        player.lastMoveAt = now;

        socket.to(room.code).emit('player:moved', {
          id: player.id,
          x: player.x,
          y: player.y,
          vx: player.vx,
          vy: player.vy,
          facing: player.facing,
        });
      }
    );

    socket.on(
      'watchtower:inspect',
      (ack?: (res: { ok: boolean; counts?: Record<AreaId, number>; error?: string }) => void) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room || room.phase !== 'playing') {
          ack?.({ ok: false, error: 'Disponível apenas durante a partida.' });
          return;
        }
        const player = room.players.get(socket.id);
        if (!player || !player.alive) {
          ack?.({ ok: false, error: 'Apenas jogadores vivos podem consultar a Torre.' });
          return;
        }
        if (dist(player.x, player.y, WATCHTOWER_STATION.x, WATCHTOWER_STATION.y) > INTERACT_RADIUS + 45) {
          ack?.({ ok: false, error: 'Aproxime-se da Torre do Atalaia na Praça do Poço.' });
          return;
        }

        const counts = MAP_AREAS.reduce((acc, area) => {
          acc[area.id] = 0;
          return acc;
        }, {} as Record<AreaId, number>);

        for (const p of room.players.values()) {
          if (!p.alive) continue;
          const area = getAreaAtPoint(p.x, p.y);
          counts[area.id] = (counts[area.id] || 0) + 1;
        }
        ack?.({ ok: true, counts });
      }
    );

    socket.on(
      'task:complete',
      (
        payload: { taskId: string },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room || room.phase !== 'playing') {
          ack?.({ ok: false, error: 'Partida não está ativa.' });
          return;
        }
        const player = room.players.get(socket.id);
        if (!player || !player.alive || player.role !== 'ovelha') {
          ack?.({ ok: false, error: 'Apenas ovelhas vivas podem concluir tarefas.' });
          return;
        }
        const now = Date.now();
        if (now < player.taskLockoutUntil) {
          ack?.({ ok: false, error: 'Aguarde o fim da penalidade de 5 segundos.' });
          return;
        }

        const assigned = room.tasks.find(
          (t) => t.taskId === payload.taskId && t.assignedToId === player.id && !t.completed
        );
        if (!assigned) {
          ack?.({ ok: false, error: 'Tarefa não atribuída ou já concluída.' });
          return;
        }
        const def = TASK_BY_ID[assigned.taskId];
        if (!def) {
          ack?.({ ok: false, error: 'Tarefa inválida.' });
          return;
        }
        if (dist(player.x, player.y, def.x, def.y) > INTERACT_RADIUS + 55) {
          ack?.({ ok: false, error: 'Aproxime-se do local da tarefa.' });
          return;
        }

        assigned.completed = true;
        this.broadcastRoomState(room);
        this.checkAndHandleWin(room);
        ack?.({ ok: true });
      }
    );

    socket.on('task:fail', () => {
      const room = this.getRoomForSocket(socket.id);
      if (!room || room.phase !== 'playing') return;
      const player = room.players.get(socket.id);
      if (!player || !player.alive || player.role !== 'ovelha') return;

      player.taskLockoutUntil = Date.now() + TASK_FAIL_LOCKOUT_MS;
      this.broadcastRoomState(room);
    });

    socket.on(
      'wolf:eliminate',
      (
        payload: { targetId: string },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room || room.phase !== 'playing') {
          ack?.({ ok: false, error: 'Ação indisponível agora.' });
          return;
        }
        const wolf = room.players.get(socket.id);
        if (!wolf) return;

        const now = Date.now();
        const check = canWolfEliminate({
          role: wolf.role,
          alive: wolf.alive,
          killsThisRound: wolf.killsThisRound,
          killCooldownUntil: wolf.killCooldownUntil,
          now,
        });
        if (!check.allowed) {
          ack?.({ ok: false, error: check.reason });
          return;
        }

        const target = room.players.get(payload.targetId);
        if (!target || !target.alive || target.role !== 'ovelha') {
          ack?.({ ok: false, error: 'Alvo inválido.' });
          return;
        }
        if (dist(wolf.x, wolf.y, target.x, target.y) > KILL_RADIUS + 30) {
          ack?.({ ok: false, error: 'Chegue mais perto da ovelha.' });
          return;
        }

        target.alive = false;
        wolf.killsThisRound += 1;
        wolf.killCooldownUntil = now + KILL_COOLDOWN_MS;
        wolf.x = target.x;
        wolf.y = target.y;

        const area = getAreaAtPoint(target.x, target.y);
        room.bodies.push({
          id: `body-${target.id}-${now}`,
          victimId: target.id,
          victimName: target.name,
          cosmetics: { ...target.cosmetics, accessories: [...target.cosmetics.accessories] },
          x: target.x,
          y: target.y,
          areaId: area.id,
          reported: false,
        });

        this.emitEffect(room, {
          type: 'eliminate',
          x: target.x,
          y: target.y,
        });

        // Send spectator chat history to newly eliminated player
        const specHistory = room.chatHistory.filter((m) => m.channel === 'spectator');
        this.io.to(target.id).emit('chat:history', specHistory);
        this.pushSystemMessage(
          room,
          'spectator',
          `${target.name} agora acompanha a aldeia no Modo Espectador.`
        );

        this.broadcastRoomState(room);
        this.checkAndHandleWin(room);
        ack?.({ ok: true });
      }
    );

    socket.on(
      'wolf:deduce',
      (
        payload: { targetId: string; characterId: BiblicalCharacterId },
        ack?: (res: { ok: boolean; correct?: boolean; message?: string; error?: string }) => void
      ) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room || room.phase !== 'playing') {
          ack?.({ ok: false, error: 'Disponível apenas durante a partida.' });
          return;
        }
        const wolf = room.players.get(socket.id);
        if (!wolf || !wolf.alive || wolf.role !== 'lobo') {
          ack?.({ ok: false, error: 'Apenas lobos vivos podem deduzir identidades.' });
          return;
        }
        const now = Date.now();
        if (now < wolf.deductionCooldownUntil) {
          const secs = Math.ceil((wolf.deductionCooldownUntil - now) / 1000);
          ack?.({ ok: false, error: `Habilidade em recarga (${secs}s).` });
          return;
        }

        const target = room.players.get(payload.targetId);
        if (!target || !target.alive || target.id === wolf.id) {
          ack?.({ ok: false, error: 'Selecione um jogador vivo válido.' });
          return;
        }
        if (wolf.deducedTargetIds.has(target.id)) {
          ack?.({ ok: false, error: 'Você já deduziu a identidade deste jogador.' });
          return;
        }

        if (target.role === 'ovelha' && target.characterId === payload.characterId) {
          wolf.sabotageCharges += 1;
          wolf.deducedTargetIds.add(target.id);
          this.broadcastRoomState(room);
          const charName = CHARACTER_BY_ID[payload.characterId]?.name || payload.characterId;
          ack?.({
            ok: true,
            correct: true,
            message: `Dedução exata! ${target.name} é ${charName}. Você ganhou +1 carga de Sabotagem!`,
          });
        } else {
          wolf.deductionCooldownUntil = now + DEDUCTION_FAIL_COOLDOWN_MS;
          this.broadcastRoomState(room);
          ack?.({
            ok: true,
            correct: false,
            message: 'Palpite incorreto! Dedução Bíblica bloqueada por 45 segundos.',
          });
        }
      }
    );

    socket.on(
      'wolf:sabotage',
      (
        payload: { type: SabotageType; disguiseTargetId?: string },
        ack?: (res: { ok: boolean; message?: string; error?: string }) => void
      ) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room || room.phase !== 'playing') {
          ack?.({ ok: false, error: 'Disponível apenas durante a partida.' });
          return;
        }
        const wolf = room.players.get(socket.id);
        if (!wolf || !wolf.alive || wolf.role !== 'lobo') {
          ack?.({ ok: false, error: 'Apenas lobos podem ativar sabotagens.' });
          return;
        }
        if (wolf.sabotageCharges <= 0) {
          ack?.({ ok: false, error: 'Você não possui cargas de Sabotagem. Acerte uma Dedução Bíblica!' });
          return;
        }

        const now = Date.now();
        let message = '';

        if (payload.type === 'trevas_egito') {
          wolf.sabotageCharges -= 1;
          room.activeSabotages.push({
            type: 'trevas_egito',
            actorId: wolf.id,
            expiresAt: now + SABOTAGE_DURATIONS_MS.trevas_egito,
          });
          message = 'Trevas do Egito ativada! A visão das ovelhas foi reduzida por 20s.';
        } else if (payload.type === 'disfarce') {
          const target = room.players.get(String(payload.disguiseTargetId || ''));
          if (!target || !target.alive || target.id === wolf.id) {
            ack?.({ ok: false, error: 'Escolha outro jogador vivo para copiar a aparência.' });
            return;
          }
          wolf.sabotageCharges -= 1;
          room.activeSabotages = room.activeSabotages.filter(
            (s) => !(s.type === 'disfarce' && s.actorId === wolf.id)
          );
          room.activeSabotages.push({
            type: 'disfarce',
            actorId: wolf.id,
            expiresAt: now + SABOTAGE_DURATIONS_MS.disfarce,
            disguiseTargetId: target.id,
            disguiseCosmetics: {
              ...target.cosmetics,
              accessories: [...target.cosmetics.accessories],
            },
            disguiseName: target.name,
          });
          message = `Disfarce ativado! Você copiou a aparência de ${target.name} por 15s.`;
        } else if (payload.type === 'passagem_livre') {
          wolf.sabotageCharges -= 1;
          room.activeSabotages.push({
            type: 'passagem_livre',
            actorId: wolf.id,
            expiresAt: now + SABOTAGE_DURATIONS_MS.passagem_livre,
          });
          message = 'Passagem Livre ativada! Atravesse paredes livremente por 10s.';
        } else if (payload.type === 'desfazer_tarefa') {
          const livingSheepIds = Array.from(room.players.values())
            .filter((p) => p.alive && p.role === 'ovelha')
            .map((p) => p.id);
          const reverted = revertOneCompletedTask(room.tasks, livingSheepIds);
          if (!reverted.revertedTaskId) {
            ack?.({ ok: false, error: 'Nenhuma tarefa concluída para desfazer no momento.' });
            return;
          }
          wolf.sabotageCharges -= 1;
          room.tasks = reverted.updatedTasks;
          message = 'Desfazer Tarefa ativada! Uma tarefa concluída foi revertida.';
        } else {
          ack?.({ ok: false, error: 'Tipo de sabotagem inválido.' });
          return;
        }

        this.emitEffect(room, {
          type: 'sabotage',
          x: wolf.x,
          y: wolf.y,
          label: payload.type,
        });
        this.broadcastRoomState(room);
        ack?.({ ok: true, message });
      }
    );

    socket.on(
      'body:report',
      (ack?: (res: { ok: boolean; error?: string }) => void) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room || room.phase !== 'playing') {
          ack?.({ ok: false, error: 'Não é possível reportar agora.' });
          return;
        }
        const player = room.players.get(socket.id);
        if (!player || !player.alive) {
          ack?.({ ok: false, error: 'Apenas jogadores vivos podem reportar corpos.' });
          return;
        }
        const nearbyBody = room.bodies.find(
          (b) => !b.reported && dist(player.x, player.y, b.x, b.y) <= REPORT_RADIUS + 30
        );
        if (!nearbyBody) {
          ack?.({ ok: false, error: 'Nenhum corpo próximo para reportar.' });
          return;
        }

        nearbyBody.reported = true;
        this.emitEffect(room, {
          type: 'shofar',
          x: player.x,
          y: player.y,
          label: 'body',
        });
        this.startMeeting(room, 'body', player, nearbyBody.victimName);
        ack?.({ ok: true });
      }
    );

    socket.on(
      'shofar:request',
      (ack?: (res: { ok: boolean; error?: string }) => void) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room || room.phase !== 'playing') {
          ack?.({ ok: false, error: 'Shofar disponível apenas durante a exploração.' });
          return;
        }
        const player = room.players.get(socket.id);
        if (!player || !player.alive) {
          ack?.({ ok: false, error: 'Apenas jogadores vivos podem tocar o Shofar.' });
          return;
        }
        if (dist(player.x, player.y, SHOFAR_STATION.x, SHOFAR_STATION.y) > INTERACT_RADIUS + 45) {
          ack?.({ ok: false, error: 'Aproxime-se do Shofar na Praça do Poço.' });
          return;
        }
        const now = Date.now();
        if (room.shofarRequest) {
          ack?.({ ok: false, error: 'Já existe um pedido de reunião em andamento.' });
          return;
        }
        if (now < room.shofarCooldownUntil) {
          const secs = Math.ceil((room.shofarCooldownUntil - now) / 1000);
          ack?.({ ok: false, error: `O Shofar está em recarga (${secs}s).` });
          return;
        }

        const aliveCount = Array.from(room.players.values()).filter((p) => p.alive).length;
        const requiredCount = getShofarRequiredSupport(aliveCount);

        room.shofarRequest = {
          requesterId: player.id,
          requesterName: player.name,
          supporterIds: [player.id],
          requiredCount,
          expiresAt: now + SHOFAR_REQUEST_DURATION_MS,
        };

        this.emitEffect(room, {
          type: 'shofar',
          x: SHOFAR_STATION.x,
          y: SHOFAR_STATION.y,
          label: 'request',
        });

        if (room.timers.shofar) clearTimeout(room.timers.shofar);
        room.timers.shofar = setTimeout(() => {
          if (room.phase === 'playing' && room.shofarRequest) {
            room.shofarRequest = null;
            room.shofarCooldownUntil = Date.now() + SHOFAR_COOLDOWN_MS;
            this.broadcastRoomState(room);
          }
        }, SHOFAR_REQUEST_DURATION_MS);

        this.broadcastRoomState(room);
        ack?.({ ok: true });
      }
    );

    socket.on(
      'shofar:support',
      (ack?: (res: { ok: boolean; error?: string }) => void) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room || room.phase !== 'playing' || !room.shofarRequest) {
          ack?.({ ok: false, error: 'Nenhum pedido de reunião ativo.' });
          return;
        }
        const player = room.players.get(socket.id);
        if (!player || !player.alive) {
          ack?.({ ok: false, error: 'Apenas jogadores vivos podem apoiar.' });
          return;
        }
        if (!room.shofarRequest.supporterIds.includes(player.id)) {
          room.shofarRequest.supporterIds.push(player.id);
        }

        if (room.shofarRequest.supporterIds.length >= room.shofarRequest.requiredCount) {
          const requester = room.players.get(room.shofarRequest.requesterId) || player;
          if (room.timers.shofar) clearTimeout(room.timers.shofar);
          room.shofarRequest = null;
          this.startMeeting(room, 'shofar', requester);
        } else {
          this.broadcastRoomState(room);
        }
        ack?.({ ok: true });
      }
    );

    socket.on(
      'meeting:vote',
      (
        payload: { targetId: string },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room || room.phase !== 'meeting' || !room.meeting || room.meeting.phase !== 'voting') {
          ack?.({ ok: false, error: 'A votação não está aberta.' });
          return;
        }
        const voter = room.players.get(socket.id);
        if (!voter || !voter.alive) {
          ack?.({ ok: false, error: 'Apenas jogadores vivos podem votar.' });
          return;
        }
        if (room.meeting.votes[voter.id]) {
          ack?.({ ok: false, error: 'Você já registrou seu voto.' });
          return;
        }
        const targetId = payload.targetId;
        if (targetId !== 'skip') {
          const target = room.players.get(targetId);
          if (!target || !target.alive) {
            ack?.({ ok: false, error: 'Jogador inválido para votação.' });
            return;
          }
        }

        room.meeting.votes[voter.id] = targetId;
        this.broadcastRoomState(room);

        // Conclude early if every living player has voted
        const livingCount = Array.from(room.players.values()).filter((p) => p.alive).length;
        if (Object.keys(room.meeting.votes).length >= livingCount) {
          this.concludeVoting(room);
        }
        ack?.({ ok: true });
      }
    );

    socket.on(
      'chat:send',
      (payload: { channel: ChatMessage['channel']; text: string }) => {
        const room = this.getRoomForSocket(socket.id);
        if (!room) return;
        const player = room.players.get(socket.id);
        if (!player) return;

        const text = String(payload?.text || '').trim().slice(0, 240);
        if (!text) return;

        const channel = payload.channel;
        // Strict chat channel enforcement!
        if (channel === 'lobby' && room.phase !== 'lobby') return;
        if (channel === 'meeting' && (room.phase !== 'meeting' || !player.alive)) return;
        if (channel === 'spectator' && (player.alive || room.phase === 'lobby')) return;

        const msg: ChatMessage = {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          channel,
          senderId: player.id,
          senderName: player.name,
          senderColor: player.cosmetics.color,
          text,
          timestamp: Date.now(),
        };
        room.chatHistory.push(msg);
        if (room.chatHistory.length > 150) room.chatHistory.shift();

        if (channel === 'spectator') {
          for (const p of room.players.values()) {
            if (!p.alive) {
              this.io.to(p.id).emit('chat:message', msg);
            }
          }
        } else {
          this.io.to(room.code).emit('chat:message', msg);
        }
      }
    );

    socket.on('disconnect', () => {
      this.leaveCurrentRoom(socket);
    });
  }

  private getRoomForSocket(socketId: string): ServerRoom | null {
    const code = this.socketToRoom.get(socketId);
    if (!code) return null;
    return this.rooms.get(code) || null;
  }

  private startMatch(room: ServerRoom) {
    this.clearRoomTimers(room);
    const playerList = Array.from(room.players.values());
    const playerIds = playerList.map((p) => p.id);
    const assigned = assignRolesAndTasks(playerIds, room.settings.wolfCount);
    const now = Date.now();

    room.phase = 'playing';
    room.tasks = assigned.tasks;
    room.bodies = [];
    room.shofarRequest = null;
    room.shofarCooldownUntil = 0;
    room.activeSabotages = [];
    room.meeting = null;
    room.gameOver = null;
    room.chatHistory = [];

    playerList.forEach((p, idx) => {
      const spawn = getSpawnPosition(idx, playerList.length);
      p.alive = true;
      p.x = spawn.x;
      p.y = spawn.y;
      p.vx = 0;
      p.vy = 0;
      p.facing = 1;
      p.role = assigned.roles[p.id];
      p.characterId = assigned.characters[p.id];
      p.killCooldownUntil = now + KILL_COOLDOWN_MS;
      p.killsThisRound = 0;
      p.deductionCooldownUntil = 0;
      p.sabotageCharges = 0;
      p.deducedTargetIds = new Set();
      p.taskLockoutUntil = 0;
    });

    this.broadcastRoomState(room);
    this.broadcastRoomList();
  }

  private startMeeting(
    room: ServerRoom,
    reason: 'body' | 'shofar',
    caller: ServerPlayer,
    victimName?: string
  ) {
    this.clearRoomTimers(room);
    room.phase = 'meeting';
    room.shofarRequest = null;
    room.activeSabotages = [];

    const endsAt = Date.now() + MEETING_DURATION_MS;
    room.meeting = {
      reason,
      callerId: caller.id,
      callerName: caller.name,
      victimName,
      endsAt,
      phase: 'voting',
      votes: {},
      ejectedPlayerId: null,
      ejectedPlayerName: null,
      wasTie: false,
      wasSkipped: false,
    };

    const notice =
      reason === 'body'
        ? `${caller.name} reportou o corpo de ${victimName || 'uma ovelha'}! O Shofar ecoou pela aldeia.`
        : `${caller.name} reuniu apoio suficiente no Shofar! A reunião começou.`;
    this.pushSystemMessage(room, 'meeting', notice);

    room.timers.meeting = setTimeout(() => {
      this.concludeVoting(room);
    }, MEETING_DURATION_MS);

    this.broadcastRoomState(room);
  }

  private concludeVoting(room: ServerRoom) {
    if (!room.meeting || room.meeting.phase !== 'voting') return;
    if (room.timers.meeting) clearTimeout(room.timers.meeting);

    const tally = tallyVotes(room.meeting.votes);
    const ejected = tally.ejectedPlayerId ? room.players.get(tally.ejectedPlayerId) : null;

    room.meeting.phase = 'results';
    room.meeting.ejectedPlayerId = ejected ? ejected.id : null;
    room.meeting.ejectedPlayerName = ejected ? ejected.name : null;
    room.meeting.wasTie = tally.wasTie;
    room.meeting.wasSkipped = tally.wasSkipped;
    room.meeting.ejectionEndsAt = Date.now() + EJECTION_DURATION_MS;
    room.phase = 'ejection';

    if (ejected && ejected.alive) {
      ejected.alive = false;
      const specHistory = room.chatHistory.filter((m) => m.channel === 'spectator');
      this.io.to(ejected.id).emit('chat:history', specHistory);
      this.pushSystemMessage(
        room,
        'spectator',
        `${ejected.name} foi expulso na votação e entrou no Modo Espectador.`
      );
    }

    this.broadcastRoomState(room);

    room.timers.ejection = setTimeout(() => {
      this.finishMeetingAndResume(room);
    }, EJECTION_DURATION_MS);
  }

  private finishMeetingAndResume(room: ServerRoom) {
    if (room.phase !== 'ejection') return;

    // Redistribute pending tasks of all eliminated sheep to living sheep ("Tarefa Herdada")
    const livingSheepIds = Array.from(room.players.values())
      .filter((p) => p.alive && p.role === 'ovelha')
      .map((p) => p.id);

    const { updatedTasks, redistributedCount } = redistributePendingTasks(
      room.tasks,
      livingSheepIds
    );
    room.tasks = updatedTasks;
    if (redistributedCount > 0) {
      this.io.to(room.code).emit('game:notice', {
        text: `${redistributedCount} tarefa(s) pendente(s) foram redistribuídas como Tarefa Herdada.`,
      });
    }

    // Check victory right after meeting ejection
    if (this.checkAndHandleWin(room)) {
      return;
    }

    // Resume exploration round
    const now = Date.now();
    room.phase = 'playing';
    room.meeting = null;
    room.bodies = [];
    room.shofarRequest = null;
    room.activeSabotages = [];

    const living = Array.from(room.players.values()).filter((p) => p.alive);
    living.forEach((p, idx) => {
      const spawn = getSpawnPosition(idx, living.length);
      p.x = spawn.x;
      p.y = spawn.y;
      p.vx = 0;
      p.vy = 0;
      p.killsThisRound = 0;
      p.killCooldownUntil = now + KILL_COOLDOWN_MS;
    });

    this.broadcastRoomState(room);
  }

  private checkAndHandleWin(room: ServerRoom): boolean {
    if (room.phase === 'gameover' || room.phase === 'lobby') return false;

    const aliveSheep = Array.from(room.players.values()).filter(
      (p) => p.alive && p.role === 'ovelha'
    ).length;
    const aliveWolves = Array.from(room.players.values()).filter(
      (p) => p.alive && p.role === 'lobo'
    ).length;
    const tasksCompleted = room.tasks.filter((t) => t.completed).length;
    const tasksTotal = room.tasks.length;

    const result = checkWinCondition({
      aliveSheep,
      aliveWolves,
      tasksCompleted,
      tasksTotal,
    });
    if (!result) return false;

    this.clearRoomTimers(room);
    room.phase = 'gameover';
    room.meeting = null;
    room.shofarRequest = null;
    room.activeSabotages = [];
    room.gameOver = {
      winner: result.winner,
      reason: result.reason,
      tasksCompleted,
      tasksTotal,
      players: Array.from(room.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        characterId: p.characterId,
        characterName: p.characterId ? CHARACTER_BY_ID[p.characterId]?.name || null : null,
        alive: p.alive,
        cosmetics: p.cosmetics,
      })),
    };

    this.broadcastRoomState(room);
    this.broadcastRoomList();
    return true;
  }

  private resetToLobby(room: ServerRoom) {
    this.clearRoomTimers(room);
    room.phase = 'lobby';
    room.tasks = [];
    room.bodies = [];
    room.shofarRequest = null;
    room.shofarCooldownUntil = 0;
    room.activeSabotages = [];
    room.meeting = null;
    room.gameOver = null;
    room.chatHistory = [];

    const list = Array.from(room.players.values());
    list.forEach((p, idx) => {
      const spawn = getSpawnPosition(idx, list.length);
      p.alive = true;
      p.role = 'ovelha';
      p.characterId = null;
      p.x = spawn.x;
      p.y = spawn.y;
      p.vx = 0;
      p.vy = 0;
      p.killsThisRound = 0;
      p.killCooldownUntil = 0;
      p.deductionCooldownUntil = 0;
      p.sabotageCharges = 0;
      p.deducedTargetIds = new Set();
      p.taskLockoutUntil = 0;
    });

    this.pushSystemMessage(room, 'lobby', 'Nova rodada pronta no lobby! Ajustem suas túnicas.');
    this.broadcastRoomState(room);
    this.broadcastRoomList();
  }

  private leaveCurrentRoom(socket: Socket) {
    const code = this.socketToRoom.get(socket.id);
    if (!code) return;
    this.socketToRoom.delete(socket.id);
    socket.leave(code);

    const room = this.rooms.get(code);
    if (!room) return;
    const leaving = room.players.get(socket.id);
    room.players.delete(socket.id);

    if (room.players.size === 0) {
      this.clearRoomTimers(room);
      this.rooms.delete(code);
      this.broadcastRoomList();
      return;
    }

    // Reassign host if needed
    if (leaving?.isHost) {
      const nextHost = room.players.values().next().value;
      if (nextHost) nextHost.isHost = true;
    }

    if (room.phase === 'lobby' && leaving) {
      this.pushSystemMessage(room, 'lobby', `${leaving.name} saiu da sala.`);
    } else if (room.phase === 'playing' || room.phase === 'meeting') {
      // If a living sheep disconnects mid-match, redistribute their pending tasks so game stays completable
      if (leaving?.role === 'ovelha') {
        const livingSheepIds = Array.from(room.players.values())
          .filter((p) => p.alive && p.role === 'ovelha')
          .map((p) => p.id);
        room.tasks = redistributePendingTasks(room.tasks, livingSheepIds).updatedTasks;
      }
      // Update Shofar consensus threshold if active
      if (room.shofarRequest) {
        const aliveCount = Array.from(room.players.values()).filter((p) => p.alive).length;
        room.shofarRequest.supporterIds = room.shofarRequest.supporterIds.filter(
          (id) => id !== socket.id
        );
        room.shofarRequest.requiredCount = getShofarRequiredSupport(aliveCount);
      }
      if (this.checkAndHandleWin(room)) {
        return;
      }
    }

    this.broadcastRoomState(room);
    this.broadcastRoomList();
  }
}
