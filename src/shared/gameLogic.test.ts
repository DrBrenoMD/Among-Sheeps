import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignRolesAndTasks,
  canWolfEliminate,
  checkWinCondition,
  generateRoomCode,
  getMaxAllowedWolves,
  getShofarRequiredSupport,
  redistributePendingTasks,
  revertOneCompletedTask,
  tallyVotes,
} from './gameLogic';
import { ALL_TASKS, BIBLICAL_CHARACTERS } from './biblicalData';
import { getAreaAtPoint, MAP_AREAS, movePlayerWithCollisions, SPAWN_CENTER } from './mapData';

test('biblical dataset contains exactly 15 unique characters and 3 tasks each (45 total)', () => {
  assert.equal(BIBLICAL_CHARACTERS.length, 15);
  assert.equal(ALL_TASKS.length, 45);
  const charIds = new Set(BIBLICAL_CHARACTERS.map((c) => c.id));
  assert.equal(charIds.size, 15);

  for (const c of BIBLICAL_CHARACTERS) {
    const tasks = ALL_TASKS.filter((t) => t.characterId === c.id);
    assert.equal(tasks.length, 3, `Expected 3 tasks for ${c.name}`);
    for (const t of tasks) {
      assert.ok(t.iniciante.reference.length > 0);
      assert.ok(t.avancado.reference.length > 0);
    }
  }
});

test('room code generator produces unique 5-letter uppercase codes', () => {
  const existing = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const code = generateRoomCode(existing);
    assert.equal(code.length, 5);
    assert.match(code, /^[A-Z]{5}$/);
    assert.equal(existing.has(code), false);
    existing.add(code);
  }
});

test('role assignment supports 15 players without repeating biblical characters', () => {
  const playerIds = Array.from({ length: 15 }, (_, i) => `p${i + 1}`);
  const result = assignRolesAndTasks(playerIds, 3);

  const wolves = playerIds.filter((id) => result.roles[id] === 'lobo');
  const sheep = playerIds.filter((id) => result.roles[id] === 'ovelha');

  assert.equal(wolves.length, 3);
  assert.equal(sheep.length, 12);
  for (const wid of wolves) {
    assert.equal(result.characters[wid], null);
  }
  const assignedChars = new Set(sheep.map((sid) => result.characters[sid]));
  assert.equal(assignedChars.size, 12);
  assert.equal(result.tasks.length, 12 * 3);
});

test('max allowed wolves prevents instant frame-0 wolf win', () => {
  assert.equal(getMaxAllowedWolves(4), 1);
  assert.equal(getMaxAllowedWolves(6), 1);
  assert.equal(getMaxAllowedWolves(7), 2);
  assert.equal(getMaxAllowedWolves(9), 2);
  assert.equal(getMaxAllowedWolves(10), 3);
  assert.equal(getMaxAllowedWolves(15), 3);
});

test('shofar consensus requires Math.floor(alive / 2) + 1', () => {
  assert.equal(getShofarRequiredSupport(4), 3);
  assert.equal(getShofarRequiredSupport(5), 3);
  assert.equal(getShofarRequiredSupport(6), 4);
  assert.equal(getShofarRequiredSupport(7), 4);
  assert.equal(getShofarRequiredSupport(10), 6);
});

test('vote tally handles clear winner, tie, and skip correctly', () => {
  const clear = tallyVotes({ p1: 'p4', p2: 'p4', p3: 'skip' });
  assert.equal(clear.ejectedPlayerId, 'p4');
  assert.equal(clear.wasTie, false);
  assert.equal(clear.wasSkipped, false);

  const tie = tallyVotes({ p1: 'p3', p2: 'p4' });
  assert.equal(tie.ejectedPlayerId, null);
  assert.equal(tie.wasTie, true);

  const skipWin = tallyVotes({ p1: 'skip', p2: 'skip', p3: 'p4' });
  assert.equal(skipWin.ejectedPlayerId, null);
  assert.equal(skipWin.wasSkipped, true);
});

