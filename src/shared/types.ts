export type TunicColorId =
  | 'branco'
  | 'azul-marinho'
  | 'vinho'
  | 'verde-oliva'
  | 'terracota'
  | 'mostarda'
  | 'roxo-real'
  | 'bege';

export type AccessoryId =
  | 'turbante'
  | 'veu'
  | 'coroa'
  | 'barba'
  | 'manto'
  | 'cajado'
  | 'pergaminho';

export interface TunicColorDef {
  id: TunicColorId;
  label: string;
  fill: string;
  shade: string;
  accent: string;
}

export interface AccessoryDef {
  id: AccessoryId;
  label: string;
}

export const TUNIC_COLORS: TunicColorDef[] = [
  { id: 'branco', label: 'Branco', fill: '#F6F1E7', shade: '#DED4C3', accent: '#C8A96B' },
  { id: 'azul-marinho', label: 'Azul-Marinho', fill: '#223A5E', shade: '#172842', accent: '#E4B853' },
  { id: 'vinho', label: 'Vinho', fill: '#7C2334', shade: '#5A1724', accent: '#E6BC6A' },
  { id: 'verde-oliva', label: 'Verde-Oliva', fill: '#5B6E3A', shade: '#425228', accent: '#DFC58B' },
  { id: 'terracota', label: 'Terracota', fill: '#C25B3A', shade: '#964126', accent: '#F2D091' },
  { id: 'mostarda', label: 'Mostarda', fill: '#D49A2A', shade: '#A97619', accent: '#5D3D1A' },
  { id: 'roxo-real', label: 'Roxo-Real', fill: '#5F3478', shade: '#432257', accent: '#F0C44E' },
  { id: 'bege', label: 'Bege', fill: '#C9B18B', shade: '#A68D67', accent: '#6B4E2E' },
];

export const ACCESSORIES: AccessoryDef[] = [
  { id: 'turbante', label: 'Turbante' },
  { id: 'veu', label: 'Véu' },
  { id: 'coroa', label: 'Coroa' },
  { id: 'barba', label: 'Barba' },
  { id: 'manto', label: 'Manto' },
  { id: 'cajado', label: 'Cajado' },
  { id: 'pergaminho', label: 'Pergaminho' },
];

export interface PlayerCosmetics {
  color: TunicColorId;
  accessories: AccessoryId[];
}

export type Difficulty = 'iniciante' | 'avancado';

export type AreaId =
  | 'praca_poco'
  | 'mar_vermelho'
  | 'vale_ela'
  | 'monte_sinai'
  | 'cova_leoes'
  | 'tabernaculo'
  | 'estaleiro_arca';

export type BiblicalCharacterId =
  | 'davi'
  | 'moises'
  | 'noe'
  | 'daniel'
  | 'ester'
  | 'sansao'
  | 'elias'
  | 'gideao'
  | 'jose'
  | 'rute'
  | 'jonas'
  | 'abraao'
  | 'debora'
  | 'pedro'
  | 'paulo';

export type PlayerRole = 'ovelha' | 'lobo';

export type SabotageType =
  | 'trevas_egito'
  | 'disfarce'
  | 'passagem_livre'
  | 'desfazer_tarefa';

export type PuzzleType = 'ordering' | 'multiselect' | 'rhythm' | 'matching';

export interface OrderingPuzzleData {
  type: 'ordering';
  prompt: string;
  /** Items in the exact correct order */
  correctOrder: string[];
  reference: string;
  explanation: string;
}

export interface MultiselectPuzzleData {
  type: 'multiselect';
  prompt: string;
  options: { id: string; label: string; isCorrect: boolean }[];
  reference: string;
  explanation: string;
}

export interface RhythmPuzzleData {
  type: 'rhythm';
  prompt: string;
  actionLabel: string;
  targetHits: number;
  /** Speed of the indicator bar (cycles per second) */
  speed: number;
  /** Width of the green target zone (0 to 1) */
  zoneWidth: number;
  instrument: 'harp' | 'sling' | 'trumpet' | 'hammer';
  reference: string;
  explanation: string;
}

export interface MatchingPuzzleData {
  type: 'matching';
  prompt: string;
  pairs: { id: string; left: string; right: string }[];
  reference: string;
  explanation: string;
}

