import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  BookOpen,
  Briefcase,
  Cake,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Compass,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  GraduationCap,
  HeartHandshake,
  Megaphone,
  Quote,
  Save,
  Sparkles,
  UserCircle,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { DAY_LABELS } from '../constants/defaults';
import { getReligionOption } from '../constants/quotes';
import {
  AdminAnnouncement,
  AdminAnnouncementCategory,
  AuthUser,
  CustomUserQuote,
  LifeManagementData,
} from '../types';
import { DonutChart, SimpleBarChart } from './Charts';
import { CreatorFooter } from './CreatorFooter';
import { formatIdr } from './FinanceModule';
import { PREMIUM_INFO_LINKS, getBirthdaySummary } from './ProfileModule';

import { extractYouTubeVideoId } from '../utils/notificationSound';

export type NavTab =
  | 'overview'
  | 'finance'
  | 'schedule'
  | 'academic'
  | 'career'
  | 'masterplan'
  | 'community'
  | 'sheets'
  | 'profile'
  | 'admin';

const CATEGORY_LABEL: Record<AdminAnnouncementCategory, string> = {
  umum: 'Informasi Umum',
  motivasi: 'Informasi Motivasi',
  lainnya: 'Informasi Lainnya',
};

interface OverviewModuleProps {
  user?: AuthUser;
  data: LifeManagementData;
  announcements?: AdminAnnouncement[];
  onlineCount?: number;
  showBalances: boolean;
  onToggleBalances: () => void;
  googleConnected: boolean;
  isOnline: boolean;
  saving?: boolean;
  onSaveCustomQuote?: (quote: CustomUserQuote) => Promise<void>;
  onNavigate: (tab: NavTab) => void;
}

