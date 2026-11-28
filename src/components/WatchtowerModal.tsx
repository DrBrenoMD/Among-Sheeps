import { Eye, RefreshCw, X } from 'lucide-react';
import { MAP_AREAS } from '../shared/mapData';
import type { AreaId } from '../shared/types';

interface WatchtowerModalProps {
  counts: Record<AreaId, number>;
  onRefresh: () => void;
  onClose: () => void;
}

export function WatchtowerModal({ counts, onRefresh, onClose }: WatchtowerModalProps) {
  const totalVisible = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="watchtower-title"
        className="cartoon-panel w-full max-w-lg rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b-2 border-[#1A1614]/15">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#263B59] text-[#F5C13B] border-2 border-[#1A1614] flex items-center justify-center shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <h2 id="watchtower-title" className="font-display text-xl sm:text-2xl font-bold">
                Torre do Atalaia
              </h2>
              <p className="text-xs text-[#5C4E41]">
                Contagem em tempo real por região ({totalVisible} vivos na aldeia)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Torre do Atalaia"
            className="cartoon-btn w-9 h-9 rounded-xl bg-[#EFE2C6] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {MAP_AREAS.map((area) => {
            const count = counts[area.id] || 0;
            return (
              <div
                key={area.id}
                className="rounded-xl bg-white border-2 border-[#1A1614] px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="block font-bold text-sm text-[#1A1614] truncate">
                    {area.name}
                  </span>
                  <span className="block text-[11px] text-[#5C4E41]">
                    {count === 0
                      ? 'Vazio'
                      : count === 1
                      ? '1 pessoa presente'
                      : `${count} pessoas presentes`}
                  </span>
                </div>
                <span
                  className={`font-mono-tabular w-9 h-9 rounded-lg border-2 border-[#1A1614] flex items-center justify-center text-base font-extrabold shrink-0 ${
                    count > 0 ? 'bg-[#F5C13B] text-[#1A1614]' : 'bg-[#EFE2C6] text-[#7A6A58]'
                  }`}
                >
                  {count}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-xs text-[#5C4E41]">
            Apenas a quantidade por área é exibida — sem nomes ou cores.
          </p>
          <button
            type="button"
            onClick={onRefresh}
            className="cartoon-btn px-3.5 py-2 rounded-xl bg-[#263B59] text-white font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            Atualizar
          </button>
        </div>
      </div>
    </div>
  );
}
