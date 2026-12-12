import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Cake,
  Calendar,
  Camera,
  Check,
  Clock,
  Crown,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  Mail,
  Printer,
  Save,
  Sparkles,
  Trash2,
  Unlock,
  User,
  UserCircle,
} from 'lucide-react';
import { AuthUser } from '../types';
import { downloadCertificatePng } from '../utils/certificateCanvas';
import { PROFESSIONAL_MOTTO } from '../utils/notificationSound';
import { CreatorSignatureBlock } from './CreatorSignature';

export const PREMIUM_INFO_LINKS = {
  paymentAndPurchase:
    'https://bluekosstore.art.blog/informasi-pembayaran-dan-pembelian-website-manajemen-keuangan/',
  howToBuyCode: 'https://bluekosstore.art.blog/cara-beli/',
};

export function getMemberTierLabel(user: AuthUser): string {
  if (user.role === 'admin') return 'Admin Utama';
  if (user.isPremiumLifetime || user.membershipTier === 'premium') {
    return 'Member Premium Selamanya';
  }
  if (user.membershipTier === 'trial') return 'Trial Gratis 7 Hari';
  return 'Member Basic';
}

export interface BirthdaySummary {
  formattedDate: string;
  age: number;
  daysUntilNext: number;
  nextAge: number;
  isBirthdayToday: boolean;
}

export function getBirthdaySummary(birthDate?: string | null): BirthdaySummary | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [yStr, mStr, dStr] = birthDate.split('-');
  const birthYear = Number(yStr);
  const birthMonth = Number(mStr);
  const birthDay = Number(dStr);
  if (!birthYear || !birthMonth || !birthDay) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let age = today.getFullYear() - birthYear;
  const hadBirthdayThisYear =
    today.getMonth() + 1 > birthMonth ||
    (today.getMonth() + 1 === birthMonth && today.getDate() >= birthDay);
  if (!hadBirthdayThisYear) {
    age -= 1;
  }

  const isBirthdayToday =
    today.getMonth() + 1 === birthMonth && today.getDate() === birthDay;

  let nextBirthday = new Date(today.getFullYear(), birthMonth - 1, birthDay);
  if (nextBirthday < today) {
    nextBirthday = new Date(today.getFullYear() + 1, birthMonth - 1, birthDay);
  }
  const diffMs = nextBirthday.getTime() - today.getTime();
  const daysUntilNext = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const nextAge = isBirthdayToday ? Math.max(0, age) : Math.max(0, age + 1);

  const formattedDate = new Date(birthYear, birthMonth - 1, birthDay).toLocaleDateString(
    'id-ID',
    {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }
  );

  return {
    formattedDate,
    age: Math.max(0, age),
    daysUntilNext,
    nextAge,
    isBirthdayToday,
  };
}

export interface BirthdayAccessState {
  unlocked: boolean;
  reason: 'no-birthdate' | 'unlocked' | 'locked';
  isBirthdayToday: boolean;
  daysUntilBirthday: number;
  targetAge: number;
  birthDateFormatted: string;
  unlockDateFormatted: string;
  nextBirthdayFormatted: string;
  countdown: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  };
}