export function OverviewModule({
  user,
  data,
  announcements = [],
  onlineCount = 0,
  showBalances,
  onToggleBalances,
  googleConnected,
  isOnline,
  saving = false,
  onSaveCustomQuote,
  onNavigate,
}: OverviewModuleProps) {
  const [announcementFilter, setAnnouncementFilter] = useState<
    'all' | AdminAnnouncementCategory
  >('all');
  const [zoomedPhoto, setZoomedPhoto] = useState<{ src: string; title: string } | null>(
    null
  );
  const [customQuoteText, setCustomQuoteText] = useState<string>(
    data.customQuote?.text || ''
  );
  const [customQuoteEnabled, setCustomQuoteEnabled] = useState<boolean>(
    Boolean(data.customQuote?.enabled)
  );
  const [quoteSavedMsg, setQuoteSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setCustomQuoteText(data.customQuote?.text || '');
    setCustomQuoteEnabled(Boolean(data.customQuote?.enabled));
  }, [data.customQuote?.text, data.customQuote?.enabled]);

  const handleSaveCustomQuote = async (e: FormEvent) => {
    e.preventDefault();
    if (!onSaveCustomQuote) return;
    const cleanText = customQuoteText.trim();
    const shouldEnable = cleanText ? customQuoteEnabled : false;
    await onSaveCustomQuote({
      text: cleanText,
      enabled: shouldEnable,
      updatedAt: new Date().toISOString(),
    });
    setQuoteSavedMsg(
      shouldEnable
        ? 'Kata-kata Anda tersimpan dan ditampilkan paling atas di atas Kata-Kata Harian!'
        : 'Kata-kata pribadi disimpan.'
    );
    setTimeout(() => setQuoteSavedMsg(null), 3500);
  };
  const birthdayInfo = getBirthdaySummary(user?.birthDate);
  const displayAmount = (val: number): string =>
    showBalances ? formatIdr(val) : 'Rp •••••••';

  const religionOpt = getReligionOption(data.schedule.selectedReligion);

  const filteredAnnouncements = useMemo(() => {
    if (announcementFilter === 'all') return announcements;
    return announcements.filter((a) => a.category === announcementFilter);
  }, [announcements, announcementFilter]);

  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let needs = 0;
    let obligations = 0;
    let others = 0;

    for (const tx of data.finance.transactions) {
      if (tx.flow === 'income') income += tx.amount;
      else {
        expense += tx.amount;
        if (tx.category === 'needs') needs += tx.amount;
        else if (tx.category === 'obligations') obligations += tx.amount;
        else others += tx.amount;
      }
    }

    const storageBalances = data.finance.storages.map((s) => {
      const delta = data.finance.transactions
        .filter((t) => t.storageId === s.id)
        .reduce((sum, t) => sum + (t.flow === 'income' ? t.amount : -t.amount), 0);
      return {
        id: s.id,
        name: s.name,
        balance: s.initialBalance + delta,
      };
    });

    const totalStorage = storageBalances.reduce((acc, s) => acc + s.balance, 0);

    let totalScheduleRows = 0;
    let doneScheduleRows = 0;
    let workDays = 0;
    let campusDays = 0;
    let restDays = 0;
    for (const d of DAY_LABELS) {
      const day = data.schedule.daySchedules[d.key];
      if (day.dayStatus === 'work') workDays++;
      else if (day.dayStatus === 'campus') campusDays++;
      else restDays++;
      totalScheduleRows += day.rows.length;
      doneScheduleRows += day.rows.filter((r) => r.completed).length;
    }

    const avgSleep =
      data.schedule.sleepLogs.length > 0
        ? Math.round(
            (data.schedule.sleepLogs.reduce((s, l) => s + l.durationHours, 0) /
              data.schedule.sleepLogs.length) *
              10
          ) / 10
        : 0;

    const pendingTasks = data.academic.assignments.filter((a) => !a.completed).length;
    const totalTasks = data.academic.assignments.length;
    const completedSemesters = data.academic.roadmap.filter(
      (r) => r.status === 'completed'
    ).length;

    const partTimeIncome = data.career.partTimeGig.reduce(
      (sum, g) => sum + g.actualIncome,
      0
    );
    const partTimeOrders = data.career.partTimeGig.reduce(
      (sum, g) => sum + g.actualOrders,
      0
    );
    const estCreatorRevenue = data.career.wfhCreator.reduce(
      (sum, w) => sum + w.estimatedRevenue,
      0
    );
    const totalCreatorViews = data.career.wfhCreator.reduce(
      (sum, w) => sum + w.actualViews,
      0
    );

    const syncedCalendarPillars = data.masterPlan.filter((p) =>
      Boolean(p.calendarEventId)
    ).length;

    return {
      income,
      expense,
      needs,
      obligations,
      others,
      storageBalances,
      totalStorage,
      schedulePct:
        totalScheduleRows > 0
          ? Math.round((doneScheduleRows / totalScheduleRows) * 100)
          : 0,
      doneScheduleRows,
      totalScheduleRows,
      workDays,
      campusDays,
      restDays,
      avgSleep,
      pendingTasks,
      totalTasks,
      completedSemesters,
      partTimeIncome,
      partTimeOrders,
      estCreatorRevenue,
      totalCreatorViews,
      syncedCalendarPillars,
    };
  }, [data]);

  return (
    <div className="space-y-6">
      {/* User Profile & Birthday Quick Card */}
      {user && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-violet-200 bg-violet-100 flex items-center justify-center">
              {user.photoDataUrl ? (
                <img
                  src={user.photoDataUrl}
                  alt={user.username}
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserCircle className="h-6 w-6 text-violet-600" />
              )}
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-slate-900 truncate">
                {user.username}
              </p>
              {birthdayInfo ? (
                <p className="flex items-center gap-1.5 text-xs text-orange-700 font-medium">
                  <Cake className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {birthdayInfo.isBirthdayToday
                      ? `Selamat Ulang Tahun ke-${birthdayInfo.age}! Semoga panjang umur, sehat selalu & penuh berkah!`
                      : `Lahir ${birthdayInfo.formattedDate} · ${birthdayInfo.age} th (${birthdayInfo.daysUntilNext} hari lagi ultah)`}
                  </span>
                </p>
              ) : (
                <p className="text-xs text-slate-500">
                  Foto profil & tanggal ulang tahun belum diatur
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100 whitespace-nowrap shrink-0"
          >
            <UserCircle className="h-3.5 w-3.5" />
            <span>Ubah Profil / Edit Profile</span>
          </button>
        </div>
      )}

      {/* Personal Custom Quote Creator (Displayed Topmost Above Daily Wisdom When Enabled) */}
      {onSaveCustomQuote && (
        <form
          onSubmit={handleSaveCustomQuote}
          className="rounded-xl border border-violet-200 bg-white p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                <Quote className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Buat Kata-Kata Saya / Personal Affirmation &amp; Quote
                </h3>
                <p className="text-[11px] text-slate-500">
                  Jika diaktifkan, kata-kata buatan Anda muncul di <strong>paling atas</strong> tepat di atas kolom Kata-Kata Harian.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={customQuoteEnabled}
                onChange={(e) => setCustomQuoteEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-600"
              />
              <span>Tampilkan di Paling Atas</span>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={customQuoteText}
              onChange={(e) => setCustomQuoteText(e.target.value)}
              maxLength={280}
              placeholder="Tulis kata-kata penyemangat, prinsip hidup, atau afirmasi pribadi Anda di sini..."
              className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Kata-Kata Saya'}</span>
            </button>
          </div>

          {quoteSavedMsg && (
            <p className="text-xs font-semibold text-violet-700">{quoteSavedMsg}</p>
          )}
        </form>
      )}

      {/* Privacy Balance Visibility Bar on Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
        <div>
          <p className="text-xs font-bold text-slate-900">
            Ringkasan Menyeluruh & Privasi Saldo / Complete Overview & Balance Privacy
          </p>
          <p className="text-[11px] text-slate-500">
            {showBalances
              ? 'Nominal saldo tabungan & arus kas sedang ditampilkan / Financial figures visible'
              : 'Mode Sembunyikan Aktif (Default saat masuk) — klik tombol untuk melihat saldo'}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleBalances}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
          aria-pressed={!showBalances}
        >
          {showBalances ? (
            <>
              <EyeOff className="h-4 w-4 text-violet-600" />
              <span>Sembunyikan Saldo / Hide Balances</span>
            </>
          ) : (
            <>
              <Eye className="h-4 w-4 text-blue-600" />
              <span>Tampilkan Saldo / Show Balances</span>
            </>
          )}
        </button>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Saldo Tabungan / Savings Balance
            </span>
            <button
              type="button"
              onClick={onToggleBalances}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              title={showBalances ? 'Sembunyikan / Hide' : 'Tampilkan / Show'}
            >
              {showBalances ? (
                <>
                  <EyeOff className="h-3 w-3 text-violet-600" />
                  <span>Sembunyi</span>
                </>
              ) : (
                <>
                  <Eye className="h-3 w-3 text-blue-600" />
                  <span>Lihat</span>
                </>
              )}
            </button>
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-slate-900">
            {displayAmount(stats.totalStorage)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('finance')}
            className="text-left text-xs text-violet-700 font-medium inline-flex items-center gap-1 hover:underline"
          >
            <span>Kelola Keuangan / Finance</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('schedule')}
          className="text-left rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-blue-300 flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-semibold text-slate-500">
              Produktivitas Jadwal / Schedule Score
            </span>
            <CalendarClock className="h-4 w-4 text-blue-600" />
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-blue-600">
            {stats.schedulePct}%
          </p>
          <p className="text-xs text-blue-600 font-medium inline-flex items-center gap-1">
            <span>
              {stats.doneScheduleRows}/{stats.totalScheduleRows} blok selesai · {religionOpt.nameId}
            </span>
            <ArrowRight className="h-3 w-3" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('academic')}
          className="text-left rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-orange-300 flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-semibold text-slate-500">
              Kuliah & IPK / Academic & GPA
            </span>
            <GraduationCap className="h-4 w-4 text-orange-600" />
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-slate-900">
            {data.academic.currentCumulativeGpa.toFixed(2)}{' '}
            <span className="text-sm font-normal text-slate-500">
              / {data.academic.cumulativeGpaTarget.toFixed(2)}
            </span>
          </p>
          <p className="text-xs text-orange-600 font-medium inline-flex items-center gap-1">
            <span>
              {data.academic.roadmap.length} Semester · {stats.pendingTasks} tugas aktif
            </span>
            <ArrowRight className="h-3 w-3" />
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('career')}
          className="text-left rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-violet-300 flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-xs font-semibold text-slate-500">
              Estimasi Penghasilan Karier / Career Est.
            </span>
            <Briefcase className="h-4 w-4 text-violet-600" />
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-violet-700">
            {displayAmount(stats.estCreatorRevenue + stats.partTimeIncome)}
          </p>
          <p className="text-xs text-slate-600 font-medium inline-flex items-center gap-1">
            <span>Target Karier / Career Goals</span>
            <ArrowRight className="h-3 w-3" />
          </p>
        </button>
      </div>

      {/* Financial Charts + Storages Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SimpleBarChart
          title="Ringkasan Arus Kas / Cashflow Overview"
          subtitle="Pemasukan vs Pengeluaran vs Saldo Tabungan / Cashflow & Savings"
          data={[
            {
              label: 'Pemasukan / In',
              value: stats.income,
              color: '#2563eb',
              formattedValue: displayAmount(stats.income),
            },
            {
              label: 'Pengeluaran / Out',
              value: stats.expense,
              color: '#f97316',
              formattedValue: displayAmount(stats.expense),
            },
            {
              label: 'Saldo / Balance',
              value: Math.max(0, stats.totalStorage),
              color: '#7c3aed',
              formattedValue: displayAmount(stats.totalStorage),
            },
          ]}
        />

        <DonutChart
          title="Alokasi Pengeluaran / Expense Allocation"
          subtitle="Kebutuhan vs Kewajiban vs Transaksi Lainnya"
          centerLabel="Keluar"
          centerValue={displayAmount(stats.expense)}
          slices={[
            {
              label: 'Kebutuhan / Needs',
              value: stats.needs,
              color: '#2563eb',
              formattedValue: displayAmount(stats.needs),
            },
            {
              label: 'Kewajiban / Obligations',
              value: stats.obligations,
              color: '#7c3aed',
              formattedValue: displayAmount(stats.obligations),
            },
            {
              label: 'Lainnya / Others',
              value: stats.others,
              color: '#f97316',
              formattedValue: displayAmount(stats.others),
            },
          ]}
        />
      </div>

      {/* Complete Module Grid: Finance Wallets, Schedule/Religion/Habits, Academic, Career, Sync & Archive */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {/* 1. Storages Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-violet-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Penyimpanan Uang / Money Storages
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="text-xs font-semibold text-violet-700 hover:underline"
            >
              Buka
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {stats.storageBalances.map((s) => (
              <div key={s.id} className="py-2 flex items-center justify-between gap-2">
                <span className="text-slate-700 font-medium truncate">{s.name}</span>
                <span className="font-mono font-bold tabular-nums text-slate-900">
                  {displayAmount(s.balance)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Schedule, Habits & Religion Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HeartHandshake className="h-4 w-4 text-blue-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Jadwal, Agama & Log / Schedule & Logs
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Buka
            </button>
          </div>
          <div className="space-y-2 text-xs text-slate-700">
            <div className="flex justify-between">
              <span>Agama & Motivasi / Religion:</span>
              <span className="font-semibold text-violet-700">
                {religionOpt.nameId} / {religionOpt.nameEn}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Distribusi Hari / Day Balance:</span>
              <span className="font-mono">
                {stats.workDays} Kerja · {stats.campusDays} Kuliah · {stats.restDays} Istirahat
              </span>
            </div>
            <div className="flex justify-between">
              <span>Rata-rata Tidur / Avg Sleep:</span>
              <span className="font-mono font-semibold">{stats.avgSleep} jam/hari</span>
            </div>
            <div className="flex justify-between">
              <span>Log Makan & Jurnal / Meal & Journal:</span>
              <span className="font-mono">
                {data.schedule.mealLogs.length} makan · {data.schedule.dailyJournals.length} jurnal
              </span>
            </div>
          </div>
        </div>

        {/* 3. Academic Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-orange-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Kuliah & Akademik / Academic Summary
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('academic')}
              className="text-xs font-semibold text-orange-600 hover:underline"
            >
              Buka
            </button>
          </div>
          <div className="space-y-2 text-xs text-slate-700">
            {(data.academic.educationHistory?.universityName ||
              data.academic.educationHistory?.studyProgram) && (
              <div className="flex justify-between gap-2">
                <span>Kampus & Prodi:</span>
                <span className="font-semibold text-violet-700 truncate text-right">
                  {data.academic.educationHistory?.universityName || '-'}
                  {data.academic.educationHistory?.studyProgram
                    ? ` (${data.academic.educationHistory.studyProgram})`
                    : ''}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Target IPK Semester / Sem Target:</span>
              <span className="font-mono font-bold text-blue-600">
                {data.academic.semesterGpaTarget.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Peta Jalan Semester / Roadmap:</span>
              <span className="font-mono font-semibold">
                {stats.completedSemesters} / {data.academic.roadmap.length} Semester selesai
              </span>
            </div>
            <div className="flex justify-between">
              <span>Mata Kuliah Aktif / Courses:</span>
              <span className="font-mono font-semibold">{data.academic.courses.length} matkul</span>
            </div>
            <div className="flex justify-between">
              <span>Pelacak Tugas / Assignments:</span>
              <span className="font-mono">
                {stats.totalTasks - stats.pendingTasks} selesai / {stats.totalTasks} total
              </span>
            </div>
          </div>
        </div>

        {/* 4. Career Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-violet-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Pekerjaan & Karier / Career Summary
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('career')}
              className="text-xs font-semibold text-violet-700 hover:underline"
            >
              Buka
            </button>
          </div>
          <div className="space-y-2 text-xs text-slate-700">
            <div className="flex justify-between">
              <span>Kerja Formal / Formal Roles:</span>
              <span className="font-mono font-semibold">
                {data.career.formalEmployment.length} peran
              </span>
            </div>
            <div className="flex justify-between">
              <span>Paruh Waktu / Part-Time Gig:</span>
              <span className="font-mono font-semibold">
                {stats.partTimeOrders} order ({displayAmount(stats.partTimeIncome)})
              </span>
            </div>
            <div className="flex justify-between">
              <span>WFH & Kreator / Creator Channels:</span>
              <span className="font-mono font-semibold">
                {data.career.wfhCreator.length} kanal ({stats.totalCreatorViews.toLocaleString('id-ID')} views)
              </span>
            </div>
            <div className="flex justify-between">
              <span>Estimasi Kreator / Creator Est.:</span>
              <span className="font-mono font-bold text-violet-700">
                {displayAmount(stats.estCreatorRevenue)}
              </span>
            </div>
          </div>
        </div>

        {/* 5. Google Sync, Calendar & Archive Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 md:col-span-2 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-blue-600" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Status Sinkronisasi Google, Kalender & Arsip / Cloud Sync & Archive Status
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sheets')}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Kelola / Manage
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                {isOnline ? (
                  <Wifi className="h-3.5 w-3.5 text-blue-600" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 text-orange-600" />
                )}
                <span>Koneksi & Google Sheets</span>
              </div>
              <p className="text-slate-600">
                {!isOnline
                  ? 'Mode Offline (Sinkron butuh internet)'
                  : googleConnected
                    ? 'Terhubung & siap sinkron otomatis'
                    : 'Belum terhubung Google'}
              </p>
              {data.syncMeta.lastSyncedAt && (
                <p className="font-mono text-[10px] text-slate-500">
                  Sync: {new Date(data.syncMeta.lastSyncedAt).toLocaleString('id-ID')}
                </p>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <Calendar className="h-3.5 w-3.5 text-violet-600" />
                <span>Google Calendar Rencana Induk</span>
              </div>
              <p className="font-mono font-bold text-slate-900">
                {stats.syncedCalendarPillars} / {data.masterPlan.length} Pilar
              </p>
              <p className="text-slate-500">Tersinkron ke kalender utama</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <Archive className="h-3.5 w-3.5 text-orange-600" />
                <span>Arsip Bulanan / Archive</span>
              </div>
              <p className="font-mono font-bold text-slate-900">
                {data.archive.archivedTransactions.length} Tx · {data.archive.archivedAssignments.length} Tugas
              </p>
              <p className="text-slate-500">Bulan: {data.archive.lastAutoArchiveMonth}</p>
            </div>
          </div>
        </div>
      </div>

      {/* ALL Master Plan Pillars in Overview */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-violet-600" />
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Seluruh Pilar Rencana Induk Hidup ({data.masterPlan.length} Pilar) / All Master Plan Pillars
              </h3>
              <p className="text-xs text-slate-500">
                Seluruh visi jangka panjang beserta tanggal target kalender Anda ditampilkan di ringkasan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('masterplan')}
            className="text-xs font-semibold text-violet-700 hover:underline whitespace-nowrap"
          >
            Buka & Edit Pilar / Open Master Plan
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.masterPlan.map((pillar, idx) => (
            <div
              key={pillar.key}
              className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-bold text-slate-900">
                  {String(idx + 1).padStart(2, '0')}. {pillar.titleId} /{' '}
                  <span className="font-normal text-slate-500">{pillar.titleEn}</span>
                </p>
                {pillar.targetDate && (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-blue-700 shrink-0">
                    <Calendar className="h-3 w-3" />
                    {pillar.targetDate}
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed text-slate-600 line-clamp-2">
                {pillar.vision}
              </p>
              <p className="text-[11px] text-violet-700 font-medium line-clamp-1">
                Komitmen: {pillar.commitmentRule}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Kolom Informasi Admin Premium Terbaru */}
      <section className="rounded-xl border border-orange-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Kolom Informasi Admin Premium Terbaru / Latest Admin Announcements
              </h3>
              <p className="text-xs text-slate-500">
                Informasi Umum, Informasi Motivasi, dan Informasi Lainnya langsung dari Admin ke seluruh akun terdaftar
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'umum', label: 'Informasi Umum' },
                { id: 'motivasi', label: 'Informasi Motivasi' },
                { id: 'lainnya', label: 'Informasi Lainnya' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setAnnouncementFilter(cat.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  announcementFilter === cat.id
                    ? 'bg-orange-600 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {filteredAnnouncements.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
            Belum ada postingan informasi terbaru pada kategori ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredAnnouncements.map((post) => {
              const ytId = extractYouTubeVideoId(post.youtubeUrl);
              return (
                <article
                  key={post.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-block rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                          post.category === 'motivasi'
                            ? 'bg-violet-100 text-violet-800'
                            : post.category === 'lainnya'
                              ? 'bg-orange-100 text-orange-800'
                              : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {CATEGORY_LABEL[post.category]}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {new Date(post.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <h4 className="font-display text-sm font-bold text-slate-900">
                      {post.title}
                    </h4>

                    {post.photoDataUrl && (
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() =>
                            setZoomedPhoto({
                              src: post.photoDataUrl!,
                              title: post.title,
                            })
                          }
                          className="block w-full text-left"
                          title="Klik untuk melihat foto ukuran penuh"
                        >
                          <img
                            src={post.photoDataUrl}
                            alt={post.title}
                            className="w-auto max-w-full h-auto rounded-lg border border-slate-200 object-contain bg-white"
                          />
                        </button>
                        {post.photoWidth && post.photoHeight && (
                          <p className="font-mono text-[10px] text-slate-500">
                            Ukuran Asli: {post.photoWidth} × {post.photoHeight} px (klik gambar untuk perbesar)
                          </p>
                        )}
                      </div>
                    )}

                    {ytId && (
                      <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
                        <iframe
                          src={`https://www.youtube.com/embed/${ytId}`}
                          title={post.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="h-full w-full"
                        />
                      </div>
                    )}

                    <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                      {post.content}
                    </p>
                  </div>

                  <p className="text-[11px] font-medium text-slate-500 pt-1 border-t border-slate-200/70">
                    Diposting oleh: <strong className="text-slate-700">{post.authorName}</strong>
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Mode Komunitas Kehidupan yang Baik Spotlight Card */}
      <section className="rounded-xl border border-blue-200 bg-gradient-to-r from-violet-50/70 via-blue-50/60 to-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 max-w-2xl">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
            <HeartHandshake className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-bold text-slate-900">
                Mode Komunitas Kehidupan yang Baik (Khusus Member Premium)
              </h3>
              <span className="inline-flex items-center gap-1 rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-800 tabular-nums">
                <Users className="h-3 w-3" />
                {onlineCount} Online
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Ruang khusus Member Premium &amp; Trial aktif untuk saling curhat positif, berbagi cerita disiplin hidup, menambah teman baru, serta mengikuti sesi Zoom Meeting pembinaan hidup teratur, aman, berani &amp; produktif.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('community')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <HeartHandshake className="h-4 w-4" />
          <span>Buka Komunitas</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </section>

      {/* Detailed Website Guide — Manfaat Kegunaan & Manfaat Premium Selamanya */}
      <section className="rounded-xl border border-violet-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Manfaat Lengkap Website &amp; Keunggulan Member Premium (Sekali Bayar Selamanya)
              </h3>
              <p className="text-xs text-slate-500">
                Trial gratis 7 hari penuh saat mendaftar — lalu Mode Basic (maks 30x edit per 2 minggu) atau aktifkan Kode Premium unik untuk akses penuh selamanya
              </p>
            </div>
          </div>

          {!user?.isPremiumLifetime && user?.role !== 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 whitespace-nowrap"
            >
              <Crown className="h-3.5 w-3.5" />
              <span>Masukkan Kode Premium di Profil</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          {/* Website Benefits Column */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-3">
            <h4 className="font-display text-sm font-bold text-slate-900">
              1. Manfaat &amp; Kegunaan Setiap Fitur Website
            </h4>
            <ul className="space-y-2 text-slate-700 leading-relaxed">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Catatan Keuangan &amp; Multi-Dompet:</strong> Memantau arus kas pemasukan, pengeluaran (Kebutuhan, Kewajiban, Lainnya), kode referensi transaksi, serta saldo real-time tiap rekening bank, e-wallet, dan kas tunai.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Jadwal Harian, Log Tidur/Makan &amp; 8 Agama:</strong> Mengatur jadwal Senin–Minggu (Kerja/Kuliah/Istirahat), mencatat jam tidur, makan &amp; jurnal syukur, serta kutipan motivasi harian sesuai agama Anda.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Kuliah, Akademik &amp; Riwayat Pendidikan:</strong> Menyimpan riwayat SD/MI, SMP/MTs, SMA/SMK/MA, Universitas &amp; Prodi, target IPK, peta jalan semester, jadwal kuliah, jadwal khusus UTS &amp; UAS, serta pelacak tugas.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Pekerjaan, Part-Time &amp; Kreator WFH:</strong> Memantau performa kerja formal, pendapatan ojol/part-time harian, serta target upload &amp; estimasi penghasilan toko online, afiliasi, TikTok, dan YouTube.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Rencana Induk Hidup &amp; Kalender Bulanan:</strong> Menyusun visi jangka panjang lengkap dengan kalender bulanan interaktif dan keterangan peringatan hari penting yang tersinkron ke Google Calendar.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Profil, Sertifikat Kebanggaan &amp; Ucapan Ultah:</strong> Cetak &amp; unduh piagam penghargaan manajemen diri serta kartu ucapan ulang tahun otomatis (terbuka H-5 ultah) lengkap tanda tangan Abdul Kosim.
                </span>
              </li>
            </ul>
          </div>

          {/* Premium Benefits & Purchase Info Column */}
          <div className="rounded-xl border border-violet-200 bg-gradient-to-br from-violet-50/70 via-blue-50/40 to-orange-50/40 p-5 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <h4 className="font-display text-sm font-bold text-violet-900">
                2. Manfaat Khusus Member Premium (Sekali Bayar Selamanya)
              </h4>
              <p className="text-slate-700 leading-relaxed">
                Akun baru otomatis mendapat <strong>Trial Gratis 7 Hari</strong>. Setelah itu akun Basic tetap bisa mengedit seluruh data (nama, profil, keuangan, jadwal, akademik, karier &amp; rencana induk) hingga <strong>30x edit per 2 minggu</strong>. Dengan mengaktifkan Kode Premium sekali bayar, seluruh kunci terbuka selamanya:
              </p>
              <ul className="space-y-2 text-slate-800 leading-relaxed">
                <li className="flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Edit Data Unlimited Selamanya:</strong> Bebas menambah, mengubah, dan menyimpan seluruh data keuangan, jadwal, akademik, karier, profil, dan rencana induk tanpa batas 30x per 2 minggu.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Sinkronisasi Google Sheets &amp; Google Calendar Otomatis:</strong> Cadangkan 8 tab laporan ke Google Sheets pribadi dan kirim peringatan kalender Rencana Induk ke Google Calendar.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Ekspor Excel (.xlsx) &amp; Pengarsipan Bulanan:</strong> Unduh workbook Excel lengkap dan arsipkan transaksi lama secara otomatis kapan saja.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Komunitas Kehidupan yang Baik &amp; Reset Sandi 2 Hari Sekali:</strong> Ikut chat komunitas, sesi Zoom Meeting pembinaan, serta layanan ajukan ganti/reset kode sandi ke Admin.
                  </span>
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-violet-200/70">
              <a
                href={PREMIUM_INFO_LINKS.paymentAndPurchase}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Informasi Pembelian &amp; Pembayaran</span>
              </a>
              <a
                href={PREMIUM_INFO_LINKS.howToBuyCode}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-orange-300 bg-white px-3.5 py-2 text-xs font-semibold text-orange-700 hover:bg-orange-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Cara Beli Kode Premium</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Creator Attribution & Social Links */}
      <CreatorFooter />

      {/* Full-size Photo Lightbox */}
      {zoomedPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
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
              className="w-auto h-auto max-h-[86vh] object-contain rounded-lg"
            />
          </div>
        </div>
      )}
    </div>
  );
}
