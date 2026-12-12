import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Check,
  Copy,
  Crown,
  KeyRound,
  Megaphone,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
  Youtube,
} from 'lucide-react';
import {
  AdminAnalyticsResponse,
  AdminAnnouncement,
  AdminAnnouncementCategory,
  AdminStaffSummary,
  AdminUserSummary,
} from '../types';
import { extractYouTubeVideoId } from '../utils/notificationSound';
import { SimpleBarChart, TrendAreaChart } from './Charts';
import {
  deleteAnnouncementLocal,
  getAdminAnalyticsLocal,
  getAdminStaffLocal,
  getAdminUsersLocal,
  issueResetCodeLocal,
  publishAnnouncementLocal,
  refreshAllPremiumCodesLocal,
  refreshSinglePremiumCodeLocal,
} from '../services/localAppDb';

interface AdminModuleProps {
  authToken: string;
  announcements: AdminAnnouncement[];
  onAnnouncementsUpdated: (next: AdminAnnouncement[]) => void;
  onlineCount?: number;
}

const CATEGORY_LABEL: Record<AdminAnnouncementCategory, string> = {
  umum: 'Informasi Umum',
  motivasi: 'Informasi Motivasi',
  lainnya: 'Informasi Lainnya',
};

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

async function readOriginalAnnouncementPhoto(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
}> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file foto terlalu besar (maksimal 4 MB agar sesuai ukuran asli).');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file foto'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak valid'));
      img.onload = () => {
        resolve({
          dataUrl,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function AdminModule({
  authToken,
  announcements,
  onAnnouncementsUpdated,
  onlineCount,
}: AdminModuleProps) {
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [staffList, setStaffList] = useState<AdminStaffSummary[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);
  const [refreshingKey, setRefreshingKey] = useState<string | null>(null);
  const [issuingResetKey, setIssuingResetKey] = useState<string | null>(null);
  const [issuedResetCodes, setIssuedResetCodes] = useState<
    Record<string, { code: string; expiresAt: string }>
  >({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [zoomedPhoto, setZoomedPhoto] = useState<{ src: string; title: string } | null>(
    null
  );

  // Announcement Composer
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AdminAnnouncementCategory>('umum');
  const [content, setContent] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoDimensions, setPhotoDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [publishing, setPublishing] = useState(false);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4500);
  };

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      setUsers(getAdminUsersLocal(authToken));
    } finally {
      setLoadingUsers(false);
    }
  }, [authToken]);

  const loadAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const body = getAdminAnalyticsLocal(authToken);
      if (body) setAnalytics(body);
    } finally {
      setLoadingAnalytics(false);
    }
  }, [authToken]);

  const loadStaff = useCallback(async () => {
    try {
      setStaffList(getAdminStaffLocal(authToken));
    } catch {
      // non-blocking
    }
  }, [authToken]);

  useEffect(() => {
    void loadUsers();
    void loadStaff();
    void loadAnalytics();
  }, [loadUsers, loadStaff, loadAnalytics]);

  const counts = useMemo(() => {
    let premium = 0;
    let trial = 0;
    let basic = 0;
    let pendingResets = 0;
    for (const u of users) {
      if (u.membershipTier === 'premium') premium++;
      else if (u.membershipTier === 'trial') trial++;
      else basic++;
      if (u.resetRequest?.status === 'pending') pendingResets++;
    }
    return { total: users.length, premium, trial, basic, pendingResets };
  }, [users]);

  const handleRefreshSingleCode = async (userKey: string) => {
    setRefreshingKey(userKey);
    setErrorMsg(null);
    try {
      const body = refreshSinglePremiumCodeLocal(authToken, userKey);
      if (!body.ok || !body.premiumCode) {
        setErrorMsg(body.error || 'Gagal memperbarui kode premium');
        return;
      }
      setUsers((prev) =>
        prev.map((u) =>
          u.key === userKey ? { ...u, premiumCode: body.premiumCode! } : u
        )
      );
      showNotice(`Kode premium baru untuk ${userKey}: ${body.premiumCode}`);
    } finally {
      setRefreshingKey(null);
    }
  };

  const handleRefreshAllCodes = async () => {
    setRefreshingKey('__all__');
    setErrorMsg(null);
    try {
      const res = refreshAllPremiumCodesLocal(authToken);
      if (!res.ok) {
        setErrorMsg('Gagal me-refresh semua kode');
        return;
      }
      await loadUsers();
      showNotice(
        'Seluruh kode premium akun non-premium berhasil diperbarui & dipastikan unik'
      );
    } finally {
      setRefreshingKey(null);
    }
  };

  const handleIssueResetCode = async (userKey: string, username: string) => {
    setIssuingResetKey(userKey);
    setErrorMsg(null);
    try {
      const body = issueResetCodeLocal(authToken, userKey);
      if (!body.ok || !body.resetCode) {
        setErrorMsg(body.error || 'Gagal membuat kode lupa kata sandi.');
        return;
      }
      setIssuedResetCodes((prev) => ({
        ...prev,
        [userKey]: {
          code: body.resetCode!,
          expiresAt: body.expiresAt || '',
        },
      }));
      await loadUsers();
      showNotice(
        `Kode ganti sandi untuk ${username}: ${body.resetCode} (Berikan kode ini ke pengguna)`
      );
    } finally {
      setIssuingResetKey(null);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih berkas gambar (JPG/PNG/WebP/GIF)');
      return;
    }
    try {
      const { dataUrl, width, height } = await readOriginalAnnouncementPhoto(file);
      setPhotoDataUrl(dataUrl);
      setPhotoDimensions({ width, height });
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat foto');
    }
  };

  const handlePublishAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!title.trim() || !content.trim()) {
      setErrorMsg('Judul dan isi informasi wajib diisi');
      return;
    }
    if (youtubeUrl.trim() && !extractYouTubeVideoId(youtubeUrl)) {
      setErrorMsg(
        'Format Link Video YouTube tidak valid (gunakan youtube.com/watch?v=... atau youtu.be/...)'
      );
      return;
    }
    setPublishing(true);
    try {
      const body = publishAnnouncementLocal(authToken, {
        title: title.trim(),
        category,
        content: content.trim(),
        photoDataUrl,
        photoWidth: photoDimensions?.width ?? null,
        photoHeight: photoDimensions?.height ?? null,
        youtubeUrl: youtubeUrl.trim() || null,
      });
      if (!body.ok || !body.announcement) {
        setErrorMsg(body.error || 'Gagal mengunggah postingan');
        return;
      }
      onAnnouncementsUpdated([body.announcement, ...announcements]);
      setTitle('');
      setContent('');
      setPhotoDataUrl(null);
      setPhotoDimensions(null);
      setYoutubeUrl('');
      showNotice(
        'Informasi Admin (foto ukuran asli / YouTube) berhasil dikirim ke semua akun terdaftar!'
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    setErrorMsg(null);
    const ok = deleteAnnouncementLocal(authToken, id);
    if (!ok) {
      setErrorMsg('Gagal menghapus postingan');
      return;
    }
    onAnnouncementsUpdated(announcements.filter((a) => a.id !== id));
    showNotice('Postingan informasi berhasil dihapus');
  };

  const previewYtId = extractYouTubeVideoId(youtubeUrl);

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

      {/* Admin Header & KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
          <p className="text-xs font-semibold text-slate-500">Total Akun Terdaftar</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-slate-900">
            {counts.total}
          </p>
        </div>
        <div className="rounded-xl border border-violet-200 bg-white p-4 space-y-1">
          <p className="text-xs font-semibold text-violet-700">Member Premium</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-violet-700">
            {counts.premium}
          </p>
        </div>
        <div className="rounded-xl border border-blue-200 bg-white p-4 space-y-1">
          <p className="text-xs font-semibold text-blue-600">Trial Gratis 7 Hari</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-blue-600">
            {counts.trial}
          </p>
        </div>
        <div className="rounded-xl border border-orange-200 bg-white p-4 space-y-1">
          <p className="text-xs font-semibold text-orange-600">Akun Basic (30x/2 mgg)</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-orange-600">
            {counts.basic}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-white p-4 space-y-1 col-span-2 lg:col-span-1">
          <p className="text-xs font-semibold text-emerald-700">Pengguna Online Live</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {onlineCount ?? analytics?.onlineCount ?? 0}
          </p>
        </div>
      </div>

      {/* Section 0: Privacy-Preserved Website Usage Growth Analytics Chart */}
      <div className="rounded-xl border border-blue-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Grafik Peningkatan Penggunaan Website (Privasi Terjaga)
              </h2>
              <p className="text-xs text-slate-500">
                Memantau siapa saja yang aktif memakai website dan pertumbuhan aktivitas harian — tanpa pernah membuka isi data pribadi pengguna.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadAnalytics()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Perbarui Grafik</span>
          </button>
        </div>

        <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-950 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0" />
          <span>
            <strong>Jaminan Privasi:</strong> Admin hanya melihat nama pengguna, jenis member, jumlah login &amp; jumlah aktivitas. Seluruh catatan keuangan, jadwal, akademik, karier, dan rencana induk pengguna terisolasi dan tidak dapat dilihat Admin.
          </span>
        </div>

        {loadingAnalytics && !analytics ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Memuat grafik pertumbuhan penggunaan website...
          </div>
        ) : analytics ? (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <TrendAreaChart
                title="Tren Pengguna Aktif Harian (14 Hari Terakhir)"
                subtitle="Jumlah akun unik yang mengakses website setiap hari"
                color="#7c3aed"
                points={analytics.dailyPoints.map((pt) => ({
                  label: pt.date.slice(5),
                  value: pt.activeUsers,
                  formattedValue: `${pt.activeUsers} pengguna`,
                }))}
              />

              <SimpleBarChart
                title="Aktivitas Penggunaan Harian (7 Hari Terakhir)"
                subtitle="Total aksi login, simpan data, dan interaksi komunitas per hari"
                data={analytics.dailyPoints.slice(-7).map((pt) => ({
                  label: pt.date.slice(5),
                  value: pt.totalActions,
                  color: '#2563eb',
                  formattedValue: `${pt.totalActions} aksi`,
                }))}
              />
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Daftar Pengguna yang Memakai Website ({analytics.activeUsers.length} Akun)
              </h3>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Nama Pengguna</th>
                      <th className="px-3 py-2 font-semibold">Jenis Member</th>
                      <th className="px-3 py-2 font-semibold">Aktif Terakhir</th>
                      <th className="px-3 py-2 font-semibold text-right">Total Login</th>
                      <th className="px-3 py-2 font-semibold text-right">Total Aktivitas</th>
                      <th className="px-3 py-2 font-semibold text-right">Privasi Data</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.activeUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                          Belum ada aktivitas pengguna tercatat.
                        </td>
                      </tr>
                    ) : (
                      analytics.activeUsers.map((m, idx) => (
                        <tr key={`${m.username}-${idx}`} className="hover:bg-slate-50/60">
                          <td className="px-3 py-2 font-semibold text-slate-900">
                            {m.username}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-flex rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                m.membershipTier === 'premium'
                                  ? 'bg-violet-100 text-violet-800'
                                  : m.membershipTier === 'trial'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-orange-100 text-orange-800'
                              }`}
                            >
                              {m.membershipTier}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-600">
                            {m.lastActiveAt
                              ? new Date(m.lastActiveAt).toLocaleString('id-ID')
                              : '-'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {m.loginCount}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-blue-700">
                            {m.activityCount}
                          </td>
                          <td className="px-3 py-2 text-right text-[11px] font-medium text-slate-500">
                            Terkunci &amp; Pribadi
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}
      </div>

      {/* Section 1: Registered Accounts, Unique Premium Codes & Forgot Password Resets */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Daftar Akun Terdaftar, Kode Premium &amp; Permintaan Lupa Sandi
              </h2>
              <p className="text-xs text-slate-500">
                Kelola Kode Premium unik tiap akun (berbeda tiap akun) serta terbitkan kode reset kata sandi untuk member Premium (batas keamanan 2 hari sekali).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {counts.pendingResets > 0 && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-orange-300 bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-800">
                <KeyRound className="h-3.5 w-3.5" />
                <span>{counts.pendingResets} Permintaan Reset Sandi</span>
              </span>
            )}
            <button
              type="button"
              disabled={refreshingKey === '__all__'}
              onClick={handleRefreshAllCodes}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>
                {refreshingKey === '__all__'
                  ? 'Me-refresh...'
                  : 'Refresh Semua Kode Basic/Trial'}
              </span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Nama &amp; Email</th>
                <th className="px-3 py-2.5 font-semibold">Status Member</th>
                <th className="px-3 py-2.5 font-semibold">Sisa Edit / Trial</th>
                <th className="px-3 py-2.5 font-semibold">Kode Premium Unik</th>
                <th className="px-3 py-2.5 font-semibold">Permintaan Lupa Sandi</th>
                <th className="px-3 py-2.5 font-semibold text-right">Aksi Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingUsers ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                    Memuat daftar akun...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                    Belum ada akun pengguna terdaftar.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const issued = issuedResetCodes[u.key];
                  const isCooldownLocked =
                    Boolean(u.resetRequest?.cooldownUntil) &&
                    Date.parse(u.resetRequest!.cooldownUntil!) > Date.now();
                  return (
                    <tr key={u.key} className="hover:bg-slate-50/50 align-top">
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{u.username}</p>
                        <p className="text-[11px] text-slate-500">{u.email || '-'}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        {u.membershipTier === 'premium' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-violet-100 px-2 py-0.5 font-semibold text-violet-800">
                            <Crown className="h-3 w-3" />
                            <span>Premium Selamanya</span>
                          </span>
                        ) : u.membershipTier === 'trial' ? (
                          <span className="inline-flex items-center rounded-md bg-blue-100 px-2 py-0.5 font-semibold text-blue-800">
                            Trial Gratis 7 Hari
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-orange-100 px-2 py-0.5 font-semibold text-orange-800">
                            Basic
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-600">
                        {u.membershipTier === 'premium'
                          ? 'Unlimited'
                          : u.membershipTier === 'trial'
                            ? `s/d ${new Date(u.trialEndsAt).toLocaleDateString('id-ID')}`
                            : `${u.weeklyEditsRemaining ?? 0}/30 (2 mgg)`}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="inline-flex items-center gap-1.5">
                          <code className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono font-bold text-slate-900">
                            {u.premiumCode}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(u.premiumCode)}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            title="Salin Kode"
                          >
                            {copiedCode === u.premiumCode ? (
                              <Check className="h-3.5 w-3.5 text-blue-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 space-y-1">
                        {!u.isPremiumLifetime ? (
                          <span className="text-[11px] text-slate-400">
                            Khusus Member Premium
                          </span>
                        ) : u.resetRequest?.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 rounded bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-800">
                            Meminta Kode Reset Sandi!
                          </span>
                        ) : u.resetRequest?.status === 'approved' ? (
                          <span className="inline-flex items-center gap-1 rounded bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-800">
                            Kode Sudah Diterbitkan
                          </span>
                        ) : isCooldownLocked ? (
                          <span className="text-[11px] text-slate-500">
                            Terkunci 2 hari s/d{' '}
                            {new Date(u.resetRequest!.cooldownUntil!).toLocaleDateString(
                              'id-ID'
                            )}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500">Tidak ada permintaan</span>
                        )}

                        {issued && (
                          <div className="flex items-center gap-1.5 pt-1">
                            <code className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono font-bold text-emerald-800">
                              {issued.code}
                            </code>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(issued.code)}
                              className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
                              title="Salin Kode Reset"
                            >
                              {copiedCode === issued.code ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={refreshingKey === u.key}
                            onClick={() => handleRefreshSingleCode(u.key)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>Refresh Kode</span>
                          </button>

                          {u.isPremiumLifetime && (
                            <button
                              type="button"
                              disabled={issuingResetKey === u.key || isCooldownLocked}
                              onClick={() => handleIssueResetCode(u.key, u.username)}
                              className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-800 hover:bg-orange-100 disabled:opacity-45 whitespace-nowrap"
                            >
                              <KeyRound className="h-3 w-3" />
                              <span>
                                {issuingResetKey === u.key
                                  ? 'Membuat...'
                                  : 'Buat Kode Reset'}
                              </span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 1B: Registered Pegawai / Pengelola Database */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Database Pegawai / Pengelola Admin ({staffList.length} Akun)
              </h2>
              <p className="text-xs text-slate-500">
                Setiap pegawai yang mendaftar menggunakan Kode Sandi Ke-2 Pengelola otomatis masuk ke database Admin berikut ini.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Nama Pegawai</th>
                <th className="px-3 py-2.5 font-semibold">Email Pegawai</th>
                <th className="px-3 py-2.5 font-semibold">Terdaftar Sejak</th>
                <th className="px-3 py-2.5 font-semibold">Login Terakhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staffList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                    Belum ada data pegawai tercatat.
                  </td>
                </tr>
              ) : (
                staffList.map((st) => (
                  <tr key={st.key} className="hover:bg-slate-50/50">
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      {st.username}
                    </td>
                    <td className="px-3 py-2 text-slate-700">{st.email}</td>
                    <td className="px-3 py-2 font-mono text-slate-600">
                      {new Date(st.createdAt).toLocaleString('id-ID')}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-600">
                      {st.lastActiveAt
                        ? new Date(st.lastActiveAt).toLocaleString('id-ID')
                        : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2: Admin Broadcast / Upload Photos at Original Size + YouTube Video */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Upload &amp; Kelola Postingan Informasi (Ukuran Foto Asli &amp; Video YouTube)
            </h2>
            <p className="text-xs text-slate-500">
              Foto diunggah dan ditampilkan kepada seluruh akun dengan proporsi ukuran asli tanpa terpotong, serta dapat melampirkan link video YouTube.
            </p>
          </div>
        </div>

        <form
          onSubmit={handlePublishAnnouncement}
          className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-800">
                Judul Informasi / Post Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Update Fitur Terbaru atau Pengumuman Bluekosstore..."
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800">
                Kategori Keterangan
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as AdminAnnouncementCategory)
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
              >
                <option value="umum">Informasi Umum</option>
                <option value="motivasi">Informasi Motivasi</option>
                <option value="lainnya">Informasi Lainnya</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800">
              Isi / Keterangan Lengkap
            </label>
            <textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tulis informasi, motivasi, atau promo produk untuk seluruh pengguna..."
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Youtube className="h-4 w-4 text-rose-600" />
              <span>Link Video YouTube (Opsional)</span>
            </label>
            <input
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... atau https://youtu.be/..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Camera className="h-3.5 w-3.5 text-violet-600" />
                <span>
                  {photoDataUrl
                    ? 'Ganti Foto (Ukuran Asli)'
                    : 'Upload Foto (Ukuran Asli)'}
                </span>
              </button>
              {photoDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoDataUrl(null);
                    setPhotoDimensions(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus Foto</span>
                </button>
              )}
              {photoDimensions && (
                <span className="font-mono text-[11px] font-semibold text-slate-600">
                  Ukuran Asli: {photoDimensions.width} × {photoDimensions.height} px
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={publishing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {publishing ? 'Mengunggah...' : 'Upload ke Semua Akun'}
              </span>
            </button>
          </div>

          {photoDataUrl && (
            <div className="pt-2">
              <p className="text-[11px] font-semibold text-slate-500 mb-1">
                Pratinjau Foto Sesuai Proporsi Asli:
              </p>
              <img
                src={photoDataUrl}
                alt="Pratinjau Upload"
                className="w-auto max-w-full h-auto rounded-lg border border-slate-200 object-contain bg-white"
              />
            </div>
          )}

          {previewYtId && (
            <div className="pt-2">
              <p className="text-[11px] font-semibold text-slate-500 mb-1">
                Pratinjau Video YouTube:
              </p>
              <div className="aspect-video max-w-md overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
                <iframe
                  src={`https://www.youtube.com/embed/${previewYtId}`}
                  title="Pratinjau YouTube"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            </div>
          )}
        </form>

        {/* Published Announcements List */}
        <div className="space-y-3">
          <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-violet-600" />
            <span>Daftar Postingan Aktif ({announcements.length})</span>
          </h3>

          {announcements.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center border border-slate-200 rounded-xl">
              Belum ada postingan informasi yang diunggah Admin.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {announcements.map((post) => {
                const ytId = extractYouTubeVideoId(post.youtubeUrl);
                return (
                  <article
                    key={post.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            post.category === 'motivasi'
                              ? 'bg-violet-100 text-violet-800'
                              : post.category === 'lainnya'
                                ? 'bg-orange-100 text-orange-800'
                                : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {CATEGORY_LABEL[post.category]}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteAnnouncement(post.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Hapus</span>
                        </button>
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
                            title="Klik untuk memperbesar sesuai resolusi penuh"
                          >
                            <img
                              src={post.photoDataUrl}
                              alt={post.title}
                              className="w-auto max-w-full h-auto rounded-lg border border-slate-200 object-contain bg-white"
                            />
                          </button>
                          {post.photoWidth && post.photoHeight && (
                            <p className="font-mono text-[10px] text-slate-500">
                              Dimensi Asli: {post.photoWidth} × {post.photoHeight} px (klik foto untuk zoom penuh)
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

                    <p className="text-[10px] font-mono text-slate-500">
                      {post.authorName} ·{' '}
                      {new Date(post.createdAt).toLocaleString('id-ID')}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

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
