import { ScrollText, Trash2, X } from 'lucide-react';
import type { PublicPlayerState } from '../shared/types';

interface NotesModalProps {
  notes: string;
  onChangeNotes: (val: string) => void;
  suspectMarks: Record<string, 'inocente' | 'suspeito' | ''>;
  onToggleSuspect: (playerId: string) => void;
  players: PublicPlayerState[];
  onClose: () => void;
}

export function NotesModal({
  notes,
  onChangeNotes,
  suspectMarks,
  onToggleSuspect,
  players,
  onClose,
}: NotesModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notes-title"
        className="cartoon-panel w-full max-w-lg rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-5 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-[#1A1614]/15">
          <div className="flex items-center gap-2">
            <ScrollText className="w-5 h-5 text-[#7C4A26]" />
            <div>
              <h2 id="notes-title" className="font-display text-xl font-bold">
                Pergaminho de Anotações
              </h2>
              <p className="text-[11px] text-[#5C4E41]">
                Privado — visível apenas para você nesta partida
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar pergaminho"
            className="cartoon-btn w-9 h-9 rounded-xl bg-[#EFE2C6] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick suspect tracker per player */}
        <div>
          <span className="block text-xs font-bold text-[#4F4338] mb-2">
            Marcação Rápida de Jogadores (clique para alternar)
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {players.map((p) => {
              const mark = suspectMarks[p.id] || '';
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onToggleSuspect(p.id)}
                  className={`cartoon-btn px-2.5 py-2 rounded-xl text-left text-xs font-bold truncate ${
                    mark === 'suspeito'
                      ? 'bg-[#FEE2E2] text-[#991B1B]'
                      : mark === 'inocente'
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-white text-[#1A1614]'
                  }`}
                >
                  <span className="block truncate">{p.name}</span>
                  <span className="block text-[10px] opacity-80">
                    {!p.alive
                      ? 'Eliminado'
                      : mark === 'suspeito'
                      ? 'Suspeito'
                      : mark === 'inocente'
                      ? 'Confiável'
                      : 'Sem marca'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Freeform parchment textarea */}
        <div>
          <label htmlFor="personal-notes" className="block text-xs font-bold text-[#4F4338] mb-1.5">
            Suas Deduções e Suspeitas
          </label>
          <textarea
            id="personal-notes"
            rows={6}
            value={notes}
            onChange={(e) => onChangeNotes(e.target.value)}
            placeholder="Anote quem esteve no Vale de Elá, quem pode ser Moisés, quem fingiu tarefa no Tabernáculo..."
            className="w-full p-3 rounded-xl bg-[#FFFDF7] border-2 border-[#1A1614] text-sm font-medium text-[#1A1614] placeholder:text-[#8E7F70] focus:outline-none focus:ring-2 focus:ring-[#D97706]"
          />
        </div>

        <div className="flex justify-between items-center">
          <button
            type="button"
            onClick={() => onChangeNotes('')}
            className="cartoon-btn px-3 py-2 rounded-xl bg-[#EFE2C6] text-[#5C4E41] font-bold text-xs flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Limpar Texto
          </button>
          <button
            type="button"
            onClick={onClose}
            className="cartoon-btn px-4 py-2 rounded-xl bg-[#263B59] text-white font-bold text-xs"
          >
            Guardar Pergaminho
          </button>
        </div>
      </div>
    </div>
  );
}
