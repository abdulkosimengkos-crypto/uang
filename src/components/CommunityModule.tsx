import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  Clock,
  Crown,
  Download,
  ExternalLink,
  HeartHandshake,
  Lock,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCircle,
  Users,
  Video,
  Youtube,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  AuthUser,
  CommunityEvent,
  CommunityMessage,
  CommunityMonthlyArchiveMeta,
  CommunityRoom,
} from '../types';
import { extractYouTubeVideoId } from '../utils/notificationSound';
import {
  createCommunityEventLocal,
  createCommunityRoomLocal,
  deleteCommunityEventLocal,
  deleteCommunityMessageLocal,
  deleteCommunityRoomLocal,
  downloadCommunityArchiveLocal,
  getCommunityArchivesMetaLocal,
  getCommunityStateLocal,
  sendCommunityMessageLocal,
  toggleCommunityRoomLocal,
} from '../services/localAppDb';

interface CommunityModuleProps {
  user: AuthUser;
  authToken: string | null;
  isOnline: boolean;
  onlineCount: number;
  liveMessages: CommunityMessage[];
  onSetLiveMessages: (
    updater:
      | CommunityMessage[]
      | ((prev: CommunityMessage[]) => CommunityMessage[])
  ) => void;
  rooms: CommunityRoom[];
  onSetRooms: (rooms: CommunityRoom[]) => void;
  events: CommunityEvent[];
  onSetEvents: (
    updater: CommunityEvent[] | ((prev: CommunityEvent[]) => CommunityEvent[])
  ) => void;
  onNavigateProfile: () => void;
}