test('win condition checks sheep 100% tasks, all wolves expelled, and wolf >= half sheep', () => {
  // 1 wolf vs 3 sheep -> continues
  assert.equal(
    checkWinCondition({ aliveSheep: 3, aliveWolves: 1, tasksCompleted: 2, tasksTotal: 9 }),
    null
  );
  // 1 wolf vs 2 sheep -> wolves win! (exact prompt example)
  const wolfWin = checkWinCondition({
    aliveSheep: 2,
    aliveWolves: 1,
    tasksCompleted: 4,
    tasksTotal: 9,
  });
  assert.equal(wolfWin?.winner, 'lobos');

  // 100% tasks -> sheep win!
  const taskWin = checkWinCondition({
    aliveSheep: 3,
    aliveWolves: 1,
    tasksCompleted: 9,
    tasksTotal: 9,
  });
  assert.equal(taskWin?.winner, 'ovelhas');

  // 0 wolves -> sheep win!
  const expelWin = checkWinCondition({
    aliveSheep: 3,
    aliveWolves: 0,
    tasksCompleted: 1,
    tasksTotal: 9,
  });
  assert.equal(expelWin?.winner, 'ovelhas');
});

test('task redistribution transfers dead sheep pending tasks with inherited flag', () => {
  const { tasks } = assignRolesAndTasks(['p1', 'p2', 'p3', 'p4'], 1, () => 0.2);
  const sheepOwners = Array.from(new Set(tasks.map((t) => t.assignedToId)));
  const eliminatedSheep = sheepOwners[0];
  const livingSheep = sheepOwners.slice(1);

  // Mark 1 task of eliminated sheep completed, 2 pending
  const deadSheepTasks = tasks.filter((t) => t.assignedToId === eliminatedSheep);
  deadSheepTasks[0].completed = true;

  const { updatedTasks, redistributedCount } = redistributePendingTasks(tasks, livingSheep);
  assert.equal(updatedTasks.length, tasks.length); // Never removed from total!
  assert.equal(redistributedCount, 2);

  const inherited = updatedTasks.filter((t) => t.inherited);
  assert.equal(inherited.length, 2);
  for (const t of inherited) {
    assert.ok(livingSheep.includes(t.assignedToId));
    assert.equal(t.completed, false);
  }
});

test('sabotage revertOneCompletedTask rolls back exactly 1 completed task', () => {
  const { tasks } = assignRolesAndTasks(['p1', 'p2', 'p3', 'p4'], 1, () => 0.1);
  tasks[0].completed = true;
  tasks[1].completed = true;
  const livingSheep = Array.from(new Set(tasks.map((t) => t.assignedToId)));

  const res = revertOneCompletedTask(tasks, livingSheep);
  assert.ok(res.revertedTaskId);
  assert.equal(res.updatedTasks.filter((t) => t.completed).length, 1);
});

test('wolf elimination enforces 20s cooldown and strict 1 kill per round', () => {
  const cooling = canWolfEliminate({
    role: 'lobo',
    alive: true,
    killsThisRound: 0,
    killCooldownUntil: 50_000,
    now: 40_000,
  });
  assert.equal(cooling.allowed, false);

  const ready = canWolfEliminate({
    role: 'lobo',
    alive: true,
    killsThisRound: 0,
    killCooldownUntil: 50_000,
    now: 50_000,
  });
  assert.equal(ready.allowed, true);

  const alreadyKilled = canWolfEliminate({
    role: 'lobo',
    alive: true,
    killsThisRound: 1,
    killCooldownUntil: 50_000,
    now: 90_000,
  });
  assert.equal(alreadyKilled.allowed, false);
});

test('map geometry has 7 areas, spawn is in Praça do Poço, and walls block unless Passagem Livre', () => {
  assert.equal(MAP_AREAS.length, 7);
  const spawnArea = getAreaAtPoint(SPAWN_CENTER.x, SPAWN_CENTER.y);
  assert.equal(spawnArea.id, 'praca_poco');

  // Attempt to move directly into central well at (1360..1440, 970..1042)
  const blocked = movePlayerWithCollisions(1345, 1005, 40, 0, false);
  assert.ok(blocked.x <= 1360 - 20, `Expected wall collision to hold player outside well, got ${blocked.x}`);

  // With Passagem Livre, wolf can pass internal walls
  const phased = movePlayerWithCollisions(1345, 1005, 40, 0, true);
  assert.equal(phased.x, 1385);
});
