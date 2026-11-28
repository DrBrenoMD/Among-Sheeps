import type { AreaId } from './types';

export const WORLD_WIDTH = 2800;
export const WORLD_HEIGHT = 2000;
export const PLAYER_RADIUS = 22;
export const PLAYER_SPEED = 245;
export const INTERACT_RADIUS = 115;
export const KILL_RADIUS = 115;
export const REPORT_RADIUS = 135;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MapAreaDef {
  id: AreaId;
  name: string;
  shortName: string;
  description: string;
  bounds: Rect;
  floorColor: string;
  floorAccent: string;
  minimapColor: string;
  center: { x: number; y: number };
}

export interface MapWall extends Rect {
  id: string;
  style: 'stone' | 'cliff' | 'curtain' | 'timber' | 'water' | 'bars';
}

export const MAP_AREAS: MapAreaDef[] = [
  {
    id: 'praca_poco',
    name: 'Praça do Poço',
    shortName: 'Praça do Poço',
    description: 'Centro da aldeia com o poço de pedra, o Shofar e a Torre do Atalaia.',
    bounds: { x: 1020, y: 680, w: 760, h: 640 },
    floorColor: '#E5CFA8',
    floorAccent: '#D4B98C',
    minimapColor: '#E6B96E',
    center: { x: 1400, y: 1000 },
  },
  {
    id: 'mar_vermelho',
    name: 'Margem do Mar Vermelho',
    shortName: 'Mar Vermelho',
    description: 'Areias douradas e as águas partidas do mar ao noroeste.',
    bounds: { x: 60, y: 60, w: 860, h: 620 },
    floorColor: '#EAD49B',
    floorAccent: '#3BA6B8',
    minimapColor: '#3BA6B8',
    center: { x: 490, y: 370 },
  },
  {
    id: 'monte_sinai',
    name: 'Monte Sinai',
    shortName: 'Monte Sinai',
    description: 'Planalto rochoso de arenito com a sarça ardente e o altar das tábuas.',
    bounds: { x: 970, y: 60, w: 860, h: 540 },
    floorColor: '#D99E6B',
    floorAccent: '#C28252',
    minimapColor: '#D68953',
    center: { x: 1400, y: 330 },
  },
  {
    id: 'tabernaculo',
    name: 'Tabernáculo',
    shortName: 'Tabernáculo',
    description: 'Pátio sagrado de cortinas de linho, altar de bronze e menorá dourada.',
    bounds: { x: 1880, y: 60, w: 860, h: 620 },
    floorColor: '#EFE4CC',
    floorAccent: '#D9C296',
    minimapColor: '#E8D28B',
    center: { x: 2310, y: 370 },
  },
  {
    id: 'vale_ela',
    name: 'Vale de Elá',
    shortName: 'Vale de Elá',
    description: 'Campina verdejante cortada pelo ribeiro das cinco pedras lisas.',
    bounds: { x: 60, y: 1320, w: 860, h: 620 },
    floorColor: '#8FB968',
    floorAccent: '#75A14E',
    minimapColor: '#7CB35B',
    center: { x: 490, y: 1630 },
  },
  {
    id: 'cova_leoes',
    name: 'Cova dos Leões',
    shortName: 'Cova dos Leões',
    description: 'Antro de pedras esculpidas iluminado por tochas ao sul.',
    bounds: { x: 970, y: 1380, w: 860, h: 560 },
    floorColor: '#9E9082',
    floorAccent: '#7F7265',
    minimapColor: '#8F7F70',
    center: { x: 1400, y: 1660 },
  },
  {
    id: 'estaleiro_arca',
    name: 'Estaleiro da Arca',
    shortName: 'Estaleiro da Arca',
    description: 'Oficina de cipreste e betume onde a grande arca toma forma.',
    bounds: { x: 1880, y: 1320, w: 860, h: 620 },
    floorColor: '#C9A276',
    floorAccent: '#AD8355',
    minimapColor: '#B87B49',
    center: { x: 2310, y: 1630 },
  },
];

