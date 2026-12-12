import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  Bike,
  Briefcase,
  CheckCircle2,
  Clock,
  Download,
  Heart,
  KeyRound,
  Laptop,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import { exportRowsToCsv } from '../services/exportData';
import {
  CareerEmotionalNote,
  CareerState,
  FormalWorkRow,
  PartTimeGigRow,
  WfhCreatorRow,
} from '../types';
import { formatIdr } from './FinanceModule';
import {
  changeCareerJournalPasscodeLocal,
  getCareerJournalStatusLocal,
  saveCareerJournalEntriesLocal,
  setupCareerJournalPasscodeLocal,
  unlockCareerJournalLocal,
} from '../services/localAppDb';

interface CareerModuleProps {
  career: CareerState;
  onSaveCareer: (next: CareerState) => Promise<void>;
  saving: boolean;
  authToken?: string | null;
  isOnline?: boolean;
}

const THREE_MONTHS_MS = 90 * 24 * 60 * 60 * 1000;
const MOOD_OPTIONS = [
  'Tenang & Bersyukur',
  'Semangat & Terinspirasi',
  'Lelah / Penat Kerja',
  'Cemas / Tertekan',
  'Sedih / Kecewa',
  'Lega / Bahagia',
];

function getDaysRemaining(expiresAt: string): number {
  const diff = Date.parse(expiresAt) - Date.now();
  if (Number.isNaN(diff) || diff <= 0) return 0;
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

export function CareerModule({
  career,
  onSaveCareer,
  saving,
  authToken,
}: CareerModuleProps) {
  const [local, setLocal] = useState<CareerState>(career);
  const [notice, setNotice] = useState<string | null>(null);

  // Passcode-locked Emotional Daily Journal state (kept purely in React memory while unlocked)
  const [journalHasPasscode, setJournalHasPasscode] = useState<boolean | null>(null);
  const [vaultToken, setVaultToken] = useState<string | null>(null);
  const [entries, setEntries] = useState<CareerEmotionalNote[]>([]);
  const [setupPasscode, setSetupPasscode] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [unlockPasscode, setUnlockPasscode] = useState('');
  const [showChangePasscode, setShowChangePasscode] = useState(false);
  const [currentNotePass, setCurrentNotePass] = useState('');
  const [newNotePass, setNewNotePass] = useState('');
  const [journalBusy, setJournalBusy] = useState(false);
  const [journalError, setJournalError] = useState<string | null>(null);
  const [journalAutoStatus, setJournalAutoStatus] = useState<
    'idle' | 'pending' | 'saving' | 'saved' | 'error'
  >('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const skipNextAutoSaveRef = useRef(false);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const handleSave = async () => {
    await onSaveCareer(local);
    showNotice('Target pekerjaan & karier disimpan / Career targets saved');
  };

  // Load journal passcode status
  useEffect(() => {
    if (!authToken) {
      setJournalHasPasscode(null);
      return;
    }
    setJournalHasPasscode(getCareerJournalStatusLocal(authToken));
  }, [authToken]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const persistJournalEntries = useCallback(
    async (nextEntries: CareerEmotionalNote[], tokenOverride?: string) => {
      const activeVault = tokenOverride ?? vaultToken;
      if (!authToken || !activeVault) return;
      setJournalAutoStatus('saving');
      setJournalError(null);
      try {
        const body = saveCareerJournalEntriesLocal(authToken, nextEntries);
        if (!body.ok) {
          setVaultToken(null);
          setEntries([]);
          setJournalError(
            'Sesi catatan terkunci kembali. Masukkan sandi catatan Anda.'
          );
          setJournalAutoStatus('error');
          return;
        }
        if (Array.isArray(body.entries)) {
          skipNextAutoSaveRef.current = true;
          setEntries(body.entries);
        }
        setLastSavedAt(body.savedAt || new Date().toISOString());
        setJournalAutoStatus('saved');
      } catch {
        setJournalAutoStatus('error');
        setJournalError('Gagal menyimpan catatan otomatis.');
      }
    },
    [authToken, vaultToken]
  );

  // Debounced auto-save whenever entries change while unlocked
  useEffect(() => {
    if (!vaultToken || !authToken) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    setJournalAutoStatus('pending');
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void persistJournalEntries(entries);
    }, 700);
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [entries, vaultToken, authToken, persistJournalEntries]);

  const handleSetupPasscode = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setJournalError(null);
    if (setupPasscode.trim().length < 4) {
      setJournalError('Kata sandi catatan minimal 4 karakter.');
      return;
    }
    if (setupPasscode !== setupConfirm) {
      setJournalError('Konfirmasi kata sandi catatan tidak cocok.');
      return;
    }
    setJournalBusy(true);
    try {
      const body = setupCareerJournalPasscodeLocal(authToken, setupPasscode);
      if (!body.ok || !body.vaultToken) {
        setJournalError(body.error || 'Gagal membuat kata sandi catatan.');
        return;
      }
      setJournalHasPasscode(true);
      skipNextAutoSaveRef.current = true;
      setEntries(body.entries || []);
      setVaultToken(body.vaultToken);
      setSetupPasscode('');
      setSetupConfirm('');
    } finally {
      setJournalBusy(false);
    }
  };

  const handleUnlockJournal = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setJournalError(null);
    setJournalBusy(true);
    try {
      const body = unlockCareerJournalLocal(authToken, unlockPasscode);
      if (!body.ok || !body.vaultToken) {
        setJournalError(body.error || 'Kata sandi catatan salah.');
        return;
      }
      skipNextAutoSaveRef.current = true;
      setEntries(body.entries || []);
      setVaultToken(body.vaultToken);
      setUnlockPasscode('');
      setJournalAutoStatus('idle');
    } finally {
      setJournalBusy(false);
    }
  };

  const handleLockJournal = () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setVaultToken(null);
    setEntries([]);
    setUnlockPasscode('');
    setShowChangePasscode(false);
    setJournalAutoStatus('idle');
  };

  const handleChangeJournalPasscode = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setJournalError(null);
    if (newNotePass.trim().length < 4) {
      setJournalError('Sandi catatan baru minimal 4 karakter.');
      return;
    }
    setJournalBusy(true);
    try {
      const body = changeCareerJournalPasscodeLocal(
        authToken,
        currentNotePass,
        newNotePass
      );
      if (!body.ok || !body.vaultToken) {
        setJournalError(body.error || 'Gagal mengganti sandi catatan.');
        return;
      }
      setVaultToken(body.vaultToken);
      setCurrentNotePass('');
      setNewNotePass('');
      setShowChangePasscode(false);
      showNotice(body.message || 'Kata sandi catatan berhasil diperbarui');
    } finally {
      setJournalBusy(false);
    }
  };

  const handleAddEmotionalNote = () => {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const expIso = new Date(nowMs + THREE_MONTHS_MS).toISOString();
    const fresh: CareerEmotionalNote = {
      id: `cj-${nowMs}`,
      title: '',
      mood: MOOD_OPTIONS[0],
      content: '',
      createdAt: nowIso,
      updatedAt: nowIso,
      expiresAt: expIso,
    };
    setEntries((prev) => [fresh, ...prev]);
  };

  const handleUpdateEmotionalNote = (
    id: string,
    field: 'title' | 'mood' | 'content',
    value: string
  ) => {
    const nowIso = new Date().toISOString();
    setEntries((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, [field]: value, updatedAt: nowIso } : item
      )
    );
  };

  const handleDeleteEmotionalNote = (id: string) => {
    const next = entries.filter((item) => item.id !== id);
    skipNextAutoSaveRef.current = true;
    setEntries(next);
    void persistJournalEntries(next);
  };

  // 1. Formal Employment (initially blank operational template)
  const addFormalRow = () => {
    const newRow: FormalWorkRow = {
      id: `frm-${Date.now()}`,
      jobRole: '',
      company: '',
      workingHours: '',
      operationalTargets: '',
    };
    setLocal({
      ...local,
      formalEmployment: [...local.formalEmployment, newRow],
    });
  };

  const updateFormalRow = (
    id: string,
    field: keyof FormalWorkRow,
    val: string
  ) => {
    setLocal({
      ...local,
      formalEmployment: local.formalEmployment.map((r) =>
        r.id === id ? { ...r, [field]: val } : r
      ),
    });
  };

  const removeFormalRow = (id: string) => {
    setLocal({
      ...local,
      formalEmployment: local.formalEmployment.filter((r) => r.id !== id),
    });
  };

  // 2. Part-Time / Gig Work
  const addGigRow = () => {
    const newRow: PartTimeGigRow = {
      id: `gig-${Date.now()}`,
      platform: 'Kurir / Ojek Online Baru',
      dailyOrderTarget: 0,
      actualOrders: 0,
      dailyIncomeTarget: 0,
      actualIncome: 0,
      activeHours: '16:00 - 20:00',
      routeNotes: 'Area operasional prioritas',
    };
    setLocal({
      ...local,
      partTimeGig: [...local.partTimeGig, newRow],
    });
  };

  const updateGigRow = (
    id: string,
    field: keyof PartTimeGigRow,
    val: string | number
  ) => {
    setLocal({
      ...local,
      partTimeGig: local.partTimeGig.map((r) =>
        r.id === id ? { ...r, [field]: val } : r
      ),
    });
  };

  const removeGigRow = (id: string) => {
    setLocal({
      ...local,
      partTimeGig: local.partTimeGig.filter((r) => r.id !== id),
    });
  };

  // 3. WFH & Content Creation
  const addWfhRow = () => {
    const newRow: WfhCreatorRow = {
      id: `wfh-${Date.now()}`,
      channelName: 'Kanal Baru / New Channel',
      category: 'TikTok / TikTok Creator',
      dailyUploadTarget: 0,
      actualUploads: 0,
      viewsTarget: 0,
      actualViews: 0,
      engagementMetric: 'Target FYP / Engagement',
      estimatedRevenue: 0,
    };
    setLocal({
      ...local,
      wfhCreator: [...local.wfhCreator, newRow],
    });
  };

  const updateWfhRow = (
    id: string,
    field: keyof WfhCreatorRow,
    val: string | number
  ) => {
    setLocal({
      ...local,
      wfhCreator: local.wfhCreator.map((r) =>
        r.id === id ? { ...r, [field]: val } : r
      ),
    });
  };

  const removeWfhRow = (id: string) => {
    setLocal({
      ...local,
      wfhCreator: local.wfhCreator.filter((r) => r.id !== id),
    });
  };

  const handleExportCareerCsv = () => {
    exportRowsToCsv(
      'Target_Pekerjaan_Karier.csv',
      ['Kategori / Category', 'Peran atau Kanal / Role or Channel', 'Target Utama', 'Aktual', 'Detail Operasional'],
      [
        ...local.formalEmployment.map((f) => [
          'Pekerjaan Formal / Formal Employment',
          f.jobRole,
          f.operationalTargets,
          '-',
          `${f.company} (${f.workingHours})`,
        ]),
        ...local.partTimeGig.map((g) => [
          'Paruh Waktu / Part-Time Gig',
          g.platform,
          `${g.dailyOrderTarget} order · Rp${g.dailyIncomeTarget}`,
          `${g.actualOrders} order · Rp${g.actualIncome}`,
          `${g.activeHours} · ${g.routeNotes}`,
        ]),
        ...local.wfhCreator.map((w) => [
          w.category,
          w.channelName,
          `${w.dailyUploadTarget} upload · ${w.viewsTarget} views`,
          `${w.actualUploads} upload · ${w.actualViews} views`,
          `${w.engagementMetric} · Est Rp${w.estimatedRevenue}`,
        ]),
      ]
    );
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-lg border border-orange-200 bg-orange-50 px-4 py-2.5 text-xs font-semibold text-orange-900">
          {notice}
        </div>
      )}

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Target Pekerjaan & Karier (3 Jalur) / Career & Work Targets
          </h2>
          <p className="text-xs text-slate-500">
            Seluruh kolom dan target operasional di ketiga kategori dapat diubah kapan saja
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCareerCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Unduh CSV / Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Data / Save Data'}</span>
          </button>
        </div>
      </div>

      {/* Category 1: Pekerjaan Formal (Blank Operational Template initially) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <Briefcase className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                1. Pekerjaan Formal / Formal Employment
              </h3>
              <p className="text-xs text-slate-500">
                Templat operasional kosong — siap diisi saat mulai bekerja formal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={addFormalRow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Baris Operasional / Add Row</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Jenis Pekerjaan / Job Role</th>
                <th className="px-3 py-2.5 font-semibold">Perusahaan atau Instansi / Company</th>
                <th className="px-3 py-2.5 font-semibold">Jam Kerja / Working Hours</th>
                <th className="px-3 py-2.5 font-semibold">Target Operasional / Operational Targets</th>
                <th className="px-3 py-2.5 font-semibold text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {local.formalEmployment.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Templat kosong siap digunakan. Klik &ldquo;Tambah Baris Operasional / Add Row&rdquo; ketika mulai bekerja formal.
                  </td>
                </tr>
              ) : (
                local.formalEmployment.map((row) => (
                  <tr key={row.id}>
                    <td className="px-2 py-2 min-w-[170px]">
                      <input
                        type="text"
                        value={row.jobRole}
                        onChange={(e) =>
                          updateFormalRow(row.id, 'jobRole', e.target.value)
                        }
                        placeholder="Contoh: Junior Software Engineer"
                        className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </td>
                    <td className="px-2 py-2 min-w-[170px]">
                      <input
                        type="text"
                        value={row.company}
                        onChange={(e) =>
                          updateFormalRow(row.id, 'company', e.target.value)
                        }
                        placeholder="Nama perusahaan / instansi..."
                        className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </td>
                    <td className="px-2 py-2 min-w-[130px]">
                      <input
                        type="text"
                        value={row.workingHours}
                        onChange={(e) =>
                          updateFormalRow(row.id, 'workingHours', e.target.value)
                        }
                        placeholder="08:00 - 17:00"
                        className="w-full rounded border border-slate-200 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                      />
                    </td>
                    <td className="px-2 py-2 min-w-[240px]">
                      <input
                        type="text"
                        value={row.operationalTargets}
                        onChange={(e) =>
                          updateFormalRow(
                            row.id,
                            'operationalTargets',
                            e.target.value
                          )
                        }
                        placeholder="KPI bulanan & target kerja..."
                        className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </td>
                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeFormalRow(row.id)}
                        className="rounded p-1 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
                        aria-label="Hapus baris formal"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Category 2: Pekerjaan Paruh Waktu / Gig Work */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <Bike className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                2. Pekerjaan Paruh Waktu / Part-Time & Gig Work
              </h3>
              <p className="text-xs text-slate-500">
                Kurir paket, ojek online, dan pekerjaan lapangan fleksibel
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={addGigRow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-100 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Target Gig / Add Gig</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-2.5 py-2.5 font-semibold">Platform / Peran</th>
                <th className="px-2.5 py-2.5 font-semibold">Target Order Harian</th>
                <th className="px-2.5 py-2.5 font-semibold">Aktual Order</th>
                <th className="px-2.5 py-2.5 font-semibold">Target Pendapatan (Rp)</th>
                <th className="px-2.5 py-2.5 font-semibold">Aktual Pendapatan (Rp)</th>
                <th className="px-2.5 py-2.5 font-semibold">Jam Operasional</th>
                <th className="px-2.5 py-2.5 font-semibold">Catatan Rute / Route Notes</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {local.partTimeGig.map((g) => (
                <tr key={g.id}>
                  <td className="px-2 py-2 min-w-[180px]">
                    <input
                      type="text"
                      value={g.platform}
                      onChange={(e) =>
                        updateGigRow(g.id, 'platform', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-medium"
                    />
                  </td>
                  <td className="px-2 py-2 w-24">
                    <input
                      type="number"
                      value={g.dailyOrderTarget}
                      onChange={(e) =>
                        updateGigRow(
                          g.id,
                          'dailyOrderTarget',
                          Number(e.target.value)
                        )
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 font-mono tabular-nums"
                    />
                  </td>
                  <td className="px-2 py-2 w-24">
                    <input
                      type="number"
                      value={g.actualOrders}
                      onChange={(e) =>
                        updateGigRow(g.id, 'actualOrders', Number(e.target.value))
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 font-mono tabular-nums text-blue-600 font-semibold"
                    />
                  </td>
                  <td className="px-2 py-2 w-32">
                    <input
                      type="number"
                      step="1"
                      value={g.dailyIncomeTarget}
                      onChange={(e) =>
                        updateGigRow(
                          g.id,
                          'dailyIncomeTarget',
                          Number(e.target.value)
                        )
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 font-mono tabular-nums"
                    />
                  </td>
                  <td className="px-2 py-2 w-32">
                    <input
                      type="number"
                      step="1"
                      value={g.actualIncome}
                      onChange={(e) =>
                        updateGigRow(g.id, 'actualIncome', Number(e.target.value))
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 font-mono tabular-nums text-orange-600 font-semibold"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[120px]">
                    <input
                      type="text"
                      value={g.activeHours}
                      onChange={(e) =>
                        updateGigRow(g.id, 'activeHours', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 font-mono text-xs"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[200px]">
                    <input
                      type="text"
                      value={g.routeNotes}
                      onChange={(e) =>
                        updateGigRow(g.id, 'routeNotes', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs"
                    />
                  </td>
                  <td className="px-2 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => removeGigRow(g.id)}
                      className="rounded p-1 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Category 3: Pekerjaan Rumahan & Kreator Digital */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Laptop className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                3. Pekerjaan Rumahan & Kreator Digital / Work From Home & Content Creation
              </h3>
              <p className="text-xs text-slate-500">
                Pelacak KPI harian untuk Jualan Online, Afiliasi, TikTok, dan YouTube (FYP & algoritma)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={addWfhRow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Kanal Kreator / Add Channel</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {local.wfhCreator.map((w) => {
            const uploadPct =
              w.dailyUploadTarget > 0
                ? Math.min(100, Math.round((w.actualUploads / w.dailyUploadTarget) * 100))
                : 0;
            const viewsPct =
              w.viewsTarget > 0
                ? Math.min(100, Math.round((w.actualViews / w.viewsTarget) * 100))
                : 0;

            return (
              <div
                key={w.id}
                className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 space-y-1.5">
                    <select
                      value={w.category}
                      onChange={(e) =>
                        updateWfhRow(
                          w.id,
                          'category',
                          e.target.value as WfhCreatorRow['category']
                        )
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-blue-700"
                    >
                      <option value="Jualan Online / Online Store">
                        Jualan Online / Online Store
                      </option>
                      <option value="Afiliasi / Affiliate Marketing">
                        Afiliasi / Affiliate Marketing
                      </option>
                      <option value="TikTok / TikTok Creator">
                        TikTok / TikTok Creator
                      </option>
                      <option value="YouTube / YouTube Channel">
                        YouTube / YouTube Channel
                      </option>
                    </select>
                    <input
                      type="text"
                      value={w.channelName}
                      onChange={(e) =>
                        updateWfhRow(w.id, 'channelName', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 bg-white px-2.5 py-1 text-sm font-bold text-slate-900"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeWfhRow(w.id)}
                    className="rounded p-1 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
                    aria-label="Hapus kanal"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div>
                    <label className="text-[11px] text-slate-500">
                      Target Upload/Hr
                    </label>
                    <input
                      type="number"
                      value={w.dailyUploadTarget}
                      onChange={(e) =>
                        updateWfhRow(
                          w.id,
                          'dailyUploadTarget',
                          Number(e.target.value)
                        )
                      }
                      className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">
                      Aktual Upload
                    </label>
                    <input
                      type="number"
                      value={w.actualUploads}
                      onChange={(e) =>
                        updateWfhRow(
                          w.id,
                          'actualUploads',
                          Number(e.target.value)
                        )
                      }
                      className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono tabular-nums text-violet-700 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">
                      Target Views
                    </label>
                    <input
                      type="number"
                      value={w.viewsTarget}
                      onChange={(e) =>
                        updateWfhRow(w.id, 'viewsTarget', Number(e.target.value))
                      }
                      className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">
                      Aktual Views
                    </label>
                    <input
                      type="number"
                      value={w.actualViews}
                      onChange={(e) =>
                        updateWfhRow(w.id, 'actualViews', Number(e.target.value))
                      }
                      className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono tabular-nums text-blue-600 font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[11px] text-slate-500">
                      Metrik Interaksi / FYP Engagement
                    </label>
                    <input
                      type="text"
                      value={w.engagementMetric}
                      onChange={(e) =>
                        updateWfhRow(w.id, 'engagementMetric', e.target.value)
                      }
                      className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">
                      Estimasi Penghasilan (Rp)
                    </label>
                    <input
                      type="number"
                      step="1"
                      value={w.estimatedRevenue}
                      onChange={(e) =>
                        updateWfhRow(
                          w.id,
                          'estimatedRevenue',
                          Number(e.target.value)
                        )
                      }
                      className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono tabular-nums font-semibold text-orange-600"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 pt-1 text-[11px]">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Progres Unggahan / Upload Progress</span>
                    <span className="font-mono tabular-nums">{uploadPct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-violet-600"
                      style={{ width: `${uploadPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Progres Views / Reach</span>
                    <span className="font-mono tabular-nums">
                      {viewsPct}% · Est. {formatIdr(w.estimatedRevenue)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${viewsPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category 4: Catatan Harian Ungkapan Rasa & Emosional (Terkunci Kata Sandi, Auto-Simpan, Auto-Hapus 3 Bulan) */}
      <section className="rounded-xl border-2 border-violet-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
              {vaultToken ? <Unlock className="h-5 w-5" /> : <Heart className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                4. Catatan Harian Ungkap Rasa &amp; Emosional (Ruang Pribadi Terkunci Sandi)
              </h3>
              <p className="text-xs text-slate-500">
                Ungkapkan isi hati, stres kerja, atau refleksi emosional. Terkunci kata sandi khusus, <strong>tersimpan otomatis</strong> saat menulis, dan <strong>terhapus otomatis oleh sistem setiap 3 bulan sekali</strong>.
              </p>
            </div>
          </div>

          {vaultToken && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                  journalAutoStatus === 'saving' || journalAutoStatus === 'pending'
                    ? 'bg-blue-50 text-blue-700'
                    : journalAutoStatus === 'error'
                      ? 'bg-orange-50 text-orange-800'
                      : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {journalAutoStatus === 'saving' || journalAutoStatus === 'pending' ? (
                  <>
                    <Clock className="h-3 w-3" />
                    <span>Menyimpan otomatis...</span>
                  </>
                ) : journalAutoStatus === 'error' ? (
                  <span>Gagal menyimpan otomatis</span>
                ) : (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    <span>
                      Tersimpan otomatis
                      {lastSavedAt
                        ? ` (${new Date(lastSavedAt).toLocaleTimeString('id-ID')})`
                        : ''}
                    </span>
                  </>
                )}
              </span>

              <button
                type="button"
                onClick={() => setShowChangePasscode((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Ganti Sandi Catatan</span>
              </button>

              <button
                type="button"
                onClick={handleLockJournal}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Kunci Catatan</span>
              </button>
            </div>
          )}
        </div>

        {journalError && (
          <div className="rounded-lg border border-orange-300 bg-orange-50 px-4 py-2.5 text-xs font-semibold text-orange-900">
            {journalError}
          </div>
        )}

        {!authToken ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600 space-y-2">
            <Lock className="h-7 w-7 text-slate-400 mx-auto" />
            <p className="font-semibold text-slate-800">
              Catatan Harian Emosional membutuhkan sesi akun aktif untuk memverifikasi kata sandi.
            </p>
          </div>
        ) : journalHasPasscode === null ? (
          <div className="py-6 text-center text-xs text-slate-500">
            Memeriksa status kunci catatan pribadi...
          </div>
        ) : !journalHasPasscode ? (
          <form
            onSubmit={handleSetupPasscode}
            className="max-w-lg rounded-xl border border-violet-200 bg-violet-50/50 p-5 space-y-3"
          >
            <div className="flex items-center gap-2 text-violet-900">
              <ShieldCheck className="h-5 w-5 text-violet-700" />
              <h4 className="font-display text-sm font-bold">
                Pengguna Baru: Buat Kata Sandi Catatan Terlebih Dahulu
              </h4>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Demi menjaga privasi ungkapan rasa &amp; emosional Anda, buat kata sandi khusus catatan (minimal 4 karakter). Catatan hanya bisa dibuka dengan sandi ini dan otomatis dihapus sistem setelah 3 bulan.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="password"
                value={setupPasscode}
                onChange={(e) => setSetupPasscode(e.target.value)}
                placeholder="Buat sandi catatan (min 4 karakter)..."
                required
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
              <input
                type="password"
                value={setupConfirm}
                onChange={(e) => setSetupConfirm(e.target.value)}
                placeholder="Ulangi sandi catatan..."
                required
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={journalBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{journalBusy ? 'Menyimpan...' : 'Buat Sandi & Buka Catatan'}</span>
            </button>
          </form>
        ) : !vaultToken ? (
          <form
            onSubmit={handleUnlockJournal}
            className="max-w-md rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3"
          >
            <div className="flex items-center gap-2 text-slate-900">
              <Lock className="h-4 w-4 text-violet-600" />
              <h4 className="font-display text-sm font-bold">
                Catatan Emosional Terkunci
              </h4>
            </div>
            <p className="text-xs text-slate-600">
              Masukkan kata sandi catatan harian Anda untuk membuka atau menulis ungkapan rasa pribadi.
            </p>
            <div className="flex items-center gap-2 text-xs">
              <input
                type="password"
                value={unlockPasscode}
                onChange={(e) => setUnlockPasscode(e.target.value)}
                placeholder="Masukkan kata sandi catatan..."
                required
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
              />
              <button
                type="submit"
                disabled={journalBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 font-semibold text-white hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>{journalBusy ? 'Membuka...' : 'Buka Catatan'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {showChangePasscode && (
              <form
                onSubmit={handleChangeJournalPasscode}
                className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3 text-xs"
              >
                <p className="font-bold text-slate-900">
                  Ubah Kata Sandi Catatan Emosional
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="password"
                    value={currentNotePass}
                    onChange={(e) => setCurrentNotePass(e.target.value)}
                    placeholder="Sandi catatan saat ini..."
                    required
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  />
                  <input
                    type="password"
                    value={newNotePass}
                    onChange={(e) => setNewNotePass(e.target.value)}
                    placeholder="Sandi catatan baru (min 4)..."
                    required
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={journalBusy}
                    className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    Simpan Sandi Baru
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-600">
                Total catatan tersimpan: <strong>{entries.length}</strong> (setiap catatan otomatis terhapus sistem setelah 90 hari / 3 bulan).
              </p>
              <button
                type="button"
                onClick={handleAddEmotionalNote}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Catatan Ungkapan Rasa</span>
              </button>
            </div>

            {entries.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
                Belum ada catatan emosional. Klik &ldquo;Tambah Catatan Ungkapan Rasa&rdquo; untuk mulai menuliskan perasaan Anda — setiap ketikan tersimpan otomatis.
              </div>
            ) : (
              <div className="space-y-4">
                {entries.map((entry) => {
                  const daysLeft = getDaysRemaining(entry.expiresAt);
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={entry.mood}
                            onChange={(e) =>
                              handleUpdateEmotionalNote(entry.id, 'mood', e.target.value)
                            }
                            className="rounded-lg border border-violet-200 bg-white px-2.5 py-1 text-xs font-semibold text-violet-800"
                          >
                            {MOOD_OPTIONS.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                          <span className="font-mono text-[11px] text-slate-500">
                            Dibuat:{' '}
                            {new Date(entry.createdAt).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded bg-orange-50 border border-orange-200 px-2 py-0.5 font-mono text-[10px] font-semibold text-orange-800">
                            <Clock className="h-3 w-3" />
                            Hapus otomatis 3 bln ({daysLeft} hari lagi)
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteEmotionalNote(entry.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Hapus</span>
                        </button>
                      </div>

                      <input
                        type="text"
                        value={entry.title}
                        onChange={(e) =>
                          handleUpdateEmotionalNote(entry.id, 'title', e.target.value)
                        }
                        placeholder="Judul singkat perasaan hari ini..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-violet-500 focus:outline-none"
                      />

                      <textarea
                        rows={4}
                        value={entry.content}
                        onChange={(e) =>
                          handleUpdateEmotionalNote(entry.id, 'content', e.target.value)
                        }
                        placeholder="Tuliskan ungkapan rasa, keluh kesah, kecemasan, atau rasa syukur Anda secara bebas di sini (tersimpan otomatis)..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 focus:border-violet-500 focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
