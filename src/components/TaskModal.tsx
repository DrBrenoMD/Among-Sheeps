import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, CheckCircle2, X, XCircle } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { TASK_BY_ID } from '../shared/biblicalData';
import type {
  Difficulty,
  MatchingPuzzleData,
  MultiselectPuzzleData,
  OrderingPuzzleData,
  RhythmPuzzleData,
} from '../shared/types';

interface TaskModalProps {
  taskId: string;
  difficulty: Difficulty;
  inherited: boolean;
  lockoutUntil: number;
  onComplete: (taskId: string) => void;
  onFail: () => void;
  onClose: () => void;
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // Ensure ordering puzzle does not accidentally start already solved
  if (arr.length > 1 && arr.every((val, idx) => val === items[idx])) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

export function TaskModal({
  taskId,
  difficulty,
  inherited,
  lockoutUntil,
  onComplete,
  onFail,
  onClose,
}: TaskModalProps) {
  const taskDef = TASK_BY_ID[taskId];
  const puzzle = taskDef ? taskDef[difficulty] : null;

  const [now, setNow] = useState(Date.now());
  const [feedback, setFeedback] = useState<{
    status: 'success' | 'error';
    reference: string;
    explanation: string;
  } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);

  if (!taskDef || !puzzle) return null;

  const lockSecs = Math.max(0, Math.ceil((lockoutUntil - now) / 1000));
  const isLocked = lockSecs > 0;

  const triggerSuccess = () => {
    soundEngine.playHarpSuccess();
    setFeedback({
      status: 'success',
      reference: puzzle.reference,
      explanation: puzzle.explanation,
    });
    window.setTimeout(() => {
      onComplete(taskId);
    }, 1400);
  };

