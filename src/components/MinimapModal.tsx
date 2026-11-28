import { Map as MapIcon, X } from 'lucide-react';
import { ALL_TASKS } from '../shared/biblicalData';
import {
  MAP_AREAS,
  SHOFAR_STATION,
  WATCHTOWER_STATION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../shared/mapData';
import type { AssignedTask, PlayerRole } from '../shared/types';

interface MinimapModalProps {
  role: PlayerRole | null;
  tasks: AssignedTask[];
  playerX: number;
  playerY: number;
  isSpectator: boolean;
  onClose: () => void;
}

export function MinimapModal({
  role,
  tasks,
  playerX,
  playerY,
  isSpectator,
  onClose,
}: MinimapModalProps) {
  const pendingMap = new Map(
    tasks.filter((t) => !t.completed).map((t) => [t.taskId, t])
  );

  const visibleStations =
    role === 'lobo'
      ? ALL_TASKS.map((t) => ({
          id: t.id,
          x: t.x,
          y: t.y,
          title: t.title,
          inherited: false,
          isWolfView: true,
        }))
      : ALL_TASKS.filter((t) => pendingMap.has(t.id)).map((t) => ({
          id: t.id,
          x: t.x,
          y: t.y,
          title: t.title,
          inherited: Boolean(pendingMap.get(t.id)?.inherited),
          isWolfView: false,
        }));

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="minimap-title"
        className="cartoon-panel w-full max-w-3xl rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <MapIcon className="w-5 h-5 text-[#7C4A26]" />
            <h2 id="minimap-title" className="font-display text-xl font-bold">
              Mapa — Aldeia das Escrituras
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar minimapa"
            className="cartoon-btn w-9 h-9 rounded-xl bg-[#EFE2C6] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl border-3 border-[#1A1614] bg-[#D9BE91] overflow-hidden">
          <svg
            viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`}
            className="w-full h-auto block"
            role="img"
            aria-label="Minimapa das 7 áreas da Aldeia das Escrituras"
          >
            {/* Connecting roads */}
            <rect x="1260" y="560" width="280" height="880" fill="#C9AE7E" />
            <rect x="420" y="910" width="1960" height="180" fill="#C9AE7E" />
            <rect x="390" y="620" width="150" height="740" fill="#C9AE7E" />
            <rect x="2260" y="620" width="150" height="740" fill="#C9AE7E" />

            {/* 7 Areas */}
            {MAP_AREAS.map((area) => (
              <g key={area.id}>
                <rect
                  x={area.bounds.x}
                  y={area.bounds.y}
                  width={area.bounds.w}
                  height={area.bounds.h}
                  rx="28"
                  fill={area.minimapColor}
                  stroke="#1A1614"
                  strokeWidth="12"
                />
                <text
                  x={area.center.x}
                  y={area.bounds.y + area.bounds.h - 45}
                  textAnchor="middle"
                  fill="#1A1614"
                  fontFamily="Fraunces, Georgia, serif"
                  fontWeight="900"
                  fontSize="56"
                >
                  {area.shortName}
                </text>
              </g>
            ))}

            {/* Shofar & Watchtower icons */}
            <circle
              cx={SHOFAR_STATION.x}
              cy={SHOFAR_STATION.y}
              r="34"
              fill="#F5C13B"
              stroke="#1A1614"
              strokeWidth="10"
            />
            <text
              x={SHOFAR_STATION.x}
              y={SHOFAR_STATION.y + 16}
              textAnchor="middle"
              fill="#1A1614"
              fontWeight="900"
              fontSize="40"
            >
              S
            </text>

            <circle
              cx={WATCHTOWER_STATION.x}
              cy={WATCHTOWER_STATION.y}
              r="34"
              fill="#38BDF8"
              stroke="#1A1614"
              strokeWidth="10"
            />
            <text
              x={WATCHTOWER_STATION.x}
              y={WATCHTOWER_STATION.y + 15}
              textAnchor="middle"
              fill="#1A1614"
              fontWeight="900"
              fontSize="38"
            >
              T
            </text>

            {/* Task stations */}
            {visibleStations.map((st) => (
              <g key={st.id}>
                <circle
                  cx={st.x}
                  cy={st.y}
                  r={st.isWolfView ? 22 : 34}
                  fill={st.isWolfView ? '#FFFFFF' : st.inherited ? '#C084FC' : '#FACC15'}
                  stroke="#1A1614"
                  strokeWidth="9"
                />
                {!st.isWolfView && (
                  <text
                    x={st.x}
                    y={st.y + 13}
                    textAnchor="middle"
                    fill="#1A1614"
                    fontWeight="900"
                    fontSize="38"
                  >
                    {st.inherited ? 'H' : '!'}
                  </text>
                )}
              </g>
            ))}

            {/* Current Player Position */}
            {!isSpectator && (
              <g>
                <circle
                  cx={playerX}
                  cy={playerY}
                  r="42"
                  fill="#DC2626"
                  stroke="#FAF1DE"
                  strokeWidth="12"
                />
              </g>
            )}
          </svg>
        </div>

        {/* Clean legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#4F4338]">
          <div className="flex flex-wrap items-center gap-3">
            {!isSpectator && <span>● Vermelho: Você</span>}
            <span>● S: Shofar</span>
            <span>● T: Torre do Atalaia</span>
            {role === 'ovelha' && <span>● Dourado: Suas Tarefas</span>}
            {role === 'ovelha' && <span>● Roxo (H): Tarefa Herdada</span>}
            {role === 'lobo' && <span>● Branco: Todas as Estações de Tarefa</span>}
          </div>
          <span className="text-[11px] opacity-75">Atalho: tecla M</span>
        </div>
      </div>
    </div>
  );
}
