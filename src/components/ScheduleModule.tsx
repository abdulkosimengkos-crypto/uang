import { FormEvent, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  Download,
  Moon,
  Plus,
  Save,
  Sparkles,
  Square,
  Trash2,
  Utensils,
} from 'lucide-react';
import { DAY_LABELS, getTodayIsoDate } from '../constants/defaults';
import { getReligionOption, WORLD_RELIGIONS } from '../constants/quotes';
import { exportRowsToCsv } from '../services/exportData';
import {
  DayOfWeek,
  DayStatus,
  ScheduleRow,
  ScheduleState,
  WorldReligion,
} from '../types';
import { DonutChart, SimpleBarChart } from './Charts';

interface ScheduleModuleProps {
  schedule: ScheduleState;
  onSaveSchedule: (next: ScheduleState) => Promise<void>;
  saving: boolean;
}

function calcSleepDuration(bedTime: string, wakeTime: string): number {
  const [bh, bm] = bedTime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  if (Number.isNaN(bh) || Number.isNaN(bm) || Number.isNaN(wh) || Number.isNaN(wm)) {
    return 0;
  }
  const bedMins = bh * 60 + bm;
  let wakeMins = wh * 60 + wm;
  if (wakeMins <= bedMins) {
    wakeMins += 24 * 60;
  }
  return Math.round(((wakeMins - bedMins) / 60) * 10) / 10;
}

