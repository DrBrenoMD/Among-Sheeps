import { ALL_TASKS } from '../shared/biblicalData';
import {
  INTERACT_RADIUS,
  MAP_AREAS,
  MAP_WALLS,
  SHOFAR_STATION,
  WATCHTOWER_STATION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../shared/mapData';
import type { AssignedTask, PlayerRole } from '../shared/types';

const OUTLINE = '#1A1614';

export interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  phase: number;
}

export function createAmbientParticles(): AmbientParticle[] {
  const particles: AmbientParticle[] = [];
  // Burning bush embers on Monte Sinai
  for (let i = 0; i < 14; i++) {
    particles.push({
      x: 1385 + (Math.random() - 0.5) * 44,
      y: 170 + (Math.random() - 0.5) * 32,
      vx: (Math.random() - 0.5) * 8,
      vy: -14 - Math.random() * 14,
      size: 3 + Math.random() * 3,
      color: i % 2 === 0 ? '#FF7A1A' : '#FFD147',
      phase: Math.random() * Math.PI * 2,
    });
  }
  // Sparkling Red Sea spray
  for (let i = 0; i < 16; i++) {
    particles.push({
      x: 130 + Math.random() * 260,
      y: i % 2 === 0 ? 185 + Math.random() * 20 : 460 + Math.random() * 20,
      vx: 8 + Math.random() * 10,
      vy: (Math.random() - 0.5) * 6,
      size: 3.5,
      color: '#E0F7FA',
      phase: Math.random() * Math.PI * 2,
    });
  }
  return particles;
}

export function createStaticMapCache(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = WORLD_WIDTH;
  off.height = WORLD_HEIGHT;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  // Base warm desert earth outside/between areas
  ctx.fillStyle = '#D9BE91';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Soft cobblestone connecting roads through corridors
  ctx.fillStyle = '#C9AE7E';
  ctx.fillRect(1260, 560, 280, 880);
  ctx.fillRect(420, 910, 1960, 180);
  ctx.fillRect(390, 620, 150, 740);
  ctx.fillRect(2260, 620, 150, 740);

  // 1. Draw the 7 thematic floor zones
  for (const area of MAP_AREAS) {
    const b = area.bounds;
    ctx.save();
    ctx.fillStyle = area.floorColor;
    ctx.strokeStyle = 'rgba(26, 22, 20, 0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 24);
    ctx.fill();
    ctx.stroke();

    drawAreaFloorDetail(ctx, area.id, b, 0);

    ctx.font = '800 22px "Fraunces", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(26, 22, 20, 0.24)';
    ctx.fillText(area.name.toUpperCase(), b.x + b.w / 2, b.y + b.h - 24);
    ctx.restore();
  }

  // 2. Draw all static solid walls (except animated water walls and landmark colliders)
  for (const wall of MAP_WALLS) {
    if (
      wall.id === 'central-well' ||
      wall.id === 'watchtower-base' ||
      wall.id === 'ark-hull' ||
      wall.style === 'water'
    ) {
      continue;
    }
    drawWall(ctx, wall, 0);
  }

  return off;
}

