import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  QrCode,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ACCESSORIES,
  TUNIC_COLORS,
  type AccessoryId,
  type ChatMessage,
  type Difficulty,
  type PlayerCosmetics,
  type RoomClientSnapshot,
  type RoomSettings,
  type TunicColorId,
} from '../shared/types';
import { CharacterAvatar } from './CharacterAvatar';

interface LobbyScreenProps {
  snapshot: RoomClientSnapshot;
  myId: string;
  messages: ChatMessage[];
  muted: boolean;
  error: string | null;
  onToggleMute: () => void;
  onUpdateCosmetics: (cosmetics: PlayerCosmetics) => void;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onSendChat: (text: string) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
}

export function LobbyScreen({
  snapshot,
  myId,
  messages,
  muted,
  error,
  onToggleMute,
  onUpdateCosmetics,
  onUpdateSettings,
  onSendChat,
  onStartGame,
  onLeaveRoom,
}: LobbyScreenProps) {
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const me = snapshot.players.find((p) => p.id === myId);
  const isHost = Boolean(me?.isHost);
  const canStart = isHost && snapshot.players.length >= 4;

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${snapshot.code}`
      : `?room=${snapshot.code}`;

  // Generate QR Code 100% locally as a data URL (zero external image requests)
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#1A1614', light: '#FAF1DE' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [shareUrl]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleSelectColor = (color: TunicColorId) => {
    if (!me) return;
    onUpdateCosmetics({ color, accessories: me.cosmetics.accessories });
  };

  const handleToggleAccessory = (accId: AccessoryId) => {
    if (!me) return;
    const current = new Set(me.cosmetics.accessories);
    if (current.has(accId)) current.delete(accId);
    else current.add(accId);
    onUpdateCosmetics({ color: me.cosmetics.color, accessories: Array.from(current) });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput.trim());
    setChatInput('');
  };

  return (
    <div className="w-full h-full bg-[#241E1A] text-[#FAF1DE] overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Top Room Bar */}
        <header className="cartoon-panel rounded-2xl bg-[#FAF1DE] text-[#1A1614] px-4 py-3 sm:px-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold truncate">
              {snapshot.settings.name}
            </h1>
            <span className="font-mono-tabular px-3 py-1 rounded-lg bg-[#263B59] text-[#F5C13B] font-extrabold text-sm tracking-widest border-2 border-[#1A1614]">
              {snapshot.code}
            </span>
            <span className="text-xs font-semibold text-[#5C4E41]">
              {snapshot.players.length}/{snapshot.settings.maxPlayers} jogadores ·{' '}
              {snapshot.settings.wolfCount}{' '}
              {snapshot.settings.wolfCount === 1 ? 'lobo' : 'lobos'} ·{' '}
              {snapshot.settings.difficulty === 'avancado' ? 'Avançado' : 'Iniciante'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className="cartoon-btn px-3 py-2 rounded-xl bg-[#EFE2C6] hover:bg-[#E4D1AB] text-[#1A1614] font-bold text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4 text-[#15803D]" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Link Copiado!' : 'Copiar Link'}
            </button>
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="cartoon-btn px-3 py-2 rounded-xl bg-[#EFE2C6] hover:bg-[#E4D1AB] text-[#1A1614] font-bold text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap"
            >
              <QrCode className="w-4 h-4" />
              QR Code
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Ativar som' : 'Silenciar som'}
              className="cartoon-btn w-10 h-10 rounded-xl bg-[#EFE2C6] flex items-center justify-center"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              className="cartoon-btn px-3 py-2 rounded-xl bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] font-bold text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Sair
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="cartoon-panel-sm rounded-xl bg-[#FEE2E2] text-[#7F1D1D] px-4 py-2.5 text-sm font-bold"
          >
            {error}
          </div>
        )}

        {/* Main 3-Column Lobby Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Character Customization */}
          <section className="lg:col-span-5 cartoon-panel rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Personalizar Personagem</h2>
              <span className="text-xs font-semibold text-[#5C4E41]">Cosmético</span>
            </div>

            {/* Live SVG Preview + Inline QR Mini */}
            <div className="flex items-center justify-around gap-4 py-3 px-4 rounded-xl bg-[#EFE2C6] border-2 border-[#1A1614]">
              <div className="flex flex-col items-center">
                {me && <CharacterAvatar cosmetics={me.cosmetics} size={108} />}
                <span className="mt-1 font-bold text-sm text-[#1A1614]">{me?.name}</span>
              </div>
              {qrDataUrl && (
                <div className="hidden sm:flex flex-col items-center text-center">
                  <img
                    src={qrDataUrl}
                    alt={`QR Code para entrar na sala ${snapshot.code}`}
                    className="w-24 h-24 rounded-lg border-2 border-[#1A1614] bg-[#FAF1DE]"
                  />
                  <span className="mt-1 text-[11px] font-bold text-[#5C4E41]">
                    Escaneie no celular
                  </span>
                </div>
              )}
            </div>

            {/* 8 Tunic Colors */}
            <div>
              <span className="block text-xs font-bold text-[#4F4338] mb-2">
                Cor da Túnica (8 opções)
              </span>
              <div className="grid grid-cols-4 gap-2">
                {TUNIC_COLORS.map((c) => {
                  const selected = me?.cosmetics.color === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectColor(c.id)}
                      aria-pressed={selected}
                      className={`cartoon-btn px-2 py-2 rounded-xl flex flex-col items-center gap-1 text-[11px] font-bold ${
                        selected ? 'bg-[#263B59] text-white' : 'bg-white text-[#1A1614]'
                      }`}
                    >
                      <span
                        className="w-6 h-6 rounded-full border-2 border-[#1A1614]"
                        style={{ backgroundColor: c.fill }}
                      />
                      <span className="truncate max-w-full">{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 7 Combinable Accessories */}
            <div>
              <span className="block text-xs font-bold text-[#4F4338] mb-2">
                Acessórios Combináveis (escolha quantos quiser)
              </span>
              <div className="flex flex-wrap gap-2">
                {ACCESSORIES.map((acc) => {
                  const active = Boolean(me?.cosmetics.accessories.includes(acc.id));
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => handleToggleAccessory(acc.id)}
                      aria-pressed={active}
                      className={`cartoon-btn px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                        active
                          ? 'bg-[#D97706] text-white'
                          : 'bg-white text-[#1A1614] hover:bg-[#F7EFE0]'
                      }`}
                    >
                      {acc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Middle: Players + Host Settings + Start Button */}
          <section className="lg:col-span-4 cartoon-panel rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">
                Peregrinos ({snapshot.players.length}/{snapshot.settings.maxPlayers})
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto pr-1">
              {snapshot.players.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-xl border-2 border-[#1A1614] px-2.5 py-2 flex items-center gap-2 ${
                    p.id === myId ? 'bg-[#FEF3C7]' : 'bg-white'
                  }`}
                >
                  <CharacterAvatar cosmetics={p.cosmetics} size={38} className="shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      {p.isHost && (
                        <Crown className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-label="Anfitrião" />
                      )}
                      <span className="font-bold text-xs truncate">{p.name}</span>
                    </div>
                    {p.id === myId && (
                      <span className="text-[11px] font-semibold text-[#7C4A26]">Você</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Host Room Settings */}
            {isHost && (
              <div className="pt-3 border-t-2 border-[#1A1614]/15 space-y-2.5">
                <h3 className="text-xs font-bold text-[#4F4338]">Configurações da Partida</h3>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-[11px] font-bold flex flex-col gap-1">
                    Jogadores
                    <select
                      value={snapshot.settings.maxPlayers}
                      onChange={(e) => onUpdateSettings({ maxPlayers: Number(e.target.value) })}
                      className="px-2 py-1.5 rounded-lg bg-white border-2 border-[#1A1614] text-xs font-bold"
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 4).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-[11px] font-bold flex flex-col gap-1">
                    Lobos
                    <select
                      value={snapshot.settings.wolfCount}
                      onChange={(e) => onUpdateSettings({ wolfCount: Number(e.target.value) })}
                      className="px-2 py-1.5 rounded-lg bg-white border-2 border-[#1A1614] text-xs font-bold"
                    >
                      <option value={1}>1</option>
                      <option value={2}>2</option>
                      <option value={3}>3</option>
                    </select>
                  </label>
                  <label className="text-[11px] font-bold flex flex-col gap-1">
                    Nível
                    <select
                      value={snapshot.settings.difficulty}
                      onChange={(e) =>
                        onUpdateSettings({ difficulty: e.target.value as Difficulty })
                      }
                      className="px-2 py-1.5 rounded-lg bg-white border-2 border-[#1A1614] text-xs font-bold"
                    >
                      <option value="iniciante">Iniciante</option>
                      <option value="avancado">Avançado</option>
                    </select>
                  </label>
                </div>
              </div>
            )}

            {/* Start Match CTA */}
            <div className="pt-1">
              {isHost ? (
                <button
                  type="button"
                  disabled={!canStart}
                  onClick={onStartGame}
                  className="cartoon-btn w-full py-3 px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-extrabold text-base flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Play className="w-5 h-5" />
                  {canStart
                    ? 'Iniciar Partida'
                    : `Aguardando jogadores (${snapshot.players.length}/4)`}
                </button>
              ) : (
                <div className="rounded-xl bg-[#EFE2C6] border-2 border-[#1A1614] px-4 py-3 text-center text-sm font-bold text-[#4F4338]">
                  Aguardando o anfitrião iniciar a partida...
                </div>
              )}
            </div>
          </section>

          {/* Right: Lobby Chat */}
          <section className="lg:col-span-3 cartoon-panel rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-5 flex flex-col h-[420px]">
            <h2 className="font-display text-xl font-bold mb-3">Chat do Lobby</h2>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 mb-3">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl px-3 py-2 text-xs ${
                    msg.isSystem
                      ? 'bg-[#EFE2C6] text-[#5C4E41] italic font-medium'
                      : 'bg-white border border-[#1A1614]/20'
                  }`}
                >
                  {!msg.isSystem && (
                    <span className="font-extrabold text-[#263B59] mr-1.5">
                      {msg.senderName}:
                    </span>
                  )}
                  <span className="break-words">{msg.text}</span>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendChat} className="flex gap-2">
              <input
                type="text"
                maxLength={240}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Conversar no lobby..."
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border-2 border-[#1A1614] text-xs font-semibold"
              />
              <button
                type="submit"
                aria-label="Enviar mensagem no lobby"
                className="cartoon-btn w-10 h-10 rounded-xl bg-[#263B59] text-white flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </section>
        </div>
      </div>

      {/* Full QR Code Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-modal-title"
            className="cartoon-panel w-full max-w-sm rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-6 text-center space-y-4"
          >
            <h2 id="qr-modal-title" className="font-display text-2xl font-bold">
              Convidar para a Sala
            </h2>
            <p className="text-sm text-[#4F4338]">
              Aponte a câmera do celular ou compartilhe o código{' '}
              <strong className="font-mono-tabular">{snapshot.code}</strong>.
            </p>
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`QR Code da sala ${snapshot.code}`}
                className="mx-auto w-56 h-56 rounded-xl border-3 border-[#1A1614] bg-[#FAF1DE]"
              />
            )}
            <div className="flex gap-2 justify-center">
              <button
                type="button"
                onClick={handleCopyLink}
                className="cartoon-btn px-4 py-2 rounded-xl bg-[#D97706] text-white font-bold text-sm"
              >
                {copied ? 'Copiado!' : 'Copiar Link'}
              </button>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="cartoon-btn px-4 py-2 rounded-xl bg-[#EFE2C6] font-bold text-sm"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
