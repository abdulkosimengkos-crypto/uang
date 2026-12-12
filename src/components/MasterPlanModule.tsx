import { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Edit3,
  Lock,
  Plus,
  Save,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { getTodayIsoDate } from '../constants/defaults';
import { MasterPlanPillar } from '../types';
import { ConfirmModal } from './ConfirmModal';

interface MasterPlanModuleProps {
  pillars: MasterPlanPillar[];
  onSavePillars: (next: MasterPlanPillar[]) => Promise<void>;
  onSyncCalendar: (pillarsToSync: MasterPlanPillar[]) => Promise<MasterPlanPillar[]>;
  isOnline: boolean;
  googleConnected: boolean;
  saving: boolean;
  isBasicTier?: boolean;
  onOpenProfile?: () => void;
}

const ACCENT_PALETTE = [
  'text-blue-600',
  'text-orange-600',
  'text-violet-700',
  'text-blue-600',
  'text-violet-700',
  'text-orange-600',
];

const WEEKDAY_HEADERS = [
  { id: 'Min', en: 'Sun' },
  { id: 'Sen', en: 'Mon' },
  { id: 'Sel', en: 'Tue' },
  { id: 'Rab', en: 'Wed' },
  { id: 'Kam', en: 'Thu' },
  { id: 'Jum', en: 'Fri' },
  { id: 'Sab', en: 'Sat' },
];

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function toIsoDate(year: number, monthZeroIdx: number, day: number): string {
  const mm = String(monthZeroIdx + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function MasterPlanModule({
  pillars,
  onSavePillars,
  onSyncCalendar,
  isOnline,
  googleConnected,
  saving,
  isBasicTier = false,
  onOpenProfile,
}: MasterPlanModuleProps) {
  const todayIso = getTodayIsoDate();
  const [local, setLocal] = useState<MasterPlanPillar[]>(pillars);
  // Locked by default after save; user clicks "Edit" at the top to unlock editing
  const [isEditing, setIsEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmCalOpen, setConfirmCalOpen] = useState(false);
  const [syncingCal, setSyncingCal] = useState(false);

  // Monthly calendar navigation & selected date state
  const initialDateObj = new Date(`${todayIso}T00:00:00`);
  const [calYear, setCalYear] = useState(initialDateObj.getFullYear());
  const [calMonth, setCalMonth] = useState(initialDateObj.getMonth()); // 0..11
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  // Quick calendar reminder creation on selectedDate (only active when unlocked in Edit mode)
  const [quickTitle, setQuickTitle] = useState('');
  const [quickWarningNote, setQuickWarningNote] = useState('');
  const [quickTime, setQuickTime] = useState('08:00');

  useEffect(() => {
    setLocal(pillars);
  }, [pillars]);

  const showTempNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const updatePillar = (
    key: string,
    field:
      | 'titleId'
      | 'titleEn'
      | 'vision'
      | 'milestones'
      | 'commitmentRule'
      | 'targetDate'
      | 'reminderTime'
      | 'calendarNote',
    value: string
  ) => {
    if (!isEditing) return;
    const today = getTodayIsoDate();
    setLocal((prev) =>
      prev.map((p) =>
        p.key === key ? { ...p, [field]: value, updatedAt: today } : p
      )
    );
  };

  const handleAddColumn = () => {
    const today = getTodayIsoDate();
    const newIndex = local.length + 1;
    const newPillar: MasterPlanPillar = {
      key: `custom-${Date.now()}`,
      isCore: false,
      titleId: `Pilar Tambahan ${newIndex}`,
      titleEn: `Custom Pillar ${newIndex}`,
      vision:
        'Tuliskan visi jangka panjang Anda untuk kolom baru ini / Write your long-term vision here.',
      milestones:
        'Langkah nyata dan target terukur / Actionable steps and milestones.',
      commitmentRule: 'Aturan disiplin harian / Daily commitment rule.',
      targetDate: selectedDate || today,
      reminderTime: '09:00',
      calendarNote: 'Peringatan Evaluasi Pilar / Pillar Check-in',
      calendarEventId: null,
      updatedAt: today,
    };
    setLocal((prev) => [...prev, newPillar]);
    setIsEditing(true);
  };

  const handleAddCalendarReminderForDate = () => {
    if (!isEditing) return;
    const titleClean =
      quickTitle.trim() || `Peringatan Tanggal ${selectedDate}`;
    const noteClean =
      quickWarningNote.trim() || 'Peringatan penting Rencana Induk Hidup';
    const today = getTodayIsoDate();

    const newReminderPillar: MasterPlanPillar = {
      key: `cal-${Date.now()}`,
      isCore: false,
      titleId: titleClean,
      titleEn: titleClean,
      vision: noteClean,
      milestones: `Jadwal peringatan pada ${selectedDate} pukul ${quickTime}.`,
      commitmentRule: noteClean,
      targetDate: selectedDate,
      reminderTime: quickTime || '08:00',
      calendarNote: noteClean,
      calendarEventId: null,
      updatedAt: today,
    };
    setLocal((prev) => [...prev, newReminderPillar]);
    setQuickTitle('');
    setQuickWarningNote('');
    showTempNotice(
      `Peringatan "${noteClean}" ditambahkan pada ${selectedDate}. Klik "Simpan & Kunci" atau "Update ke Google Calendar".`
    );
  };

  const handleDeleteCustomPillar = (key: string) => {
    if (!isEditing) return;
    setLocal((prev) => prev.filter((p) => p.key !== key));
  };

  const handleSaveAndLock = async () => {
    await onSavePillars(local);
    setIsEditing(false);
    showTempNotice(
      'Rencana Induk & Kalender disimpan & dikunci. Klik "Edit" di atas jika ingin mengubah kembali / Saved & locked.'
    );
  };

  const handleConfirmCalendarSync = async () => {
    if (!isOnline) {
      setConfirmCalOpen(false);
      showTempNotice(
        'Update Google Calendar membutuhkan koneksi internet / Updating Google Calendar requires internet.'
      );
      return;
    }
    setSyncingCal(true);
    try {
      const updated = await onSyncCalendar(local);
      setLocal(updated);
      setIsEditing(false);
      showTempNotice(
        'Target & Peringatan Rencana Induk berhasil disinkronkan ke Google Calendar / Synced to Google Calendar!'
      );
    } catch (err) {
      showTempNotice(
        err instanceof Error
          ? err.message
          : 'Gagal memperbarui Google Calendar / Failed to update Google Calendar'
      );
    } finally {
      setSyncingCal(false);
      setConfirmCalOpen(false);
    }
  };

  // Map dateStr -> list of pillars scheduled on that date
  const eventsByDate = useMemo(() => {
    const map = new Map<string, MasterPlanPillar[]>();
    for (const p of local) {
      if (!p.targetDate) continue;
      const arr = map.get(p.targetDate) || [];
      arr.push(p);
      map.set(p.targetDate, arr);
    }
    return map;
  }, [local]);

  // Build monthly calendar grid cells
  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(calYear, calMonth, 1).getDay(); // 0=Sun..6=Sat
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{
      dateStr: string | null;
      dayNum: number | null;
    }> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        dateStr: toIsoDate(calYear, calMonth, d),
        dayNum: d,
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateStr: null, dayNum: null });
    }
    return cells;
  }, [calYear, calMonth]);

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalYear((y) => y - 1);
      setCalMonth(11);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalYear((y) => y + 1);
      setCalMonth(0);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const d = new Date(`${todayIso}T00:00:00`);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
    setSelectedDate(todayIso);
  };

  const selectedDatePillars = eventsByDate.get(selectedDate) || [];
  const datedPillarsCount = local.filter((p) => Boolean(p.targetDate)).length;
  const syncedCalendarCount = local.filter((p) =>
    Boolean(p.calendarEventId)
  ).length;

  const selectedDateFormatted = useMemo(() => {
    try {
      return new Date(`${selectedDate}T00:00:00`).toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return selectedDate;
    }
  }, [selectedDate]);

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs font-semibold text-violet-900">
          {notice}
        </div>
      )}

      {/* Top Action Bar with Edit, Add Column, Save & Lock, and Google Calendar Update */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Rencana Induk & Filosofi Hidup ({local.length} Pilar) / Life Master Plan
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? 'Mode Edit Aktif — ubah isi pilar, kalender bulanan & keterangan peringatan lalu klik Simpan & Kunci'
                  : 'Mode Terkunci (Tersimpan) — klik tombol "Edit" di atas untuk mengubah isi atau menambah kolom'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 whitespace-nowrap"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Rencana Induk / Edit</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleAddColumn}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Kolom / Add Pillar</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveAndLock}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan & Kunci / Save & Lock'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                if (isBasicTier) {
                  if (onOpenProfile) onOpenProfile();
                  return;
                }
                setConfirmCalOpen(true);
              }}
              disabled={!isBasicTier && (!isOnline || syncingCal || datedPillarsCount === 0)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
            >
              {isBasicTier ? <Lock className="h-3.5 w-3.5" /> : <Calendar className="h-3.5 w-3.5" />}
              <span>
                {isBasicTier
                  ? 'Google Calendar (Khusus Premium)'
                  : syncingCal
                    ? 'Mengirim ke Calendar...'
                    : 'Update ke Google Calendar'}
              </span>
            </button>
          </div>
        </div>

        {/* Status Bar: Lock State + Calendar Online Guard */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
          <div className="flex items-center gap-2">
            {isEditing ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-orange-700">
                <Edit3 className="h-3.5 w-3.5" />
                Sedang Diedit (Belum Dikunci) / Editing Unlocked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-semibold text-violet-700">
                <Lock className="h-3.5 w-3.5" />
                Tersimpan & Terkunci / Saved & Locked
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {!isOnline ? (
              <span className="inline-flex items-center gap-1 text-orange-700 font-medium">
                <WifiOff className="h-3.5 w-3.5" />
                Offline — Update ke Google Calendar butuh internet
              </span>
            ) : googleConnected ? (
              <span className="inline-flex items-center gap-1 text-blue-700 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {syncedCalendarCount}/{datedPillarsCount} jadwal & peringatan tersinkron ke Google Calendar
              </span>
            ) : (
              <span className="text-slate-500">
                Klik &ldquo;Update ke Google Calendar&rdquo; untuk menyinkronkan jadwal & peringatan
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Monthly Calendar + Event Warning Details Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Monthly Calendar Grid */}
        <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Calendar className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Kalender Bulanan & Peringatan Hari / Monthly Calendar ({MONTH_NAMES_ID[calMonth]} {calYear})
                </h3>
                <p className="text-xs text-slate-500">
                  {MONTH_NAMES_EN[calMonth]} {calYear} — Klik tanggal untuk melihat peringatan hari apa & jadwal Google Calendar
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50"
                aria-label="Bulan Sebelumnya / Previous Month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleJumpToday}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                Hari Ini / Today
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50"
                aria-label="Bulan Berikutnya / Next Month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAY_HEADERS.map((w) => (
              <div
                key={w.id}
                className="py-1 text-[11px] font-bold text-slate-500"
              >
                <span>{w.id}</span>{' '}
                <span className="hidden sm:inline font-normal text-slate-400">
                  / {w.en}
                </span>
              </div>
            ))}
          </div>

          {/* Calendar Month Grid */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.dateStr || !cell.dayNum) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="min-h-[72px] rounded-lg bg-slate-50/50 border border-transparent"
                  />
                );
              }
              const dayEvents = eventsByDate.get(cell.dateStr) || [];
              const isToday = cell.dateStr === todayIso;
              const isSelected = cell.dateStr === selectedDate;
              const hasSyncedEvent = dayEvents.some((e) => Boolean(e.calendarEventId));

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr!)}
                  className={`min-h-[76px] rounded-lg border p-1.5 text-left flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-violet-600 bg-violet-50/70 ring-1 ring-violet-500'
                      : dayEvents.length > 0
                        ? 'border-blue-200 bg-blue-50/30 hover:border-blue-400'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded px-1 font-mono text-xs font-bold tabular-nums ${
                        isToday
                          ? 'bg-violet-600 text-white'
                          : isSelected
                            ? 'text-violet-800'
                            : 'text-slate-800'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {dayEvents.length > 0 && (
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          hasSyncedEvent ? 'bg-blue-600' : 'bg-orange-500'
                        }`}
                        title={
                          hasSyncedEvent
                            ? 'Tersinkron ke Google Calendar'
                            : 'Belum disinkron ke Google Calendar'
                        }
                      />
                    )}
                  </div>

                  {dayEvents.length > 0 && (
                    <div className="mt-1 space-y-0.5 w-full overflow-hidden">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <div
                          key={ev.key}
                          className={`truncate rounded px-1 py-0.5 text-[10px] font-semibold ${
                            ev.calendarEventId
                              ? 'bg-blue-100 text-blue-900'
                              : 'bg-orange-100 text-orange-900'
                          }`}
                          title={`${ev.titleId}${ev.calendarNote ? ` — ${ev.calendarNote}` : ''}`}
                        >
                          {ev.calendarNote?.trim() || ev.titleId}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <p className="text-[10px] font-mono font-semibold text-violet-700 px-0.5">
                          +{dayEvents.length - 2} lagi
                        </p>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
              <span>Sudah Sinkron ke Google Calendar / Synced</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
              <span>Ada Peringatan Lokal (Belum Sync Calendar)</span>
            </span>
          </div>
        </div>

        {/* Selected Date Warnings & Google Calendar Detail Panel */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-violet-700">
                Peringatan & Keterangan Hari / Day Alerts
              </p>
              <h3 className="font-display text-sm font-bold text-slate-900 mt-0.5">
                {selectedDateFormatted}
              </h3>
              <p className="font-mono text-[11px] text-slate-500">
                {selectedDate}
              </p>
            </div>
            <BellRing className="h-4 w-4 text-orange-600 shrink-0 mt-1" />
          </div>

          {selectedDatePillars.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-500">
              Belum ada peringatan atau target Rencana Induk pada tanggal ini / No reminders scheduled on this date.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {selectedDatePillars.map((ev) => (
                <div
                  key={ev.key}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-slate-900">
                      {ev.titleId}
                    </p>
                    <span className="font-mono text-[11px] font-semibold text-blue-700 shrink-0">
                      {ev.reminderTime || '08:00'}
                    </span>
                  </div>
                  <p className="text-slate-700 font-medium">
                    Peringatan / Hari Apa:{' '}
                    <span className="text-slate-900">
                      {ev.calendarNote?.trim() || ev.commitmentRule}
                    </span>
                  </p>
                  <p className="text-[11px] font-medium">
                    {ev.calendarEventId ? (
                      <span className="text-blue-700">
                        ✓ Tersinkron ke Google Calendar (Notifikasi aktif)
                      </span>
                    ) : (
                      <span className="text-orange-700">
                        • Belum dikirim ke Google Calendar — klik &ldquo;Update ke Google Calendar&rdquo;
                      </span>
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Add Reminder for Selected Date (when unlocked in Edit mode) */}
          {isEditing ? (
            <div className="rounded-lg border border-violet-200 bg-violet-50/50 p-3.5 space-y-2.5 text-xs">
              <p className="font-bold text-violet-900">
                Tambah Peringatan di {selectedDate} / Add Reminder
              </p>
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="Judul agenda (cth: Evaluasi Bulanan)"
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
              <input
                type="text"
                value={quickWarningNote}
                onChange={(e) => setQuickWarningNote(e.target.value)}
                placeholder="Keterangan peringatan hari apa? (cth: Hari Bayar UKT / Sidang)"
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={quickTime}
                  onChange={(e) => setQuickTime(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
                <button
                  type="button"
                  onClick={handleAddCalendarReminderForDate}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Peringatan</span>
                </button>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              Untuk menambah atau mengubah keterangan peringatan pada tanggal tertentu, klik tombol{' '}
              <strong className="text-violet-700">Edit Rencana Induk</strong> di atas.
            </p>
          )}
        </div>
      </div>

      {/* Pillars Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {local.map((pillar, idx) => {
          const isCorePillar = pillar.isCore ?? idx < 6;
          const accentClass = ACCENT_PALETTE[idx % ACCENT_PALETTE.length];
          const numLabel = String(idx + 1).padStart(2, '0');

          return (
            <div
              key={pillar.key}
              className={`rounded-xl border bg-white p-6 space-y-4 transition-colors ${
                isEditing ? 'border-violet-300' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold font-mono ${accentClass}`}>
                          {numLabel}.
                        </span>
                        <input
                          type="text"
                          value={pillar.titleId}
                          onChange={(e) =>
                            updatePillar(pillar.key, 'titleId', e.target.value)
                          }
                          placeholder="Judul Pilar (Indonesia)"
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-bold text-slate-900 focus:border-violet-600 focus:outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        value={pillar.titleEn}
                        onChange={(e) =>
                          updatePillar(pillar.key, 'titleEn', e.target.value)
                        }
                        placeholder="Pillar Title (English)"
                        className="w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 focus:border-violet-600 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <>
                      <p className={`text-xs font-bold ${accentClass}`}>
                        {numLabel}. {pillar.titleId}
                      </p>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {pillar.titleEn}
                      </h3>
                    </>
                  )}
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="font-mono text-[11px] text-slate-400">
                    {pillar.updatedAt}
                  </span>
                  {isEditing && !isCorePillar && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomPillar(pillar.key)}
                      className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-orange-600 hover:bg-orange-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Hapus Kolom</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Calendar Date, Reminder Time & Day Warning Note on every pillar */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-1 font-semibold text-slate-700">
                      <Calendar className="h-3.5 w-3.5 text-blue-600" />
                      <span>Tanggal Kalender / Calendar Date</span>
                    </label>
                    <input
                      type="date"
                      disabled={!isEditing}
                      value={pillar.targetDate || ''}
                      onChange={(e) =>
                        updatePillar(pillar.key, 'targetDate', e.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700">
                      Jam Pengingat / Reminder Time
                    </label>
                    <input
                      type="time"
                      disabled={!isEditing}
                      value={pillar.reminderTime || '08:00'}
                      onChange={(e) =>
                        updatePillar(pillar.key, 'reminderTime', e.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1 font-semibold text-slate-700">
                    <BellRing className="h-3.5 w-3.5 text-orange-600" />
                    <span>Keterangan Peringatan / Hari Apa (Sync ke Google Calendar)</span>
                  </label>
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={pillar.calendarNote || ''}
                    onChange={(e) =>
                      updatePillar(pillar.key, 'calendarNote', e.target.value)
                    }
                    placeholder="Contoh: Peringatan Hari Ujian / Evaluasi Tabungan / Hari Penting"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-700"
                  />
                  <p className="mt-1 text-[10px] font-medium text-slate-500">
                    {pillar.calendarEventId
                      ? '✓ Tersinkron ke Google Calendar beserta pengingat / Synced with reminder'
                      : 'Belum dikirim ke Google Calendar / Not synced yet'}
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700">
                    Visi & Arah Utama / Long-Term Vision
                  </label>
                  <textarea
                    rows={2}
                    disabled={!isEditing}
                    value={pillar.vision}
                    onChange={(e) =>
                      updatePillar(pillar.key, 'vision', e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-violet-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-700 disabled:cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700">
                    Target & Langkah Nyata / Key Milestones
                  </label>
                  <textarea
                    rows={2}
                    disabled={!isEditing}
                    value={pillar.milestones}
                    onChange={(e) =>
                      updatePillar(pillar.key, 'milestones', e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-violet-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-700 disabled:cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700">
                    Aturan Komitmen Harian / Daily Commitment Rule
                  </label>
                  <input
                    type="text"
                    disabled={!isEditing}
                    value={pillar.commitmentRule}
                    onChange={(e) =>
                      updatePillar(pillar.key, 'commitmentRule', e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-violet-600 focus:outline-none disabled:bg-slate-50 disabled:text-slate-700 disabled:cursor-not-allowed"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmModal
        open={confirmCalOpen}
        title="Update Rencana Induk & Peringatan ke Google Calendar"
        description="Sistem akan membuat atau memperbarui jadwal beserta keterangan peringatan hari dan notifikasi pengingat di Google Calendar utama Anda."
        details={[
          `${datedPillarsCount} pilar & agenda kalender siap disinkronkan`,
          'Setiap acara menyertakan keterangan peringatan hari apa serta notifikasi pengingat (60 & 15 menit sebelumnya).',
        ]}
        confirmLabel="Ya, Update Google Calendar / Confirm"
        loading={syncingCal}
        onConfirm={handleConfirmCalendarSync}
        onCancel={() => setConfirmCalOpen(false)}
      />
    </div>
  );
}
