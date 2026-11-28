import { useState } from 'react';
import { Flame, Ghost, Moon, RotateCcw, Search, UserCheck, X } from 'lucide-react';
import { BIBLICAL_CHARACTERS } from '../shared/biblicalData';
import type {
  BiblicalCharacterId,
  PublicPlayerState,
  SabotageType,
} from '../shared/types';
import { CharacterAvatar } from './CharacterAvatar';

interface DeduceModalProps {
  players: PublicPlayerState[];
  myId: string;
  cooldownSecs: number;
  onSubmit: (targetId: string, characterId: BiblicalCharacterId) => void;
  onClose: () => void;
}

export function WolfDeduceModal({
  players,
  myId,
  cooldownSecs,
  onSubmit,
  onClose,
}: DeduceModalProps) {
  const livingTargets = players.filter((p) => p.alive && p.id !== myId && !p.isFellowWolf);
  const [selectedTarget, setSelectedTarget] = useState<string>(livingTargets[0]?.id || '');
  const [selectedChar, setSelectedChar] = useState<BiblicalCharacterId>('davi');

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="deduce-title"
        className="cartoon-panel w-full max-w-2xl rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-5 max-h-[92vh] overflow-y-auto space-y-4"
      >
        <div className="flex items-start justify-between gap-2 pb-2 border-b-2 border-[#1A1614]/15">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-[#7C2334] text-[#F5C13B] border-2 border-[#1A1614] flex items-center justify-center">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <h2 id="deduce-title" className="font-display text-xl font-bold">
                Dedução Bíblica
              </h2>
              <p className="text-xs text-[#5C4E41]">
                Acerte o personagem de uma ovelha para ganhar +1 carga de Sabotagem. Errar trava por 45s.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Dedução Bíblica"
            className="cartoon-btn w-9 h-9 rounded-xl bg-[#EFE2C6] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cooldownSecs > 0 && (
          <div className="px-4 py-2.5 rounded-xl bg-[#FEE2E2] border-2 border-[#991B1B] text-[#7F1D1D] text-sm font-bold flex items-center justify-between">
            <span>Habilidade em recarga após palpite incorreto.</span>
            <span className="font-mono-tabular">{cooldownSecs}s</span>
          </div>
        )}

        <div>
          <span className="block text-xs font-bold text-[#4F4338] mb-2">
            1. Escolha um Jogador Vivo
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {livingTargets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedTarget(p.id)}
                className={`cartoon-btn px-2.5 py-2 rounded-xl flex items-center gap-2 text-xs font-bold ${
                  selectedTarget === p.id
                    ? 'bg-[#7C2334] text-white'
                    : 'bg-white text-[#1A1614]'
                }`}
              >
                <CharacterAvatar cosmetics={p.cosmetics} size={32} className="shrink-0" />
                <span className="truncate">{p.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-xs font-bold text-[#4F4338] mb-2">
            2. Qual Personagem Bíblico ele é?
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {BIBLICAL_CHARACTERS.map((char) => (
              <button
                key={char.id}
                type="button"
                onClick={() => setSelectedChar(char.id)}
                className={`cartoon-btn px-2 py-2 rounded-xl text-xs font-bold text-center ${
                  selectedChar === char.id
                    ? 'bg-[#263B59] text-[#F5C13B]'
                    : 'bg-white text-[#1A1614]'
                }`}
              >
                {char.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="cartoon-btn px-4 py-2 rounded-xl bg-[#EFE2C6] font-bold text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={cooldownSecs > 0 || !selectedTarget}
            onClick={() => onSubmit(selectedTarget, selectedChar)}
            className="cartoon-btn px-5 py-2 rounded-xl bg-[#7C2334] hover:bg-[#5A1724] text-white font-extrabold text-sm"
          >
            Arriscar Dedução
          </button>
        </div>
      </div>
    </div>
  );
}

interface SabotageModalProps {
  charges: number;
  players: PublicPlayerState[];
  myId: string;
  tasksCompleted: number;
  onActivate: (type: SabotageType, disguiseTargetId?: string) => void;
  onClose: () => void;
}

export function WolfSabotageModal({
  charges,
  players,
  myId,
  tasksCompleted,
  onActivate,
  onClose,
}: SabotageModalProps) {
  const livingOthers = players.filter((p) => p.alive && p.id !== myId);
  const [disguiseTarget, setDisguiseTarget] = useState<string>(livingOthers[0]?.id || '');

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sabotage-title"
        className="cartoon-panel w-full max-w-xl rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-5 max-h-[92vh] overflow-y-auto space-y-4"
      >
        <div className="flex items-start justify-between gap-2 pb-2 border-b-2 border-[#1A1614]/15">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-[#5F3478] text-[#F5C13B] border-2 border-[#1A1614] flex items-center justify-center">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h2 id="sabotage-title" className="font-display text-xl font-bold">
                Sabotagens do Lobo
              </h2>
              <p className="text-xs text-[#5C4E41]">
                Cargas disponíveis:{' '}
                <strong className="font-mono-tabular text-[#5F3478]">{charges}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Sabotagens"
            className="cartoon-btn w-9 h-9 rounded-xl bg-[#EFE2C6] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* 1. Trevas do Egito */}
          <button
            type="button"
            disabled={charges <= 0}
            onClick={() => onActivate('trevas_egito')}
            className="cartoon-btn text-left p-4 rounded-xl bg-white hover:bg-[#F3E8FF] space-y-1.5"
          >
            <div className="flex items-center gap-2 font-extrabold text-sm text-[#1A1614]">
              <Moon className="w-4 h-4 text-[#5F3478]" />
              Trevas do Egito (20s)
            </div>
            <p className="text-xs text-[#5C4E41]">
              Reduz drasticamente o campo de visão (Fog of War) de todas as ovelhas por 20 segundos.
            </p>
          </button>

          {/* 2. Passagem Livre */}
          <button
            type="button"
            disabled={charges <= 0}
            onClick={() => onActivate('passagem_livre')}
            className="cartoon-btn text-left p-4 rounded-xl bg-white hover:bg-[#F3E8FF] space-y-1.5"
          >
            <div className="flex items-center gap-2 font-extrabold text-sm text-[#1A1614]">
              <Ghost className="w-4 h-4 text-[#5F3478]" />
              Passagem Livre (10s)
            </div>
            <p className="text-xs text-[#5C4E41]">
              Permite atravessar paredes internas da aldeia livremente por 10 segundos.
            </p>
          </button>

          {/* 3. Desfazer Tarefa */}
          <button
            type="button"
            disabled={charges <= 0 || tasksCompleted <= 0}
            onClick={() => onActivate('desfazer_tarefa')}
            className="cartoon-btn text-left p-4 rounded-xl bg-white hover:bg-[#F3E8FF] space-y-1.5"
          >
            <div className="flex items-center gap-2 font-extrabold text-sm text-[#1A1614]">
              <RotateCcw className="w-4 h-4 text-[#5F3478]" />
              Desfazer Tarefa
            </div>
            <p className="text-xs text-[#5C4E41]">
              Reverte 1 tarefa concluída da barra global ({tasksCompleted} concluída(s) agora).
            </p>
          </button>

          {/* 4. Disfarce */}
          <div className="cartoon-panel-sm p-4 rounded-xl bg-white space-y-2">
            <div className="flex items-center gap-2 font-extrabold text-sm text-[#1A1614]">
              <UserCheck className="w-4 h-4 text-[#5F3478]" />
              Disfarce (15s)
            </div>
            <p className="text-xs text-[#5C4E41]">
              Copia a túnica e aparência de outro jogador vivo por 15 segundos.
            </p>
            <select
              aria-label="Escolher jogador para disfarce"
              value={disguiseTarget}
              onChange={(e) => setDisguiseTarget(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF1DE] border-2 border-[#1A1614] text-xs font-bold"
            >
              {livingOthers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={charges <= 0 || !disguiseTarget}
              onClick={() => onActivate('disfarce', disguiseTarget)}
              className="cartoon-btn w-full py-2 rounded-xl bg-[#5F3478] text-white font-bold text-xs"
            >
              Ativar Disfarce
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