export function getBirthdayAccessState(
  birthDate: string | null | undefined,
  now: Date
): BirthdayAccessState {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return {
      unlocked: false,
      reason: 'no-birthdate',
      isBirthdayToday: false,
      daysUntilBirthday: 0,
      targetAge: 0,
      birthDateFormatted: '',
      unlockDateFormatted: '',
      nextBirthdayFormatted: '',
      countdown: { days: 0, hours: 0, minutes: 0, seconds: 0 },
    };
  }

  const [yStr, mStr, dStr] = birthDate.split('-');
  const birthYear = Number(yStr);
  const birthMonth = Number(mStr);
  const birthDay = Number(dStr);
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const isBirthdayToday =
    now.getMonth() + 1 === birthMonth && now.getDate() === birthDay;

  let nextBirthdayMidnight = new Date(
    todayMidnight.getFullYear(),
    birthMonth - 1,
    birthDay
  );
  if (nextBirthdayMidnight < todayMidnight) {
    nextBirthdayMidnight = new Date(
      todayMidnight.getFullYear() + 1,
      birthMonth - 1,
      birthDay
    );
  }

  const daysUntilBirthday = Math.round(
    (nextBirthdayMidnight.getTime() - todayMidnight.getTime()) /
      (1000 * 60 * 60 * 24)
  );
  const targetAge = Math.max(0, nextBirthdayMidnight.getFullYear() - birthYear);

  const unlockDate = new Date(
    nextBirthdayMidnight.getTime() - 5 * 24 * 60 * 60 * 1000
  );

  const birthDateFormatted = new Date(
    birthYear,
    birthMonth - 1,
    birthDay
  ).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const unlockDateFormatted = unlockDate.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const nextBirthdayFormatted = nextBirthdayMidnight.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  if (daysUntilBirthday <= 5 || now >= unlockDate) {
    return {
      unlocked: true,
      reason: 'unlocked',
      isBirthdayToday,
      daysUntilBirthday,
      targetAge,
      birthDateFormatted,
      unlockDateFormatted,
      nextBirthdayFormatted,
      countdown: { days: 0, hours: 0, minutes: 0, seconds: 0 },
    };
  }

  const remainingMs = Math.max(0, unlockDate.getTime() - now.getTime());
  const totalSeconds = Math.floor(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    unlocked: false,
    reason: 'locked',
    isBirthdayToday: false,
    daysUntilBirthday,
    targetAge,
    birthDateFormatted,
    unlockDateFormatted,
    nextBirthdayFormatted,
    countdown: { days, hours, minutes, seconds },
  };
}

