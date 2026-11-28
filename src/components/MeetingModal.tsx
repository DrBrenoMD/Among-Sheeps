import { useEffect, useState } from 'react';
import { Check, Clock, Megaphone, Send, SkipForward } from 'lucide-react';
import type { ChatMessage, RoomClientSnapshot } from '../shared/types';
import { CharacterAvatar } from './CharacterAvatar';

interface MeetingModalProps {
  snapshot: RoomClientSnapshot;
  myId: string;
  meetingMessages: ChatMessage[];
  spectatorMessages: ChatMessage[];
  onVote: (targetId: string) => void;
  onSendMeetingChat: (text: string) => void;
  onSendSpectatorChat: (text: string) => void;
}

export function MeetingModal({
  snapshot,
  myId,
  meetingMessages,
  spectatorMessages,
  onVote,
  onSendMeetingChat,
  onSendSpectatorChat,
}: MeetingModalProps) {
  const [now, setNow] = useState(Date.now());
  const [chatInput, setChatInput] = useState('');
  const [activeTab, setActiveTab] = useState<'meeting' | 'spectator'>('meeting');

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  const meeting = snapshot.meeting;
  if (!meeting) return null;

  const me = snapshot.players.find((p) => p.id === myId);
  const amAlive = Boolean(me?.alive);
  const myVote = meeting.votes[myId];
  const secsLeft = Math.max(0, Math.ceil((meeting.endsAt - now) / 1000));

  // Ejection cinematic overlay when phase === 'ejection'
  if (snapshot.phase === 'ejection') {
    const ejectedPlayer = meeting.ejectedPlayerId
      ? snapshot.players.find((p) => p.id === meeting.ejectedPlayerId)
      : null;

    return (
      <div className="fixed inset-0 z-50 bg-[#141824] flex flex-col items-center justify-center p-6 text-center overflow-hidden">
        {/* Starry desert night horizon */}
        <svg
          viewBox="0 0 800 320"
          className="w-full max-w-2xl h-auto mb-6 rounded-2xl border-3 border-[#1A1614] bg-[#192238]"
          aria-hidden="true"
        >
          {/* Stars */}
          {[70, 140, 230, 310, 420, 520, 610, 710, 180, 650].map((sx, idx) => (
            <circle
              key={sx}
              cx={sx}
              cy={40 + ((idx * 37) % 110)}
              r={idx % 2 === 0 ? 3 : 2}
              fill="#FDE68A"
            />
          ))}
          {/* Moon */}
          <circle cx="690" cy="70" r="28" fill="#FEF3C7" />
          {/* Desert dunes */}
          <path d="M 0 250 Q 200 200 400 245 Q 600 285 800 230 L 800 320 L 0 320 Z" fill="#8C5A32" />
          <path d="M 0 275 Q 260 245 520 275 Q 680 295 800 265 L 800 320 L 0 320 Z" fill="#6B4226" />
        </svg>

        {ejectedPlayer && (
          <div className="mb-4 animate-bounce">
            <CharacterAvatar cosmetics={ejectedPlayer.cosmetics} size={116} />
          </div>
        )}

        <h2 className="font-display text-2xl sm:text-4xl font-black text-[#FAF1DE] max-w-xl">
          {ejectedPlayer
            ? `${ejectedPlayer.name} foi expulso da aldeia.`
            : meeting.wasTie
            ? 'Empate na votação — ninguém foi expulso.'
            : 'Votação pulada — ninguém foi expulso.'}
        </h2>
        <p className="mt-2 text-sm text-[#D6C7AE] font-semibold">
          {ejectedPlayer
            ? 'As tarefas pendentes das ovelhas eliminadas serão redistribuídas.'
            : 'A aldeia retorna à Praça do Poço para continuar a investigação.'}
        </p>
      </div>
    );
  }

  // Tally vote counts per target for display once results are in
  const votersByTarget: Record<string, string[]> = {};
  for (const [voterId, targetId] of Object.entries(meeting.votes)) {
    if (!votersByTarget[targetId]) votersByTarget[targetId] = [];
    votersByTarget[targetId].push(voterId);
  }

  const displayedMessages =
    !amAlive && activeTab === 'spectator' ? spectatorMessages : meetingMessages;

  const canSendInCurrentTab =
    (amAlive && activeTab === 'meeting') || (!amAlive && activeTab === 'spectator');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !canSendInCurrentTab) return;
    if (activeTab === 'spectator') {
      onSendSpectatorChat(chatInput.trim());
    } else {
      onSendMeetingChat(chatInput.trim());
    }
    setChatInput('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="meeting-title"
        className="cartoon-panel w-full max-w-5xl max-h-[94vh] rounded-2xl bg-[#FAF1DE] text-[#1A1614] p-4 sm:p-6 flex flex-col overflow-hidden"
      >
        {/* Meeting Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-[#1A1614]/15 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#D97706] text-white border-2 border-[#1A1614] flex items-center justify-center shrink-0">
              <Megaphone className="w-6 h-6" />
            </div>
            <div>
              <h2 id="meeting-title" className="font-display text-xl sm:text-2xl font-bold">
                {meeting.reason === 'body'
                  ? `Corpo Reportado: ${meeting.victimName || 'Ovelha'}`
                  : 'Reunião Convocada pelo Shofar'}
              </h2>
              <p className="text-xs font-semibold text-[#5C4E41]">
                Convocada por {meeting.callerName} · Discutam e votem com sabedoria
              </p>
            </div>
          </div>

          <div className="cartoon-panel-sm px-3.5 py-2 rounded-xl bg-[#263B59] text-[#F5C13B] font-mono-tabular font-extrabold text-base flex items-center gap-2 shrink-0">
            <Clock className="w-4 h-4" />
            <span>{secsLeft}s</span>
          </div>
        </div>

        {/* Main Split: Voting Roster + Live Chat */}
        <div className="mt-4 flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden">
          {/* Left: Voting Grid */}
          <div className="lg:col-span-7 flex flex-col min-h-0 overflow-y-auto pr-1 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {snapshot.players.map((p) => {
                const hasVoted = Boolean(meeting.votes[p.id]);
                const isMyChoice = myVote === p.id;
                const canVoteTarget = amAlive && !myVote && p.alive && meeting.phase === 'voting';

                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border-2 border-[#1A1614] p-2.5 flex items-center justify-between gap-2 ${
                      !p.alive
                        ? 'bg-[#E7DDD0] opacity-60'
                        : isMyChoice
                        ? 'bg-[#FEF3C7]'
                        : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CharacterAvatar
                        cosmetics={p.cosmetics}
                        size={42}
                        dead={!p.alive}
                        className="shrink-0"
                      />
                      <div className="min-w-0">
                        <div
                          className={`font-bold text-sm truncate ${
                            p.isFellowWolf ? 'text-[#B91C1C]' : 'text-[#1A1614]'
                          }`}
                        >
                          {p.name}
                        </div>
                        <div className="text-[11px] font-semibold text-[#5C4E41]">
                          {!p.alive
                            ? 'Eliminado'
                            : hasVoted
                            ? 'Já votou'
                            : 'Pensando...'}
                        </div>
                      </div>
                    </div>

                    {canVoteTarget ? (
                      <button
                        type="button"
                        onClick={() => onVote(p.id)}
                        className="cartoon-btn px-3 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white font-bold text-xs shrink-0"
                      >
                        Votar
                      </button>
                    ) : isMyChoice ? (
                      <span className="px-2.5 py-1 rounded-lg bg-[#D97706] text-white text-xs font-extrabold flex items-center gap-1 shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        Votado
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {/* Skip Vote Bar */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t-2 border-[#1A1614]/10">
              <span className="text-xs font-bold text-[#5C4E41]">
                {amAlive
                  ? myVote
                    ? 'Seu voto foi registrado. Aguardando os demais...'
                    : 'Escolha um suspeito ou pule o voto.'
                  : 'Modo Espectador: você não vota nesta reunião.'}
              </span>
              {amAlive && (
                <button
                  type="button"
                  disabled={Boolean(myVote) || meeting.phase !== 'voting'}
                  onClick={() => onVote('skip')}
                  className="cartoon-btn px-4 py-2 rounded-xl bg-[#EFE2C6] hover:bg-[#E4D1AB] text-[#1A1614] font-extrabold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <SkipForward className="w-4 h-4" />
                  {myVote === 'skip' ? 'Pular Voto (Escolhido)' : 'Pular Voto'}
                </button>
              )}
            </div>
          </div>

          {/* Right: Meeting Chat (and Spectator Chat tab for eliminated players) */}
          <div className="lg:col-span-5 flex flex-col min-h-[240px] max-h-[420px] lg:max-h-none rounded-xl border-2 border-[#1A1614] bg-[#F4E8CF] p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('meeting')}
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold border-2 border-[#1A1614] ${
                    activeTab === 'meeting'
                      ? 'bg-[#263B59] text-white'
                      : 'bg-white text-[#1A1614]'
                  }`}
                >
                  Chat da Reunião
                </button>
                {!amAlive && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('spectator')}
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold border-2 border-[#1A1614] ${
                      activeTab === 'spectator'
                        ? 'bg-[#5F3478] text-white'
                        : 'bg-white text-[#1A1614]'
                    }`}
                  >
                    Espectadores
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 mb-2.5">
              {displayedMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-lg px-2.5 py-1.5 text-xs ${
                    msg.isSystem
                      ? 'bg-[#E9D9B8] text-[#4F4338] italic font-semibold'
                      : 'bg-white border border-[#1A1614]/20'
                  }`}
                >
                  {!msg.isSystem && (
                    <strong className="text-[#263B59] mr-1.5">{msg.senderName}:</strong>
                  )}
                  <span className="break-words">{msg.text}</span>
                </div>
              ))}
            </div>

            <form onSubmit={handleSend} className="flex gap-2">
              <input
                type="text"
                disabled={!canSendInCurrentTab}
                maxLength={240}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  canSendInCurrentTab
                    ? activeTab === 'spectator'
                      ? 'Falar com espectadores...'
                      : 'Compartilhe suas deduções...'
                    : 'Use a aba Espectadores para conversar'
                }
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border-2 border-[#1A1614] text-xs font-semibold disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={!canSendInCurrentTab}
                aria-label="Enviar mensagem"
                className="cartoon-btn w-10 h-10 rounded-xl bg-[#263B59] text-white flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