export function drawWorldMap(
  ctx: CanvasRenderingContext2D,
  time: number,
  options: {
    viewerRole: PlayerRole | null;
    viewerTasks: AssignedTask[];
    viewerX: number;
    viewerY: number;
    isSpectator: boolean;
    particles: AmbientParticle[];
    staticCache?: HTMLCanvasElement | null;
    viewRect?: { x: number; y: number; w: number; h: number };
  }
) {
  if (options.staticCache) {
    if (options.viewRect) {
      const sx = Math.max(0, Math.floor(options.viewRect.x));
      const sy = Math.max(0, Math.floor(options.viewRect.y));
      const sw = Math.min(WORLD_WIDTH - sx, Math.ceil(options.viewRect.w + 4));
      const sh = Math.min(WORLD_HEIGHT - sy, Math.ceil(options.viewRect.h + 4));
      if (sw > 0 && sh > 0) {
        ctx.drawImage(options.staticCache, sx, sy, sw, sh, sx, sy, sw, sh);
      }
    } else {
      ctx.drawImage(options.staticCache, 0, 0);
    }
  } else {
    // Fallback if no offscreen cache
    ctx.fillStyle = '#D9BE91';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    for (const area of MAP_AREAS) {
      const b = area.bounds;
      ctx.fillStyle = area.floorColor;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 24);
      ctx.fill();
    }
  }

  // Animated water walls
  for (const wall of MAP_WALLS) {
    if (wall.style === 'water') {
      drawWall(ctx, wall, time);
    }
  }

  // Thematic landmarks & animated props
  drawPracaLandmarks(ctx, time);
  drawMarVermelhoLandmarks(ctx, time);
  drawMonteSinaiLandmarks(ctx, time);
  drawTabernaculoLandmarks(ctx, time);
  drawValeElaLandmarks(ctx, time);
  drawCovaLeoesLandmarks(ctx, time);
  drawEstaleiroLandmarks(ctx, time);

  // Interactive stations (Shofar + Watchtower + Role-specific Task Stations)
  drawInteractiveStations(ctx, time, options);

  // Ambient particles (embers & sea foam)
  for (const p of options.particles) {
    const t = (time + p.phase) % 2.4;
    const px = p.x + p.vx * t;
    const py = p.y + p.vy * t;
    const alpha = Math.max(0, 1 - t / 2.4);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = alpha * 0.85;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawAreaFloorDetail(
  ctx: CanvasRenderingContext2D,
  areaId: string,
  b: { x: number; y: number; w: number; h: number },
  time: number
) {
  ctx.save();
  if (areaId === 'praca_poco') {
    // Radial cobblestone rings around center well
    ctx.strokeStyle = 'rgba(138, 108, 70, 0.28)';
    ctx.lineWidth = 3;
    for (let r = 110; r <= 260; r += 75) {
      ctx.beginPath();
      ctx.arc(1400, 1005, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (areaId === 'mar_vermelho') {
    // Parted dry seabed path between water walls
    ctx.fillStyle = '#D9BE80';
    ctx.fillRect(b.x + 30, b.y + 180, 410, 180);
    // Gentle shore ripples on far left
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const offset = Math.sin(time * 2 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(120 + i * 70, 215 + offset);
      ctx.lineTo(155 + i * 70, 215 + offset);
      ctx.stroke();
    }
  } else if (areaId === 'vale_ela') {
    // Winding blue brook with 5 smooth stones
    ctx.strokeStyle = '#4CA3C3';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(120, 1890);
    ctx.bezierCurveTo(320, 1740, 480, 1590, 820, 1410);
    ctx.stroke();
    ctx.strokeStyle = '#7FD0EB';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(120, 1890);
    ctx.bezierCurveTo(320, 1740, 480, 1590, 820, 1410);
    ctx.stroke();
    // 5 smooth pebbles
    ctx.fillStyle = '#CBD5E1';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(395 + i * 16, 1640 - i * 9, 6, 4.5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (areaId === 'tabernaculo') {
    // Sacred golden carpet leading to inner sanctuary
    ctx.fillStyle = '#B84A39';
    ctx.fillRect(1970, 315, 650, 90);
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 4;
    ctx.strokeRect(1976, 321, 638, 78);
  } else if (areaId === 'monte_sinai') {
    // Terraced sandstone contours
    ctx.strokeStyle = 'rgba(130, 72, 34, 0.26)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(b.x + 55, b.y + 40, b.w - 110, b.h - 90, 48);
    ctx.stroke();
  } else if (areaId === 'cova_leoes') {
    // Recessed stone slabs
    ctx.strokeStyle = 'rgba(42, 36, 32, 0.22)';
    ctx.lineWidth = 3;
    for (let gx = b.x + 90; gx < b.x + b.w - 60; gx += 120) {
      ctx.beginPath();
      ctx.moveTo(gx, b.y + 40);
      ctx.lineTo(gx, b.y + b.h - 50);
      ctx.stroke();
    }
  } else if (areaId === 'estaleiro_arca') {
    // Timber plank work floor
    ctx.strokeStyle = 'rgba(107, 66, 38, 0.25)';
    ctx.lineWidth = 2.5;
    for (let py = b.y + 50; py < b.y + b.h - 50; py += 48) {
      ctx.beginPath();
      ctx.moveTo(b.x + 40, py);
      ctx.lineTo(b.x + b.w - 40, py);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPracaLandmarks(ctx: CanvasRenderingContext2D, time: number) {
  // Central Stone Well
  ctx.save();
  ctx.translate(1400, 1005);
  ctx.fillStyle = '#9E9488';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Well water
  ctx.fillStyle = '#2E86AB';
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Shimmer
  ctx.strokeStyle = '#9EE4FF';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(-5, -4, 9 + Math.sin(time * 3) * 1.5, 0.3, 1.8);
  ctx.stroke();

  // Well wooden roof beam
  ctx.fillStyle = '#7C4A26';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.fillRect(-34, -8, 68, 12);
  ctx.strokeRect(-34, -8, 68, 12);
  ctx.restore();

  // Shofar Golden Pedestal
  ctx.save();
  ctx.translate(SHOFAR_STATION.x, SHOFAR_STATION.y);
  ctx.fillStyle = '#B89E78';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-24, -18, 48, 36, 10);
  ctx.fill();
  ctx.stroke();
  // Ram's horn Shofar icon
  ctx.fillStyle = '#F5C451';
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.quadraticCurveTo(0, -14, 15, -6);
  ctx.quadraticCurveTo(18, 2, 10, 6);
  ctx.quadraticCurveTo(-2, -1, -14, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Torre do Atalaia (Stone Watchtower)
  ctx.save();
  ctx.translate(1563, 826);
  ctx.fillStyle = '#A89B8B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-48, -36, 96, 72, 10);
  ctx.fill();
  ctx.stroke();
  // Battlements
  ctx.fillStyle = '#857869';
  for (let bx = -42; bx <= 26; bx += 22) {
    ctx.fillRect(bx, -36, 14, 14);
    ctx.strokeRect(bx, -36, 14, 14);
  }
  // Golden lookout telescope / beacon
  ctx.fillStyle = '#F5B82E';
  ctx.beginPath();
  ctx.arc(0, 6, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1A1614';
  ctx.beginPath();
  ctx.arc(0, 6, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMarVermelhoLandmarks(ctx: CanvasRenderingContext2D, time: number) {
  // Palm trees along the beach
  drawPalmTree(ctx, 780, 140, time);
  drawPalmTree(ctx, 820, 560, time + 1.2);
}

function drawMonteSinaiLandmarks(ctx: CanvasRenderingContext2D, time: number) {
  // Glowing Burning Bush
  ctx.save();
  ctx.translate(1390, 175);
  const flicker = Math.sin(time * 9) * 3;
  ctx.fillStyle = 'rgba(255, 145, 0, 0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, 42 + flicker, 0, Math.PI * 2);
  ctx.fill();

  // Bush leaves
  ctx.fillStyle = '#4D7C32';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-10, 4, 15, 0, Math.PI * 2);
  ctx.arc(10, 4, 15, 0, Math.PI * 2);
  ctx.arc(0, -6, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cartoon flames
  ctx.fillStyle = '#FF6B1A';
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.quadraticCurveTo(0, -34 - flicker, 12, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD147';
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.quadraticCurveTo(0, -20 - flicker, 6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Stone Tablets Altar
  ctx.save();
  ctx.translate(1400, 260);
  ctx.fillStyle = '#8C7A6B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-24, -14, 21, 28, [10, 10, 3, 3]);
  ctx.roundRect(3, -14, 21, 28, [10, 10, 3, 3]);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTabernaculoLandmarks(ctx: CanvasRenderingContext2D, time: number) {
  // Golden Menorah
  ctx.save();
  ctx.translate(2420, 215);
  ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, 36 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#EAB308';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.lineTo(0, -14);
  ctx.arc(0, -4, 14, 0, Math.PI);
  ctx.stroke();
  // Flames
  ctx.fillStyle = '#FF9F1C';
  [-14, 0, 14].forEach((fx) => {
    ctx.beginPath();
    ctx.arc(fx, -16, 4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();

  // Golden Ark of the Covenant in inner sanctuary
  ctx.save();
  ctx.translate(2590, 360);
  ctx.fillStyle = '#F5B82E';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(-28, -18, 56, 36, 6);
  ctx.fill();
  ctx.stroke();
  // Carrying poles
  ctx.strokeStyle = '#B47B19';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-42, -12);
  ctx.lineTo(42, -12);
  ctx.moveTo(-42, 12);
  ctx.lineTo(42, 12);
  ctx.stroke();
  ctx.restore();
}

function drawValeElaLandmarks(ctx: CanvasRenderingContext2D, time: number) {
  drawPalmTree(ctx, 760, 1610, time + 0.6);
  // Stylized camp tent
  ctx.save();
  ctx.translate(200, 1420);
  ctx.fillStyle = '#D97736';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-36, 20);
  ctx.lineTo(0, -28);
  ctx.lineTo(36, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCovaLeoesLandmarks(ctx: CanvasRenderingContext2D, time: number) {
  // Two calm cartoon sleeping lions in the den corners
  const drawLion = (lx: number, ly: number, flip: number) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.scale(flip, 1);
    const breathe = Math.sin(time * 2.2) * 1.5;
    // Body
    ctx.fillStyle = '#E09F3E';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-10, 6, 22, 13 + breathe * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Mane
    ctx.fillStyle = '#8F4A1E';
    ctx.beginPath();
    ctx.arc(10, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Face
    ctx.fillStyle = '#F2B857';
    ctx.beginPath();
    ctx.arc(12, 1, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Sleeping eyes
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(10, 0, 2.5, 0.2, Math.PI - 0.2);
    ctx.arc(16, 0, 2.5, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
  };
  drawLion(1070, 1825, 1);
  drawLion(1730, 1825, -1);

  // Flickering cave torches
  const drawTorch = (tx: number, ty: number) => {
    const f = Math.sin(time * 10 + tx) * 2.5;
    ctx.fillStyle = 'rgba(255, 160, 40, 0.24)';
    ctx.beginPath();
    ctx.arc(tx, ty, 28 + f, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FF7B1C';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(tx, ty, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  drawTorch(1265, 1474);
  drawTorch(1535, 1474);
}

function drawEstaleiroLandmarks(ctx: CanvasRenderingContext2D, time: number) {
  // Hand-crafted cartoon wooden Ark hull under construction
  ctx.save();
  ctx.translate(2305, 1622);

  // Ground shadow
  ctx.fillStyle = 'rgba(26, 22, 20, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 155, 68, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tapered Ark hull body
  ctx.fillStyle = '#8C542B';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-145, -18);
  ctx.quadraticCurveTo(-110, -64, 0, -64);
  ctx.quadraticCurveTo(115, -64, 148, -14);
  ctx.lineTo(148, 16);
  ctx.quadraticCurveTo(115, 64, 0, 64);
  ctx.quadraticCurveTo(-110, 64, -145, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner cabin deck
  ctx.fillStyle = '#B57441';
  ctx.beginPath();
  ctx.roundRect(-84, -34, 168, 68, 12);
  ctx.fill();
  ctx.stroke();

  // Plank lines & roof hatch
  ctx.strokeStyle = 'rgba(26, 22, 20, 0.35)';
  ctx.lineWidth = 2.5;
  for (let px = -56; px <= 56; px += 28) {
    ctx.beginPath();
    ctx.moveTo(px, -32);
    ctx.lineTo(px, 32);
    ctx.stroke();
  }
  ctx.fillStyle = '#6E3F1E';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-24, -14, 48, 28, 6);
  ctx.fill();
  ctx.stroke();

  // White dove perched peacefully on hull edge
  const hop = Math.abs(Math.sin(time * 2)) * 3;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(95, -52 - hop, 10, 7, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Olive branch
  ctx.strokeStyle = '#3F8F29';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(104, -52 - hop);
  ctx.lineTo(114, -49 - hop);
  ctx.stroke();
  ctx.restore();
}

function drawPalmTree(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
  ctx.save();
  ctx.translate(x, y);
  const sway = Math.sin(time * 1.8) * 0.08;
  // Shadow
  ctx.fillStyle = 'rgba(26, 22, 20, 0.2)';
  ctx.beginPath();
  ctx.ellipse(6, 12, 26, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trunk
  ctx.fillStyle = '#8C5832';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fronds
  ctx.rotate(sway);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.fillStyle = i % 2 === 0 ? '#4D8B31' : '#5EA33E';
    ctx.beginPath();
    ctx.ellipse(20, 0, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawWall(
  ctx: CanvasRenderingContext2D,
  wall: (typeof MAP_WALLS)[number],
  time: number
) {
  ctx.save();
  if (wall.style === 'water') {
    ctx.fillStyle = '#1E88A8';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(wall.x, wall.y, wall.w, wall.h, 18);
    ctx.fill();
    ctx.stroke();

    // Animated white wave crests
    ctx.strokeStyle = 'rgba(224, 247, 250, 0.8)';
    ctx.lineWidth = 3;
    for (let wx = wall.x + 24; wx < wall.x + wall.w - 30; wx += 62) {
      const waveY = wall.y + wall.h / 2 + Math.sin(time * 3 + wx * 0.05) * 6;
      ctx.beginPath();
      ctx.arc(wx, waveY, 14, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  } else if (wall.style === 'curtain') {
    ctx.fillStyle = '#F2E7CF';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(wall.x, wall.y, wall.w, wall.h, 6);
    ctx.fill();
    ctx.stroke();
    // Gold & crimson trim
    ctx.fillStyle = '#B84A39';
    ctx.fillRect(wall.x + 5, wall.y + 5, Math.max(4, wall.w - 10), Math.max(4, wall.h - 10));
    ctx.fillStyle = '#F4EBDA';
    ctx.fillRect(wall.x + 9, wall.y + 9, Math.max(2, wall.w - 18), Math.max(2, wall.h - 18));
  } else if (wall.style === 'timber') {
    ctx.fillStyle = '#7D4E2B';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(wall.x, wall.y, wall.w, wall.h, 10);
    ctx.fill();
    ctx.stroke();
    // Plank stripes
    ctx.strokeStyle = 'rgba(26, 22, 20, 0.35)';
    ctx.lineWidth = 2;
    for (let ty = wall.y + 18; ty < wall.y + wall.h - 8; ty += 20) {
      ctx.beginPath();
      ctx.moveTo(wall.x + 6, ty);
      ctx.lineTo(wall.x + wall.w - 6, ty);
      ctx.stroke();
    }
  } else if (wall.style === 'bars') {
    ctx.fillStyle = '#4A433D';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(wall.x, wall.y, wall.w, wall.h, 6);
    ctx.fill();
    ctx.stroke();
    // Iron rivets
    ctx.fillStyle = '#9E9488';
    for (let rx = wall.x + 16; rx < wall.x + wall.w - 10; rx += 26) {
      ctx.beginPath();
      ctx.arc(rx, wall.y + wall.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (wall.style === 'cliff') {
    ctx.fillStyle = '#8F684A';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(wall.x, wall.y, wall.w, wall.h, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#A87D5C';
    ctx.fillRect(wall.x + 6, wall.y + 6, Math.max(0, wall.w - 12), Math.min(14, Math.max(0, wall.h - 12)));
  } else {
    // Stone masonry wall
    ctx.fillStyle = '#8E8275';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(wall.x, wall.y, wall.w, wall.h, 8);
    ctx.fill();
    ctx.stroke();
    // Top highlight bevel
    ctx.fillStyle = '#B0A496';
    ctx.fillRect(wall.x + 5, wall.y + 5, Math.max(0, wall.w - 10), Math.min(10, Math.max(0, wall.h - 10)));
  }
  ctx.restore();
}

function drawInteractiveStations(
  ctx: CanvasRenderingContext2D,
  time: number,
  options: {
    viewerRole: PlayerRole | null;
    viewerTasks: AssignedTask[];
    viewerX: number;
    viewerY: number;
    isSpectator: boolean;
  }
) {
  const pulse = 0.65 + Math.sin(time * 4.5) * 0.35;

  // Shofar & Watchtower subtle interaction rings when close
  if (!options.isSpectator) {
    const stations = [
      { ...SHOFAR_STATION, color: '#F5B82E' },
      { ...WATCHTOWER_STATION, color: '#38BDF8' },
    ];
    for (const st of stations) {
      const d = Math.hypot(options.viewerX - st.x, options.viewerY - st.y);
      if (d <= INTERACT_RADIUS + 60) {
        ctx.save();
        ctx.strokeStyle = st.color;
        ctx.lineWidth = d <= INTERACT_RADIUS ? 4 : 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(st.x, st.y, 34 + pulse * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Task station markers:
  // - Sheep ONLY see markers for their own uncompleted tasks (golden glow / inherited purple-gold badge)
  // - Wolves see subtle neutral markers for ALL stations so they can blend in and pretend!
  if (options.viewerRole === 'ovelha' && !options.isSpectator) {
    const pendingTaskIds = new Map(
      options.viewerTasks.filter((t) => !t.completed).map((t) => [t.taskId, t])
    );

    for (const taskDef of ALL_TASKS) {
      const assigned = pendingTaskIds.get(taskDef.id);
      if (!assigned) continue;

      const d = Math.hypot(options.viewerX - taskDef.x, options.viewerY - taskDef.y);
      const isClose = d <= INTERACT_RADIUS;

      ctx.save();
      ctx.translate(taskDef.x, taskDef.y);
      // Golden beacon ring (visible ONLY to this sheep)
      ctx.fillStyle = assigned.inherited
        ? `rgba(192, 132, 252, ${0.22 + pulse * 0.16})`
        : `rgba(245, 184, 46, ${0.22 + pulse * 0.16})`;
      ctx.beginPath();
      ctx.arc(0, 0, isClose ? 34 : 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = assigned.inherited ? '#A855F7' : '#F5B82E';
      ctx.lineWidth = isClose ? 4 : 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();

      // Small scroll/star medallion
      ctx.fillStyle = assigned.inherited ? '#F3E8FF' : '#FEF3C7';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = OUTLINE;
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(assigned.inherited ? 'H' : '!', 0, 1);
      ctx.restore();
    }
  } else if (options.viewerRole === 'lobo' && !options.isSpectator) {
    // Wolves see subtle stone markers at all task locations to fake tasks naturally
    for (const taskDef of ALL_TASKS) {
      ctx.save();
      ctx.translate(taskDef.x, taskDef.y);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.strokeStyle = 'rgba(26, 22, 20, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

let cachedNormalFog: HTMLCanvasElement | null = null;
let cachedDarkFog: HTMLCanvasElement | null = null;

function getFogTexture(isDarknessSabotage: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (isDarknessSabotage && cachedDarkFog) return cachedDarkFog;
  if (!isDarknessSabotage && cachedNormalFog) return cachedNormalFog;

  const size = 256;
  const half = size / 2;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const grad = octx.createRadialGradient(half, half, half * 0.42, half, half, half);
  grad.addColorStop(0, 'rgba(18, 15, 13, 0)');
  grad.addColorStop(
    0.65,
    isDarknessSabotage ? 'rgba(14, 11, 20, 0.86)' : 'rgba(18, 15, 13, 0.48)'
  );
  grad.addColorStop(
    1,
    isDarknessSabotage ? 'rgba(8, 6, 14, 0.97)' : 'rgba(16, 13, 12, 0.94)'
  );

  octx.fillStyle = grad;
  octx.fillRect(0, 0, size, size);

  if (isDarknessSabotage) cachedDarkFog = off;
  else cachedNormalFog = off;
  return off;
}

/**
 * Circular Fog of War mask centered on the player.
 * Uses a pre-rendered offscreen radial texture + 4 dark border rects so it runs
 * smoothly at 60fps on both mobile devices and software renderers.
 */
export function drawFogOfWar(
  ctx: CanvasRenderingContext2D,
  screenWidth: number,
  screenHeight: number,
  playerScreenX: number,
  playerScreenY: number,
  visionRadius: number,
  isDarknessSabotage: boolean
) {
  const outerRadius = Math.max(125, visionRadius);
  const fogTex = getFogTexture(isDarknessSabotage);
  const edgeFill = isDarknessSabotage
    ? 'rgba(8, 6, 14, 0.97)'
    : 'rgba(16, 13, 12, 0.94)';

  const left = Math.round(playerScreenX - outerRadius);
  const top = Math.round(playerScreenY - outerRadius);
  const diameter = Math.round(outerRadius * 2);
  const right = left + diameter;
  const bottom = top + diameter;

  ctx.save();
  ctx.fillStyle = edgeFill;

  // Top strip
  if (top > 0) ctx.fillRect(0, 0, screenWidth, top);
  // Bottom strip
  if (bottom < screenHeight) ctx.fillRect(0, bottom, screenWidth, screenHeight - bottom);
  // Left strip (between top and bottom)
  if (left > 0) ctx.fillRect(0, Math.max(0, top), left, Math.min(screenHeight, bottom) - Math.max(0, top));
  // Right strip (between top and bottom)
  if (right < screenWidth) {
    ctx.fillRect(
      right,
      Math.max(0, top),
      screenWidth - right,
      Math.min(screenHeight, bottom) - Math.max(0, top)
    );
  }

  if (fogTex) {
    ctx.drawImage(fogTex, left, top, diameter, diameter);
  }
  ctx.restore();
}