async function resizeImageToDataUrl(file: File, maxSize = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses gambar'));
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface ProfileModuleProps {
  user: AuthUser;
  saving: boolean;
  isOnline?: boolean;
  onUpdateProfile: (updates: {
    username: string;
    photoDataUrl: string | null;
    birthDate: string | null;
  }) => Promise<boolean>;
  onRedeemPremiumCode?: (code: string) => Promise<{ ok: boolean; message: string }>;
  onChangePasscode?: (
    currentPasscode: string,
    newPasscode: string
  ) => Promise<{ ok: boolean; message: string }>;
}

export function ProfileModule({
  user,
  saving,
  isOnline: _isOnline = true,
  onUpdateProfile,
  onRedeemPremiumCode,
  onChangePasscode,
}: ProfileModuleProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [nameDraft, setNameDraft] = useState(user.username);
  const [photoDraft, setPhotoDraft] = useState<string | null>(user.photoDataUrl || null);
  const [birthDateDraft, setBirthDateDraft] = useState<string>(user.birthDate || '');
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [printMode, setPrintMode] = useState<'pride' | 'birthday' | null>(null);
  const [downloadingCard, setDownloadingCard] = useState<'pride' | 'birthday' | null>(null);

  // Premium Code Redemption state
  const [premiumCodeInput, setPremiumCodeInput] = useState('');
  const [redeemingCode, setRedeemingCode] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Premium-Only Change Passcode (2-Day Cooldown) state
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmNewPasscode, setConfirmNewPasscode] = useState('');
  const [changingPasscode, setChangingPasscode] = useState(false);
  const [passcodeFeedback, setPasscodeFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setNameDraft(user.username);
    setPhotoDraft(user.photoDataUrl || null);
    setBirthDateDraft(user.birthDate || '');
  }, [user.username, user.photoDataUrl, user.birthDate]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTick(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onAfterPrint = () => setPrintMode(null);
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  const birthdayInfo = useMemo(
    () => getBirthdaySummary(birthDateDraft || null),
    [birthDateDraft]
  );

  const birthdayAccess = useMemo(
    () => getBirthdayAccessState(birthDateDraft || user.birthDate || null, nowTick),
    [birthDateDraft, user.birthDate, nowTick]
  );

  const memberLabel = useMemo(() => getMemberTierLabel(user), [user]);
  const joinedAtFormatted = useMemo(() => {
    try {
      return new Date(user.createdAt).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return user.createdAt;
    }
  }, [user.createdAt]);

  const handlePrintCard = (kind: 'pride' | 'birthday') => {
    setPrintMode(kind);
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
      }, 60);
    });
  };

  const handleDownloadCard = async (kind: 'pride' | 'birthday') => {
    setDownloadingCard(kind);
    try {
      await downloadCertificatePng({
        kind,
        username: (nameDraft || user.username).trim() || user.username,
        photoDataUrl: photoDraft,
        age: birthdayAccess.targetAge || birthdayInfo?.age,
        birthDateFormatted: birthdayAccess.birthDateFormatted,
        memberLabel,
        joinedAtFormatted,
      });
    } finally {
      setDownloadingCard(null);
    }
  };

  const handleRedeemSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onRedeemPremiumCode) return;
    const clean = premiumCodeInput.trim().toUpperCase();
    if (!clean) {
      setRedeemFeedback({
        ok: false,
        message: 'Masukkan Kode Premium Anda terlebih dahulu.',
      });
      return;
    }
    setRedeemingCode(true);
    setRedeemFeedback(null);
    try {
      const result = await onRedeemPremiumCode(clean);
      setRedeemFeedback(result);
      if (result.ok) {
        setPremiumCodeInput('');
      }
    } finally {
      setRedeemingCode(false);
    }
  };

  const passcodeCooldownUntil = useMemo(() => {
    if (!user.lastPasswordChangedAt) return null;
    const ms = Date.parse(user.lastPasswordChangedAt);
    if (!Number.isFinite(ms)) return null;
    const unlockAt = ms + 2 * 24 * 60 * 60 * 1000;
    return unlockAt > Date.now() ? new Date(unlockAt) : null;
  }, [user.lastPasswordChangedAt]);

  const handleChangePasscodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onChangePasscode) return;
    setPasscodeFeedback(null);
    if (newPasscode.length < 4) {
      setPasscodeFeedback({
        ok: false,
        message: 'Kode Sandi baru minimal 4 karakter.',
      });
      return;
    }
    if (newPasscode !== confirmNewPasscode) {
      setPasscodeFeedback({
        ok: false,
        message: 'Konfirmasi Kode Sandi baru tidak cocok.',
      });
      return;
    }
    setChangingPasscode(true);
    try {
      const result = await onChangePasscode(currentPasscode, newPasscode);
      setPasscodeFeedback(result);
      if (result.ok) {
        setCurrentPasscode('');
        setNewPasscode('');
        setConfirmNewPasscode('');
      }
    } finally {
      setChangingPasscode(false);
    }
  };

  const initials = useMemo(() => {
    const parts = (nameDraft || user.username).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'MK';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }, [nameDraft, user.username]);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Pilih file gambar (JPG, PNG, atau WebP) / Select an image file');
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setProcessingPhoto(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 320);
      setPhotoDraft(dataUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal memuat foto profil / Failed to load profile photo'
      );
    } finally {
      setProcessingPhoto(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const cleanName = nameDraft.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setErrorMsg(
        'Nama harus antara 2–80 karakter / Name must be between 2 and 80 characters'
      );
      return;
    }

    const ok = await onUpdateProfile({
      username: cleanName,
      photoDataUrl: photoDraft,
      birthDate: birthDateDraft.trim() || null,
    });
    if (ok) {
      setStatusMsg('Profil berhasil disimpan / Profile saved successfully');
      setTimeout(() => setStatusMsg(null), 3500);
    }
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Membership Tier, Premium Code Redemption & Account Security Card */}
      <div className="rounded-xl border border-violet-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Status Keanggotaan &amp; Kode Premium / Membership Status
              </h2>
              <p className="text-xs text-slate-500">
                Trial gratis 7 hari setelah daftar, kemudian mode Basic (maks 30x edit per 2 minggu untuk seluruh data &amp; profil), atau aktifkan Kode Premium unik untuk akses penuh selamanya.
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap ${
              user.isPremiumLifetime || user.role === 'admin'
                ? 'bg-violet-100 text-violet-800'
                : user.membershipTier === 'trial'
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-orange-100 text-orange-800'
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            <span>{memberLabel}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
            <p className="text-slate-500">Jenis Member</p>
            <p className="font-bold text-slate-900">{memberLabel}</p>
            <p className="text-[11px] text-slate-500">
              {user.isPremiumLifetime || user.role === 'admin'
                ? 'Sekali bayar, akses penuh tanpa batas selamanya.'
                : user.membershipTier === 'trial'
                  ? `Masa trial penuh aktif s/d ${user.trialEndsAt ? new Date(user.trialEndsAt).toLocaleDateString('id-ID') : '-'}.`
                  : 'Mode Basic: bisa ubah seluruh data & nama/profil hingga 30 kali edit per 2 minggu (reset otomatis tiap 14 hari).'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
            <p className="text-slate-500">Bergabung Sejak</p>
            <p className="font-bold text-slate-900">{joinedAtFormatted}</p>
            <p className="text-[11px] text-violet-700 font-semibold">
              Prinsip Profesional: &ldquo;{PROFESSIONAL_MOTTO}&rdquo;
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
            <p className="text-slate-500">Batas Edit / Status Akses</p>
            <p className="font-mono font-bold text-slate-900">
              {user.isPremiumLifetime || user.role === 'admin'
                ? 'Unlimited (Premium Selamanya)'
                : user.membershipTier === 'trial'
                  ? 'Unlimited (Masa Trial 7 Hari)'
                  : `${user.weeklyEditsRemaining ?? 0} / 30 edit tersisa (2 minggu)`}
            </p>
            <p className="text-[11px] text-slate-500">
              {user.isPremiumLifetime || user.role === 'admin'
                ? 'Semua fitur, Google Sync, Excel, Ganti Sandi & Komunitas terbuka penuh.'
                : user.nextWeeklyResetAt
                  ? `Reset kuota edit berikutnya: ${new Date(user.nextWeeklyResetAt).toLocaleDateString('id-ID')}`
                  : 'Upgrade ke Premium untuk bebas kunci selamanya.'}
            </p>
          </div>
        </div>

        {/* Redeem Unique Premium Code Card (for Trial & Basic accounts) */}
        {!user.isPremiumLifetime && user.role !== 'admin' && (
          <div className="rounded-xl border border-violet-200 bg-gradient-to-r from-violet-50/70 via-blue-50/50 to-orange-50/50 p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet-700" />
                <span>Aktivasi Kode Premium (Sekali Bayar, Akses Selamanya)</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Setiap akun memiliki <strong>Kode Premium unik tersendiri</strong> yang berbeda antar akun. Setelah melakukan pembayaran, masukkan Kode Premium khusus akun Anda dari Admin di bawah ini untuk membuka kunci selamanya:
              </p>
            </div>

            <form
              onSubmit={handleRedeemSubmit}
              className="flex flex-col sm:flex-row gap-2.5 text-xs"
            >
              <input
                type="text"
                value={premiumCodeInput}
                onChange={(e) => setPremiumCodeInput(e.target.value.toUpperCase())}
                placeholder="Masukkan Kode Premium (contoh: BK-XXXX-YYYY)..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono font-bold uppercase text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case"
              />
              <button
                type="submit"
                disabled={redeemingCode}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-5 py-2.5 font-semibold text-white hover:bg-violet-700 disabled:opacity-50 whitespace-nowrap"
              >
                <Crown className="h-4 w-4" />
                <span>
                  {redeemingCode ? 'Memverifikasi...' : 'Aktifkan Kode Premium'}
                </span>
              </button>
            </form>

            {redeemFeedback && (
              <div
                className={`rounded-lg border px-3.5 py-2.5 text-xs font-semibold ${
                  redeemFeedback.ok
                    ? 'border-blue-200 bg-blue-50 text-blue-900'
                    : 'border-orange-300 bg-orange-50 text-orange-900'
                }`}
              >
                {redeemFeedback.message}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              <a
                href={PREMIUM_INFO_LINKS.paymentAndPurchase}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Informasi Pembelian &amp; Pembayaran</span>
              </a>
              <a
                href={PREMIUM_INFO_LINKS.howToBuyCode}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-white px-3 py-1.5 font-semibold text-orange-700 hover:bg-orange-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Informasi Cara Beli Kode Premium</span>
              </a>
            </div>
          </div>
        )}

        {/* Premium-Only Passcode Protection & 2-Day Cooldown Replacement Card */}
        {user.role !== 'admin' && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-blue-600" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Keamanan &amp; Ganti Kode Sandi Akun (Khusus Member Premium · Batas 2 Hari Sekali)
                </h3>
              </div>
              {passcodeCooldownUntil && (
                <span className="rounded bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-800">
                  Bisa diganti lagi: {passcodeCooldownUntil.toLocaleString('id-ID')}
                </span>
              )}
            </div>

            {!user.isPremiumLifetime ? (
              <p className="text-xs text-slate-600">
                Fitur ganti kata sandi &amp; ajukan kode reset sandi ke Admin hanya tersedia untuk akun <strong>Member Premium Selamanya</strong>. Aktifkan Kode Premium di atas untuk membuka fitur ini.
              </p>
            ) : (
              <form onSubmit={handleChangePasscodeSubmit} className="space-y-3 text-xs">
                <p className="text-slate-600">
                  Setiap sandi dilindungi sistem dan hanya dapat diubah maksimal <strong>1 kali setiap 2 hari</strong> untuk keamanan akun Premium Anda.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="password"
                    value={currentPasscode}
                    onChange={(e) => setCurrentPasscode(e.target.value)}
                    placeholder="Kode Sandi Saat Ini..."
                    required
                    disabled={Boolean(passcodeCooldownUntil)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 disabled:bg-slate-100"
                  />
                  <input
                    type="password"
                    value={newPasscode}
                    onChange={(e) => setNewPasscode(e.target.value)}
                    placeholder="Kode Sandi Baru (min 4)..."
                    required
                    disabled={Boolean(passcodeCooldownUntil)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 disabled:bg-slate-100"
                  />
                  <input
                    type="password"
                    value={confirmNewPasscode}
                    onChange={(e) => setConfirmNewPasscode(e.target.value)}
                    placeholder="Ulangi Kode Sandi Baru..."
                    required
                    disabled={Boolean(passcodeCooldownUntil)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 disabled:bg-slate-100"
                  />
                </div>
                {passcodeFeedback && (
                  <div
                    className={`rounded-lg border px-3 py-2 font-semibold ${
                      passcodeFeedback.ok
                        ? 'border-blue-200 bg-blue-50 text-blue-900'
                        : 'border-orange-300 bg-orange-50 text-orange-900'
                    }`}
                  >
                    {passcodeFeedback.message}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={
                    changingPasscode || Boolean(passcodeCooldownUntil)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>
                    {changingPasscode ? 'Memperbarui...' : 'Simpan Kode Sandi Baru'}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
              <UserCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Profil Pengguna / User Profile
              </h2>
              <p className="text-xs text-slate-500">
                Ubah nama tampilan, unggah foto profil, dan atur tanggal lahir atau ulang tahun Anda
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          {/* Avatar & Photo Upload Row */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border-2 border-violet-300 bg-violet-100 flex items-center justify-center">
              {photoDraft ? (
                <img
                  src={photoDraft}
                  alt={nameDraft || 'Foto Profil'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-display text-2xl font-bold text-violet-700">
                  {initials}
                </span>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <p className="text-sm font-bold text-slate-900">
                Foto Profil / Profile Photo
              </p>
              <p className="text-xs text-slate-600">
                Foto otomatis dikompresi agar ringan saat disimpan online maupun mode offline.
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={processingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>
                    {processingPhoto
                      ? 'Memproses...'
                      : photoDraft
                        ? 'Ganti Foto / Change Photo'
                        : 'Tambah Foto / Upload Photo'}
                  </span>
                </button>

                {photoDraft && (
                  <button
                    type="button"
                    onClick={() => setPhotoDraft(null)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus Foto / Remove</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Name & Birth Date Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-name"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
              >
                <User className="h-3.5 w-3.5 text-violet-600" />
                <span>Nama Tampilan / Display Name</span>
              </label>
              <input
                id="profile-name"
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Masukkan nama Anda..."
                maxLength={80}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/20"
              />
              <p className="text-[11px] text-slate-500">
                Minimal 2 karakter, maksimal 80 karakter.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-birthdate"
                className="flex items-center gap-1.5 text-xs font-bold text-slate-800"
              >
                <Cake className="h-3.5 w-3.5 text-orange-600" />
                <span>Tanggal Lahir / Ulang Tahun (Birth Date)</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="profile-birthdate"
                  type="date"
                  max={todayIso}
                  value={birthDateDraft}
                  onChange={(e) => setBirthDateDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
                {birthDateDraft && (
                  <button
                    type="button"
                    onClick={() => setBirthDateDraft('')}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 whitespace-nowrap"
                  >
                    Hapus
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Digunakan untuk menghitung umur & pengingat ulang tahun Anda.
              </p>
            </div>
          </div>

          {/* Live Birthday & Age Preview Card */}
          {birthdayInfo && (
            <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white border border-orange-200 text-orange-600">
                  <Cake className="h-5 w-5" />
                </div>
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-slate-900">
                    {birthdayInfo.isBirthdayToday
                      ? `Selamat Ulang Tahun ke-${birthdayInfo.age}!`
                      : `Ulang Tahun: ${birthdayInfo.formattedDate}`}
                  </p>
                  <p className="text-slate-600">
                    Usia saat ini: <strong className="text-slate-900">{birthdayInfo.age} tahun</strong>
                    {!birthdayInfo.isBirthdayToday && (
                      <>
                        {' '}· {birthdayInfo.daysUntilNext} hari lagi menuju ulang tahun ke-{birthdayInfo.nextAge}
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Account Read-Only Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-blue-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-slate-500">Email Akun / Account Email</p>
                <p className="font-semibold text-slate-900 truncate">
                  {user.email || 'Akun Lokal'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Calendar className="h-4 w-4 text-violet-600 shrink-0" />
              <div>
                <p className="text-slate-500">Bergabung Sejak / Member Since</p>
                <p className="font-semibold text-slate-900">
                  {new Date(user.createdAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-orange-300 bg-orange-50 px-4 py-2.5 text-xs font-semibold text-orange-900">
              {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-900">
              <Check className="h-4 w-4 text-blue-600 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || processingPhoto}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-violet-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Profil / Save Profile'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Printable & Downloadable Self-Management Pride Certificate */}
      <section
        className={`rounded-xl border-2 border-violet-200 bg-white p-6 space-y-5 ${
          printMode === 'pride' ? 'print-active-card' : ''
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Sertifikat Apresiasi Manajemen Kehidupan / Self-Management Certificate
              </h3>
              <p className="text-xs text-slate-500">
                Dapat dicetak langsung atau diunduh sebagai gambar PNG lengkap dengan tanda tangan pembuat & media sosial
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => handlePrintCard('pride')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak / Print</span>
            </button>
            <button
              type="button"
              disabled={downloadingCard === 'pride'}
              onClick={() => handleDownloadCard('pride')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {downloadingCard === 'pride' ? 'Mengunduh...' : 'Unduh PNG / Download'}
              </span>
            </button>
          </div>
        </div>

        {/* Certificate Body */}
        <div className="rounded-xl border border-violet-200 bg-gradient-to-r from-violet-50 via-blue-50/70 to-orange-50/60 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-violet-700">
                Piagam Penghargaan Pribadi · Manajemen Kehidupan
              </p>
              <h4 className="font-display text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                Selamat Anda <span className="text-violet-700">{nameDraft || user.username}</span>!
                <br />
                Saya bangga dengan manajemen saya.
              </h4>
              <p className="text-xs leading-relaxed text-slate-600">
                Terus pertahankan kedisiplinan dalam mengatur keuangan, ibadah, jadwal kuliah, karier, serta rencana induk hidup Anda dengan konsisten dan penuh rasa syukur.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-white/90 px-2.5 py-1 font-bold text-violet-800">
                  <Crown className="h-3 w-3" />
                  Jenis Member: {memberLabel}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white/90 px-2.5 py-1 font-semibold text-slate-700">
                  <Calendar className="h-3 w-3 text-blue-600" />
                  Bergabung Sejak: {joinedAtFormatted}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2.5 py-1 font-bold text-orange-800">
                  Prinsip: &ldquo;{PROFESSIONAL_MOTTO}&rdquo;
                </span>
              </div>
            </div>

            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-violet-300 bg-white flex items-center justify-center">
              {photoDraft ? (
                <img
                  src={photoDraft}
                  alt={nameDraft || user.username}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-display text-xl font-bold text-violet-700">
                  {initials}
                </span>
              )}
            </div>
          </div>

          <CreatorSignatureBlock />
        </div>
      </section>

      {/* Printable & Downloadable Birthday Greeting Column (Locked until 5 days before birthday) */}
      <section
        className={`rounded-xl border-2 p-6 space-y-5 ${
          birthdayAccess.unlocked
            ? 'border-orange-200 bg-white'
            : 'border-slate-200 bg-white'
        } ${printMode === 'birthday' ? 'print-active-card' : ''}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                birthdayAccess.unlocked
                  ? 'bg-orange-50 text-orange-600'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {birthdayAccess.unlocked ? (
                <Unlock className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Kolom Ucapan Selamat Ulang Tahun / Birthday Greeting Card
              </h3>
              <p className="text-xs text-slate-500">
                Otomatis terbuka 5 hari sebelum hari ulang tahun Anda dan dapat dicetak atau diunduh
              </p>
            </div>
          </div>

          {birthdayAccess.unlocked && (
            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => handlePrintCard('birthday')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak Ucapan / Print</span>
              </button>
              <button
                type="button"
                disabled={downloadingCard === 'birthday'}
                onClick={() => handleDownloadCard('birthday')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {downloadingCard === 'birthday'
                    ? 'Mengunduh...'
                    : 'Unduh Ucapan PNG / Download'}
                </span>
              </button>
            </div>
          )}
        </div>

        {birthdayAccess.reason === 'no-birthdate' ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center space-y-2">
            <Lock className="h-8 w-8 text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-slate-900">
              Kolom Ulang Tahun Masih Terkunci / Birthday Section Locked
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Isi <strong>Tanggal Lahir / Ulang Tahun</strong> Anda pada formulir profil di atas lalu simpan untuk mengaktifkan hitung mundur pembukaan akses (terbuka 5 hari sebelum hari ulang tahun).
            </p>
          </div>
        ) : !birthdayAccess.unlocked ? (
          <div className="rounded-xl border border-orange-200 bg-orange-50/40 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white border border-orange-200 text-orange-600">
                  <Clock className="h-5 w-5" />
                </div>
                <div className="space-y-1 text-xs">
                  <p className="font-bold text-slate-900">
                    Akses Terkunci — Hitung Mundur Buka Akses (H-5 Ulang Tahun)
                  </p>
                  <p className="text-slate-600">
                    Ulang tahun Anda ke-{birthdayAccess.targetAge} jatuh pada{' '}
                    <strong className="text-slate-900">
                      {birthdayAccess.nextBirthdayFormatted}
                    </strong>{' '}
                    ({birthdayAccess.daysUntilBirthday} hari lagi). Kolom ucapan otomatis terbuka pada{' '}
                    <strong className="text-orange-700">
                      {birthdayAccess.unlockDateFormatted}
                    </strong>
                    .
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:gap-3 max-w-md">
              {[
                { label: 'Hari', value: birthdayAccess.countdown.days },
                { label: 'Jam', value: birthdayAccess.countdown.hours },
                { label: 'Menit', value: birthdayAccess.countdown.minutes },
                { label: 'Detik', value: birthdayAccess.countdown.seconds },
              ].map((unit) => (
                <div
                  key={unit.label}
                  className="rounded-lg border border-orange-200 bg-white py-2.5 px-2 text-center"
                >
                  <p className="font-mono text-lg sm:text-xl font-bold tabular-nums text-orange-600">
                    {String(unit.value).padStart(2, '0')}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {unit.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-orange-200 bg-gradient-to-r from-violet-50 via-blue-50/70 to-orange-50/60 p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 rounded-md bg-orange-100 px-2.5 py-1 text-[11px] font-bold text-orange-800">
                  <Cake className="h-3.5 w-3.5" />
                  <span>
                    {birthdayAccess.isBirthdayToday
                      ? 'Hari Ini Ulang Tahun Anda!'
                      : `H-${birthdayAccess.daysUntilBirthday} Menuju Ulang Tahun Anda!`}
                  </span>
                </div>

                <h4 className="font-display text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
                  Selamat Ulang Tahun ke-{birthdayAccess.targetAge},{' '}
                  <span className="text-orange-600">{nameDraft || user.username}</span>!
                </h4>

                <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
                  Barakallahu fi umrik — semoga panjang umur, sehat selalu, dimudahkan segala urusan kuliah, pekerjaan, dan rezekinya, serta semakin berkah setiap langkah menuju cita-cita dan masa depan terbaik Anda.
                </p>

                <p className="font-mono text-[11px] font-semibold text-slate-600">
                  Tanggal Lahir: {birthdayAccess.birthDateFormatted}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                  <span className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-white/90 px-2.5 py-1 font-bold text-violet-800">
                    <Crown className="h-3 w-3" />
                    Jenis Member: {memberLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white/90 px-2.5 py-1 font-semibold text-slate-700">
                    <Calendar className="h-3 w-3 text-blue-600" />
                    Bergabung Sejak: {joinedAtFormatted}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2.5 py-1 font-bold text-orange-800">
                    Prinsip: &ldquo;{PROFESSIONAL_MOTTO}&rdquo;
                  </span>
                </div>
              </div>

              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-orange-300 bg-white flex items-center justify-center">
                {photoDraft ? (
                  <img
                    src={photoDraft}
                    alt={nameDraft || user.username}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-display text-xl font-bold text-orange-600">
                    {initials}
                  </span>
                )}
              </div>
            </div>

            <CreatorSignatureBlock />
          </div>
        )}
      </section>
    </div>
  );
}
