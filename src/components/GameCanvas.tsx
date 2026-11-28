import { useEffect, useRef } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  createAmbientParticles,
  createStaticMapCache,
  drawFogOfWar,
  drawWorldMap,
} from '../canvas/mapRenderer';
import {
  drawBiblicalCharacter,
  drawFallenBody,
  drawVisualEffect,
} from '../canvas/spriteRenderer';
import { ALL_TASKS } from '../shared/biblicalData';
import {
  INTERACT_RADIUS,
  KILL_RADIUS,
  movePlayerWithCollisions,
  PLAYER_SPEED,
  REPORT_RADIUS,
  SHOFAR_STATION,
  WATCHTOWER_STATION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../shared/mapData';
import type {
  CanvasVisualEffect,
  PlayerCosmetics,
  RoomClientSnapshot,
} from '../shared/types';

export interface NearbyContext {
  taskId: string | null;
  taskTitle: string | null;
  nearShofar: boolean;
  nearWatchtower: boolean;
  nearBodyId: string | null;
  nearKillTargetId: string | null;
  nearKillTargetName: string | null;
}

export interface RemoteMoveUpdate {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
}

interface GameCanvasProps {
  mode: 'backdrop' | 'gameplay';
  snapshot: RoomClientSnapshot | null;
  myId: string | null;
  joystickRef?: React.MutableRefObject<{ dx: number; dy: number }>;
  inputLocked?: boolean;
  effectsRef?: React.MutableRefObject<CanvasVisualEffect[]>;
  remotePosRef?: React.MutableRefObject<Map<string, { x: number; y: number; vx: number; vy: number; facing: number }>>;
  onEmitMove?: (payload: { x: number; y: number; vx: number; vy: number; facing: number }) => void;
  onNearbyChange?: (ctx: NearbyContext) => void;
  onPrimaryInteract?: () => void;
}

const DEMO_WALKERS: {
  cosmetics: PlayerCosmetics;
  waypoints: { x: number; y: number }[];
  speed: number;
}[] = [
  {
    cosmetics: { color: 'azul-marinho', accessories: ['cajado', 'barba'] },
    waypoints: [
      { x: 1200, y: 1080 },
      { x: 1620, y: 1080 },
      { x: 1620, y: 880 },
      { x: 1200, y: 880 },
    ],
    speed: 90,
  },
  {
    cosmetics: { color: 'vinho', accessories: ['veu', 'pergaminho'] },
    waypoints: [
      { x: 2050, y: 360 },
      { x: 2480, y: 360 },
      { x: 2050, y: 520 },
    ],
    speed: 82,
  },
  {
    cosmetics: { color: 'mostarda', accessories: ['turbante', 'manto'] },
    waypoints: [
      { x: 320, y: 1620 },
      { x: 740, y: 1580 },
      { x: 540, y: 1790 },
    ],
    speed: 86,
  },
  {
    cosmetics: { color: 'verde-oliva', accessories: ['coroa'] },
    waypoints: [
      { x: 1180, y: 320 },
      { x: 1600, y: 320 },
      { x: 1400, y: 470 },
    ],
    speed: 78,
  },
];

export function GameCanvas({
  mode,
  snapshot,
  myId,
  joystickRef,
  inputLocked = false,
  effectsRef,
  remotePosRef,
  onEmitMove,
  onNearbyChange,
  onPrimaryInteract,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const snapshotRef = useRef(snapshot);
  const myIdRef = useRef(myId);
  const inputLockedRef = useRef(inputLocked);
  const onEmitMoveRef = useRef(onEmitMove);
  const onNearbyChangeRef = useRef(onNearbyChange);
  const onPrimaryInteractRef = useRef(onPrimaryInteract);

  snapshotRef.current = snapshot;
  myIdRef.current = myId;
  inputLockedRef.current = inputLocked;
  onEmitMoveRef.current = onEmitMove;
  onNearbyChangeRef.current = onNearbyChange;
  onPrimaryInteractRef.current = onPrimaryInteract;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = createAmbientParticles();
    const staticMapCache = createStaticMapCache();
    const keys = new Set<string>();
    const walkPhases = new Map<string, number>();

    let width = canvas.clientWidth || window.innerWidth;
    let height = canvas.clientHeight || window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width || window.innerWidth);
      height = Math.max(1, rect.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Local predicted player state & smooth camera
    let localX = 1400;
    let localY = 1090;
    let localFacing = 1;
    let initializedLocal = false;
    let camX = 1400;
    let camY = 1000;
    let lastEmitAt = 0;
    let footstepAccum = 0;
    let lastNearbyHash = '';
    let lastPhase: string | null = null;

    // Spectator drag panning
    let dragActive = false;
    let lastPointerX = 0;
    let lastPointerY = 0;

    // Demo walkers state for title backdrop
    const demoState = DEMO_WALKERS.map((w) => ({
      x: w.waypoints[0].x,
      y: w.waypoints[0].y,
      wp: 1,
      facing: 1,
      phase: 0,
    }));

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const code = e.code;
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        keys.add(code);
      }
      if (code === 'Space' && mode === 'gameplay' && !inputLockedRef.current && !e.repeat) {
        e.preventDefault();
        onPrimaryInteractRef.current?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const onBlur = () => {
      keys.clear();
      dragActive = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (mode !== 'gameplay') return;
      const snap = snapshotRef.current;
      const mePlayer = snap?.players.find((p) => p.id === myIdRef.current);
      if (mePlayer && !mePlayer.alive) {
        dragActive = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragActive) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      camX = Math.max(120, Math.min(WORLD_WIDTH - 120, camX - dx));
      camY = Math.max(120, Math.min(WORLD_HEIGHT - 120, camY - dy));
    };

    const onPointerUp = () => {
      dragActive = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onBlur);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let rafId = 0;
    let prevTime = performance.now();
    let lastDrawAt = 0;
    let avgRenderMs = 4;

    const frame = (nowMs: number) => {
      rafId = requestAnimationFrame(frame);
      const minInterval = mode === 'backdrop' ? 50 : avgRenderMs > 10 ? 34 : 0;
      if (minInterval > 0 && nowMs - lastDrawAt < minInterval) {
        return;
      }
      const renderStart = performance.now();
      lastDrawAt = nowMs;
      const dt = Math.min((nowMs - prevTime) / 1000, 0.05);
      prevTime = nowMs;
      const timeSec = nowMs / 1000;

      ctx.save();
      ctx.scale(dpr, dpr);

      if (mode === 'backdrop') {
        // Gentle scenic tour across Aldeia das Escrituras
        const targetCamX = 1400 + Math.cos(timeSec * 0.16) * 680;
        const targetCamY = 1000 + Math.sin(timeSec * 0.22) * 440;
        camX += (targetCamX - camX) * Math.min(1, dt * 2.5);
        camY += (targetCamY - camY) * Math.min(1, dt * 2.5);

        ctx.fillStyle = '#231D18';
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.translate(width / 2 - camX, height / 2 - camY);

        drawWorldMap(ctx, timeSec, {
          viewerRole: null,
          viewerTasks: [],
          viewerX: camX,
          viewerY: camY,
          isSpectator: true,
          particles,
          staticCache: staticMapCache,
          viewRect: { x: camX - width / 2, y: camY - height / 2, w: width, h: height },
        });

        // Update and draw ambient biblical walkers
        DEMO_WALKERS.forEach((walker, idx) => {
          const st = demoState[idx];
          const target = walker.waypoints[st.wp];
          const dx = target.x - st.x;
          const dy = target.y - st.y;
          const d = Math.hypot(dx, dy);
          if (d < 10) {
            st.wp = (st.wp + 1) % walker.waypoints.length;
          } else {
            const step = walker.speed * dt;
            st.x += (dx / d) * step;
            st.y += (dy / d) * step;
            st.facing = dx < -0.5 ? -1 : 1;
            st.phase += step * 0.14;
          }
          drawBiblicalCharacter(ctx, st.x, st.y, walker.cosmetics, {
            facing: st.facing,
            walkPhase: st.phase,
            isMoving: true,
          });
        });

        ctx.restore();
        ctx.restore();
        return;
      }

      // ===================== GAMEPLAY MODE =====================
      const snap = snapshotRef.current;
      const pid = myIdRef.current;
      if (!snap || !pid) {
        ctx.fillStyle = '#1C1917';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
        return;
      }

      const mePublic = snap.players.find((p) => p.id === pid);
      const isSpectator = Boolean(mePublic && !mePublic.alive);
      const myRole = snap.me?.role || null;
      const myTasks = snap.me?.tasks || [];

      // Sync local position when entering playing phase or teleporting after meeting/kill
      if (mePublic) {
        if (!initializedLocal || lastPhase !== snap.phase) {
          localX = mePublic.x;
          localY = mePublic.y;
          camX = localX;
          camY = localY;
          initializedLocal = true;
        } else {
          // If server jumped our position significantly (e.g. kill teleport or meeting reset), snap smoothly
          const drift = Math.hypot(mePublic.x - localX, mePublic.y - localY);
          if (drift > 140) {
            localX = mePublic.x;
            localY = mePublic.y;
          }
        }
        lastPhase = snap.phase;
      }

      const nowEpoch = Date.now();
      const canPassWalls = snap.activeSabotages.some(
        (s) => s.type === 'passagem_livre' && s.actorId === pid && s.expiresAt > nowEpoch
      );
      const isDarknessSabotage =
        myRole === 'ovelha' &&
        !isSpectator &&
        snap.activeSabotages.some((s) => s.type === 'trevas_egito' && s.expiresAt > nowEpoch);

      // Compute movement intent from keyboard + virtual joystick
      let moveX = 0;
      let moveY = 0;
      if (!inputLockedRef.current && snap.phase === 'playing') {
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;

        if (joystickRef?.current && (Math.abs(joystickRef.current.dx) > 0.08 || Math.abs(joystickRef.current.dy) > 0.08)) {
          moveX = joystickRef.current.dx;
          moveY = joystickRef.current.dy;
        }
      }

      const mag = Math.hypot(moveX, moveY);
      if (mag > 1) {
        moveX /= mag;
        moveY /= mag;
      }

      if (isSpectator) {
        // Free top-down camera panning for spectators (no character on map!)
        if (mag > 0.05) {
          camX = Math.max(120, Math.min(WORLD_WIDTH - 120, camX + moveX * 420 * dt));
          camY = Math.max(120, Math.min(WORLD_HEIGHT - 120, camY + moveY * 420 * dt));
        }
      } else if (mePublic && snap.phase === 'playing') {
        const vx = moveX * PLAYER_SPEED;
        const vy = moveY * PLAYER_SPEED;
        const moving = Math.abs(vx) > 2 || Math.abs(vy) > 2;

        if (moving) {
          const next = movePlayerWithCollisions(localX, localY, vx * dt, vy * dt, canPassWalls);
          const distMoved = Math.hypot(next.x - localX, next.y - localY);
          localX = next.x;
          localY = next.y;
          if (Math.abs(vx) > 4) localFacing = vx < 0 ? -1 : 1;

          const prevPhase = walkPhases.get(pid) || 0;
          walkPhases.set(pid, prevPhase + distMoved * 0.14);

          footstepAccum += distMoved;
          if (footstepAccum >= 58) {
            footstepAccum = 0;
            soundEngine.playFootstep();
          }
        }

        // Throttled network position sync (~20Hz while moving or on stop)
        if (nowMs - lastEmitAt > 48 && (moving || mePublic.vx !== 0 || mePublic.vy !== 0)) {
          lastEmitAt = nowMs;
          onEmitMoveRef.current?.({
            x: Math.round(localX * 10) / 10,
            y: Math.round(localY * 10) / 10,
            vx: Math.round(vx),
            vy: Math.round(vy),
            facing: localFacing,
          });
        }

        // Smooth camera follow
        const camLerp = 1 - Math.exp(-8.5 * dt);
        camX += (localX - camX) * camLerp;
        camY += (localY - camY) * camLerp;
      }

      // Clamp camera softly near world edges if viewport is smaller than world
      const halfW = width / 2;
      const halfH = height / 2;
      const clampedCamX =
        WORLD_WIDTH > width ? Math.max(halfW, Math.min(WORLD_WIDTH - halfW, camX)) : WORLD_WIDTH / 2;
      const clampedCamY =
        WORLD_HEIGHT > height ? Math.max(halfH, Math.min(WORLD_HEIGHT - halfH, camY)) : WORLD_HEIGHT / 2;

      // Render world
      ctx.fillStyle = '#181412';
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(Math.round(halfW - clampedCamX), Math.round(halfH - clampedCamY));

      drawWorldMap(ctx, timeSec, {
        viewerRole: myRole,
        viewerTasks: myTasks,
        viewerX: localX,
        viewerY: localY,
        isSpectator,
        particles,
        staticCache: staticMapCache,
        viewRect: {
          x: clampedCamX - halfW,
          y: clampedCamY - halfH,
          w: width,
          h: height,
        },
      });

      // Draw fallen bodies
      for (const body of snap.bodies) {
        if (!body.reported) {
          drawFallenBody(ctx, body, timeSec);
        }
      }

      // Collect living players (spectators/dead players are completely removed from map — NO GHOSTS!)
      const renderPlayers = snap.players
        .filter((p) => p.alive)
        .map((p) => {
          if (p.id === pid) {
            return {
              player: p,
              x: localX,
              y: localY,
              facing: localFacing,
              isMoving: Math.hypot(moveX, moveY) > 0.08 && !inputLockedRef.current && snap.phase === 'playing',
            };
          }
          const remote = remotePosRef?.current.get(p.id);
          const rx = remote ? remote.x : p.x;
          const ry = remote ? remote.y : p.y;
          const rvx = remote ? remote.vx : p.vx;
          const rvy = remote ? remote.vy : p.vy;
          const rFacing = remote ? remote.facing : p.facing;
          const moving = Math.hypot(rvx, rvy) > 6;
          if (moving) {
            const cur = walkPhases.get(p.id) || 0;
            walkPhases.set(p.id, cur + dt * 13);
          }
          return {
            player: p,
            x: rx,
            y: ry,
            facing: rFacing,
            isMoving: moving,
          };
        })
        .sort((a, b) => a.y - b.y);

      for (const item of renderPlayers) {
        const { player, x, y, facing, isMoving } = item;
        const shownCosmetics = player.displayCosmetics || player.cosmetics;
        const shownName = player.displayName || player.name;
        const nameColor = player.isFellowWolf ? '#F87171' : '#FAF5EB';
        const isPhasingSelf = player.id === pid && canPassWalls;

        drawBiblicalCharacter(ctx, x, y, shownCosmetics, {
          facing,
          walkPhase: walkPhases.get(player.id) || 0,
          isMoving,
          name: shownName,
          nameColor,
          alpha: isPhasingSelf ? 0.72 : 1,
        });
      }

      // Draw transient Canvas action effects (eliminate, sabotage, shofar)
      if (effectsRef?.current) {
        const currentEpoch = Date.now();
        effectsRef.current = effectsRef.current.filter((ef) => currentEpoch - ef.createdAt < 1400);
        for (const ef of effectsRef.current) {
          drawVisualEffect(ctx, ef, currentEpoch);
        }
      }

      ctx.restore();

      // Circular Fog of War (for living players only; spectators have full village overview)
      if (!isSpectator && snap.phase === 'playing') {
        const playerScreenX = halfW + (localX - clampedCamX);
        const playerScreenY = halfH + (localY - clampedCamY);
        const baseVision = Math.min(width, height) * 0.46;
        const visionRadius = isDarknessSabotage
          ? Math.max(130, baseVision * 0.38)
          : Math.max(255, Math.min(390, baseVision));
        drawFogOfWar(
          ctx,
          width,
          height,
          playerScreenX,
          playerScreenY,
          visionRadius,
          isDarknessSabotage
        );
      }

      // Compute nearby interactive cues and only notify React when changed
      if (snap.phase === 'playing' && !isSpectator && mePublic) {
        let taskId: string | null = null;
        let taskTitle: string | null = null;
        if (myRole === 'ovelha') {
          let bestD = INTERACT_RADIUS;
          for (const assigned of myTasks) {
            if (assigned.completed) continue;
            const def = ALL_TASKS.find((t) => t.id === assigned.taskId);
            if (!def) continue;
            const d = Math.hypot(localX - def.x, localY - def.y);
            if (d <= bestD) {
              bestD = d;
              taskId = def.id;
              taskTitle = def.title;
            }
          }
        }

        const nearShofar =
          Math.hypot(localX - SHOFAR_STATION.x, localY - SHOFAR_STATION.y) <= INTERACT_RADIUS;
        const nearWatchtower =
          Math.hypot(localX - WATCHTOWER_STATION.x, localY - WATCHTOWER_STATION.y) <= INTERACT_RADIUS;

        let nearBodyId: string | null = null;
        for (const body of snap.bodies) {
          if (!body.reported && Math.hypot(localX - body.x, localY - body.y) <= REPORT_RADIUS) {
            nearBodyId = body.id;
            break;
          }
        }

        let nearKillTargetId: string | null = null;
        let nearKillTargetName: string | null = null;
        if (myRole === 'lobo') {
          let bestD = KILL_RADIUS;
          for (const item of renderPlayers) {
            if (item.player.id === pid || item.player.isFellowWolf) continue;
            const d = Math.hypot(localX - item.x, localY - item.y);
            if (d <= bestD) {
              bestD = d;
              nearKillTargetId = item.player.id;
              nearKillTargetName = item.player.name;
            }
          }
        }

        const hash = `${taskId}|${nearShofar}|${nearWatchtower}|${nearBodyId}|${nearKillTargetId}`;
        if (hash !== lastNearbyHash) {
          lastNearbyHash = hash;
          onNearbyChangeRef.current?.({
            taskId,
            taskTitle,
            nearShofar,
            nearWatchtower,
            nearBodyId,
            nearKillTargetId,
            nearKillTargetName,
          });
        }
      }

      ctx.restore();
      const renderElapsed = performance.now() - renderStart;
      avgRenderMs = avgRenderMs * 0.8 + renderElapsed * 0.2;
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [mode, joystickRef, effectsRef, remotePosRef]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="game-canvas"
      className="block w-full h-full select-none touch-none"
    />
  );
}
