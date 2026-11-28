import { LogOut, RotateCcw, Trophy } from 'lucide-react';
import type { GameOverSummary } from '../shared/types';
import { CharacterAvatar } from './CharacterAvatar';

interface GameOverModalProps {
  summary: GameOverSummary;
  isHost: boolean;
  onPlayAgain: () => void;
  onLeaveRoom: () => void;
}

export function GameOverModal({
  summary,
  isHost,
  onPlayAgain,
  onLeaveRoom,
}: GameOverModalProps) {
  const sheepWon = summary.winner === 'ovelhas';
  const pct =
    summary.tasksTotal > 0
      ? Math.round((summary.tasksCompleted / summary.tasksTotal) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className="cartoon-panel w-full max-w-3xl max-h-[92vh] rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-5 sm:p-7 flex flex-col overflow-hidden"
      >
        {/* Banner */}
        <div
          className={`rounded-xl border-3 border-[#1A1614] p-4 sm:p-5 text-center text-[#FAF1DE] ${
            sheepWon ? 'bg-[#15803D]' : 'bg-[#7C2334]'
          }`}
        >
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#F5C13B] text-[#1A1614] border-2 border-[#1A1614] mb-2">
            <Trophy className="w-6 h-6" />
          </div>
          <h2 id="gameover-title" className="font-display text-2xl sm:text-4xl font-black">
            {sheepWon ? 'Vitória das Ovelhas!' : 'Vitória dos Lobos!'}
          </h2>
          <p className="mt-1 text-sm font-semibold opacity-95">{summary.reason}</p>
          <p className="mt-1.5 text-xs font-mono-tabular opacity-90">
            Tarefas concluídas: {summary.tasksCompleted}/{summary.tasksTotal} ({pct}%)
          </p>
        </div>

        {/* Full Reveal Grid */}
        <div className="mt-4 flex-1 min-h-0 overflow-y-auto pr-1">
          <h3 className="text-xs font-extrabold text-[#5C4E41] uppercase tracking-wider mb-2.5">
            Revelação dos Papéis e Personagens Bíblicos
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {summary.players.map((p) => {
              const isWolf = p.role === 'lobo';
              return (
                <div
                  key={p.id}
                  className={`rounded-xl border-2 border-[#1A1614] p-3 flex items-center gap-3 ${
                    isWolf ? 'bg-[#FEE2E2]' : 'bg-white'
                  }`}
                >
                  <CharacterAvatar
                    cosmetics={p.cosmetics}
                    size={48}
                    dead={!p.alive}
                    className="shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm text-[#1A1614] truncate">
                      {p.name}
                    </div>
                    <div
                      className={`text-xs font-bold ${
                        isWolf ? 'text-[#991B1B]' : 'text-[#15803D]'
                      }`}
                    >
                      {isWolf
                        ? 'Lobo (Impostor)'
                        : `Ovelha — ${p.characterName || 'Peregrino'}`}
                    </div>
                    <div className="text-[11px] font-semibold text-[#5C4E41]">
                      {p.alive ? 'Sobreviveu' : 'Eliminado'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 pt-4 border-t-2 border-[#1A1614]/15 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onLeaveRoom}
            className="cartoon-btn px-4 py-2.5 rounded-xl bg-[#EFE2C6] text-[#1A1614] font-bold text-sm flex items-center gap-2 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Voltar às Salas
          </button>

          {isHost ? (
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="cartoon-btn px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-sm flex items-center gap-2 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Jogar Novamente
            </button>
          ) : (
            <span className="text-xs font-bold text-[#5C4E41]">
              Aguardando o anfitrião clicar em Jogar Novamente...
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
