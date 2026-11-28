import {
  TUNIC_COLORS,
  type CanvasVisualEffect,
  type FallenBody,
  type PlayerCosmetics,
  type TunicColorDef,
} from '../shared/types';

const COLOR_MAP: Record<string, TunicColorDef> = TUNIC_COLORS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, TunicColorDef>
);

export function getTunicDef(colorId: string): TunicColorDef {
  return COLOR_MAP[colorId] || TUNIC_COLORS[0];
}

const OUTLINE = '#1A1614';

/**
 * Draws a minimalist cartoon biblical human figure (Among-Us compact proportions):
 * rounded tunic body, expressive head, swinging legs synced to walk phase, thick black outlines,
 * ground shadow, and all 7 combinable accessories.
 */
export function drawBiblicalCharacter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cosmetics: PlayerCosmetics,
  options: {
    facing?: number;
    walkPhase?: number;
    isMoving?: boolean;
    name?: string;
    nameColor?: string;
    alpha?: number;
    scale?: number;
  } = {}
) {
  const tunic = getTunicDef(cosmetics.color);
  const facing = options.facing ?? 1;
  const walkPhase = options.walkPhase ?? 0;
  const isMoving = options.isMoving ?? false;
  const scale = options.scale ?? 1;
  const acc = new Set(cosmetics.accessories || []);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (options.alpha !== undefined) {
    ctx.globalAlpha = options.alpha;
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(26, 22, 20, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 19, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = isMoving ? Math.abs(Math.sin(walkPhase)) * -3.5 : 0;
  const leftLegY = isMoving ? Math.sin(walkPhase) * 5.5 : 0;
  const rightLegY = isMoving ? -Math.sin(walkPhase) * 5.5 : 0;

  ctx.save();
  ctx.scale(facing, 1);
  ctx.translate(0, bob);

  // Back Accessory: Manto / Capa (flowing behind body)
  if (acc.has('manto')) {
    ctx.fillStyle = tunic.shade;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.quadraticCurveTo(-26, 8, -22, 21);
    ctx.lineTo(-4, 19);
    ctx.lineTo(-8, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Little animated legs & sandals
  const drawLeg = (lx: number, ly: number) => {
    ctx.fillStyle = '#D9A97E';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(lx - 5.5, 11 + ly, 11, 11, 5);
    ctx.fill();
    ctx.stroke();
    // Sandal strap
    ctx.fillStyle = '#6B4226';
    ctx.fillRect(lx - 5, 18 + ly, 10, 3);
  };
  drawLeg(-7, leftLegY);
  drawLeg(7, rightLegY);

  // Rounded Tunic Body (Among-Us compact bean-like silhouette with biblical belt)
  ctx.fillStyle = tunic.fill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-16, -9, 32, 27, [13, 13, 10, 10]);
  ctx.fill();

  // Tunic side shading
  ctx.fillStyle = tunic.shade;
  ctx.beginPath();
  ctx.roundRect(-16, -7, 9, 24, [10, 0, 0, 9]);
  ctx.fill();

  // Re-stroke body outline cleanly
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-16, -9, 32, 27, [13, 13, 10, 10]);
  ctx.stroke();

  // Tunic sash / belt
  ctx.fillStyle = tunic.accent;
  ctx.fillRect(-14.5, 4, 29, 5.5);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(-14.5, 4, 29, 5.5);

  // Expressive Head
  ctx.fillStyle = '#F2C7A2';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, -15, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft cheek blush
  ctx.fillStyle = 'rgba(220, 110, 90, 0.25)';
  ctx.beginPath();
  ctx.arc(7, -12, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Expressive Eyes (facing right in local flipped space)
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(1.5, -16, 2.1, 0, Math.PI * 2);
  ctx.arc(8.2, -16, 2.1, 0, Math.PI * 2);
  ctx.fill();
  // Eye sparkle
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(2.1, -16.7, 0.7, 0, Math.PI * 2);
  ctx.arc(8.8, -16.7, 0.7, 0, Math.PI * 2);
  ctx.fill();

  // Smile (unless covered by beard)
  if (!acc.has('barba')) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(5, -12.5, 3, 0.15 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }

  // Accessory: Barba
  if (acc.has('barba')) {
    ctx.fillStyle = '#4B3222';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.quadraticCurveTo(4, -9, 13, -12);
    ctx.quadraticCurveTo(13, -1, 4, 0);
    ctx.quadraticCurveTo(-7, -1, -6, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Accessory: Véu (headscarf draping behind/over top)
  if (acc.has('veu')) {
    ctx.fillStyle = '#F7EFE0';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -16, 14.5, Math.PI * 0.78, Math.PI * 1.98);
    ctx.lineTo(12, -23);
    ctx.quadraticCurveTo(-15, -24, -17, -2);
    ctx.lineTo(-10, -2);
    ctx.quadraticCurveTo(-12, -15, -10, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Accessory: Turbante
  if (acc.has('turbante')) {
    ctx.fillStyle = tunic.accent;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, -24, 15, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Wrap crease & gem
    ctx.beginPath();
    ctx.moveTo(-11, -24);
    ctx.quadraticCurveTo(0, -19, 11, -24);
    ctx.stroke();
    ctx.fillStyle = '#E04F3E';
    ctx.beginPath();
    ctx.arc(3, -24, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Accessory: Coroa
  if (acc.has('coroa')) {
    const cy = acc.has('turbante') ? -32 : -27;
    ctx.fillStyle = '#F5C13B';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-9, cy + 5);
    ctx.lineTo(-10, cy - 4);
    ctx.lineTo(-4, cy);
    ctx.lineTo(0, cy - 6);
    ctx.lineTo(4, cy);
    ctx.lineTo(10, cy - 4);
    ctx.lineTo(9, cy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Accessory: Cajado (shepherd staff held on side)
  if (acc.has('cajado')) {
    ctx.strokeStyle = '#6B4226';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(19, 20);
    ctx.lineTo(19, -18);
    ctx.arc(23.5, -18, 4.5, Math.PI, 0, false);
    ctx.stroke();

    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(17, 20);
    ctx.lineTo(17, -18);
    ctx.stroke();
  }

  // Accessory: Pergaminho (held at waist/other side)
  if (acc.has('pergaminho')) {
    ctx.save();
    ctx.translate(-17, 6);
    ctx.rotate(-0.28);
    ctx.fillStyle = '#F6E6C2';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-5, -9, 10, 18, 3);
    ctx.fill();
    ctx.stroke();
    // Scroll rods
    ctx.fillStyle = '#8C5A32';
    ctx.fillRect(-6.5, -10.5, 13, 3);
    ctx.fillRect(-6.5, 7.5, 13, 3);
    ctx.restore();
  }

  ctx.restore(); // undo facing & bob

  // Nameplate below/above character
  if (options.name) {
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    const ny = -38;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1A1614';
    ctx.lineJoin = 'round';
    ctx.strokeText(options.name, 0, ny);
    ctx.fillStyle = options.nameColor || '#FAF5EB';
    ctx.fillText(options.name, 0, ny);
  }

  ctx.restore();
}

/**
 * Draws a fallen body left behind after wolf elimination (clearly visible & reportable).
 */
export function drawFallenBody(ctx: CanvasRenderingContext2D, body: FallenBody, time: number) {
  const tunic = getTunicDef(body.cosmetics.color);
  ctx.save();
  ctx.translate(body.x, body.y);

  // Pulsing subtle ground ring so players notice reportable body
  const pulse = 0.55 + Math.sin(time * 4) * 0.2;
  ctx.strokeStyle = `rgba(220, 68, 55, ${pulse})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 4, 28, 16, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Fallen tunic lying sideways
  ctx.fillStyle = tunic.fill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-22, -8, 30, 20, 9);
  ctx.fill();
  ctx.stroke();

  // Belt
  ctx.fillStyle = tunic.accent;
  ctx.fillRect(-8, -7, 5, 18);

  // Fallen head with X-eyes
  ctx.fillStyle = '#F2C7A2';
  ctx.beginPath();
  ctx.arc(14, 1, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  const drawX = (cx: number, cy: number) => {
    ctx.beginPath();
    ctx.moveTo(cx - 2.5, cy - 2.5);
    ctx.lineTo(cx + 2.5, cy + 2.5);
    ctx.moveTo(cx + 2.5, cy - 2.5);
    ctx.lineTo(cx - 2.5, cy + 2.5);
    ctx.stroke();
  };
  drawX(11, -1);
  drawX(17.5, -1);

  ctx.restore();
}

/**
 * Draws clear Canvas visual animations for elimination, sabotage activation, and Shofar blast.
 */
export function drawVisualEffect(
  ctx: CanvasRenderingContext2D,
  effect: CanvasVisualEffect,
  now: number
) {
  const age = (now - effect.createdAt) / 1000;
  if (age < 0 || age > 1.3) return;
  const progress = Math.min(1, age / 1.1);
  const alpha = 1 - progress;

  ctx.save();
  ctx.translate(effect.x, effect.y);

  if (effect.type === 'eliminate') {
    // Cartoon crimson slash + puff rings
    ctx.strokeStyle = `rgba(220, 38, 38, ${alpha})`;
    ctx.lineWidth = 7 * (1 - progress * 0.5);
    ctx.lineCap = 'round';
    const len = 36 * Math.min(1, progress * 3);
    ctx.beginPath();
    ctx.moveTo(-len, -len);
    ctx.lineTo(len, len);
    ctx.moveTo(len, -len);
    ctx.lineTo(-len, len);
    ctx.stroke();

    ctx.strokeStyle = `rgba(254, 226, 226, ${alpha * 0.9})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + progress * 48, 0, Math.PI * 2);
    ctx.stroke();
  } else if (effect.type === 'sabotage') {
    // Dark indigo/purple expanding rings
    for (let i = 0; i < 2; i++) {
      const r = 18 + ((progress + i * 0.25) % 1) * 95;
      ctx.strokeStyle = `rgba(124, 58, 237, ${alpha * 0.85})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (effect.type === 'shofar') {
    // Golden acoustic shockwaves
    for (let i = 0; i < 3; i++) {
      const p = Math.max(0, progress - i * 0.14);
      if (p <= 0) continue;
      ctx.strokeStyle = `rgba(245, 184, 46, ${(1 - p) * 0.95})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 20 + p * 150, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}
