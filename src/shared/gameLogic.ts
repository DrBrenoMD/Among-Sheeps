import { BIBLICAL_CHARACTERS, getTasksForCharacter } from './biblicalData';
import type {
  AssignedTask,
  BiblicalCharacterId,
  PlayerRole,
} from './types';

export const KILL_COOLDOWN_MS = 20_000;
export const DEDUCTION_FAIL_COOLDOWN_MS = 45_000;
export const TASK_FAIL_LOCKOUT_MS = 5_000;
export const SHOFAR_REQUEST_DURATION_MS = 15_000;
export const SHOFAR_COOLDOWN_MS = 30_000;
export const MEETING_DURATION_MS = 75_000;
export const EJECTION_DURATION_MS = 4_500;

export const SABOTAGE_DURATIONS_MS = {
  trevas_egito: 20_000,
  disfarce: 15_000,
  passagem_livre: 10_000,
  desfazer_tarefa: 0,
} as const;

const BIBLICAL_CODES = [
  'SINAI',
  'BELEM',
  'ESTER',
  'JONAS',
  'PEDRO',
  'PAULO',
  'ELIAS',
  'TABOR',
  'EGITO',
  'CANAA',
  'SALMO',
  'HARPA',
  'SIDOM',
  'MOABE',
  'SHILO',
  'ZIONA',
  'MANNA',
  'NOEMI',
  'BOAZI',
  'JOSUE',
];

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateRoomCode(existingCodes: Set<string>, rng = Math.random): string {
  const availableCurated = BIBLICAL_CODES.filter((c) => !existingCodes.has(c));
  if (availableCurated.length > 0) {
    const idx = Math.floor(rng() * availableCurated.length);
    return availableCurated[idx];
  }
  for (let attempt = 0; attempt < 200; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return 'OVELH';
}

export function shuffleArray<T>(items: readonly T[], rng = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Wolves win as soon as aliveWolves >= aliveSheep / 2 (i.e. aliveWolves * 2 >= aliveSheep).
 * Therefore at match start, we must ensure wolves * 2 < sheep -> 3 * wolves < totalPlayers.
 */
export function getMaxAllowedWolves(playerCount: number): number {
  if (playerCount < 4) return 1;
  return Math.max(1, Math.min(3, Math.floor((playerCount - 1) / 3)));
}

export interface RoleAssignmentResult {
  roles: Record<string, PlayerRole>;
  characters: Record<string, BiblicalCharacterId | null>;
  tasks: AssignedTask[];
}

export function assignRolesAndTasks(
  playerIds: string[],
  requestedWolves: number,
  rng = Math.random
): RoleAssignmentResult {
  const wolfCount = Math.max(
    1,
    Math.min(requestedWolves, getMaxAllowedWolves(playerIds.length))
  );
  const shuffledPlayers = shuffleArray(playerIds, rng);
  const wolfIds = new Set(shuffledPlayers.slice(0, wolfCount));
  const availableChars = shuffleArray(
    BIBLICAL_CHARACTERS.map((c) => c.id),
    rng
  );

  const roles: Record<string, PlayerRole> = {};
  const characters: Record<string, BiblicalCharacterId | null> = {};
  const tasks: AssignedTask[] = [];

  let charCursor = 0;
  for (const pid of playerIds) {
    if (wolfIds.has(pid)) {
      roles[pid] = 'lobo';
      characters[pid] = null;
    } else {
      roles[pid] = 'ovelha';
      const charId = availableChars[charCursor % availableChars.length];
      charCursor++;
      characters[pid] = charId;
      const charTasks = getTasksForCharacter(charId);
      for (const def of charTasks) {
        tasks.push({
          taskId: def.id,
          originalOwnerId: pid,
          originalCharacterId: charId,
          assignedToId: pid,
          completed: false,
          inherited: false,
        });
      }
    }
  }

  return { roles, characters, tasks };
}

/**
 * Consensus requirement for calling a meeting via Shofar: 50% + 1 of living players.
 */
export function getShofarRequiredSupport(aliveCount: number): number {
  return Math.floor(aliveCount / 2) + 1;
}

export interface VoteTallyResult {
  ejectedPlayerId: string | null;
  wasTie: boolean;
  wasSkipped: boolean;
  counts: Record<string, number>;
}

export function tallyVotes(votes: Record<string, string>): VoteTallyResult {
  const counts: Record<string, number> = {};
  for (const target of Object.values(votes)) {
    counts[target] = (counts[target] || 0) + 1;
  }

  const entries = Object.entries(counts);
  if (entries.length === 0) {
    return { ejectedPlayerId: null, wasTie: false, wasSkipped: true, counts };
  }

  entries.sort((a, b) => b[1] - a[1]);
  const [topTarget, topCount] = entries[0];
  const isTie = entries.length > 1 && entries[1][1] === topCount;

  if (isTie) {
    return { ejectedPlayerId: null, wasTie: true, wasSkipped: false, counts };
  }
  if (topTarget === 'skip') {
    return { ejectedPlayerId: null, wasTie: false, wasSkipped: true, counts };
  }
  return { ejectedPlayerId: topTarget, wasTie: false, wasSkipped: false, counts };
}

export interface WinCheckInput {
  aliveSheep: number;
  aliveWolves: number;
  tasksCompleted: number;
  tasksTotal: number;
}

export interface WinCheckResult {
  winner: 'ovelhas' | 'lobos';
  reason: string;
}

/**
 * Victory rules:
 * - Ovelhas win if tasksCompleted >= tasksTotal (and tasksTotal > 0) OR aliveWolves === 0.
 * - Lobos win if aliveWolves >= aliveSheep / 2 (aliveWolves * 2 >= aliveSheep).
 */
export function checkWinCondition(input: WinCheckInput): WinCheckResult | null {
  if (input.tasksTotal > 0 && input.tasksCompleted >= input.tasksTotal) {
    return {
      winner: 'ovelhas',
      reason: 'Todas as tarefas bíblicas foram concluídas (100%)!',
    };
  }
  if (input.aliveWolves <= 0) {
    return {
      winner: 'ovelhas',
      reason: 'Todos os lobos foram descobertos e expulsos da aldeia!',
    };
  }
  if (input.aliveWolves * 2 >= input.aliveSheep) {
    return {
      winner: 'lobos',
      reason: 'Os lobos igualaram ou superaram metade das ovelhas vivas!',
    };
  }
  return null;
}

/**
 * Redistribute uncompleted tasks held by eliminated sheep randomly to living sheep,
 * marking them as `inherited: true` ("Tarefa Herdada").
 * Total task count never shrinks!
 */
export function redistributePendingTasks(
  tasks: AssignedTask[],
  livingSheepIds: string[],
  rng = Math.random
): { updatedTasks: AssignedTask[]; redistributedCount: number } {
  if (livingSheepIds.length === 0) {
    return { updatedTasks: tasks, redistributedCount: 0 };
  }
  const livingSet = new Set(livingSheepIds);
  let redistributedCount = 0;

  const updatedTasks = tasks.map((task) => {
    if (task.completed || livingSet.has(task.assignedToId)) {
      return task;
    }
    const newOwner = livingSheepIds[Math.floor(rng() * livingSheepIds.length)];
    redistributedCount++;
    return {
      ...task,
      assignedToId: newOwner,
      inherited: true,
    };
  });

  return { updatedTasks, redistributedCount };
}

/**
 * Reverts 1 completed task (for Wolf sabotage "Desfazer Tarefa"), preferring
 * a completed task owned by a living sheep if available.
 */
export function revertOneCompletedTask(
  tasks: AssignedTask[],
  livingSheepIds: string[],
  rng = Math.random
): { updatedTasks: AssignedTask[]; revertedTaskId: string | null } {
  const completed = tasks.filter((t) => t.completed);
  if (completed.length === 0) {
    return { updatedTasks: tasks, revertedTaskId: null };
  }
  const livingSet = new Set(livingSheepIds);
  const livingCompleted = completed.filter((t) => livingSet.has(t.assignedToId));
  const pool = livingCompleted.length > 0 ? livingCompleted : completed;
  const chosen = pool[Math.floor(rng() * pool.length)];

  const newOwner =
    livingSet.has(chosen.assignedToId) || livingSheepIds.length === 0
      ? chosen.assignedToId
      : livingSheepIds[Math.floor(rng() * livingSheepIds.length)];

  const updatedTasks = tasks.map((t) =>
    t.taskId === chosen.taskId
      ? {
          ...t,
          completed: false,
          assignedToId: newOwner,
          inherited: newOwner !== t.originalOwnerId ? true : t.inherited,
        }
      : t
  );

  return { updatedTasks, revertedTaskId: chosen.taskId };
}

export function canWolfEliminate(params: {
  role: PlayerRole;
  alive: boolean;
  killsThisRound: number;
  killCooldownUntil: number;
  now: number;
}): { allowed: boolean; reason?: string } {
  if (params.role !== 'lobo' || !params.alive) {
    return { allowed: false, reason: 'Apenas lobos vivos podem eliminar.' };
  }
  if (params.killsThisRound >= 1) {
    return {
      allowed: false,
      reason: 'Limite de 1 eliminação por rodada atingido. Aguarde a próxima reunião.',
    };
  }
  if (params.now < params.killCooldownUntil) {
    const secs = Math.ceil((params.killCooldownUntil - params.now) / 1000);
    return {
      allowed: false,
      reason: `Aguarde ${secs}s para eliminar.`,
    };
  }
  return { allowed: true };
}
