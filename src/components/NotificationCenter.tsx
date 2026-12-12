import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Cake,
  Calendar,
  CalendarClock,
  CheckCircle2,
  GraduationCap,
  Megaphone,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DAY_LABELS, getTodayIsoDate } from '../constants/defaults';
import {
  AdminAnnouncement,
  AuthUser,
  CommunityEvent,
  DayOfWeek,
  LifeManagementData,
} from '../types';
import {
  extractYouTubeVideoId,
  NotificationSoundHandle,
  playFiveSecondNotificationChime,
} from '../utils/notificationSound';
import { getBirthdaySummary } from './ProfileModule';

export interface ActivePopupAlert {
  id: string;
  kind: 'schedule' | 'masterplan' | 'exam' | 'event' | 'announcement' | 'birthday';
  title: string;
  subtitle: string;
  timeLabel: string;
  zoomLink?: string | null;
  youtubeUrl?: string | null;
}

interface NotificationCenterProps {
  user: AuthUser;
  data: LifeManagementData | null;
  announcements: AdminAnnouncement[];
  communityEvents: CommunityEvent[];
  loginPopupOpen: boolean;
  onCloseLoginPopup: () => void;
  liveAlerts: ActivePopupAlert[];
  onPushLiveAlert: (alert: ActivePopupAlert) => void;
  onDismissLiveAlert: (id: string) => void;
  onNavigateTab: (
    tab: 'overview' | 'schedule' | 'academic' | 'masterplan' | 'community' | 'profile'
  ) => void;
}

function getTodayDayKey(): DayOfWeek {
  const jsDay = new Date().getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const map: DayOfWeek[] = [
    'minggu',
    'senin',
    'selasa',
    'rabu',
    'kamis',
    'jumat',
    'sabtu',
  ];
  return map[jsDay] || 'senin';
}