export function CommunityModule({
  user,
  authToken,
  isOnline: _isOnline,
  onlineCount,
  liveMessages,
  onSetLiveMessages,
  rooms,
  onSetRooms,
  events,
  onSetEvents,
  onNavigateProfile,
}: CommunityModuleProps) {
  const isAdmin = user.role === 'admin';
  const isBasicTier = user.role !== 'admin' && user.membershipTier === 'basic';

  const [activeRoomId, setActiveRoomId] = useState<string>('general-sharing');
  const [archiveMonth, setArchiveMonth] = useState<string>('');
  const [nextUserChatAllowedAt, setNextUserChatAllowedAt] = useState<string | null>(
    null
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [loadingState, setLoadingState] = useState(false);

  // Composer state
  const [chatText, setChatText] = useState('');
  const [chatYoutubeUrl, setChatYoutubeUrl] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  // Admin Create Room state
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomDesc, setNewRoomDesc] = useState('');
  const [newRoomAllowChat, setNewRoomAllowChat] = useState(true);
  const [savingRoom, setSavingRoom] = useState(false);

  // Admin Create Zoom/Meet Event state
  const [eventTitle, setEventTitle] = useState('');
  const [eventTopic, setEventTopic] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [eventDateTime, setEventDateTime] = useState('');
  const [eventZoomLink, setEventZoomLink] = useState('');
  const [eventYoutubeUrl, setEventYoutubeUrl] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);

  // Admin Monthly Archives (up to 5 months)
  const [archives, setArchives] = useState<CommunityMonthlyArchiveMeta[]>([]);
  const [downloadingMonth, setDownloadingMonth] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const fetchCommunityState = useCallback(async () => {
    if (!authToken || isBasicTier) return;
    setLoadingState(true);
    try {
      const body = getCommunityStateLocal(authToken);
      if (!body.ok) return;
      onSetRooms(body.rooms || []);
      onSetLiveMessages(body.messages || []);
      onSetEvents(body.events || []);
      setArchiveMonth(body.archiveMonth || '');
      setNextUserChatAllowedAt(body.nextUserChatAllowedAt || null);
      if (body.rooms?.length && !body.rooms.some((r) => r.id === activeRoomId)) {
        setActiveRoomId(body.rooms[0].id);
      }
    } finally {
      setLoadingState(false);
    }
  }, [
    authToken,
    isBasicTier,
    activeRoomId,
    onSetRooms,
    onSetLiveMessages,
    onSetEvents,
  ]);

  const fetchArchives = useCallback(async () => {
    if (!authToken || !isAdmin) return;
    try {
      setArchives(getCommunityArchivesMetaLocal(authToken));
    } catch {
      // ignore
    }
  }, [authToken, isAdmin]);

  useEffect(() => {
    void fetchCommunityState();
    void fetchArchives();
  }, [fetchCommunityState, fetchArchives]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) || rooms[0] || null,
    [rooms, activeRoomId]
  );

  const roomMessages = useMemo(() => {
    if (!activeRoom) return [];
    return liveMessages.filter((m) => m.roomId === activeRoom.id);
  }, [liveMessages, activeRoom]);

  const cooldownRemainingSec = useMemo(() => {
    if (isAdmin || !nextUserChatAllowedAt) return 0;
    const target = Date.parse(nextUserChatAllowedAt);
    if (!Number.isFinite(target)) return 0;
    return Math.max(0, Math.ceil((target - nowMs) / 1000));
  }, [isAdmin, nextUserChatAllowedAt, nowMs]);

  const cooldownFormatted = useMemo(() => {
    const mins = Math.floor(cooldownRemainingSec / 60);
    const secs = cooldownRemainingSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [cooldownRemainingSec]);

  if (isBasicTier) {
    return (
      <div className="rounded-2xl border-2 border-violet-200 bg-white p-8 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
          <Lock className="h-7 w-7" />
        </div>
        <div className="max-w-lg mx-auto space-y-2">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Komunitas Kehidupan yang Baik (Khusus Member Premium)
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
            Fitur berbagi cerita, curhat positif, menambah teman seperjuangan, serta sesi Zoom Meeting pembinaan hidup teratur, aman, disiplin, berani & produktif hanya dapat diakses oleh akun <strong>Member Premium</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateProfile}
          className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-violet-700"
        >
          <Crown className="h-4 w-4" />
          <span>Masukkan Kode Premium di Profil Saya</span>
        </button>
      </div>
    );
  }

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || !activeRoom) return;
    setErrorMsg(null);
    if (!chatText.trim()) {
      setErrorMsg('Tulis pesan sharing atau curhat terlebih dahulu.');
      return;
    }

    setSendingChat(true);
    try {
      const body = sendCommunityMessageLocal(authToken, {
        roomId: activeRoom.id,
        content: chatText.trim(),
        youtubeUrl: isAdmin && chatYoutubeUrl.trim() ? chatYoutubeUrl.trim() : undefined,
      });
      if (!body.ok || !body.message) {
        if (body.nextUserChatAllowedAt) {
          setNextUserChatAllowedAt(body.nextUserChatAllowedAt);
        }
        setErrorMsg(body.error || 'Gagal mengirim pesan komunitas.');
        return;
      }

      onSetLiveMessages((prev) =>
        prev.some((m) => m.id === body.message!.id) ? prev : [...prev, body.message!]
      );
      if (body.nextUserChatAllowedAt !== undefined) {
        setNextUserChatAllowedAt(body.nextUserChatAllowedAt);
      }
      setChatText('');
      setChatYoutubeUrl('');
    } finally {
      setSendingChat(false);
    }
  };

  const handleDeleteMessage = async (id: string) => {
    if (!authToken || !isAdmin) return;
    if (deleteCommunityMessageLocal(authToken, id)) {
      onSetLiveMessages((prev) => prev.filter((m) => m.id !== id));
      showNotice('Pesan komunitas berhasil dihapus.');
    }
  };

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || !isAdmin || !newRoomName.trim()) return;
    setErrorMsg(null);
    setSavingRoom(true);
    try {
      const body = createCommunityRoomLocal(authToken, {
        name: newRoomName.trim(),
        description: newRoomDesc.trim(),
        allowUserChat: newRoomAllowChat,
      });
      if (!body.ok || !body.rooms) {
        setErrorMsg(body.error || 'Gagal membuat ruang komunitas.');
        return;
      }
      onSetRooms(body.rooms);
      if (body.room) setActiveRoomId(body.room.id);
      setNewRoomName('');
      setNewRoomDesc('');
      showNotice('Ruang komunitas baru berhasil dibuat.');
    } finally {
      setSavingRoom(false);
    }
  };

  const handleToggleRoomChat = async (room: CommunityRoom) => {
    if (!authToken || !isAdmin) return;
    const body = toggleCommunityRoomLocal(authToken, room.id, !room.allowUserChat);
    if (body.ok) {
      if (body.rooms) onSetRooms(body.rooms);
      showNotice(
        !room.allowUserChat
          ? `Chat pengguna dibuka di "${room.name}"`
          : `Ruang "${room.name}" diubah ke mode Khusus Admin`
      );
    }
  };

  const handleDeleteRoom = async (roomId: string) => {
    if (!authToken || !isAdmin) return;
    const body = deleteCommunityRoomLocal(authToken, roomId);
    if (!body.ok) {
      setErrorMsg(body.error || 'Gagal menghapus ruang.');
      return;
    }
    if (body.rooms) {
      onSetRooms(body.rooms);
      if (activeRoomId === roomId && body.rooms[0]) {
        setActiveRoomId(body.rooms[0].id);
      }
    }
    showNotice('Ruang komunitas dihapus.');
  };

  const handleCreateEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || !isAdmin) return;
    setErrorMsg(null);
    if (!eventTitle.trim() || !eventDateTime || !eventZoomLink.trim()) {
      setErrorMsg('Isi judul acara, waktu acara, dan link Zoom/Meeting yang valid.');
      return;
    }
    setSavingEvent(true);
    try {
      const body = createCommunityEventLocal(authToken, {
        title: eventTitle.trim(),
        topic: eventTopic.trim() || 'Hidup Teratur, Aman, Disiplin, Berani & Produktif',
        description: eventDesc.trim(),
        eventDateTime: new Date(eventDateTime).toISOString(),
        zoomLink: eventZoomLink.trim(),
        youtubeUrl: eventYoutubeUrl.trim() || undefined,
      });
      if (!body.ok || !body.event) {
        setErrorMsg(body.error || 'Gagal membuat acara komunitas.');
        return;
      }
      onSetEvents((prev) =>
        [body.event!, ...prev].sort(
          (a, b) => Date.parse(a.eventDateTime) - Date.parse(b.eventDateTime)
        )
      );
      setEventTitle('');
      setEventTopic('');
      setEventDesc('');
      setEventDateTime('');
      setEventZoomLink('');
      setEventYoutubeUrl('');
      showNotice('Acara Zoom Komunitas berhasil dijadwalkan & notifikasi dikirim!');
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!authToken || !isAdmin) return;
    if (deleteCommunityEventLocal(authToken, eventId)) {
      onSetEvents((prev) => prev.filter((ev) => ev.id !== eventId));
      showNotice('Acara komunitas dihapus.');
    }
  };

  const handleDownloadArchive = async (
    month: string,
    format: 'xlsx' | 'txt'
  ) => {
    if (!authToken || !isAdmin) return;
    setDownloadingMonth(month);
    try {
      const body = downloadCommunityArchiveLocal(authToken, month);
      if (!body.ok || !body.archive) {
        setErrorMsg(body.error || `Gagal mengunduh rekap bulan ${month}`);
        return;
      }
      const rows = body.archive.messages || [];

      if (format === 'xlsx') {
        const sheetRows = rows.map((m, i) => ({
          No: i + 1,
          Waktu: new Date(m.createdAt).toLocaleString('id-ID'),
          Ruang: m.roomId,
          Pengirim: m.senderName,
          Email: m.senderEmail || '-',
          Peran: m.senderRole,
          Pesan: m.content,
          YouTube: m.youtubeUrl || '-',
        }));
        const ws = XLSX.utils.json_to_sheet(sheetRows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, `Rekap_${month}`);
        XLSX.writeFile(wb, `Rekap_Chat_Komunitas_${month}.xlsx`);
      } else {
        const lines = [
          `REKAP ARSIP CHAT KOMUNITAS KEHIDUPAN YANG BAIK - BULAN ${month}`,
          `Diarsipkan pada: ${new Date(body.archive.archivedAt).toLocaleString('id-ID')}`,
          `Total Pesan: ${rows.length}`,
          '==============================================================',
          ...rows.map(
            (m, i) =>
              `[${i + 1}] ${new Date(m.createdAt).toLocaleString('id-ID')} | Ruang: ${m.roomId} | ${m.senderName} (${m.senderEmail || 'tanpa email'}):\n${m.content}${m.youtubeUrl ? `\nVideo YouTube: ${m.youtubeUrl}` : ''}\n`
          ),
        ].join('\n');
        const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Rekap_Chat_Komunitas_${month}.txt`;
        link.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setDownloadingMonth(null);
    }
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-900">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-orange-300 bg-orange-50 px-4 py-2.5 text-xs font-semibold text-orange-900">
          {errorMsg}
        </div>
      )}

      {/* Community Header & Live Online Counter */}
      <section className="rounded-xl border border-violet-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <HeartHandshake className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                Komunitas Kehidupan yang Baik
              </h2>
              <p className="text-xs text-slate-600">
                Ruang saling berbagi cerita, curhat positif, membangun kebiasaan hidup teratur, aman, disiplin, berani & produktif
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-800">
              <Users className="h-4 w-4 text-blue-600" />
              <span className="tabular-nums">{onlineCount} Pengguna Online</span>
            </div>
            {archiveMonth && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-700">
                <Calendar className="h-3.5 w-3.5 text-violet-600" />
                <span>Siklus Chat: {archiveMonth}</span>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="font-bold text-slate-800">Privasi Nama Anggota</p>
            <p className="text-slate-600 mt-0.5">
              {isAdmin
                ? 'Mode Admin aktif: Anda dapat melihat nama lengkap, email, dan foto profil peserta.'
                : 'Untuk menjaga privasi, nama anggota hanya ditampilkan huruf awal & akhir (tengah disensor) dan tanpa email/foto.'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="font-bold text-slate-800">Ritme Chat Terjaga (10 Menit)</p>
            <p className="text-slate-600 mt-0.5">
              {isAdmin
                ? 'Admin bebas mengirim pesan, video YouTube & memoderasi chat kapan saja.'
                : 'Setiap anggota memiliki jeda 10 menit antar pesan agar curhat & diskusi tetap bermakna dan tertib.'}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="font-bold text-slate-800">Pembersihan Otomatis Bulanan</p>
            <p className="text-slate-600 mt-0.5">
              Seluruh riwayat chat komunitas dibersihkan otomatis tiap akhir bulan. Admin menyimpan rekap arsip hingga 5 bulan terakhir.
            </p>
          </div>
        </div>
      </section>

      {/* Main Chat Area + Zoom Events Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Rooms & Chat */}
        <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
          {/* Room Tabs */}
          <div className="border-b border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <MessageSquare className="h-4 w-4 text-violet-600" />
                <span>Pilih Ruang Komunitas ({rooms.length})</span>
              </p>
              {activeRoom && (
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold ${
                    activeRoom.allowUserChat
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-orange-100 text-orange-800'
                  }`}
                >
                  {activeRoom.allowUserChat
                    ? 'Semua Anggota Bisa Chat'
                    : 'Khusus Informasi Admin (Komentar Ditutup)'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {rooms.map((room) => (
                <div key={room.id} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setActiveRoomId(room.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      activeRoom?.id === room.id
                        ? 'bg-violet-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{room.name}</span>
                    {!room.allowUserChat && <Lock className="h-3 w-3 opacity-80" />}
                  </button>
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleRoomChat(room)}
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                        title={
                          room.allowUserChat
                            ? 'Ubah ke Khusus Admin'
                            : 'Izinkan Semua Chat'
                        }
                      >
                        {room.allowUserChat ? 'Kunci Chat' : 'Buka Chat'}
                      </button>
                      {rooms.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRoom(room.id)}
                          className="rounded border border-rose-200 bg-rose-50 p-1 text-rose-700 hover:bg-rose-100"
                          title="Hapus Ruang"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>

            {activeRoom?.description && (
              <p className="text-[11px] text-slate-600">{activeRoom.description}</p>
            )}
          </div>

          {/* Chat Feed */}
          <div className="p-4 space-y-3 max-h-[500px] min-h-[280px] overflow-y-auto bg-slate-50/40">
            {loadingState && roomMessages.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                Memuat percakapan komunitas...
              </p>
            ) : roomMessages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                Belum ada pesan pada ruang ini bulan ini. Mulailah berbagi kisah atau inspirasi positif!
              </div>
            ) : (
              roomMessages.map((msg) => {
                const ytId = extractYouTubeVideoId(msg.youtubeUrl);
                return (
                  <article
                    key={msg.id}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      msg.senderRole === 'admin'
                        ? 'border-violet-200 bg-violet-50/60'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isAdmin && msg.senderPhotoDataUrl ? (
                          <img
                            src={msg.senderPhotoDataUrl}
                            alt={msg.senderDisplayName}
                            className="h-8 w-8 rounded-full object-cover border border-violet-200 shrink-0"
                          />
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                            {msg.senderRole === 'admin' ? (
                              <ShieldCheck className="h-4 w-4 text-violet-700" />
                            ) : (
                              <UserCircle className="h-4 w-4" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {msg.senderDisplayName}
                            </span>
                            {msg.senderRole === 'admin' && (
                              <span className="rounded bg-violet-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                ADMIN
                              </span>
                            )}
                          </div>
                          {isAdmin && msg.senderEmail && (
                            <p className="text-[10px] text-slate-500 truncate">
                              {msg.senderEmail}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[10px] text-slate-500">
                          {new Date(msg.createdAt).toLocaleString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(msg.id)}
                            className="rounded border border-rose-200 bg-rose-50 p-1 text-rose-700 hover:bg-rose-100"
                            title="Hapus Pesan"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-800 whitespace-pre-line">
                      {msg.content}
                    </p>

                    {ytId && (
                      <div className="aspect-video max-w-md overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
                        <iframe
                          src={`https://www.youtube.com/embed/${ytId}`}
                          title="Video YouTube Komunitas"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="h-full w-full"
                        />
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>

          {/* Chat Composer */}
          <div className="border-t border-slate-200 bg-white p-4">
            {activeRoom && !activeRoom.allowUserChat && !isAdmin ? (
              <div className="rounded-lg border border-orange-200 bg-orange-50 px-4 py-3 text-xs font-medium text-orange-900 flex items-center gap-2">
                <Lock className="h-4 w-4 text-orange-600 shrink-0" />
                <span>
                  Ruang <strong>{activeRoom.name}</strong> hanya untuk pengumuman Admin — komentar anggota dimatikan di ruang ini.
                </span>
              </div>
            ) : (
              <form onSubmit={handleSendMessage} className="space-y-3">
                {!isAdmin && cooldownRemainingSec > 0 && (
                  <div className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-900 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-blue-600" />
                      <span>
                        Batas chat berulang (1 pesan / 10 menit): tunggu sebelum mengirim pesan berikutnya
                      </span>
                    </span>
                    <span className="font-mono font-bold tabular-nums text-blue-700">
                      {cooldownFormatted}
                    </span>
                  </div>
                )}

                <textarea
                  rows={2}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  disabled={!isAdmin && cooldownRemainingSec > 0}
                  placeholder={
                    isAdmin
                      ? 'Tulis pengumuman, motivasi, atau pesan moderasi Admin...'
                      : 'Bagikan cerita positif, progress disiplin, atau curhat membangun Anda (maks 1 pesan per 10 menit)...'
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-900 disabled:bg-slate-100"
                />

                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <Youtube className="h-4 w-4 text-rose-600 shrink-0" />
                    <input
                      type="url"
                      value={chatYoutubeUrl}
                      onChange={(e) => setChatYoutubeUrl(e.target.value)}
                      placeholder="Opsional: Lampirkan link video YouTube (https://youtube.com/...)"
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    {isAdmin
                      ? 'Mengirim sebagai Admin Resmi (tanpa cooldown)'
                      : 'Identitas Anda tampil tersensor aman di ruang publik'}
                  </span>
                  <button
                    type="submit"
                    disabled={
                      sendingChat || (!isAdmin && cooldownRemainingSec > 0)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{sendingChat ? 'Mengirim...' : 'Kirim Pesan'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Right: Upcoming Zoom Meetings & Community Events */}
        <div className="xl:col-span-4 space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
              <Video className="h-5 w-5 text-blue-600" />
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Acara & Zoom Meeting Komunitas
                </h3>
                <p className="text-[11px] text-slate-500">
                  Perkenalan hidup teratur, aman, disiplin, berani & produktif
                </p>
              </div>
            </div>

            {events.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Belum ada agenda Zoom Meeting mendatang.
              </p>
            ) : (
              <div className="space-y-3">
                {events.map((ev) => {
                  const ytId = extractYouTubeVideoId(ev.youtubeUrl);
                  return (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-[10px] font-bold text-blue-700">
                            {new Date(ev.eventDateTime).toLocaleString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                          <h4 className="font-display text-sm font-bold text-slate-900">
                            {ev.title}
                          </h4>
                          <p className="text-[11px] font-semibold text-violet-700">
                            Topik: {ev.topic}
                          </p>
                        </div>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(ev.id)}
                            className="rounded border border-rose-200 bg-rose-50 p-1 text-rose-700 hover:bg-rose-100 shrink-0"
                            title="Hapus Acara"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {ev.description && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {ev.description}
                        </p>
                      )}

                      {ytId && (
                        <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
                          <iframe
                            src={`https://www.youtube.com/embed/${ytId}`}
                            title={ev.title}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                            className="h-full w-full"
                          />
                        </div>
                      )}

                      <a
                        href={ev.zoomLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <Video className="h-3.5 w-3.5" />
                        <span>Gabung Zoom Meeting</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Admin Control Center inside Community */}
      {isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Create Room */}
          <section className="rounded-xl border border-violet-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <Plus className="h-4 w-4 text-violet-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Admin: Buat Ruang Komunitas Baru
              </h3>
            </div>
            <form onSubmit={handleCreateRoom} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700">Nama Ruang</label>
                <input
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Contoh: Curhat & Solusi Produktif"
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={newRoomDesc}
                  onChange={(e) => setNewRoomDesc(e.target.value)}
                  placeholder="Keterangan topik ruang..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newRoomAllowChat}
                  onChange={(e) => setNewRoomAllowChat(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-violet-600"
                />
                <span>Izinkan Semua Pengguna Premium Chat (Matikan jika Khusus Admin)</span>
              </label>
              <button
                type="submit"
                disabled={savingRoom}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{savingRoom ? 'Menyimpan...' : 'Buat Ruang Komunitas'}</span>
              </button>
            </form>
          </section>

          {/* Create Zoom / Meet Event */}
          <section className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <Sparkles className="h-4 w-4 text-blue-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Admin: Jadwalkan Acara Zoom Meeting Komunitas
              </h3>
            </div>
            <form onSubmit={handleCreateEvent} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700">Judul Acara</label>
                  <input
                    type="text"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    placeholder="Sesi Perkenalan & Sharing..."
                    required
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700">Waktu Mulai</label>
                  <input
                    type="datetime-local"
                    value={eventDateTime}
                    onChange={(e) => setEventDateTime(e.target.value)}
                    required
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700">Topik Utama</label>
                <input
                  type="text"
                  value={eventTopic}
                  onChange={(e) => setEventTopic(e.target.value)}
                  placeholder="Hidup Teratur, Aman, Disiplin, Berani & Produktif"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700">Link Zoom / Google Meet</label>
                <input
                  type="url"
                  value={eventZoomLink}
                  onChange={(e) => setEventZoomLink(e.target.value)}
                  placeholder="https://zoom.us/j/... atau https://meet.google.com/..."
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700">
                  Link Video YouTube (Opsional)
                </label>
                <input
                  type="url"
                  value={eventYoutubeUrl}
                  onChange={(e) => setEventYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700">Keterangan Acara</label>
                <textarea
                  rows={2}
                  value={eventDesc}
                  onChange={(e) => setEventDesc(e.target.value)}
                  placeholder="Catatan agenda perkenalan, curhat & konsultasi..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={savingEvent}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Video className="h-3.5 w-3.5" />
                <span>{savingEvent ? 'Menyimpan...' : 'Publikasikan Acara Zoom'}</span>
              </button>
            </form>
          </section>

          {/* Admin 5-Month Archive Download Section */}
          <section className="lg:col-span-2 rounded-xl border border-orange-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <Archive className="h-5 w-5 text-orange-600" />
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Admin: Rekap & Unduhan Arsip Chat Komunitas (Simpanan 5 Bulan Terakhir)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Chat pengguna dibersihkan otomatis setiap akhir bulan, namun Admin tetap dapat mengunduh rekap hingga 5 bulan ke belakang.
                  </p>
                </div>
              </div>
            </div>

            {archives.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Belum ada arsip bulanan sebelumnya (arsip otomatis terbentuk setiap pergantian bulan).
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                {archives.map((arch) => (
                  <div
                    key={arch.month}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono text-sm font-bold text-slate-900">
                        Bulan {arch.month}
                      </p>
                      <p className="text-slate-600">
                        {arch.messageCount} pesan tersimpan
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={downloadingMonth === arch.month}
                        onClick={() => handleDownloadArchive(arch.month, 'xlsx')}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>.xlsx</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingMonth === arch.month}
                        onClick={() => handleDownloadArchive(arch.month, 'txt')}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>.txt</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