export type PuzzleData =
  | OrderingPuzzleData
  | MultiselectPuzzleData
  | RhythmPuzzleData
  | MatchingPuzzleData;

export interface TaskDefinition {
  id: string;
  characterId: BiblicalCharacterId;
  title: string;
  areaId: AreaId;
  x: number;
  y: number;
  iniciante: PuzzleData;
  avancado: PuzzleData;
}

export interface BiblicalCharacterDef {
  id: BiblicalCharacterId;
  name: string;
  title: string;
  summary: string;
  reference: string;
}

export interface AssignedTask {
  taskId: string;
  originalOwnerId: string;
  originalCharacterId: BiblicalCharacterId;
  assignedToId: string;
  completed: boolean;
  inherited: boolean;
}

export interface RoomSettings {
  name: string;
  isPrivate: boolean;
  password?: string;
  maxPlayers: number; // 4 to 15
  wolfCount: number; // 1 to 3
  difficulty: Difficulty;
}

export type RoomPhase = 'lobby' | 'playing' | 'meeting' | 'ejection' | 'gameover';

export interface FallenBody {
  id: string;
  victimId: string;
  victimName: string;
  cosmetics: PlayerCosmetics;
  x: number;
  y: number;
  areaId: AreaId;
  reported: boolean;
}

export interface ActiveSabotage {
  type: SabotageType;
  actorId: string;
  expiresAt: number;
  disguiseTargetId?: string;
  disguiseCosmetics?: PlayerCosmetics;
  disguiseName?: string;
}

export interface ShofarRequest {
  requesterId: string;
  requesterName: string;
  supporterIds: string[];
  requiredCount: number;
  expiresAt: number;
}

export interface ChatMessage {
  id: string;
  channel: 'lobby' | 'meeting' | 'spectator';
  senderId: string;
  senderName: string;
  senderColor: TunicColorId;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface MeetingState {
  reason: 'body' | 'shofar';
  callerId: string;
  callerName: string;
  victimName?: string;
  endsAt: number;
  phase: 'voting' | 'results';
  votes: Record<string, string>; // voterId -> targetId or 'skip'
  ejectedPlayerId: string | null;
  ejectedPlayerName: string | null;
  wasTie: boolean;
  wasSkipped: boolean;
  ejectionEndsAt?: number;
}

export interface GameOverSummary {
  winner: 'ovelhas' | 'lobos';
  reason: string;
  tasksCompleted: number;
  tasksTotal: number;
  players: {
    id: string;
    name: string;
    role: PlayerRole;
    characterId: BiblicalCharacterId | null;
    characterName: string | null;
    alive: boolean;
    cosmetics: PlayerCosmetics;
  }[];
}

export interface PublicPlayerState {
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
  facing: number; // -1 left, 1 right
  /** Only populated for fellow wolves or at gameover */
  isFellowWolf?: boolean;
  /** Disguised cosmetics when wolf uses Disfarce */
  displayCosmetics?: PlayerCosmetics;
  displayName?: string;
}

export interface PrivatePlayerState {
  role: PlayerRole;
  characterId: BiblicalCharacterId | null;
  tasks: AssignedTask[];
  killCooldownUntil: number;
  killsThisRound: number;
  deductionCooldownUntil: number;
  sabotageCharges: number;
  taskLockoutUntil: number;
}

export interface CanvasVisualEffect {
  id: string;
  type: 'eliminate' | 'sabotage' | 'shofar';
  x: number;
  y: number;
  label?: string;
  createdAt: number;
}

export interface RoomPublicListItem {
  code: string;
  name: string;
  isPrivate: boolean;
  playerCount: number;
  maxPlayers: number;
  wolfCount: number;
  difficulty: Difficulty;
  phase: RoomPhase;
}

export interface RoomClientSnapshot {
  yourId: string;
  code: string;
  settings: Omit<RoomSettings, 'password'>;
  phase: RoomPhase;
  players: PublicPlayerState[];
  me: PrivatePlayerState | null;
  bodies: FallenBody[];
  tasksCompleted: number;
  tasksTotal: number;
  shofarRequest: ShofarRequest | null;
  shofarCooldownUntil: number;
  activeSabotages: ActiveSabotage[];
  meeting: MeetingState | null;
  gameOver: GameOverSummary | null;
  serverNow: number;
}