export const SHOFAR_STATION = {
  x: 1290,
  y: 950,
  label: 'Shofar da Praça',
  areaId: 'praca_poco' as AreaId,
};

export const WATCHTOWER_STATION = {
  x: 1550,
  y: 880,
  label: 'Torre do Atalaia',
  areaId: 'praca_poco' as AreaId,
};

export const SPAWN_CENTER = { x: 1400, y: 1090 };

/**
 * Outer borders + thematic architectural walls with wide doorways (>= 160px)
 * so every area connects cleanly to Praça do Poço and neighboring regions.
 */
export const MAP_WALLS: MapWall[] = [
  // Outer perimeter boundaries
  { id: 'border-top', x: 0, y: 0, w: WORLD_WIDTH, h: 48, style: 'cliff' },
  { id: 'border-bottom', x: 0, y: WORLD_HEIGHT - 48, w: WORLD_WIDTH, h: 48, style: 'cliff' },
  { id: 'border-left', x: 0, y: 0, w: 48, h: WORLD_HEIGHT, style: 'cliff' },
  { id: 'border-right', x: WORLD_WIDTH - 48, y: 0, w: 48, h: WORLD_HEIGHT, style: 'cliff' },

  // Central stone well collider (in Praça do Poço)
  { id: 'central-well', x: 1360, y: 970, w: 80, h: 72, style: 'stone' },

  // Watchtower stone base (interactive from front/sides)
  { id: 'watchtower-base', x: 1515, y: 790, w: 96, h: 72, style: 'stone' },

  // North divider separating Mar Vermelho / Monte Sinai / Tabernáculo
  { id: 'div-nw-1', x: 920, y: 48, w: 44, h: 200, style: 'cliff' },
  { id: 'div-nw-2', x: 920, y: 420, w: 44, h: 250, style: 'cliff' },
  { id: 'div-ne-1', x: 1836, y: 48, w: 44, h: 210, style: 'curtain' },
  { id: 'div-ne-2', x: 1836, y: 430, w: 44, h: 240, style: 'curtain' },

  // Horizontal divider between north zones and Praça do Poço (wide central & side corridors)
  { id: 'wall-north-left', x: 48, y: 676, w: 320, h: 40, style: 'stone' },
  { id: 'wall-north-mid-l', x: 560, y: 676, w: 420, h: 40, style: 'stone' },
  { id: 'wall-north-mid-r', x: 1820, y: 676, w: 420, h: 40, style: 'curtain' },
  { id: 'wall-north-right', x: 2432, y: 676, w: 320, h: 40, style: 'curtain' },

  // South-side dividers between Vale de Elá / Cova dos Leões / Estaleiro
  { id: 'div-sw-1', x: 920, y: 1320, w: 44, h: 230, style: 'stone' },
  { id: 'div-sw-2', x: 920, y: 1730, w: 44, h: 222, style: 'stone' },
  { id: 'div-se-1', x: 1836, y: 1320, w: 44, h: 230, style: 'timber' },
  { id: 'div-se-2', x: 1836, y: 1730, w: 44, h: 222, style: 'timber' },

  // Horizontal divider between Praça do Poço and south zones (wide paths)
  { id: 'wall-south-left', x: 48, y: 1284, w: 320, h: 40, style: 'stone' },
  { id: 'wall-south-mid-l', x: 560, y: 1284, w: 420, h: 40, style: 'stone' },
  { id: 'wall-south-mid-r', x: 1820, y: 1284, w: 420, h: 40, style: 'timber' },
  { id: 'wall-south-right', x: 2432, y: 1284, w: 320, h: 40, style: 'timber' },

  // Mid-west & mid-east courtyard pillars framing side lanes
  { id: 'west-courtyard-pillar', x: 520, y: 940, w: 110, h: 120, style: 'stone' },
  { id: 'east-courtyard-pillar', x: 2170, y: 940, w: 110, h: 120, style: 'timber' },

  // Mar Vermelho water walls (parted channel in the middle!)
  { id: 'red-sea-top-wall', x: 110, y: 95, w: 300, h: 110, style: 'water' },
  { id: 'red-sea-bot-wall', x: 110, y: 455, w: 280, h: 110, style: 'water' },

  // Monte Sinai rock formation
  { id: 'sinai-rock-1', x: 1130, y: 140, w: 120, h: 74, style: 'cliff' },
  { id: 'sinai-rock-2', x: 1560, y: 140, w: 120, h: 74, style: 'cliff' },

  // Tabernáculo inner sanctuary divider
  { id: 'tab-inner-top', x: 2290, y: 110, w: 32, h: 150, style: 'curtain' },
  { id: 'tab-inner-bot', x: 2290, y: 430, w: 32, h: 170, style: 'curtain' },

  // Cova dos Leões barred arch segments
  { id: 'den-bars-l', x: 1090, y: 1460, w: 160, h: 28, style: 'bars' },
  { id: 'den-bars-r', x: 1550, y: 1460, w: 160, h: 28, style: 'bars' },

  // Estaleiro da Arca central timber hull collider
  { id: 'ark-hull', x: 2160, y: 1560, w: 290, h: 125, style: 'timber' },
];

