import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Bell,
  Briefcase,
  Cake,
  CalendarDays,
  Check,
  Clock,
  Compass,
  Crown,
  Download,
  Edit3,
  FileSpreadsheet,
  Globe,
  GraduationCap,
  HeartHandshake,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Quote,
  RefreshCw,
  ShieldCheck,
  UserCircle,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import { AdminModule } from './components/AdminModule';
import {
  AuthGate,
  offlineDataKey,
  offlineDirtyKey,
  OFFLINE_LAST_USER_KEY,
} from './components/AuthGate';
import { AcademicModule } from './components/AcademicModule';
import { CareerModule } from './components/CareerModule';
import { CommunityModule } from './components/CommunityModule';
import { ConfirmModal } from './components/ConfirmModal';
import { FinanceModule } from './components/FinanceModule';
import { MasterPlanModule } from './components/MasterPlanModule';
import {
  ActivePopupAlert,
  NotificationCenter,
} from './components/NotificationCenter';
import { NavTab, OverviewModule } from './components/OverviewModule';
import { ProfileModule, getBirthdaySummary } from './components/ProfileModule';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ScheduleModule } from './components/ScheduleModule';
import { SheetsArchiveModule } from './components/SheetsArchiveModule';
import { ThemeToggle } from './components/ThemeToggle';
import { getCurrentYearMonth, getTodayIsoDate } from './constants/defaults';
import { getDailyQuote, getReligionOption } from './constants/quotes';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  executeMonthlyArchive,
  findArchivableItems,
} from './services/archiveService';
import { exportFullWorkbookXlsx } from './services/exportData';
import {
  getGoogleAccessToken,
  googleLogout,
  googleSignIn,
  initGoogleAuth,
} from './services/googleAuth';
import { syncMasterPlanToGoogleCalendar } from './services/googleCalendarSync';
import {
  ensureSpreadsheet,
  syncAllToGoogleSheets,
} from './services/googleSheetsSync';
import {
  AdminAnnouncement,
  AuthUser,
  CommunityEvent,
  CommunityMessage,
  CommunityRoom,
  LifeManagementData,
  MasterPlanPillar,
} from './types';
import {
  detectRegionFromGoogleAndLocale,
  formatLiveClockParts,
} from './utils/locationTime';
import {
  changeUserPasscodeLocal,
  getAnnouncementsLocal,
  getCommunityStateLocal,
  getLifeDataLocal,
  redeemPremiumCodeLocal,
  saveLifeDataLocal,
  subscribeLocalDbEvents,
  updateProfileLocal,
} from './services/localAppDb';
import { PROFESSIONAL_MOTTO } from './utils/notificationSound';

const NAV_ITEMS: {
  id: NavTab;
  labelId: string;
  labelEn: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}[] = [
  {
    id: 'overview',
    labelId: 'Ringkasan',
    labelEn: 'Overview',
    shortLabel: 'Ringkasan',
    icon: LayoutDashboard,
  },
  {
    id: 'finance',
    labelId: 'Catatan Keuangan',
    labelEn: 'Financial Records',
    shortLabel: 'Keuangan',
    icon: Wallet,
  },
  {
    id: 'schedule',
    labelId: 'Jadwal & Kebiasaan',
    labelEn: 'Schedule & Habits',
    shortLabel: 'Jadwal',
    icon: CalendarDays,
  },
  {
    id: 'academic',
    labelId: 'Kuliah & Akademik',
    labelEn: 'Academic & Courses',
    shortLabel: 'Kuliah',
    icon: GraduationCap,
  },
  {
    id: 'career',
    labelId: 'Pekerjaan & Karier',
    labelEn: 'Career & Work',
    shortLabel: 'Karier',
    icon: Briefcase,
  },
  {
    id: 'masterplan',
    labelId: 'Rencana Induk Hidup',
    labelEn: 'Life Master Plan',
    shortLabel: 'Rencana Induk',
    icon: Compass,
  },
  {
    id: 'community',
    labelId: 'Komunitas Baik',
    labelEn: 'Sharing, Curhat & Zoom',
    shortLabel: 'Komunitas',
    icon: HeartHandshake,
  },
  {
    id: 'sheets',
    labelId: 'Google Sheets & Arsip',
    labelEn: 'Sync & Archive',
    shortLabel: 'Sheets & Arsip',
    icon: FileSpreadsheet,
  },
  {
    id: 'profile',
    labelId: 'Profil Saya',
    labelEn: 'Name, Photo, Premium & Birthday',
    shortLabel: 'Profil',
    icon: UserCircle,
  },
  {
    id: 'admin',
    labelId: 'Panel Admin Premium',
    labelEn: 'Akun, Kode & Postingan',
    shortLabel: 'Admin',
    icon: ShieldCheck,
  },
];

const OFFLINE_PROFILE_DIRTY_KEY = 'mk_offline_profile_dirty';

function cacheUserAndDataOffline(u: AuthUser, lifeData: LifeManagementData) {
  try {
    const id = u.email || u.username;
    localStorage.setItem(OFFLINE_LAST_USER_KEY, JSON.stringify(u));
    localStorage.setItem(offlineDataKey(id), JSON.stringify(lifeData));
  } catch {
    // ignore storage quota errors
  }
}