  const triggerError = () => {
    soundEngine.playError();
    onFail();
    setFeedback({
      status: 'error',
      reference: puzzle.reference,
      explanation: puzzle.explanation,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="cartoon-panel w-full max-w-xl rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-5 sm:p-6 max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b-2 border-[#1A1614]/15">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#7C4A26]">
              <span>{difficulty === 'avancado' ? 'Nível Avançado' : 'Nível Iniciante'}</span>
              {inherited && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#7E22CE]">Tarefa Herdada</span>
                </>
              )}
            </div>
            <h2 id="task-modal-title" className="font-display text-xl sm:text-2xl font-bold mt-0.5">
              {taskDef.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar tarefa"
            className="cartoon-btn w-9 h-9 rounded-xl bg-[#EFE2C6] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Lockout banner */}
        {isLocked && feedback?.status !== 'success' && (
          <div className="mt-4 px-4 py-3 rounded-xl bg-[#FEE2E2] border-2 border-[#991B1B] text-[#7F1D1D] font-bold text-sm flex items-center justify-between">
            <span>Trava de penalidade ativa após erro.</span>
            <span className="font-mono-tabular text-base">{lockSecs}s</span>
          </div>
        )}

        {/* Puzzle body */}
        <div className="mt-4">
          {puzzle.type === 'ordering' && (
            <OrderingGame
              puzzle={puzzle}
              seed={taskId}
              disabled={isLocked || feedback?.status === 'success'}
              onSuccess={triggerSuccess}
              onError={triggerError}
            />
          )}
          {puzzle.type === 'multiselect' && (
            <MultiselectGame
              puzzle={puzzle}
              disabled={isLocked || feedback?.status === 'success'}
              onSuccess={triggerSuccess}
              onError={triggerError}
            />
          )}
          {puzzle.type === 'rhythm' && (
            <RhythmGame
              puzzle={puzzle}
              disabled={isLocked || feedback?.status === 'success'}
              onSuccess={triggerSuccess}
              onError={triggerError}
            />
          )}
          {puzzle.type === 'matching' && (
            <MatchingGame
              puzzle={puzzle}
              seed={taskId}
              disabled={isLocked || feedback?.status === 'success'}
              onSuccess={triggerSuccess}
              onError={triggerError}
            />
          )}
        </div>

        {/* Educational Biblical Reference Feedback */}
        {feedback && (
          <div
            className={`mt-4 rounded-xl border-2 p-3.5 text-sm ${
              feedback.status === 'success'
                ? 'bg-[#DCFCE7] border-[#15803D] text-[#14532D]'
                : 'bg-[#FEF3C7] border-[#B45309] text-[#78350F]'
            }`}
          >
            <div className="flex items-center gap-2 font-extrabold">
              {feedback.status === 'success' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 shrink-0" />
              )}
              <span>
                {feedback.status === 'success'
                  ? 'Tarefa concluída! A barra da aldeia avançou.'
                  : 'Resposta incorreta. Aguarde 5 segundos para tentar novamente.'}
              </span>
            </div>
            <p className="mt-1.5 text-xs font-medium leading-relaxed">{feedback.explanation}</p>
            <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold opacity-85">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Referência bíblica: {feedback.reference}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ==================== 1. ORDENAÇÃO ==================== */
function OrderingGame({
  puzzle,
  seed,
  disabled,
  onSuccess,
  onError,
}: {
  puzzle: OrderingPuzzleData;
  seed: string;
  disabled: boolean;
  onSuccess: () => void;
  onError: () => void;
}) {
  const [items, setItems] = useState<string[]>(() =>
    deterministicShuffle(puzzle.correctOrder, seed)
  );

  const move = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    soundEngine.playClick();
    const copy = [...items];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setItems(copy);
  };

  const handleConfirm = () => {
    const isCorrect = items.every((val, i) => val === puzzle.correctOrder[i]);
    if (isCorrect) onSuccess();
    else onError();
  };

  return (
    <div className="space-y-3">
      <p className="font-bold text-sm text-[#2C241E]">{puzzle.prompt}</p>
      <div className="space-y-2">
        {items.map((text, idx) => (
          <div
            key={text}
            className="flex items-center gap-2 rounded-xl bg-white border-2 border-[#1A1614] px-3 py-2.5"
          >
            <span className="font-mono-tabular w-6 h-6 rounded-lg bg-[#263B59] text-[#F5C13B] text-xs font-extrabold flex items-center justify-center shrink-0">
              {idx + 1}
            </span>
            <span className="flex-1 text-sm font-semibold text-[#1A1614]">{text}</span>
            <div className="flex gap-1 shrink-0">
              <button
                type="button"
                disabled={disabled || idx === 0}
                onClick={() => move(idx, -1)}
                aria-label={`Mover item ${idx + 1} para cima`}
                className="cartoon-btn w-8 h-8 rounded-lg bg-[#EFE2C6] flex items-center justify-center"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={disabled || idx === items.length - 1}
                onClick={() => move(idx, 1)}
                aria-label={`Mover item ${idx + 1} para baixo`}
                className="cartoon-btn w-8 h-8 rounded-lg bg-[#EFE2C6] flex items-center justify-center"
              >
                <ArrowDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={handleConfirm}
        className="cartoon-btn w-full py-2.5 px-4 rounded-xl bg-[#15803D] text-white font-extrabold text-sm"
      >
        Confirmar Ordem
      </button>
    </div>
  );
}

/* ==================== 2. SELEÇÃO MÚLTIPLA ==================== */
function MultiselectGame({
  puzzle,
  disabled,
  onSuccess,
  onError,
}: {
  puzzle: MultiselectPuzzleData;
  disabled: boolean;
  onSuccess: () => void;
  onError: () => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = (id: string) => {
    soundEngine.playClick();
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const handleConfirm = () => {
    const correctIds = puzzle.options.filter((o) => o.isCorrect).map((o) => o.id);
    const allCorrectChosen = correctIds.every((id) => selected.has(id));
    const noWrongChosen = Array.from(selected).every((id) => correctIds.includes(id));
    if (allCorrectChosen && noWrongChosen) onSuccess();
    else onError();
  };

  return (
    <div className="space-y-3">
      <p className="font-bold text-sm text-[#2C241E]">{puzzle.prompt}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {puzzle.options.map((opt) => {
          const isOn = selected.has(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              aria-pressed={isOn}
              onClick={() => toggle(opt.id)}
              className={`cartoon-btn text-left px-3.5 py-3 rounded-xl font-bold text-sm flex items-center gap-2.5 ${
                isOn ? 'bg-[#263B59] text-white' : 'bg-white text-[#1A1614]'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-md border-2 border-[#1A1614] flex items-center justify-center shrink-0 text-xs font-extrabold ${
                  isOn ? 'bg-[#F5C13B] text-[#1A1614]' : 'bg-[#FAF1DE]'
                }`}
              >
                {isOn ? '✓' : ''}
              </span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
      <button
        type="button"
        disabled={disabled || selected.size === 0}
        onClick={handleConfirm}
        className="cartoon-btn w-full py-2.5 px-4 rounded-xl bg-[#15803D] text-white font-extrabold text-sm"
      >
        Verificar Seleção
      </button>
    </div>
  );
}

/* ==================== 3. RITMO / PRECISÃO ==================== */
function RhythmGame({
  puzzle,
  disabled,
  onSuccess,
  onError,
}: {
  puzzle: RhythmPuzzleData;
  disabled: boolean;
  onSuccess: () => void;
  onError: () => void;
}) {
  const [hits, setHits] = useState(0);
  const [pos, setPos] = useState(0.5);
  const posRef = useRef(0.5);
  const [zoneCenter, setZoneCenter] = useState(0.5);

  useEffect(() => {
    if (disabled) return;
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      const elapsed = (t - start) / 1000;
      const val = (Math.sin(elapsed * Math.PI * 2 * puzzle.speed) + 1) / 2;
      posRef.current = val;
      setPos(val);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [puzzle.speed, disabled]);

  const zoneStart = Math.max(0.05, zoneCenter - puzzle.zoneWidth / 2);
  const zoneEnd = Math.min(0.95, zoneCenter + puzzle.zoneWidth / 2);

  const handleStrike = () => {
    if (disabled) return;
    const current = posRef.current;
    if (current >= zoneStart && current <= zoneEnd) {
      soundEngine.playClick();
      const nextHits = hits + 1;
      setHits(nextHits);
      setZoneCenter(0.25 + ((nextHits * 0.29) % 0.5));
      if (nextHits >= puzzle.targetHits) {
        onSuccess();
      }
    } else {
      setHits(0);
      onError();
    }
  };

  return (
    <div className="space-y-4">
      <p className="font-bold text-sm text-[#2C241E]">{puzzle.prompt}</p>

      <div className="rounded-xl bg-[#263B59] border-3 border-[#1A1614] p-4 space-y-3 text-[#FAF1DE]">
        <div className="flex items-center justify-between text-xs font-bold">
          <span>Acertos de Precisão</span>
          <span className="font-mono-tabular text-[#F5C13B] text-base">
            {hits} / {puzzle.targetHits}
          </span>
        </div>

        {/* Rhythm timing bar */}
        <div className="relative h-12 rounded-xl bg-[#162336] border-2 border-[#1A1614] overflow-hidden">
          {/* Green target zone */}
          <div
            className="absolute top-0 bottom-0 bg-[#22C55E]/80 border-x-2 border-[#1A1614]"
            style={{
              left: `${zoneStart * 100}%`,
              width: `${(zoneEnd - zoneStart) * 100}%`,
            }}
          />
          {/* Moving cursor */}
          <div
            className="absolute top-1 bottom-1 w-3 -ml-1.5 rounded-full bg-[#F5C13B] border-2 border-[#1A1614]"
            style={{ left: `${pos * 100}%` }}
          />
        </div>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={handleStrike}
        className="cartoon-btn w-full py-3.5 px-4 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-base"
      >
        {puzzle.actionLabel}
      </button>
    </div>
  );
}

/* ==================== 4. ASSOCIAÇÃO / QUIZ ==================== */
function MatchingGame({
  puzzle,
  seed,
  disabled,
  onSuccess,
  onError,
}: {
  puzzle: MatchingPuzzleData;
  seed: string;
  disabled: boolean;
  onSuccess: () => void;
  onError: () => void;
}) {
  const shuffledRight = useMemo(
    () => deterministicShuffle(puzzle.pairs.map((p) => ({ id: p.id, right: p.right })), seed),
    [puzzle.pairs, seed]
  );

  const [activeLeftId, setActiveLeftId] = useState<string | null>(puzzle.pairs[0]?.id || null);
  const [matches, setMatches] = useState<Record<string, string>>({});

  const handleRightClick = (rightId: string) => {
    if (!activeLeftId || disabled) return;
    soundEngine.playClick();
    const next = { ...matches, [activeLeftId]: rightId };
    setMatches(next);

    // Advance to next unmatched left item automatically
    const nextUnmatched = puzzle.pairs.find((p) => !next[p.id]);
    setActiveLeftId(nextUnmatched ? nextUnmatched.id : null);
  };

  const handleConfirm = () => {
    const allMatched = puzzle.pairs.every((p) => matches[p.id] === p.id);
    if (allMatched) onSuccess();
    else {
      setMatches({});
      setActiveLeftId(puzzle.pairs[0]?.id || null);
      onError();
    }
  };

  return (
    <div className="space-y-3">
      <p className="font-bold text-sm text-[#2C241E]">{puzzle.prompt}</p>
      <p className="text-xs text-[#5C4E41]">
        Clique em um item à esquerda e depois em sua correspondência à direita.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-2">
          {puzzle.pairs.map((p, idx) => {
            const isSelected = activeLeftId === p.id;
            const pairedRight = shuffledRight.find((r) => r.id === matches[p.id]);
            return (
              <button
                key={p.id}
                type="button"
                disabled={disabled}
                onClick={() => setActiveLeftId(p.id)}
                className={`cartoon-btn w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold ${
                  isSelected
                    ? 'bg-[#D97706] text-white'
                    : pairedRight
                    ? 'bg-[#DCFCE7] text-[#14532D]'
                    : 'bg-white text-[#1A1614]'
                }`}
              >
                <span className="font-mono-tabular mr-1.5">{idx + 1}.</span>
                {p.left}
                {pairedRight && (
                  <span className="block mt-1 text-[11px] font-semibold opacity-80">
                    → {pairedRight.right}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          {shuffledRight.map((r) => {
            const alreadyUsed = Object.values(matches).includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                disabled={disabled || !activeLeftId}
                onClick={() => handleRightClick(r.id)}
                className={`cartoon-btn w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold ${
                  alreadyUsed
                    ? 'bg-[#EFE2C6] text-[#5C4E41]'
                    : 'bg-white text-[#1A1614] hover:bg-[#FEF3C7]'
                }`}
              >
                {r.right}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        disabled={disabled || Object.keys(matches).length < puzzle.pairs.length}
        onClick={handleConfirm}
        className="cartoon-btn w-full py-2.5 px-4 rounded-xl bg-[#15803D] text-white font-extrabold text-sm"
      >
        Confirmar Associações
      </button>
    </div>
  );
}