export function ScheduleModule({
  schedule,
  onSaveSchedule,
  saving,
}: ScheduleModuleProps) {
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('senin');
  const [localSchedule, setLocalSchedule] = useState<ScheduleState>(schedule);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Sleep log inputs
  const [sleepDate, setSleepDate] = useState(getTodayIsoDate());
  const [bedTime, setBedTime] = useState('22:00');
  const [wakeTime, setWakeTime] = useState('04:45');
  const [sleepNote, setSleepNote] = useState('');

  // Meal log inputs
  const [mealDate, setMealDate] = useState(getTodayIsoDate());
  const [mealType, setMealType] = useState('Sarapan / Breakfast');
  const [mealMenu, setMealMenu] = useState('');
  const [mealCost, setMealCost] = useState('20000');
  const [mealNote, setMealNote] = useState('');

  // Journal inputs
  const [journalDate, setJournalDate] = useState(getTodayIsoDate());
  const [journalMood, setJournalMood] = useState('Tenang & Produktif / Calm & Productive');
  const [journalEval, setJournalEval] = useState('');
  const [journalGratitude, setJournalGratitude] = useState('');

  const selectedReligion: WorldReligion = localSchedule.selectedReligion || 'islam';
  const religionOpt = getReligionOption(selectedReligion);
  const currentDayData = localSchedule.daySchedules[selectedDay];

  const notifySaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleReligionChange = async (religion: WorldReligion) => {
    const next: ScheduleState = {
      ...localSchedule,
      selectedReligion: religion,
    };
    setLocalSchedule(next);
    await onSaveSchedule(next);
    const chosen = getReligionOption(religion);
    notifySaved(
      `Agama & Motivasi Harian diubah ke ${chosen.nameId} (${chosen.nameEn}) / Religion & Daily Wisdom updated`
    );
  };

  const handleDayStatusChange = async (status: DayStatus) => {
    const next: ScheduleState = {
      ...localSchedule,
      daySchedules: {
        ...localSchedule.daySchedules,
        [selectedDay]: {
          ...currentDayData,
          dayStatus: status,
        },
      },
    };
    setLocalSchedule(next);
    await onSaveSchedule(next);
    notifySaved('Status hari diperbarui / Day status updated');
  };

  const handleRowChange = (
    rowId: string,
    field: keyof ScheduleRow,
    value: string | boolean
  ) => {
    const nextRows = currentDayData.rows.map((r) =>
      r.id === rowId ? { ...r, [field]: value } : r
    );
    setLocalSchedule({
      ...localSchedule,
      daySchedules: {
        ...localSchedule.daySchedules,
        [selectedDay]: {
          ...currentDayData,
          rows: nextRows,
        },
      },
    });
  };

  const handleAddRow = () => {
    const newRow: ScheduleRow = {
      id: `${selectedDay}-${Date.now()}`,
      time: '16:00 - 17:30',
      mainActivity: 'Aktivitas Baru / New Activity',
      workStudyShift: 'Mandiri / Self-paced',
      prayerTime: 'Asar 15:20',
      breakTime: '15 Menit',
      notesPeace: 'Tetap tenang & fokus / Calm focus',
      productivityTarget: 'Selesaikan target utama / Complete key goal',
      completed: false,
    };
    setLocalSchedule({
      ...localSchedule,
      daySchedules: {
        ...localSchedule.daySchedules,
        [selectedDay]: {
          ...currentDayData,
          rows: [...currentDayData.rows, newRow],
        },
      },
    });
  };

  const handleDeleteRow = (rowId: string) => {
    const nextRows = currentDayData.rows.filter((r) => r.id !== rowId);
    setLocalSchedule({
      ...localSchedule,
      daySchedules: {
        ...localSchedule.daySchedules,
        [selectedDay]: {
          ...currentDayData,
          rows: nextRows,
        },
      },
    });
  };

  const handleSaveTimetable = async () => {
    await onSaveSchedule(localSchedule);
    notifySaved('Jadwal harian disimpan / Daily schedule saved');
  };

  const handleAddSleep = async (e: FormEvent) => {
    e.preventDefault();
    const durationHours = calcSleepDuration(bedTime, wakeTime);
    const next: ScheduleState = {
      ...localSchedule,
      sleepLogs: [
        {
          id: `slp-${Date.now()}`,
          date: sleepDate,
          bedTime,
          wakeTime,
          durationHours,
          qualityNote: sleepNote.trim() || 'Istirahat cukup / Adequate rest',
        },
        ...localSchedule.sleepLogs,
      ],
    };
    setLocalSchedule(next);
    await onSaveSchedule(next);
    setSleepNote('');
    notifySaved('Catatan tidur disimpan / Sleep log saved');
  };

  const handleAddMeal = async (e: FormEvent) => {
    e.preventDefault();
    if (!mealMenu.trim()) return;
    const next: ScheduleState = {
      ...localSchedule,
      mealLogs: [
        {
          id: `meal-${Date.now()}`,
          date: mealDate,
          mealType,
          menu: mealMenu.trim(),
          cost: Number(mealCost) || 0,
          regularityNote: mealNote.trim() || 'Makan teratur / On schedule',
        },
        ...localSchedule.mealLogs,
      ],
    };
    setLocalSchedule(next);
    await onSaveSchedule(next);
    setMealMenu('');
    setMealNote('');
    notifySaved('Catatan makan disimpan / Meal log saved');
  };

  const handleAddJournal = async (e: FormEvent) => {
    e.preventDefault();
    if (!journalEval.trim()) return;
    const next: ScheduleState = {
      ...localSchedule,
      dailyJournals: [
        {
          id: `jrn-${Date.now()}`,
          date: journalDate,
          mood: journalMood,
          evaluation: journalEval.trim(),
          gratitude: journalGratitude.trim() || 'Alhamdulillah atas nikmat hari ini',
        },
        ...localSchedule.dailyJournals,
      ],
    };
    setLocalSchedule(next);
    await onSaveSchedule(next);
    setJournalEval('');
    setJournalGratitude('');
    notifySaved('Jurnal harian disimpan / Daily journal saved');
  };

  // Life & Habit Analytics
  const habitAnalytics = useMemo(() => {
    let workDays = 0;
    let campusDays = 0;
    let restDays = 0;
    let totalTasks = 0;
    let doneTasks = 0;

    for (const d of DAY_LABELS) {
      const ds = localSchedule.daySchedules[d.key];
      if (ds.dayStatus === 'work') workDays++;
      else if (ds.dayStatus === 'campus') campusDays++;
      else restDays++;

      for (const r of ds.rows) {
        totalTasks++;
        if (r.completed) doneTasks++;
      }
    }

    const avgSleep =
      localSchedule.sleepLogs.length > 0
        ? Math.round(
            (localSchedule.sleepLogs.reduce((s, l) => s + l.durationHours, 0) /
              localSchedule.sleepLogs.length) *
              10
          ) / 10
        : 6.5;

    const productivityPct =
      totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    return {
      workDays,
      campusDays,
      restDays,
      avgSleep,
      productivityPct,
      totalTasks,
      doneTasks,
      dayCompletionBars: DAY_LABELS.map((d) => {
        const rows = localSchedule.daySchedules[d.key].rows;
        const done = rows.filter((r) => r.completed).length;
        const pct = rows.length > 0 ? Math.round((done / rows.length) * 100) : 0;
        return {
          label: d.id,
          value: pct,
          color: pct >= 70 ? '#7c3aed' : pct >= 40 ? '#2563eb' : '#f97316',
          formattedValue: `${pct}%`,
        };
      }),
    };
  }, [localSchedule]);

  const handleExportScheduleCsv = () => {
    const rows: (string | number)[][] = [];
    for (const d of DAY_LABELS) {
      const ds = localSchedule.daySchedules[d.key];
      for (const r of ds.rows) {
        rows.push([
          `${d.id} / ${d.en}`,
          ds.dayStatus,
          r.time,
          r.mainActivity,
          r.workStudyShift,
          r.prayerTime,
          r.breakTime,
          r.notesPeace,
          r.productivityTarget,
          r.completed ? 'Selesai' : 'Belum',
        ]);
      }
    }
    exportRowsToCsv(
      'Jadwal_Harian_Manajemen_Kehidupan.csv',
      [
        'Hari / Day',
        'Status Hari / Day Status',
        'Waktu / Time',
        'Aktivitas Utama / Main Activity',
        'Kerja atau Kuliah / Shift',
        'Salat / Prayer',
        'Istirahat / Break',
        'Ketenangan / Notes',
        'Target Produktivitas / Target',
        'Status',
      ],
      rows
    );
  };

  return (
    <div className="space-y-6">
      {savedNotice && (
        <div className="rounded-lg border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs font-semibold text-violet-900">
          {savedNotice}
        </div>
      )}

      {/* World Religion & Spiritual Practice Selector (drives Top Daily Motivation Quotes) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Agama, Ibadah & Sumber Motivasi Harian / Religion & Daily Wisdom Source
              </h2>
              <p className="text-xs text-slate-500">
                Pilih keyakinan Anda (8 agama yang diakui di dunia) agar kolom ibadah dan motivasi harian terbaru menyesuaikan otomatis setiap hari
              </p>
            </div>
          </div>
          <span className="font-mono text-xs font-semibold text-violet-700">
            Aktif: {religionOpt.nameId} / {religionOpt.nameEn}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {WORLD_RELIGIONS.map((rel) => {
            const active = selectedReligion === rel.id;
            return (
              <button
                key={rel.id}
                type="button"
                onClick={() => handleReligionChange(rel.id)}
                className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                  active
                    ? 'border-violet-500 bg-violet-50 text-violet-900'
                    : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <p className="text-xs font-bold truncate">{rel.nameId}</p>
                <p className="text-[10px] text-slate-500 truncate">{rel.nameEn}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Day Tabs & Day Status Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Jadwal Harian Fleksibel (Senin–Minggu) / Weekly Editable Schedule
            </h2>
            <p className="text-xs text-slate-500">
              Klik sel mana saja untuk mengedit waktu, salat, aktivitas, dan target produktivitas
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportScheduleCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh CSV / Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleSaveTimetable}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Data / Save Data'}</span>
            </button>
          </div>
        </div>

        {/* Monday to Sunday Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {DAY_LABELS.map((day) => (
              <button
                key={day.key}
                type="button"
                onClick={() => setSelectedDay(day.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedDay === day.key
                    ? 'bg-white text-violet-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {day.id} / {day.en.slice(0, 3)}
              </button>
            ))}
          </div>

          {/* Day Status Marker */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">
              Status Hari / Day Status:
            </span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'work', label: 'Hari Kerja / Work' },
                  { id: 'campus', label: 'Hari Kuliah / Campus' },
                  { id: 'rest', label: 'Hari Istirahat / Rest' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleDayStatusChange(st.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    currentDayData.dayStatus === st.id
                      ? st.id === 'work'
                        ? 'bg-orange-600 text-white'
                        : st.id === 'campus'
                          ? 'bg-blue-600 text-white'
                          : 'bg-violet-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Fully Editable Schedule Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-2.5 py-2.5 font-semibold">Selesai</th>
                <th className="px-2.5 py-2.5 font-semibold">Waktu / Time</th>
                <th className="px-2.5 py-2.5 font-semibold">Aktivitas Utama / Main Activity</th>
                <th className="px-2.5 py-2.5 font-semibold">Kerja-Kuliah / Shift</th>
                <th className="px-2.5 py-2.5 font-semibold">
                  {religionOpt.worshipColumnId} / {religionOpt.worshipColumnEn}
                </th>
                <th className="px-2.5 py-2.5 font-semibold">Istirahat / Break</th>
                <th className="px-2.5 py-2.5 font-semibold">Keterangan-Ketenangan / Notes</th>
                <th className="px-2.5 py-2.5 font-semibold">Target Produktivitas / Target</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {currentDayData.rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/50">
                  <td className="px-2.5 py-2">
                    <button
                      type="button"
                      onClick={() => handleRowChange(row.id, 'completed', !row.completed)}
                      className="text-violet-600 hover:text-violet-800"
                      aria-label="Tandai selesai / Toggle done"
                    >
                      {row.completed ? (
                        <CheckSquare className="h-4 w-4" />
                      ) : (
                        <Square className="h-4 w-4 text-slate-400" />
                      )}
                    </button>
                  </td>
                  <td className="px-2 py-2 min-w-[115px]">
                    <input
                      type="text"
                      value={row.time}
                      onChange={(e) => handleRowChange(row.id, 'time', e.target.value)}
                      className="w-full rounded border border-slate-200 px-2 py-1 font-mono text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[170px]">
                    <input
                      type="text"
                      value={row.mainActivity}
                      onChange={(e) =>
                        handleRowChange(row.id, 'mainActivity', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[130px]">
                    <input
                      type="text"
                      value={row.workStudyShift}
                      onChange={(e) =>
                        handleRowChange(row.id, 'workStudyShift', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[120px]">
                    <input
                      type="text"
                      value={row.prayerTime}
                      onChange={(e) =>
                        handleRowChange(row.id, 'prayerTime', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[110px]">
                    <input
                      type="text"
                      value={row.breakTime}
                      onChange={(e) =>
                        handleRowChange(row.id, 'breakTime', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[155px]">
                    <input
                      type="text"
                      value={row.notesPeace}
                      onChange={(e) =>
                        handleRowChange(row.id, 'notesPeace', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[165px]">
                    <input
                      type="text"
                      value={row.productivityTarget}
                      onChange={(e) =>
                        handleRowChange(row.id, 'productivityTarget', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </td>
                  <td className="px-2 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(row.id)}
                      className="rounded p-1 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
                      aria-label="Hapus baris jadwal"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-start">
          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Baris Jadwal / Add Time Slot</span>
          </button>
        </div>
      </div>

      {/* Life & Habit Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DonutChart
          title="Keseimbangan Waktu Mingguan / Weekly Time Balance"
          subtitle="Proporsi hari Kerja vs Kuliah vs Istirahat + Rata-rata Tidur"
          centerLabel="Rata Tidur"
          centerValue={`${habitAnalytics.avgSleep} jam/hr`}
          slices={[
            {
              label: 'Hari Kerja / Work Days',
              value: habitAnalytics.workDays,
              color: '#f97316',
              formattedValue: `${habitAnalytics.workDays} hari`,
            },
            {
              label: 'Hari Kuliah / Campus Days',
              value: habitAnalytics.campusDays,
              color: '#2563eb',
              formattedValue: `${habitAnalytics.campusDays} hari`,
            },
            {
              label: 'Hari Istirahat / Rest Days',
              value: habitAnalytics.restDays,
              color: '#7c3aed',
              formattedValue: `${habitAnalytics.restDays} hari`,
            },
          ]}
        />

        <SimpleBarChart
          title="Ketercapaian Produktivitas Harian / Productivity Score"
          subtitle={`Total ${habitAnalytics.doneTasks}/${habitAnalytics.totalTasks} target jadwal selesai (${habitAnalytics.productivityPct}%)`}
          data={habitAnalytics.dayCompletionBars}
        />
      </div>

      {/* Sleep Log, Meal Log, and Daily Journal */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sleep Log */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Moon className="h-4 w-4 text-violet-600" />
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Catatan Tidur / Sleep Log
              </h3>
              <p className="text-xs text-slate-500">Durasi otomatis terhitung</p>
            </div>
          </div>

          <form onSubmit={handleAddSleep} className="space-y-2.5 text-xs">
            <input
              type="date"
              value={sleepDate}
              onChange={(e) => setSleepDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-500">Tidur / Bed</label>
                <input
                  type="time"
                  value={bedTime}
                  onChange={(e) => setBedTime(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Bangun / Wake</label>
                <input
                  type="time"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                />
              </div>
            </div>
            <input
              type="text"
              value={sleepNote}
              onChange={(e) => setSleepNote(e.target.value)}
              placeholder="Catatan kualitas tidur..."
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-violet-600 py-2 font-semibold text-white hover:bg-violet-700"
            >
              Simpan Tidur / Save Sleep ({calcSleepDuration(bedTime, wakeTime)} jam)
            </button>
          </form>

          <div className="divide-y divide-slate-100 max-h-44 overflow-y-auto text-xs">
            {localSchedule.sleepLogs.map((s) => (
              <div key={s.id} className="py-2 flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono font-semibold text-slate-800">
                    {s.date} · {s.bedTime}–{s.wakeTime}
                  </p>
                  <p className="text-slate-500">{s.qualityNote}</p>
                </div>
                <span className="font-mono font-bold text-violet-700 shrink-0">
                  {s.durationHours}j
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Meal Log */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Utensils className="h-4 w-4 text-orange-600" />
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Catatan Makan / Meal Log
              </h3>
              <p className="text-xs text-slate-500">Keteraturan & biaya makan</p>
            </div>
          </div>

          <form onSubmit={handleAddMeal} className="space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={mealDate}
                onChange={(e) => setMealDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
              />
              <select
                value={mealType}
                onChange={(e) => setMealType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5"
              >
                <option value="Sarapan / Breakfast">Sarapan</option>
                <option value="Makan Siang / Lunch">Siang</option>
                <option value="Makan Malam / Dinner">Malam</option>
                <option value="Kudapan / Snack">Kudapan</option>
              </select>
            </div>
            <input
              type="text"
              value={mealMenu}
              onChange={(e) => setMealMenu(e.target.value)}
              placeholder="Menu makanan..."
              required
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={mealCost}
                onChange={(e) => setMealCost(e.target.value)}
                placeholder="Biaya (Rp)"
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
              />
              <input
                type="text"
                value={mealNote}
                onChange={(e) => setMealNote(e.target.value)}
                placeholder="Keteraturan..."
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-orange-600 py-2 font-semibold text-white hover:bg-orange-700"
            >
              Simpan Makan / Save Meal
            </button>
          </form>

          <div className="divide-y divide-slate-100 max-h-44 overflow-y-auto text-xs">
            {localSchedule.mealLogs.map((m) => (
              <div key={m.id} className="py-2 flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-800">
                    {m.mealType} · {m.menu}
                  </p>
                  <p className="text-slate-500">
                    {m.date} · {m.regularityNote}
                  </p>
                </div>
                <span className="font-mono font-semibold text-orange-600 shrink-0">
                  Rp{m.cost.toLocaleString('id-ID')}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Daily Journal */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-blue-600" />
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Jurnal Harian / Daily Journal
              </h3>
              <p className="text-xs text-slate-500">Evaluasi & syukur harian</p>
            </div>
          </div>

          <form onSubmit={handleAddJournal} className="space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={journalDate}
                onChange={(e) => setJournalDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
              />
              <input
                type="text"
                value={journalMood}
                onChange={(e) => setJournalMood(e.target.value)}
                placeholder="Suasana hati..."
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </div>
            <textarea
              rows={2}
              value={journalEval}
              onChange={(e) => setJournalEval(e.target.value)}
              placeholder="Evaluasi kehidupan hari ini..."
              required
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
            <input
              type="text"
              value={journalGratitude}
              onChange={(e) => setJournalGratitude(e.target.value)}
              placeholder="Hal yang disyukuri..."
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 py-2 font-semibold text-white hover:bg-blue-700"
            >
              Simpan Jurnal / Save Journal
            </button>
          </form>

          <div className="divide-y divide-slate-100 max-h-44 overflow-y-auto text-xs">
            {localSchedule.dailyJournals.map((j) => (
              <div key={j.id} className="py-2 space-y-0.5">
                <p className="font-semibold text-slate-800">
                  {j.date} · {j.mood}
                </p>
                <p className="text-slate-600">{j.evaluation}</p>
                <p className="text-blue-600">{j.gratitude}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