export function getAreaAtPoint(x: number, y: number): MapAreaDef {
  for (const area of MAP_AREAS) {
    const b = area.bounds;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      return area;
    }
  }
  // Fallback to closest area center (for connecting walkways between zones)
  let closest = MAP_AREAS[0];
  let bestDist = Infinity;
  for (const area of MAP_AREAS) {
    const dx = x - area.center.x;
    const dy = y - area.center.y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      closest = area;
    }
  }
  return closest;
}

export function resolveCircleRectCollision(
  cx: number,
  cy: number,
  radius: number,
  rect: Rect
): { x: number; y: number } {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) {
    return { x: cx, y: cy };
  }

  const dist = Math.sqrt(distSq);
  if (dist > 0.0001) {
    const overlap = radius - dist;
    return {
      x: cx + (dx / dist) * overlap,
      y: cy + (dy / dist) * overlap,
    };
  }

  // Center is inside rect: push out along minimum penetration axis
  const leftPen = cx - rect.x;
  const rightPen = rect.x + rect.w - cx;
  const topPen = cy - rect.y;
  const bottomPen = rect.y + rect.h - cy;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

  if (minPen === leftPen) return { x: rect.x - radius, y: cy };
  if (minPen === rightPen) return { x: rect.x + rect.w + radius, y: cy };
  if (minPen === topPen) return { x: cx, y: rect.y - radius };
  return { x: cx, y: rect.y + rect.h + radius };
}

export function movePlayerWithCollisions(
  x: number,
  y: number,
  dx: number,
  dy: number,
  canPassWalls: boolean
): { x: number; y: number } {
  let nx = x + dx;
  let ny = y + dy;

  // Always clamp inside outer map borders so no one leaves the world
  const minX = 48 + PLAYER_RADIUS;
  const maxX = WORLD_WIDTH - 48 - PLAYER_RADIUS;
  const minY = 48 + PLAYER_RADIUS;
  const maxY = WORLD_HEIGHT - 48 - PLAYER_RADIUS;

  nx = Math.max(minX, Math.min(maxX, nx));
  ny = Math.max(minY, Math.min(maxY, ny));

  if (!canPassWalls) {
    for (let pass = 0; pass < 2; pass++) {
      for (const wall of MAP_WALLS) {
        if (wall.id.startsWith('border-')) continue;
        const resolved = resolveCircleRectCollision(nx, ny, PLAYER_RADIUS, wall);
        nx = resolved.x;
        ny = resolved.y;
      }
    }
    nx = Math.max(minX, Math.min(maxX, nx));
    ny = Math.max(minY, Math.min(maxY, ny));
  }

  return { x: nx, y: ny };
}

export function getSpawnPosition(index: number, total: number): { x: number; y: number } {
  const angle = (index / Math.max(1, total)) * Math.PI * 2;
  const radius = total > 8 ? 115 : 88;
  return {
    x: Math.round(SPAWN_CENTER.x + Math.cos(angle) * radius),
    y: Math.round(SPAWN_CENTER.y + Math.sin(angle) * (radius * 0.72)),
  };
}