export default function App() {
  const isOnline = useOnlineStatus();

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isOfflineSession, setIsOfflineSession] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [data, setData] = useState<LifeManagementData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quoteOffset, setQuoteOffset] = useState(0);

  // Financial balances hidden by default on login/entry
  const [showBalances, setShowBalances] = useState(false);

  // Editable user display name state
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);

  // Admin announcements feed state
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);

  // Live Community & Notification Popups State
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [communityRooms, setCommunityRooms] = useState<CommunityRoom[]>([]);
  const [communityMessages, setCommunityMessages] = useState<CommunityMessage[]>([]);
  const [communityEvents, setCommunityEvents] = useState<CommunityEvent[]>([]);
  const [loginPopupOpen, setLoginPopupOpen] = useState(false);
  const [liveAlerts, setLiveAlerts] = useState<ActivePopupAlert[]>([]);

  // Google Sheets & Calendar OAuth state
  const [googleConnected, setGoogleConnected] = useState(false);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [syncingSheets, setSyncingSheets] = useState(false);
  const [syncBannerMsg, setSyncBannerMsg] = useState<string | null>(null);
  const [autoArchiveModalOpen, setAutoArchiveModalOpen] = useState(false);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());

  const isBasicTier =
    user?.role !== 'admin' && user?.membershipTier === 'basic';

  const visibleNavItems = useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) => item.id !== 'admin' || user?.role === 'admin'
      ),
    [user?.role]
  );

  // Tick every 1 second for live seconds -> minutes -> hours clock
  useEffect(() => {
    const timer = setInterval(() => {
      setNowTick(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const regionInfo = useMemo(
    () => detectRegionFromGoogleAndLocale(googleEmail || user?.email || null),
    [googleEmail, user?.email]
  );

  const liveClock = useMemo(
    () => formatLiveClockParts(nowTick, regionInfo.timeZone),
    [nowTick, regionInfo.timeZone]
  );

  const todayIso = getTodayIsoDate();
  const activeReligion = data?.schedule.selectedReligion || 'islam';
  const activeReligionOpt = getReligionOption(activeReligion);
  const dailyQuote = useMemo(
    () => getDailyQuote(todayIso, activeReligion, quoteOffset),
    [todayIso, activeReligion, quoteOffset]
  );

  useEffect(() => {
    const unsub = initGoogleAuth(
      (gUser) => {
        setGoogleConnected(true);
        setGoogleEmail(gUser.email || gUser.displayName || null);
      },
      () => {
        setGoogleConnected(false);
        setGoogleEmail(null);
      }
    );
    return () => unsub();
  }, []);

  const loadAnnouncements = useCallback(async (_token: string) => {
    try {
      setAnnouncements(getAnnouncementsLocal());
    } catch {
      // non-blocking
    }
  }, []);

  const loadLifeData = useCallback(
    async (token: string, authedUser: AuthUser) => {
      setLoadingData(true);
      try {
        const body = getLifeDataLocal(token);
        if (!body.ok || !body.data) {
          setAuthToken(null);
          setUser(null);
          setData(null);
          return;
        }
        const latestUser = body.user || authedUser;
        if (body.user) {
          setUser(body.user);
        }
        setData(body.data);
        cacheUserAndDataOffline(latestUser, body.data);
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  const loadCommunityOverview = useCallback(async (token: string, authedUser: AuthUser) => {
    if (authedUser.role !== 'admin' && authedUser.membershipTier === 'basic') {
      return;
    }
    try {
      const body = getCommunityStateLocal(token);
      if (!body.ok) return;
      if (Array.isArray(body.rooms)) setCommunityRooms(body.rooms);
      if (Array.isArray(body.messages)) setCommunityMessages(body.messages);
      if (Array.isArray(body.events)) setCommunityEvents(body.events);
    } catch {
      // non-blocking
    }
  }, []);

  const pushLiveAlert = useCallback((alert: ActivePopupAlert) => {
    setLiveAlerts((prev) =>
      prev.some((a) => a.id === alert.id) ? prev : [alert, ...prev]
    );
  }, []);

  const dismissLiveAlert = useCallback((id: string) => {
    setLiveAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  // Live cross-tab local subscription for announcements, community chat, Zoom events & presence
  useEffect(() => {
    if (!authToken || !user) return;
    setOnlineCount(1);
    const unsub = subscribeLocalDbEvents((parsed) => {
      try {
        if (parsed.type === 'announcement:new') {
          const ann = parsed.payload as AdminAnnouncement;
          setAnnouncements((prev) =>
            prev.some((a) => a.id === ann.id) ? prev : [ann, ...prev]
          );
          pushLiveAlert({
            id: `ws-ann-${ann.id}`,
            kind: 'announcement',
            title: `Pengumuman Admin: ${ann.title}`,
            subtitle: ann.content.slice(0, 180),
            timeLabel: 'Baru saja',
            youtubeUrl: ann.youtubeUrl,
          });
        } else if (parsed.type === 'announcement:deleted') {
          const p = parsed.payload as { id: string };
          setAnnouncements((prev) => prev.filter((a) => a.id !== p.id));
        } else if (parsed.type === 'community:message:new') {
          const msg = parsed.payload as CommunityMessage;
          setCommunityMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
          );
        } else if (parsed.type === 'community:message:deleted') {
          const p = parsed.payload as { id: string };
          setCommunityMessages((prev) => prev.filter((m) => m.id !== p.id));
        } else if (parsed.type === 'community:rooms:updated') {
          setCommunityRooms(parsed.payload as CommunityRoom[]);
        } else if (parsed.type === 'community:event:new') {
          const evObj = parsed.payload as CommunityEvent;
          setCommunityEvents((prev) =>
            prev.some((e) => e.id === evObj.id) ? prev : [evObj, ...prev]
          );
          pushLiveAlert({
            id: `ws-ev-${evObj.id}`,
            kind: 'event',
            title: `Acara Zoom Baru: ${evObj.title}`,
            subtitle: evObj.topic || evObj.description,
            timeLabel: new Date(evObj.eventDateTime).toLocaleString('id-ID'),
            zoomLink: evObj.zoomLink,
            youtubeUrl: evObj.youtubeUrl,
          });
        } else if (parsed.type === 'community:event:deleted') {
          const p = parsed.payload as { id: string };
          setCommunityEvents((prev) => prev.filter((e) => e.id !== p.id));
        }
      } catch {
        // ignore invalid event
      }
    });

    return () => {
      unsub();
    };
  }, [authToken, user, pushLiveAlert]);

  const handleAuthenticated = (token: string, authedUser: AuthUser) => {
    setShowBalances(false); // Enforce hidden mode by default on every login
    setIsOfflineSession(false);
    setAuthToken(token);
    setUser(authedUser);
    setNameDraft(authedUser.username);
    setActiveTab(authedUser.role === 'admin' ? 'admin' : 'overview');
    setLoginPopupOpen(true);
    if (getGoogleAccessToken()) {
      setGoogleConnected(true);
      if (authedUser.email) {
        setGoogleEmail(authedUser.email);
      }
    }
    loadLifeData(token, authedUser);
    loadAnnouncements(token);
    loadCommunityOverview(token, authedUser);
  };

  const handleEnterOffline = (
    cachedUser: AuthUser,
    cachedData: LifeManagementData
  ) => {
    setShowBalances(false); // Enforce hidden mode by default on entry
    setIsOfflineSession(true);
    setAuthToken(null);
    setUser(cachedUser);
    setNameDraft(cachedUser.username);
    setActiveTab('overview');
    setData(cachedData);
  };

  // Reconcile any pending offline-mode edits into localAppDb automatically when signed in
  useEffect(() => {
    if (!authToken || !user) return;
    const id = user.email || user.username;
    const dirtyData = localStorage.getItem(offlineDirtyKey(id)) === '1';
    const dirtyProfile = localStorage.getItem(OFFLINE_PROFILE_DIRTY_KEY) === '1';
    if ((!dirtyData || !data) && !dirtyProfile) return;

    try {
      if (dirtyData && data) {
        const res = saveLifeDataLocal(authToken, data);
        if (res.ok) {
          localStorage.removeItem(offlineDirtyKey(id));
        }
      }
      if (dirtyProfile) {
        const pRes = updateProfileLocal(authToken, {
          username: user.username,
          photoDataUrl: user.photoDataUrl ?? null,
          birthDate: user.birthDate ?? null,
        });
        if (pRes.ok) {
          localStorage.removeItem(OFFLINE_PROFILE_DIRTY_KEY);
        }
      }
    } catch {
      // non-blocking
    }
  }, [authToken, user, data]);

  const handleLogout = async () => {
    setShowBalances(false);
    setAuthToken(null);
    setIsOfflineSession(false);
    setUser(null);
    setData(null);
    setLoginPopupOpen(false);
    setLiveAlerts([]);
    setOnlineCount(0);
    setActiveTab('overview');
    try {
      await googleLogout();
    } catch {
      // ignore if not signed in to google
    }
  };

  const persistData = useCallback(
    async (nextData: LifeManagementData) => {
      if (!user) return;
      const userId = user.email || user.username;
      const isBasic = user.role !== 'admin' && user.membershipTier === 'basic';

      if (isBasic && (user.weeklyEditsRemaining ?? 0) <= 0) {
        setSyncBannerMsg(
          'Batas edit akun Basic (30x per 2 minggu) telah habis. Buka Profil Saya untuk mengaktifkan Kode Premium Selamanya.'
        );
        return;
      }

      setSaving(true);
      try {
        // Data does NOT auto-sync to Google Sheets on save (Google Sheet link is automatic; sync is manual)
        const updatedPayload = nextData;

        if (!authToken) {
          setData(updatedPayload);
          cacheUserAndDataOffline(user, updatedPayload);
          localStorage.setItem(offlineDirtyKey(userId), '1');
          return;
        }

        const body = saveLifeDataLocal(authToken, updatedPayload);

        if (!body.ok && body.code === 'WEEKLY_LIMIT_REACHED') {
          if (body.user) {
            setUser(body.user);
            cacheUserAndDataOffline(body.user, data || updatedPayload);
          }
          setSyncBannerMsg(
            body.error ||
              'Batas edit akun Basic (30x per 2 minggu) telah habis. Aktifkan Kode Premium di Profil!'
          );
          await loadLifeData(authToken, body.user || user);
          return;
        }

        if (body.ok) {
          const nextUser = body.user || user;
          if (body.user) {
            setUser(body.user);
          }
          setData(updatedPayload);
          cacheUserAndDataOffline(nextUser, updatedPayload);
          localStorage.removeItem(offlineDirtyKey(userId));
        } else {
          setSyncBannerMsg(body.error || 'Gagal menyimpan perubahan secara lokal.');
        }
      } finally {
        setSaving(false);
      }
    },
    [authToken, user, data, loadLifeData]
  );

  const handleRedeemPremiumCode = async (
    code: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!authToken) {
      return {
        ok: false,
        message: 'Silakan masuk ke akun Anda terlebih dahulu untuk mengaktifkan Kode Premium.',
      };
    }
    const body = redeemPremiumCodeLocal(authToken, code);
    if (!body.ok || !body.user) {
      return {
        ok: false,
        message: body.error || 'Kode Premium tidak valid untuk akun ini.',
      };
    }
    setUser(body.user);
    if (data) {
      cacheUserAndDataOffline(body.user, data);
    } else {
      localStorage.setItem(OFFLINE_LAST_USER_KEY, JSON.stringify(body.user));
    }
    setSyncBannerMsg(
      body.message ||
        'Selamat! Akun Anda sekarang Member Premium Selamanya tanpa batas.'
    );
    setTimeout(() => setSyncBannerMsg(null), 5000);
    return {
      ok: true,
      message:
        body.message ||
        'Kode Premium berhasil diaktifkan! Akun Anda kini Member Premium Selamanya.',
    };
  };

  const handleChangePasscode = async (
    currentPasscode: string,
    newPasscode: string
  ): Promise<{ ok: boolean; message: string }> => {
    if (!authToken) {
      return {
        ok: false,
        message: 'Silakan masuk ke akun Anda terlebih dahulu.',
      };
    }
    const body = changeUserPasscodeLocal(authToken, currentPasscode, newPasscode);
    if (!body.ok || !body.user) {
      return {
        ok: false,
        message: body.error || 'Gagal mengganti Kode Sandi.',
      };
    }
    setUser(body.user);
    if (data) {
      cacheUserAndDataOffline(body.user, data);
    }
    return {
      ok: true,
      message: body.message || 'Kode Sandi berhasil diperbarui.',
    };
  };

  const handleUpdateProfile = async (updates: {
    username?: string;
    photoDataUrl?: string | null;
    birthDate?: string | null;
  }): Promise<boolean> => {
    if (!user) return false;
    const isBasic = user.role !== 'admin' && user.membershipTier === 'basic';
    if (isBasic && (user.weeklyEditsRemaining ?? 0) <= 0) {
      setSyncBannerMsg(
        'Batas edit akun Basic (30x per 2 minggu) telah habis. Aktifkan Kode Premium di Profil untuk bebas kunci selamanya.'
      );
      return false;
    }

    const nextUsername =
      updates.username !== undefined ? updates.username.trim() : user.username;
    if (nextUsername.length < 2 || nextUsername.length > 80) {
      setSyncBannerMsg(
        'Nama minimal 2 karakter dan maksimal 80 karakter / Name must be 2–80 characters'
      );
      return false;
    }

    setSavingName(true);
    try {
      let updatedUser: AuthUser = {
        ...user,
        username: nextUsername,
        photoDataUrl:
          updates.photoDataUrl !== undefined
            ? updates.photoDataUrl
            : user.photoDataUrl ?? null,
        birthDate:
          updates.birthDate !== undefined ? updates.birthDate : user.birthDate ?? null,
      };

      if (authToken) {
        const body = updateProfileLocal(authToken, {
          username: updatedUser.username,
          photoDataUrl: updatedUser.photoDataUrl,
          birthDate: updatedUser.birthDate,
        });
        if (!body.ok && body.code === 'WEEKLY_LIMIT_REACHED') {
          if (body.user) {
            setUser(body.user);
            if (data) cacheUserAndDataOffline(body.user, data);
          }
          setSyncBannerMsg(
            body.error ||
              'Batas edit akun Basic (30x per 2 minggu) telah habis. Aktifkan Kode Premium di Profil!'
          );
          return false;
        }
        if (!body.ok || !body.user) {
          setSyncBannerMsg(
            body.error || 'Gagal memperbarui profil / Failed to update profile'
          );
          return false;
        }
        updatedUser = body.user;
        localStorage.removeItem(OFFLINE_PROFILE_DIRTY_KEY);
      } else {
        localStorage.setItem(OFFLINE_PROFILE_DIRTY_KEY, '1');
      }

      setUser(updatedUser);
      setNameDraft(updatedUser.username);
      setEditingName(false);
      if (data) {
        cacheUserAndDataOffline(updatedUser, data);
      } else {
        localStorage.setItem(OFFLINE_LAST_USER_KEY, JSON.stringify(updatedUser));
      }
      setSyncBannerMsg('Profil berhasil diperbarui / Profile updated');
      setTimeout(() => setSyncBannerMsg(null), 3000);
      return true;
    } finally {
      setSavingName(false);
    }
  };

  const handleSaveDisplayName = async () => {
    await handleUpdateProfile({ username: nameDraft });
  };

  const handleGoogleSignIn = async () => {
    if (!isOnline) {
      setSyncBannerMsg(
        'Menghubungkan akun Google membutuhkan koneksi internet / Google Sign-In requires internet.'
      );
      return;
    }
    try {
      const { user: gUser, accessToken } = await googleSignIn();
      setGoogleConnected(true);
      setGoogleEmail(gUser.email || gUser.displayName || null);

      // Link Google Sheet URL automatically without automatically syncing all data rows
      if (data && user && authToken && !isBasicTier) {
        setSyncingSheets(true);
        const { spreadsheetId, spreadsheetUrl } = await ensureSpreadsheet(
          accessToken,
          data.syncMeta.googleSheetId,
          user.username
        );
        const updated: LifeManagementData = {
          ...data,
          syncMeta: {
            googleSheetId: spreadsheetId,
            googleSheetUrl: spreadsheetUrl,
            lastSyncedAt: data.syncMeta.lastSyncedAt,
          },
        };
        saveLifeDataLocal(authToken, updated, { skipBasicEditCount: true });
        setData(updated);
        cacheUserAndDataOffline(user, updated);
        setSyncBannerMsg(
          'Link Google Sheets terhubung otomatis! Gunakan tombol Sinkronkan Semua ke Sheets di tab Google Sheets & Arsip jika ingin mengirim data.'
        );
        setTimeout(() => setSyncBannerMsg(null), 5000);
      }
    } catch (err) {
      setSyncBannerMsg(
        err instanceof Error
          ? err.message
          : 'Gagal menghubungkan Google / Google Sign-In failed'
      );
    } finally {
      setSyncingSheets(false);
    }
  };

  const handleGoogleDisconnect = async () => {
    await googleLogout();
    setGoogleConnected(false);
    setGoogleEmail(null);
  };

  const handleSyncAllToSheets = async () => {
    if (isBasicTier) {
      throw new Error(
        'Sinkronisasi Google Sheets khusus Member Premium / Trial. Masukkan Kode Premium di Profil Saya.'
      );
    }
    if (!isOnline) {
      throw new Error(
        'Sinkronisasi Google Sheets membutuhkan koneksi internet / Requires internet connection'
      );
    }
    const gToken = getGoogleAccessToken();
    if (!gToken || !data || !user || !authToken) {
      throw new Error(
        'Silakan masuk dengan Google terlebih dahulu / Please Sign in with Google first'
      );
    }
    setSyncingSheets(true);
    try {
      const { spreadsheetId, spreadsheetUrl } = await ensureSpreadsheet(
        gToken,
        data.syncMeta.googleSheetId,
        user.username
      );
      const { syncedAt } = await syncAllToGoogleSheets(
        gToken,
        spreadsheetId,
        data
      );
      const updated: LifeManagementData = {
        ...data,
        syncMeta: {
          googleSheetId: spreadsheetId,
          googleSheetUrl: spreadsheetUrl,
          lastSyncedAt: syncedAt,
        },
      };
      const savedRes = saveLifeDataLocal(authToken, updated, {
        skipBasicEditCount: true,
      });
      if (savedRes.ok && savedRes.user) {
        setUser(savedRes.user);
      }
      setData(updated);
      cacheUserAndDataOffline(user, updated);
    } finally {
      setSyncingSheets(false);
    }
  };

  const handleSyncMasterPlanCalendar = async (
    pillarsToSync: MasterPlanPillar[]
  ): Promise<MasterPlanPillar[]> => {
    if (isBasicTier) {
      throw new Error(
        'Update ke Google Calendar khusus Member Premium / Trial. Masukkan Kode Premium di Profil Saya.'
      );
    }
    if (!isOnline) {
      throw new Error(
        'Update ke Google Calendar membutuhkan koneksi internet / Requires internet connection'
      );
    }
    let gToken = getGoogleAccessToken();
    if (!gToken) {
      const signInResult = await googleSignIn();
      gToken = signInResult.accessToken;
      setGoogleConnected(true);
      setGoogleEmail(
        signInResult.user.email || signInResult.user.displayName || null
      );
    }
    if (!data || !user) {
      throw new Error('Data pengguna tidak tersedia / User data unavailable');
    }

    const { updatedPillars } = await syncMasterPlanToGoogleCalendar(
      gToken,
      pillarsToSync,
      regionInfo.timeZone
    );
    await persistData({ ...data, masterPlan: updatedPillars });
    return updatedPillars;
  };

  const handleRunArchive = async (includeAllCompletedTasks: boolean) => {
    if (isBasicTier) {
      setSyncBannerMsg(
        'Pengarsipan Bulanan khusus Member Premium / Trial. Aktifkan Kode Premium di Profil Saya.'
      );
      return;
    }
    if (!data) return;
    const { updatedData } = executeMonthlyArchive(
      data,
      includeAllCompletedTasks,
      getCurrentYearMonth()
    );
    await persistData(updatedData);
  };

  const pendingArchiveCandidates = useMemo(() => {
    if (!data) return { oldTransactions: [], completedOldAssignments: [] };
    return findArchivableItems(data, getCurrentYearMonth());
  }, [data]);

  const monthTransitionAvailable =
    !isBasicTier &&
    Boolean(data) &&
    (pendingArchiveCandidates.oldTransactions.length > 0 ||
      pendingArchiveCandidates.completedOldAssignments.length > 0);

  if ((!authToken && !isOfflineSession) || !user) {
    return (
      <AuthGate
        onAuthenticated={handleAuthenticated}
        onEnterOffline={handleEnterOffline}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 py-3.5">
          {/* Zone 1: Single text element Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Menu Navigasi"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              Manajemen Kehidupan
            </button>
          </div>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            {NAV_ITEMS.slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                  activeTab === item.id
                    ? 'text-violet-700 font-semibold border-b-2 border-violet-600'
                    : 'hover:text-slate-900'
                }`}
              >
                {item.shortLabel}
              </button>
            ))}
          </nav>

          {/* Zone 3: Notification Bell, Theme Switcher & 1 primary CTA action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setLoginPopupOpen(true)}
              className="relative inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50 shrink-0"
              title="Buka Pemberitahuan Jadwal & Pengumuman"
              aria-label="Notifikasi"
            >
              <Bell className="h-4 w-4 text-violet-600" />
              {(announcements.length > 0 || liveAlerts.length > 0) && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-600 px-1 font-mono text-[9px] font-bold text-white">
                  {liveAlerts.length > 0 ? liveAlerts.length : announcements.length}
                </span>
              )}
            </button>
            <ThemeToggle compact />
            <button
              type="button"
              disabled={!data}
              onClick={() => {
                if (!data) return;
                if (isBasicTier) {
                  setSyncBannerMsg(
                    'Ekspor Excel (.xlsx) khusus Member Premium / Trial. Masukkan Kode Premium di halaman Profil Saya.'
                  );
                  setActiveTab('profile');
                  return;
                }
                exportFullWorkbookXlsx(data, user.username);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3 sm:px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isBasicTier ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {isBasicTier ? '.xlsx (Premium)' : 'Unduh .xlsx / Export'}
              </span>
              <span className="sm:hidden">.xlsx</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Frame */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 gap-6 px-4 sm:px-6 py-6">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between">
          <div className="space-y-6 sticky top-20">
            <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
              {/* Editable Profile Name */}
              <div className="px-3 py-2 border-b border-slate-100 mb-1 space-y-1.5">
                {editingName ? (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      placeholder="Nama tampilan..."
                      className="w-full rounded border border-violet-300 px-2 py-1 text-xs font-bold text-slate-900 focus:outline-none"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={savingName}
                        onClick={handleSaveDisplayName}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded bg-violet-600 py-1 text-[11px] font-semibold text-white hover:bg-violet-700"
                      >
                        <Check className="h-3 w-3" />
                        <span>{savingName ? '...' : 'Simpan'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNameDraft(user.username);
                          setEditingName(false);
                        }}
                        className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('profile')}
                      className="flex items-center gap-2.5 min-w-0 text-left group"
                      title="Buka Kolom Profil / Open Profile"
                    >
                      <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-violet-200 bg-violet-100 flex items-center justify-center">
                        {user.photoDataUrl ? (
                          <img
                            src={user.photoDataUrl}
                            alt={user.username}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <UserCircle className="h-5 w-5 text-violet-600" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate group-hover:text-violet-700">
                          {user.username}
                        </p>
                        {(() => {
                          const bday = getBirthdaySummary(user.birthDate);
                          if (!bday) {
                            return (
                              <p className="text-[11px] text-slate-500">
                                Atur Foto & Ultah
                              </p>
                            );
                          }
                          return (
                            <p className="inline-flex items-center gap-1 text-[11px] text-orange-700 font-medium truncate">
                              <Cake className="h-3 w-3 shrink-0" />
                              <span>
                                {bday.isBirthdayToday
                                  ? `Ultah ke-${bday.age}!`
                                  : `${bday.age} th · ${bday.daysUntilNext}h`}
                              </span>
                            </p>
                          );
                        })()}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(user.username);
                        setEditingName(true);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-violet-50 hover:text-violet-700 shrink-0"
                      title="Edit Nama / Edit Display Name"
                      aria-label="Edit Nama"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-violet-50 text-violet-800'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-violet-600' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{item.labelId}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {item.labelEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Workspace Toolbar: Google Sheets Link + PWA Install + Logout */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <p className="text-xs font-bold text-slate-800">
                Link Google Sheets & Aplikasi
              </p>
              {!isOnline ? (
                <p className="text-[11px] font-medium text-orange-700">
                  Mode Offline — Hanya tautan Google Sheets yang membutuhkan internet.
                </p>
              ) : googleConnected ? (
                <div className="space-y-2 text-[11px]">
                  <p className="text-blue-700 font-medium truncate">
                    Terhubung: {googleEmail}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('sheets')}
                    className="w-full rounded-lg border border-blue-200 bg-blue-50 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    Buka Link & Sinkron Manual
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="gsi-material-button w-full"
                >
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      Sign in with Google
                    </span>
                  </div>
                </button>
              )}

              <div className="pt-1 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-600">Tema</span>
                <ThemeToggle compact />
              </div>

              <PWAInstallButton />

              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar / Logout</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-50 w-72 max-w-[85vw] bg-white p-4 flex flex-col justify-between h-full border-r border-slate-200 overflow-y-auto">
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('profile');
                      setMobileMenuOpen(false);
                    }}
                    className="flex items-center gap-2.5 min-w-0 text-left"
                  >
                    <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full border border-violet-200 bg-violet-100 flex items-center justify-center">
                      {user.photoDataUrl ? (
                        <img
                          src={user.photoDataUrl}
                          alt={user.username}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <UserCircle className="h-4 w-4 text-violet-600" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-slate-900 truncate">
                        {user.username}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        Profil & Ulang Tahun
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1 text-slate-500"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left ${
                        active
                          ? 'bg-violet-50 text-violet-800'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <div>
                        <p className="text-xs font-semibold">{item.labelId}</p>
                        <p className="text-[11px] text-slate-500">{item.labelEn}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2 pt-4">
                <PWAInstallButton />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 py-2.5 text-xs font-semibold text-slate-700"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Keluar / Logout</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 min-w-0 space-y-6">
          {/* Membership Status Strip */}
          {user.role === 'admin' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-300 bg-violet-50/70 px-4 py-3 text-xs text-violet-950">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4 w-4 text-violet-700 shrink-0" />
                <p>
                  <strong>Mode Akun Admin:</strong> Kelola akun terdaftar, grafik penggunaan website, kode premium unik, kode reset sandi, komunitas, serta unggah foto &amp; video YouTube ke semua akun.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 whitespace-nowrap"
              >
                Buka Panel Admin
              </button>
            </div>
          ) : user.isPremiumLifetime ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50/50 px-4 py-2.5 text-xs text-violet-950">
              <div className="flex items-center gap-2">
                <Crown className="h-4 w-4 text-violet-600 shrink-0" />
                <span>
                  <strong>Member Premium Selamanya</strong> — Akses penuh tanpa batas ke seluruh fitur &amp; Komunitas Kehidupan yang Baik · Prinsip Profesional: <em>&ldquo;{PROFESSIONAL_MOTTO}&rdquo;</em>
                </span>
              </div>
            </div>
          ) : user.membershipTier === 'trial' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-2.5 text-xs text-blue-950">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 shrink-0" />
                <span>
                  <strong>Trial Gratis 7 Hari Penuh</strong> (aktif s/d{' '}
                  {user.trialEndsAt
                    ? new Date(user.trialEndsAt).toLocaleDateString('id-ID')
                    : '-'}
                  ) — Setelah trial berakhir, akun otomatis menjadi Basic (bisa ubah seluruh data &amp; nama hingga 30x edit per 2 minggu). Upgrade sekali bayar untuk akses selamanya!
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
              >
                Aktifkan Kode Premium
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-300 bg-orange-50/80 px-4 py-3 text-xs text-orange-950">
              <div className="flex items-center gap-2.5">
                <Lock className="h-4 w-4 text-orange-600 shrink-0" />
                <div>
                  <p>
                    <strong>Akun Basic (Sisa Edit: {user.weeklyEditsRemaining ?? 0} / 30 kali per 2 minggu)</strong>{' '}
                    — Anda dapat mengubah seluruh data &amp; nama profil (reset otomatis setiap 14 hari
                    {user.nextWeeklyResetAt
                      ? ` · reset ${new Date(user.nextWeeklyResetAt).toLocaleDateString('id-ID')}`
                      : ''}).
                    {' '}Masukkan Kode Premium untuk membuka edit tanpa batas, Google Sync, Excel, Ganti Sandi &amp; Komunitas!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-700 whitespace-nowrap shrink-0"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>Masukkan Kode Premium</span>
              </button>
            </div>
          )}

          {/* Offline Notice Banner */}
          {!isOnline && (
            <div className="flex items-start gap-3 rounded-xl border border-orange-300 bg-orange-50 px-4 py-3 text-xs text-orange-950">
              <WifiOff className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Mode Offline Aktif / Offline Mode Active
                </p>
                <p>
                  Login, Daftar, Admin &amp; seluruh catatan berjalan penuh secara lokal tanpa server. Hanya Sinkronisasi Google (Sheets/Calendar) dan link eksternal yang membutuhkan internet.
                </p>
              </div>
            </div>
          )}

          {/* Celebratory Birthday Wishes Banner on User's Birthday */}
          {(() => {
            const bdayToday = getBirthdaySummary(user.birthDate);
            if (!bdayToday || !bdayToday.isBirthdayToday) return null;
            return (
              <section className="rounded-xl border-2 border-orange-300 bg-gradient-to-r from-violet-50 via-blue-50/70 to-orange-50/60 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 max-w-3xl">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-orange-600">
                    <Cake className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="font-display text-base sm:text-lg font-bold text-slate-900">
                      Selamat Ulang Tahun ke-{bdayToday.age}, {user.username}!
                    </p>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      Barakallahu fi umrik — semoga panjang umur, sehat selalu, penuh keberkahan, dilancarkan segala urusan kuliah & karier, dan semakin sukses menata masa depan Anda!
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 whitespace-nowrap shrink-0"
                >
                  <Cake className="h-3.5 w-3.5" />
                  <span>Cetak / Unduh Ucapan Ultah</span>
                </button>
              </section>
            );
          })()}

          {/* Live Real-Time Clock (Seconds -> Minutes -> Hours) & Country from Google Account */}
          <section className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-500">
                  Waktu Lokal Otomatis (Jam : Menit : Detik) / Live Local Time
                </p>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xl font-bold tabular-nums tracking-tight text-slate-900">
                    {liveClock.hours}:{liveClock.minutes}:{liveClock.seconds}
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    {liveClock.fullDate}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-xs text-slate-700">
              <Globe className="h-4 w-4 text-violet-600 shrink-0" />
              <div className="text-right sm:text-left">
                <p className="font-semibold text-slate-900">
                  {regionInfo.countryLabel} · {regionInfo.zoneLabel}
                </p>
                <p className="text-[11px] text-slate-500 truncate max-w-[260px]">
                  {googleEmail || user.email || user.username}
                </p>
              </div>
            </div>
          </section>

          {/* User's Personal Custom Quote (Placed Topmost Above "Kata-Kata Saya / Daily Wisdom" when enabled) */}
          {data?.customQuote?.enabled && data.customQuote.text.trim() && (
            <section className="rounded-xl border-2 border-violet-300 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 max-w-4xl">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white">
                    <Quote className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-violet-700">
                      Kata-Kata Saya (Pilihan Pribadi · Posisi Teratas)
                    </p>
                    <p className="font-display text-base sm:text-lg font-bold leading-snug text-slate-900">
                      &ldquo;{data.customQuote.text}&rdquo;
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('overview')}
                  className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100 whitespace-nowrap shrink-0"
                >
                  <span>Ubah Kata-Kata</span>
                </button>
              </div>
            </section>
          )}

          {/* Daily Wisdom Quote Banner matched to User's Chosen Religion & auto-updated daily */}
          <section className="rounded-xl border border-violet-200 bg-gradient-to-r from-violet-50 via-blue-50/70 to-orange-50/60 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 max-w-4xl">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white border border-violet-200 text-violet-700">
                  <Quote className="h-5 w-5" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="font-bold text-violet-700">
                      Kata-Kata Harian &amp; Motivasi ({activeReligionOpt.nameId}) / Daily Wisdom ({activeReligionOpt.nameEn})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {dailyQuote.themeId} / {dailyQuote.themeEn}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{todayIso}</span>
                  </div>
                  <p className="font-display text-base sm:text-lg font-bold leading-snug text-slate-900">
                    &ldquo;{dailyQuote.quoteId}&rdquo;
                  </p>
                  <p className="text-xs sm:text-sm italic text-slate-600">
                    &ldquo;{dailyQuote.quoteEn}&rdquo; — {dailyQuote.source}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setQuoteOffset((prev) => prev + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                title="Ganti kutipan hikmah / Next wisdom quote"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Hikmah Lain / Next Quote</span>
              </button>
            </div>
          </section>

          {syncBannerMsg && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-900">
              {syncBannerMsg}
            </div>
          )}

          {/* Month Transition Auto-Archive Prompt Banner */}
          {monthTransitionAvailable && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50/70 p-4">
              <div className="flex items-center gap-3 text-xs">
                <Archive className="h-5 w-5 text-orange-600 shrink-0" />
                <div>
                  <p className="font-bold text-slate-900">
                    Deteksi Pergantian Bulan / Monthly Auto-Archive Ready
                  </p>
                  <p className="text-slate-600">
                    Terdapat {pendingArchiveCandidates.oldTransactions.length} transaksi bulan lalu dan{' '}
                    {pendingArchiveCandidates.completedOldAssignments.length} tugas selesai yang siap dipindahkan ke Lembar Arsip Bulanan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAutoArchiveModalOpen(true)}
                className="rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-700 whitespace-nowrap shrink-0"
              >
                Arsipkan Sekarang / Archive Now
              </button>
            </div>
          )}

          {/* Active Module Content */}
          {loadingData || !data ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 space-y-4">
              <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
                <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewModule
                  user={user}
                  data={data}
                  announcements={announcements}
                  onlineCount={onlineCount}
                  showBalances={showBalances}
                  onToggleBalances={() => setShowBalances((prev) => !prev)}
                  googleConnected={googleConnected}
                  isOnline={isOnline}
                  saving={saving}
                  onSaveCustomQuote={async (quote) =>
                    persistData({ ...data, customQuote: quote })
                  }
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'finance' && (
                <FinanceModule
                  finance={data.finance}
                  showBalances={showBalances}
                  onToggleBalances={() => setShowBalances((prev) => !prev)}
                  saving={saving}
                  onSaveFinance={async (nextFinance) =>
                    persistData({ ...data, finance: nextFinance })
                  }
                />
              )}
              {activeTab === 'schedule' && (
                <ScheduleModule
                  schedule={data.schedule}
                  saving={saving}
                  onSaveSchedule={async (nextSchedule) =>
                    persistData({ ...data, schedule: nextSchedule })
                  }
                />
              )}
              {activeTab === 'academic' && (
                <AcademicModule
                  academic={data.academic}
                  saving={saving}
                  onSaveAcademic={async (nextAcademic) =>
                    persistData({ ...data, academic: nextAcademic })
                  }
                />
              )}
              {activeTab === 'career' && (
                <CareerModule
                  career={data.career}
                  saving={saving}
                  authToken={authToken}
                  isOnline={isOnline}
                  onSaveCareer={async (nextCareer) =>
                    persistData({ ...data, career: nextCareer })
                  }
                />
              )}
              {activeTab === 'masterplan' && (
                <MasterPlanModule
                  pillars={data.masterPlan}
                  saving={saving}
                  isOnline={isOnline}
                  googleConnected={googleConnected}
                  isBasicTier={isBasicTier}
                  onOpenProfile={() => setActiveTab('profile')}
                  onSavePillars={async (nextPillars) =>
                    persistData({ ...data, masterPlan: nextPillars })
                  }
                  onSyncCalendar={handleSyncMasterPlanCalendar}
                />
              )}
              {activeTab === 'community' && (
                <CommunityModule
                  user={user}
                  authToken={authToken}
                  isOnline={isOnline}
                  onlineCount={onlineCount}
                  liveMessages={communityMessages}
                  onSetLiveMessages={setCommunityMessages}
                  rooms={communityRooms}
                  onSetRooms={setCommunityRooms}
                  events={communityEvents}
                  onSetEvents={setCommunityEvents}
                  onNavigateProfile={() => setActiveTab('profile')}
                />
              )}
              {activeTab === 'sheets' && (
                <SheetsArchiveModule
                  username={user.username}
                  data={data}
                  googleEmail={googleEmail}
                  googleConnected={googleConnected}
                  isOnline={isOnline}
                  syncingSheets={syncingSheets}
                  isBasicTier={isBasicTier}
                  onOpenProfile={() => setActiveTab('profile')}
                  onGoogleSignIn={handleGoogleSignIn}
                  onGoogleDisconnect={handleGoogleDisconnect}
                  onSyncAllToSheets={handleSyncAllToSheets}
                  onRunArchive={handleRunArchive}
                />
              )}
              {activeTab === 'profile' && (
                <ProfileModule
                  user={user}
                  saving={savingName}
                  isOnline={isOnline}
                  onUpdateProfile={handleUpdateProfile}
                  onRedeemPremiumCode={handleRedeemPremiumCode}
                  onChangePasscode={handleChangePasscode}
                />
              )}
              {activeTab === 'admin' && user.role === 'admin' && authToken && (
                <AdminModule
                  authToken={authToken}
                  announcements={announcements}
                  onAnnouncementsUpdated={setAnnouncements}
                  onlineCount={onlineCount}
                />
              )}
            </>
          )}
        </main>
      </div>

      <NotificationCenter
        user={user}
        data={data}
        announcements={announcements}
        communityEvents={communityEvents}
        loginPopupOpen={loginPopupOpen}
        onCloseLoginPopup={() => setLoginPopupOpen(false)}
        liveAlerts={liveAlerts}
        onPushLiveAlert={pushLiveAlert}
        onDismissLiveAlert={dismissLiveAlert}
        onNavigateTab={(t) => setActiveTab(t)}
      />

      <ConfirmModal
        open={autoArchiveModalOpen}
        title="Konfirmasi Pengarsipan Bulanan / Confirm Monthly Auto-Archive"
        description="Transaksi bulan sebelumnya dan tugas yang sudah selesai akan dipindahkan ke Lembar Arsip Bulanan."
        details={[
          `${pendingArchiveCandidates.oldTransactions.length} transaksi bulan lalu`,
          `${pendingArchiveCandidates.completedOldAssignments.length} tugas selesai`,
        ]}
        confirmLabel="Arsipkan Sekarang / Archive Now"
        tone="danger"
        loading={saving}
        onConfirm={async () => {
          await handleRunArchive(false);
          setAutoArchiveModalOpen(false);
        }}
        onCancel={() => setAutoArchiveModalOpen(false)}
      />
    </div>
  );
}
