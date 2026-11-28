import { useState } from 'react';
import { Lock, Plus, RefreshCw, Shield, Users, Volume2, VolumeX } from 'lucide-react';
import type { Difficulty, RoomPublicListItem, RoomSettings } from '../shared/types';
import { GameCanvas } from './GameCanvas';

interface HomeScreenProps {
  nickname: string;
  onNicknameChange: (value: string) => void;
  rooms: RoomPublicListItem[];
  error: string | null;
  isSubmitting: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onClearError: () => void;
  onRefreshRooms: () => void;
  onCreateRoom: (settings: RoomSettings) => void;
  onJoinRoom: (code: string, password?: string) => void;
}

export function HomeScreen({
  nickname,
  onNicknameChange,
  rooms,
  error,
  isSubmitting,
  muted,
  onToggleMute,
  onClearError,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
}: HomeScreenProps) {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [passwordModalRoom, setPasswordModalRoom] = useState<RoomPublicListItem | null>(null);
  const [joinPassword, setJoinPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  // Create room form state
  const [roomName, setRoomName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [roomPassword, setRoomPassword] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [wolfCount, setWolfCount] = useState(1);
  const [difficulty, setDifficulty] = useState<Difficulty>('iniciante');

  const displayError = localError || error;

  const handleOpenCreate = () => {
    if (!nickname.trim()) {
      setLocalError('Digite seu apelido antes de criar uma sala.');
      return;
    }
    setLocalError(null);
    onClearError();
    setShowCreateModal(true);
  };

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) {
      setLocalError('Digite seu apelido.');
      return;
    }
    if (isPrivate && !roomPassword.trim()) {
      setLocalError('Defina uma senha para sala fechada.');
      return;
    }
    setLocalError(null);
    onCreateRoom({
      name: roomName.trim() || `Aldeia de ${nickname.trim()}`,
      isPrivate,
      password: isPrivate ? roomPassword.trim() : undefined,
      maxPlayers,
      wolfCount,
      difficulty,
    });
  };

  const handleQuickJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) {
      setLocalError('Digite seu apelido antes de entrar.');
      return;
    }
    const cleanCode = joinCode.trim().toUpperCase();
    if (cleanCode.length !== 5) {
      setLocalError('Digite um código de sala válido com 5 letras.');
      return;
    }
    setLocalError(null);
    const matched = rooms.find((r) => r.code === cleanCode);
    if (matched?.isPrivate) {
      setPasswordModalRoom(matched);
      setJoinPassword('');
      return;
    }
    onJoinRoom(cleanCode);
  };

  const handleRoomCardClick = (room: RoomPublicListItem) => {
    if (!nickname.trim()) {
      setLocalError('Digite seu apelido antes de entrar em uma sala.');
      return;
    }
    setLocalError(null);
    if (room.isPrivate) {
      setPasswordModalRoom(room);
      setJoinPassword('');
    } else {
      onJoinRoom(room.code);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Live animated Aldeia das Escrituras panoramic Canvas backdrop */}
      <div className="absolute inset-0">
        <GameCanvas mode="backdrop" snapshot={null} myId={null} />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(28, 22, 18, 0.35) 0%, rgba(20, 16, 13, 0.84) 100%)',
          }}
        />
      </div>

      {/* Audio toggle top-right */}
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muted ? 'Ativar som' : 'Silenciar som'}
        className="cartoon-btn fixed top-4 right-4 z-30 flex items-center justify-center w-11 h-11 rounded-xl bg-[#FAF1DE] text-[#1A1614]"
      >
        {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
      </button>

      {/* Main Content */}
      <main className="relative z-10 w-full h-full overflow-y-auto px-4 py-6 sm:px-8 flex flex-col items-center justify-center">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Column: Title Emblem + Nickname + Create / Quick Join */}
          <section className="lg:col-span-5 cartoon-panel rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-6 sm:p-7 flex flex-col justify-between">
            <div>
              {/* Custom Inline SVG Title Lockup */}
              <div className="flex flex-col items-center text-center mb-6">
                <svg
                  viewBox="0 0 330 96"
                  className="w-full max-w-[310px] h-auto"
                  role="img"
                  aria-label="Emblema Entre Ovelhas"
                >
                  {/* Golden Laurel & Shofar Crest */}
                  <rect
                    x="10"
                    y="10"
                    width="310"
                    height="76"
                    rx="18"
                    fill="#263B59"
                    stroke="#1A1614"
                    strokeWidth="4"
                  />
                  <rect
                    x="18"
                    y="18"
                    width="294"
                    height="60"
                    rx="12"
                    fill="none"
                    stroke="#E8B949"
                    strokeWidth="2.5"
                    strokeDasharray="6 4"
                  />
                  {/* Shepherd Crook on Left */}
                  <path
                    d="M 38 66 L 38 36 A 7 7 0 0 1 52 36"
                    fill="none"
                    stroke="#F4C54F"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                  />
                  {/* Shofar on Right */}
                  <path
                    d="M 274 56 Q 286 42 298 48 Q 300 54 291 58 Q 282 54 274 59 Z"
                    fill="#F4C54F"
                    stroke="#1A1614"
                    strokeWidth="2.5"
                  />
                  <text
                    x="165"
                    y="53"
                    textAnchor="middle"
                    fill="#FAF1DE"
                    fontFamily="Fraunces, Georgia, serif"
                    fontWeight="900"
                    fontSize="26"
                  >
                    Entre Ovelhas
                  </text>
                  <text
                    x="165"
                    y="70"
                    textAnchor="middle"
                    fill="#F4C54F"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                    fontWeight="700"
                    fontSize="10"
                    letterSpacing="2"
                  >
                    ALDEIA DAS ESCRITURAS
                  </text>
                </svg>
                <p className="mt-3 text-sm text-[#4F4338] leading-snug max-w-xs">
                  Complete tarefas bíblicas em equipe ou descubra os lobos escondidos antes que dominem a aldeia.
                </p>
              </div>

              {/* Nickname input */}
              <div className="mb-4">
                <label
                  htmlFor="nickname-input"
                  className="block text-sm font-bold text-[#2C241E] mb-1.5"
                >
                  Seu Apelido
                </label>
                <input
                  id="nickname-input"
                  type="text"
                  maxLength={18}
                  value={nickname}
                  onChange={(e) => {
                    onNicknameChange(e.target.value);
                    setLocalError(null);
                  }}
                  placeholder="Ex.: Davi, Ester, Pedro..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#1A1614] text-[#1A1614] font-semibold placeholder:text-[#8E7F70] focus:outline-none focus:ring-2 focus:ring-[#D97706]"
                />
              </div>

              {displayError && (
                <div
                  role="alert"
                  className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#FEE2E2] border-2 border-[#991B1B] text-[#7F1D1D] text-sm font-semibold"
                >
                  {displayError}
                </div>
              )}

              {/* Primary CTA: Criar Sala */}
              <button
                type="button"
                data-start="true"
                onClick={handleOpenCreate}
                className="cartoon-btn w-full py-3 px-4 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-base flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Plus className="w-5 h-5" />
                Criar Sala
              </button>
            </div>

            {/* Quick Join by 5-letter Code */}
            <form onSubmit={handleQuickJoin} className="mt-6 pt-5 border-t-2 border-[#1A1614]/15">
              <label
                htmlFor="join-code-input"
                className="block text-xs font-bold text-[#5C4E41] mb-1.5"
              >
                Entrar por Código de 5 Letras
              </label>
              <div className="flex gap-2">
                <input
                  id="join-code-input"
                  type="text"
                  maxLength={5}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                  placeholder="SINAI"
                  className="font-mono-tabular flex-1 px-3 py-2 rounded-xl bg-white border-2 border-[#1A1614] text-center tracking-widest font-bold text-base uppercase text-[#1A1614] placeholder:text-[#A39484]"
                />
                <button
                  type="submit"
                  className="cartoon-btn px-4 py-2 rounded-xl bg-[#263B59] hover:bg-[#1C2D45] text-[#FAF1DE] font-bold text-sm whitespace-nowrap shrink-0"
                >
                  Entrar
                </button>
              </div>
            </form>
          </section>

          {/* Right Column: Available Rooms List */}
          <section className="lg:col-span-7 cartoon-panel rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-6 sm:p-7 flex flex-col">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1A1614]">
                  Salas Disponíveis
                </h2>
                <p className="text-xs text-[#5C4E41] mt-0.5">
                  Escolha uma aldeia aberta ou entre com senha
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshRooms}
                aria-label="Atualizar lista de salas"
                className="cartoon-btn px-3 py-2 rounded-xl bg-[#EFE2C6] hover:bg-[#E4D1AB] text-[#1A1614] font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-4 h-4" />
                Atualizar
              </button>
            </div>

            <div className="flex-1 min-h-[260px] max-h-[380px] overflow-y-auto space-y-3 pr-1">
              {rooms.length === 0 ? (
                <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-6 py-8 rounded-xl bg-[#F2E5C9] border-2 border-dashed border-[#1A1614]/25">
                  <Users className="w-9 h-9 text-[#7A6A58] mb-2.5" />
                  <p className="font-bold text-[#2C241E] text-base">
                    Nenhuma sala aberta no momento
                  </p>
                  <p className="text-sm text-[#5C4E41] mt-1 max-w-sm">
                    Clique em <strong>Criar Sala</strong> para fundar a primeira aldeia e convidar amigos com código ou QR Code.
                  </p>
                </div>
              ) : (
                rooms.map((room) => {
                  const joinable = room.phase === 'lobby' && room.playerCount < room.maxPlayers;
                  return (
                    <div
                      key={room.code}
                      className="cartoon-panel-sm rounded-xl bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {room.isPrivate && (
                            <Lock className="w-4 h-4 text-[#B45309] shrink-0" aria-label="Sala fechada" />
                          )}
                          <h3 className="font-bold text-base text-[#1A1614] truncate">
                            {room.name}
                          </h3>
                          <span className="font-mono-tabular text-xs font-bold text-[#5C4E41]">
                            #{room.code}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C4E41] font-medium">
                          <span className="font-mono-tabular">
                            {room.playerCount}/{room.maxPlayers} jogadores
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {room.wolfCount} {room.wolfCount === 1 ? 'lobo' : 'lobos'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {room.difficulty === 'avancado' ? 'Avançado' : 'Iniciante'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{room.phase === 'lobby' ? 'No Lobby' : 'Em Partida'}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!joinable}
                        onClick={() => handleRoomCardClick(room)}
                        className="cartoon-btn px-4 py-2 rounded-xl bg-[#263B59] hover:bg-[#1C2D45] text-[#FAF1DE] font-bold text-sm whitespace-nowrap shrink-0"
                      >
                        {room.phase !== 'lobby'
                          ? 'Em jogo'
                          : room.playerCount >= room.maxPlayers
                          ? 'Cheia'
                          : room.isPrivate
                          ? 'Entrar com Senha'
                          : 'Entrar'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Clean flat bottom control hint */}
            <p className="mt-4 pt-3 border-t-2 border-[#1A1614]/10 text-xs text-[#5C4E41] text-center">
              PC: WASD / Setas para mover · Espaço para interagir · M para Minimapa · Celular: Joystick tátil automático
            </p>
          </section>
        </div>
      </main>

      {/* Create Room Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-room-title"
            className="cartoon-panel w-full max-w-md rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-6 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 id="create-room-title" className="font-display text-2xl font-bold">
                Criar Nova Sala
              </h2>
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  onClearError();
                  setShowCreateModal(false);
                }}
                className="px-2.5 py-1 rounded-lg font-bold text-sm text-[#5C4E41] hover:bg-[#1A1614]/10"
              >
                Fechar
              </button>
            </div>

            <form onSubmit={handleSubmitCreate} className="space-y-4">
              <div>
                <label htmlFor="room-name" className="block text-sm font-bold mb-1">
                  Nome da Sala
                </label>
                <input
                  id="room-name"
                  type="text"
                  maxLength={32}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder={`Aldeia de ${nickname || 'Peregrinos'}`}
                  className="w-full px-3 py-2 rounded-xl bg-white border-2 border-[#1A1614] font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="max-players" className="block text-sm font-bold mb-1">
                    Jogadores (4 a 15)
                  </label>
                  <select
                    id="max-players"
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border-2 border-[#1A1614] font-bold"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 4).map((n) => (
                      <option key={n} value={n}>
                        {n} jogadores
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="wolf-count" className="block text-sm font-bold mb-1">
                    Lobos (1 a 3)
                  </label>
                  <select
                    id="wolf-count"
                    value={wolfCount}
                    onChange={(e) => setWolfCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border-2 border-[#1A1614] font-bold"
                  >
                    <option value={1}>1 Lobo</option>
                    <option value={2}>2 Lobos (7+ jog.)</option>
                    <option value={3}>3 Lobos (10+ jog.)</option>
                  </select>
                </div>
              </div>

              <div>
                <span className="block text-sm font-bold mb-1.5">Dificuldade Bíblica</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDifficulty('iniciante')}
                    className={`cartoon-btn py-2 px-3 rounded-xl font-bold text-sm ${
                      difficulty === 'iniciante'
                        ? 'bg-[#263B59] text-white'
                        : 'bg-white text-[#1A1614]'
                    }`}
                  >
                    Iniciante
                  </button>
                  <button
                    type="button"
                    onClick={() => setDifficulty('avancado')}
                    className={`cartoon-btn py-2 px-3 rounded-xl font-bold text-sm ${
                      difficulty === 'avancado'
                        ? 'bg-[#263B59] text-white'
                        : 'bg-white text-[#1A1614]'
                    }`}
                  >
                    Avançado
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-sm font-bold mb-1.5">Privacidade</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPrivate(false)}
                    className={`cartoon-btn py-2 px-3 rounded-xl font-bold text-sm ${
                      !isPrivate ? 'bg-[#3F6212] text-white' : 'bg-white text-[#1A1614]'
                    }`}
                  >
                    Sala Aberta
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPrivate(true)}
                    className={`cartoon-btn py-2 px-3 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 ${
                      isPrivate ? 'bg-[#B45309] text-white' : 'bg-white text-[#1A1614]'
                    }`}
                  >
                    <Shield className="w-4 h-4" />
                    Com Senha
                  </button>
                </div>
              </div>

              {isPrivate && (
                <div>
                  <label htmlFor="room-password" className="block text-sm font-bold mb-1">
                    Senha da Sala
                  </label>
                  <input
                    id="room-password"
                    type="password"
                    maxLength={24}
                    value={roomPassword}
                    onChange={(e) => setRoomPassword(e.target.value)}
                    placeholder="Digite uma senha"
                    className="w-full px-3 py-2 rounded-xl bg-white border-2 border-[#1A1614] font-semibold"
                  />
                </div>
              )}

              {displayError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-[#FEE2E2] border-2 border-[#991B1B] text-[#7F1D1D] text-xs font-semibold leading-relaxed"
                >
                  {displayError}
                </div>
              )}

              <div className="pt-2 flex gap-2 justify-end">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setLocalError(null);
                    onClearError();
                    setShowCreateModal(false);
                  }}
                  className="cartoon-btn px-4 py-2.5 rounded-xl bg-[#EFE2C6] font-bold text-sm disabled:opacity-60"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="cartoon-btn px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-extrabold text-sm disabled:opacity-70"
                >
                  {isSubmitting ? 'Criando sala...' : 'Confirmar e Criar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Password Prompt Modal for Private Rooms */}
      {passwordModalRoom && (
        <div className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-modal-title"
            className="cartoon-panel w-full max-w-sm rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-6"
          >
            <h2 id="password-modal-title" className="font-display text-xl font-bold mb-1">
              Sala Fechada: {passwordModalRoom.name}
            </h2>
            <p className="text-xs text-[#5C4E41] mb-4">
              Informe a senha para entrar na sala #{passwordModalRoom.code}.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onJoinRoom(passwordModalRoom.code, joinPassword);
              }}
              className="space-y-3"
            >
              <input
                type="password"
                autoFocus
                value={joinPassword}
                onChange={(e) => setJoinPassword(e.target.value)}
                placeholder="Senha da sala"
                className="w-full px-3 py-2 rounded-xl bg-white border-2 border-[#1A1614] font-semibold"
              />
              {displayError && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-xl bg-[#FEE2E2] border-2 border-[#991B1B] text-[#7F1D1D] text-xs font-semibold leading-relaxed"
                >
                  {displayError}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setLocalError(null);
                    onClearError();
                    setPasswordModalRoom(null);
                  }}
                  className="cartoon-btn px-4 py-2 rounded-xl bg-[#EFE2C6] font-bold text-sm disabled:opacity-60"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="cartoon-btn px-4 py-2 rounded-xl bg-[#263B59] text-white font-bold text-sm disabled:opacity-70"
                >
                  {isSubmitting ? 'Entrando...' : 'Entrar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