function parseMinutes(hhmm: string): number | null {
  const match = hhmm.trim().match(/^(\d{1,2})[:.](\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function NotificationCenter({
  user,
  data,
  announcements,
  communityEvents,
  loginPopupOpen,
  onCloseLoginPopup,
  liveAlerts,
  onPushLiveAlert,
  onDismissLiveAlert,
  onNavigateTab,
}: NotificationCenterProps) {
  const [soundPlaying, setSoundPlaying] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [zoomedPhoto, setZoomedPhoto] = useState<{
    src: string;
    title: string;
  } | null>(null);
  const soundRef = useRef<NotificationSoundHandle | null>(null);
  const firedKeysRef = useRef<Set<string>>(new Set());
  const loginChimePlayedRef = useRef(false);

  const stopSound = useCallback(() => {
    soundRef.current?.stop();
    soundRef.current = null;
    setSoundPlaying(false);
  }, []);

  const triggerFiveSecondChime = useCallback(async () => {
    stopSound();
    const handle = playFiveSecondNotificationChime(0.18);
    soundRef.current = handle;
    setSoundPlaying(true);
    const ok = await handle.played;
    if (!ok) {
      setSoundPlaying(false);
      setAutoplayBlocked(true);
    } else {
      setAutoplayBlocked(false);
      window.setTimeout(() => {
        setSoundPlaying(false);
      }, 5100);
    }
  }, [stopSound]);

  useEffect(() => {
    return () => {
      stopSound();
    };
  }, [stopSound]);

  // Play 5-second sound once when login pop-up opens
  useEffect(() => {
    if (loginPopupOpen && !loginChimePlayedRef.current) {
      loginChimePlayedRef.current = true;
      void triggerFiveSecondChime();
    }
    if (!loginPopupOpen) {
      loginChimePlayedRef.current = false;
    }
  }, [loginPopupOpen, triggerFiveSecondChime]);

  // Play 5-second sound whenever a new live alert arrives
  const latestAlertId = liveAlerts[0]?.id || null;
  const lastAlertPlayedRef = useRef<string | null>(null);
  useEffect(() => {
    if (latestAlertId && latestAlertId !== lastAlertPlayedRef.current) {
      lastAlertPlayedRef.current = latestAlertId;
      void triggerFiveSecondChime();
    }
  }, [latestAlertId, triggerFiveSecondChime]);

  // Real-time schedule, Master Plan, UTS/UAS, Birthday, & Community Zoom Event watcher
  useEffect(() => {
    if (!data) return;

    const checkSchedulesAndEvents = () => {
      const now = new Date();
      const todayIso = getTodayIsoDate();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const todayKey = getTodayDayKey();

      // 1. Daily schedule rows whose start time matches right now (0..2 minute window)
      const daySchedule = data.schedule.daySchedules[todayKey];
      if (daySchedule) {
        for (const row of daySchedule.rows) {
          if (row.completed) continue;
          const startPart = row.time.split(/[-–]/)[0]?.trim() || '';
          const mins = parseMinutes(startPart);
          if (mins === null) continue;
          if (nowMinutes >= mins && nowMinutes <= mins + 1) {
            const key = `sched-${todayIso}-${row.id}`;
            if (!firedKeysRef.current.has(key)) {
              firedKeysRef.current.add(key);
              onPushLiveAlert({
                id: key,
                kind: 'schedule',
                title: `Pengingat Jadwal Hari Ini: ${row.mainActivity}`,
                subtitle: `${row.workStudyShift ? `${row.workStudyShift} · ` : ''}${row.productivityTarget || 'Waktunya menjalankan jadwal Anda sesuai rencana.'}`,
                timeLabel: `Pukul ${row.time}`,
              });
            }
          }
        }
      }

      // 2. Master Plan calendar reminders due today at reminderTime
      for (const pillar of data.masterPlan) {
        if (!pillar.targetDate || pillar.targetDate !== todayIso) continue;
        const mins = parseMinutes(pillar.reminderTime || '08:00') ?? 480;
        if (nowMinutes >= mins && nowMinutes <= mins + 2) {
          const key = `mp-${todayIso}-${pillar.key}`;
          if (!firedKeysRef.current.has(key)) {
            firedKeysRef.current.add(key);
            onPushLiveAlert({
              id: key,
              kind: 'masterplan',
              title: `Peringatan Rencana Induk: ${pillar.titleId}`,
              subtitle: pillar.calendarNote || pillar.vision,
              timeLabel: `${pillar.targetDate} · ${pillar.reminderTime || '08:00'}`,
            });
          }
        }
      }

      // 3. Upcoming Community Zoom events (within 15 minutes before start up to 5 minutes after)
      for (const ev of communityEvents) {
        const ts = Date.parse(ev.eventDateTime);
        if (!Number.isFinite(ts)) continue;
        const diffMinutes = (ts - now.getTime()) / 60000;
        if (diffMinutes <= 15 && diffMinutes >= -5) {
          const key = `event-${ev.id}`;
          if (!firedKeysRef.current.has(key)) {
            firedKeysRef.current.add(key);
            onPushLiveAlert({
              id: key,
              kind: 'event',
              title: `Acara Komunitas Segera Dimulai: ${ev.title}`,
              subtitle: ev.topic || ev.description,
              timeLabel: new Date(ts).toLocaleString('id-ID'),
              zoomLink: ev.zoomLink,
              youtubeUrl: ev.youtubeUrl,
            });
          }
        }
      }
    };

    checkSchedulesAndEvents();
    const interval = window.setInterval(checkSchedulesAndEvents, 15000);
    return () => window.clearInterval(interval);
  }, [data, communityEvents, onPushLiveAlert]);

  const loginSummary = useMemo(() => {
    const todayIso = getTodayIsoDate();
    const todayKey = getTodayDayKey();
    const dayLabel =
      DAY_LABELS.find((d) => d.key === todayKey)?.id || 'Hari Ini';
    const todayRows =
      data?.schedule.daySchedules[todayKey]?.rows.filter((r) => !r.completed) || [];
    const upcomingExams =
      data?.academic.examSchedules?.filter((ex) => ex.examDate >= todayIso) || [];
    const pendingAssignments =
      data?.academic.assignments.filter((a) => !a.completed) || [];
    const upcomingMasterPlans =
      data?.masterPlan.filter(
        (p) => p.targetDate && p.targetDate >= todayIso
      ) || [];
    const upcomingEvents = communityEvents.filter(
      (ev) => Date.parse(ev.eventDateTime) >= Date.now() - 3600_000
    );
    const birthday = getBirthdaySummary(user.birthDate);

    return {
      dayLabel,
      todayRows,
      upcomingExams,
      pendingAssignments,
      upcomingMasterPlans,
      upcomingEvents,
      birthday,
    };
  }, [data, communityEvents, user.birthDate]);

  const currentAlert = !loginPopupOpen ? liveAlerts[0] || null : null;

  return (
    <>
      {/* 1. Initial Login Welcome & Alert Pop-up */}
      {loginPopupOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Pemberitahuan & Ringkasan Jadwal Awal Login"
        >
          <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-violet-300 bg-white shadow-xl">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-violet-50 via-blue-50 to-orange-50 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
                  <Bell className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                    Selamat Datang, {user.username}!
                  </h2>
                  <p className="text-xs text-slate-600">
                    Pemberitahuan pengumuman Admin, jadwal hari ini, ujian UTS/UAS, Rencana Induk & acara Zoom
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    soundPlaying ? stopSound() : void triggerFiveSecondChime()
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    soundPlaying
                      ? 'bg-orange-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {soundPlaying ? (
                    <>
                      <VolumeX className="h-3.5 w-3.5" />
                      <span>Hentikan Suara</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-violet-600" />
                      <span>Putar Notif (5 dtk)</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSound();
                    onCloseLoginPopup();
                  }}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                  aria-label="Tutup Pop-up"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {autoplayBlocked && !soundPlaying && (
              <div className="border-b border-blue-200 bg-blue-50 px-5 py-2 text-[11px] font-medium text-blue-900 flex items-center justify-between gap-2">
                <span>
                  Browser memblokir suara otomatis sebelum klik — klik tombol &ldquo;Putar Notif (5 dtk)&rdquo; untuk mendengar nada notifikasi 5 detik.
                </span>
                <button
                  type="button"
                  onClick={() => void triggerFiveSecondChime()}
                  className="rounded bg-blue-600 px-2.5 py-1 font-semibold text-white whitespace-nowrap shrink-0"
                >
                  Putar 5 dtk
                </button>
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {/* Birthday Notice */}
              {loginSummary.birthday && loginSummary.birthday.daysUntilNext <= 5 && (
                <div className="rounded-xl border border-orange-300 bg-orange-50/70 p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Cake className="h-5 w-5 text-orange-600 shrink-0" />
                    <div>
                      <p className="font-bold text-slate-900">
                        {loginSummary.birthday.isBirthdayToday
                          ? `Selamat Ulang Tahun ke-${loginSummary.birthday.age}!`
                          : `H-${loginSummary.birthday.daysUntilNext} Menuju Ulang Tahun Anda!`}
                      </p>
                      <p className="text-slate-600">
                        Kartu ucapan spesial sudah terbuka di halaman Profil Saya dan siap dicetak/diunduh.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopSound();
                      onCloseLoginPopup();
                      onNavigateTab('profile');
                    }}
                    className="rounded-lg bg-orange-600 px-3 py-1.5 font-semibold text-white whitespace-nowrap"
                  >
                    Buka Ucapan
                  </button>
                </div>
              )}

              {/* Latest Admin Announcement */}
              {announcements.length > 0 && (
                <div className="rounded-xl border border-orange-200 bg-slate-50 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Megaphone className="h-4 w-4 text-orange-600" />
                      <span>Pengumuman Terbaru Admin ({announcements.length})</span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-500">
                      {new Date(announcements[0].createdAt).toLocaleDateString('id-ID')}
                    </span>
                  </div>
                  <p className="font-display text-sm font-bold text-slate-900">
                    {announcements[0].title}
                  </p>
                  {announcements[0].photoDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setZoomedPhoto({
                          src: announcements[0].photoDataUrl!,
                          title: announcements[0].title,
                        })
                      }
                      className="block w-full text-left"
                      title="Klik untuk memperbesar foto"
                    >
                      <img
                        src={announcements[0].photoDataUrl}
                        alt={announcements[0].title}
                        className="w-auto max-w-full max-h-72 h-auto rounded-lg border border-slate-200 object-contain bg-white"
                      />
                    </button>
                  )}
                  {(() => {
                    const ytId = extractYouTubeVideoId(announcements[0].youtubeUrl);
                    if (!ytId) return null;
                    return (
                      <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
                        <iframe
                          src={`https://www.youtube.com/embed/${ytId}`}
                          title={announcements[0].title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="h-full w-full"
                        />
                      </div>
                    );
                  })()}
                  <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                    {announcements[0].content}
                  </p>
                </div>
              )}

              {/* Today's Schedule */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <CalendarClock className="h-4 w-4 text-blue-600" />
                    <span>
                      Jadwal {loginSummary.dayLabel} ({loginSummary.todayRows.length} aktif)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopSound();
                      onCloseLoginPopup();
                      onNavigateTab('schedule');
                    }}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    Buka Jadwal
                  </button>
                </div>
                {loginSummary.todayRows.length === 0 ? (
                  <p className="text-slate-500">Semua jadwal hari ini sudah selesai atau kosong.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {loginSummary.todayRows.slice(0, 4).map((row) => (
                      <li
                        key={row.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5"
                      >
                        <span className="font-medium text-slate-800 truncate">
                          {row.mainActivity}
                        </span>
                        <span className="font-mono font-semibold text-blue-700 shrink-0 tabular-nums">
                          {row.time}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Exams & Assignments + Master Plan Calendar + Zoom Events */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <GraduationCap className="h-4 w-4 text-orange-600" />
                      <span>Ujian & Tugas Kuliah</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        stopSound();
                        onCloseLoginPopup();
                        onNavigateTab('academic');
                      }}
                      className="font-semibold text-orange-600 hover:underline"
                    >
                      Lihat
                    </button>
                  </div>
                  <p className="text-slate-600">
                    • <strong>{loginSummary.upcomingExams.length}</strong> jadwal UTS/UAS mendatang
                  </p>
                  <p className="text-slate-600">
                    • <strong>{loginSummary.pendingAssignments.length}</strong> tugas belum selesai
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Calendar className="h-4 w-4 text-violet-600" />
                      <span>Kalender Rencana Induk</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        stopSound();
                        onCloseLoginPopup();
                        onNavigateTab('masterplan');
                      }}
                      className="font-semibold text-violet-700 hover:underline"
                    >
                      Lihat
                    </button>
                  </div>
                  {loginSummary.upcomingMasterPlans.length === 0 ? (
                    <p className="text-slate-500">Belum ada pengingat kalender terdekat.</p>
                  ) : (
                    <ul className="space-y-1">
                      {loginSummary.upcomingMasterPlans.slice(0, 2).map((p) => (
                        <li key={p.key} className="truncate text-slate-700">
                          • <strong>{p.targetDate}</strong>: {p.titleId}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Community Zoom Events */}
              {loginSummary.upcomingEvents.length > 0 && (
                <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-violet-900">
                      <Video className="h-4 w-4 text-violet-700" />
                      <span>Acara Komunitas & Zoom Meeting</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        stopSound();
                        onCloseLoginPopup();
                        onNavigateTab('community');
                      }}
                      className="font-semibold text-violet-700 hover:underline"
                    >
                      Buka Komunitas
                    </button>
                  </div>
                  {loginSummary.upcomingEvents.slice(0, 2).map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-violet-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{ev.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {new Date(ev.eventDateTime).toLocaleString('id-ID')}
                        </p>
                      </div>
                      {ev.zoomLink && (
                        <a
                          href={ev.zoomLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg bg-violet-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-violet-700"
                        >
                          Buka Zoom
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  stopSound();
                  onCloseLoginPopup();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Mengerti & Mulai Aktivitas</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Real-time Schedule / Event / New Announcement Pop-up Alert */}
      {currentAlert && (
        <div
          className="fixed bottom-4 right-4 z-50 w-full max-w-md rounded-2xl border-2 border-orange-400 bg-white p-5 shadow-2xl space-y-3"
          role="alertdialog"
          aria-label="Notifikasi Jadwal & Acara"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-orange-600">
                  Peringatan Jadwal / Acara · {currentAlert.timeLabel}
                </p>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  {currentAlert.title}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                stopSound();
                onDismissLiveAlert(currentAlert.id);
              }}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Tutup Peringatan"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="text-xs leading-relaxed text-slate-700">
            {currentAlert.subtitle}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                soundPlaying ? stopSound() : void triggerFiveSecondChime()
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              {soundPlaying ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-orange-600" />
                  <span>Matikan Suara</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-violet-600" />
                  <span>Putar Suara (5 dtk)</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-2">
              {currentAlert.zoomLink && (
                <a
                  href={currentAlert.zoomLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                >
                  Gabung Zoom
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  stopSound();
                  onDismissLiveAlert(currentAlert.id);
                }}
                className="rounded-lg bg-orange-600 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-orange-700"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-size Photo Lightbox inside Notification Center */}
      {zoomedPhoto && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4"
          onClick={() => setZoomedPhoto(null)}
        >
          <div
            className="relative max-h-[92vh] max-w-[92vw] overflow-auto rounded-xl bg-white p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedPhoto(null)}
              className="absolute right-3 top-3 rounded-full bg-slate-900/80 p-1.5 text-white hover:bg-slate-900"
              aria-label="Tutup Foto"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={zoomedPhoto.src}
              alt={zoomedPhoto.title}
              className="max-h-[86vh] w-auto h-auto object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </>
  );
}
