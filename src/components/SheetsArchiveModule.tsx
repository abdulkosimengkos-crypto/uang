import { useMemo, useState } from 'react';
import {
  Archive,
  Crown,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  LogOut,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { findArchivableItems } from '../services/archiveService';
import { exportFullWorkbookXlsx } from '../services/exportData';
import { LifeManagementData } from '../types';
import { ConfirmModal } from './ConfirmModal';
import { formatIdr } from './FinanceModule';

interface SheetsArchiveModuleProps {
  username: string;
  data: LifeManagementData;
  googleEmail: string | null;
  googleConnected: boolean;
  isOnline: boolean;
  syncingSheets: boolean;
  isBasicTier?: boolean;
  onOpenProfile?: () => void;
  onGoogleSignIn: () => Promise<void>;
  onGoogleDisconnect: () => Promise<void>;
  onSyncAllToSheets: () => Promise<void>;
  onRunArchive: (includeAllCompletedTasks: boolean) => Promise<void>;
}

export function SheetsArchiveModule({
  username,
  data,
  googleEmail,
  googleConnected,
  isOnline,
  syncingSheets,
  isBasicTier = false,
  onOpenProfile,
  onGoogleSignIn,
  onGoogleDisconnect,
  onSyncAllToSheets,
  onRunArchive,
}: SheetsArchiveModuleProps) {
  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);
  const [includeAllCompleted, setIncludeAllCompleted] = useState(true);
  const [archiving, setArchiving] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const candidates = useMemo(() => findArchivableItems(data), [data]);
  const allCompletedTasksCount = useMemo(
    () => data.academic.assignments.filter((a) => a.completed).length,
    [data.academic.assignments]
  );

  const handleConfirmSync = async () => {
    try {
      await onSyncAllToSheets();
      setActionMsg(
        'Seluruh tabel berhasil disinkronkan ke Google Sheets / All tables synced to Google Sheets'
      );
    } catch (err) {
      setActionMsg(
        err instanceof Error
          ? err.message
          : 'Gagal menyinkronkan Google Sheets / Failed to sync Google Sheets'
      );
    } finally {
      setConfirmSyncOpen(false);
    }
  };

  const handleConfirmArchive = async () => {
    setArchiving(true);
    try {
      await onRunArchive(includeAllCompleted);
      setActionMsg(
        'Pengarsipan bulanan selesai dan diperbarui / Monthly archive completed'
      );
    } finally {
      setArchiving(false);
      setConfirmArchiveOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      {isBasicTier && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-300 bg-orange-50 px-5 py-4 text-xs text-orange-950">
          <div className="flex items-start gap-2.5">
            <Lock className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">
                Fitur Sinkronisasi Google Sheets, Ekspor Excel (.xlsx) & Pengarsipan Bulanan Khusus Member Premium
              </p>
              <p className="text-orange-900">
                Masa Trial 7 Hari Anda telah berakhir (Akun Basic). Masukkan Kode Premium di halaman Profil untuk membuka seluruh fitur ini selamanya!
              </p>
            </div>
          </div>
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-700 whitespace-nowrap shrink-0"
            >
              <Crown className="h-3.5 w-3.5" />
              <span>Aktifkan Premium di Profil</span>
            </button>
          )}
        </div>
      )}

      {actionMsg && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-900">
          {actionMsg}
        </div>
      )}

      {/* Google Sheets Integration & Export Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Integrasi Google Sheets / Google Sheets Link
                </h2>
                <p className="text-xs text-slate-500">
                  Link Google Spreadsheet terhubung otomatis; sinkronisasi isi data dilakukan manual lewat tombol Sinkronkan Semua ke Sheets
                </p>
              </div>
            </div>
          </div>

          {!isOnline && (
            <div className="flex items-start gap-2.5 rounded-lg border border-orange-300 bg-orange-50 px-3.5 py-2.5 text-xs text-orange-900">
              <WifiOff className="h-4 w-4 text-orange-600 shrink-0 mt-0.5" />
              <span>
                Anda sedang offline — Sinkronisasi Google Sheets & Pengarsipan Bulanan membutuhkan koneksi internet. Unduh file lokal (.xlsx) tetap dapat digunakan offline.
              </span>
            </div>
          )}

          {!googleConnected ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                Hubungkan akun Google Anda untuk membuat tautan (link) spreadsheet{' '}
                <span className="font-semibold text-slate-900">
                  Manajemen Kehidupan - {username}
                </span>{' '}
                secara otomatis. Data tidak disinkronkan otomatis — Anda dapat menekan tombol Sinkronkan Semua kapan saja.
              </p>

              {/* Official Google Sign-In Material Button */}
              <button
                type="button"
                disabled={!isOnline}
                onClick={onGoogleSignIn}
                className="gsi-material-button disabled:opacity-50"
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
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-xs space-y-1.5">
                <p className="font-semibold text-blue-900">
                  Terhubung dengan Google Sheets / Connected as {googleEmail || 'Google User'}
                </p>
                {data.syncMeta.lastSyncedAt && (
                  <p className="text-slate-600 font-mono">
                    Sinkronisasi Terakhir / Last Sync:{' '}
                    {new Date(data.syncMeta.lastSyncedAt).toLocaleString('id-ID')}
                  </p>
                )}
                {data.syncMeta.googleSheetUrl && (
                  <a
                    href={data.syncMeta.googleSheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline pt-1"
                  >
                    <span>Buka Google Spreadsheet / Open Spreadsheet</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmSyncOpen(true)}
                  disabled={isBasicTier || syncingSheets || !isOnline}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${syncingSheets ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {isBasicTier
                      ? 'Khusus Member Premium'
                      : syncingSheets
                        ? 'Menyinkronkan... / Syncing...'
                        : 'Sinkronkan Semua ke Sheets / Sync All to Sheets'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onGoogleDisconnect}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Putuskan Google / Disconnect</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Direct Download & Monthly Archive Trigger */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Unduh Laporan Lengkap / Direct File Export
              </h3>
              <p className="text-xs text-slate-500">
                Unduh seluruh modul keuangan, jadwal, akademik, karier, rencana induk, dan arsip menjadi file Excel (.xlsx)
              </p>
            </div>
            <button
              type="button"
              disabled={isBasicTier}
              onClick={() => exportFullWorkbookXlsx(data, username)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50 whitespace-nowrap"
            >
              {isBasicTier ? <Lock className="h-4 w-4" /> : <Download className="h-4 w-4" />}
              <span>
                {isBasicTier
                  ? 'Unduh Excel (.xlsx) — Khusus Premium'
                  : 'Unduh Workbook (.xlsx) / Download Full Excel'}
              </span>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                <Archive className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Skrip Pengarsipan Bulanan / Monthly Auto-Archive
                </h3>
                <p className="text-xs text-slate-500">
                  Pindahkan transaksi bulan lalu & tugas selesai ke Lembar Arsip Bulanan agar dashboard tetap ringan
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <p className="text-slate-700">
                • Transaksi bulan lalu / Past-month transactions:{' '}
                <span className="font-mono font-bold text-slate-900">
                  {candidates.oldTransactions.length}
                </span>
              </p>
              <p className="text-slate-700">
                • Tugas selesai siap arsip / Completed tasks:{' '}
                <span className="font-mono font-bold text-slate-900">
                  {allCompletedTasksCount}
                </span>
              </p>
              <p className="text-slate-500 font-mono text-[11px]">
                Bulan arsip terakhir: {data.archive.lastAutoArchiveMonth}
              </p>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={includeAllCompleted}
                onChange={(e) => setIncludeAllCompleted(e.target.checked)}
                className="rounded border-slate-300 text-orange-600"
              />
              <span>Sertakan seluruh tugas yang sudah selesai / Include all completed tasks</span>
            </label>

            <button
              type="button"
              onClick={() => setConfirmArchiveOpen(true)}
              disabled={
                isBasicTier ||
                !isOnline ||
                (candidates.oldTransactions.length === 0 &&
                  (includeAllCompleted
                    ? allCompletedTasksCount === 0
                    : candidates.completedOldAssignments.length === 0))
              }
              className="w-full rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50 whitespace-nowrap"
            >
              {isBasicTier
                ? 'Arsip Bulanan — Khusus Premium'
                : !isOnline
                  ? 'Arsip Butuh Internet / Archive Requires Internet'
                  : 'Arsipkan ke Lembar Bulanan / Move to Monthly Archive'}
            </button>
          </div>
        </div>
      </div>

      {/* Monthly Archive History Tables */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">
            Lembar Arsip Bulanan / Monthly Archive Sheet
          </h3>
          <p className="text-xs text-slate-500">
            {data.archive.archivedTransactions.length} transaksi &{' '}
            {data.archive.archivedAssignments.length} tugas tersimpan dalam arsip
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 font-semibold">Bulan</th>
                  <th className="px-3 py-2 font-semibold">Ref & Keterangan</th>
                  <th className="px-3 py-2 font-semibold text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.archive.archivedTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-6 text-center text-slate-400">
                      Belum ada transaksi terarsip / No archived transactions
                    </td>
                  </tr>
                ) : (
                  data.archive.archivedTransactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {tx.archiveMonth}
                      </td>
                      <td className="px-3 py-2 text-slate-800">
                        {tx.referenceCode} · {tx.description}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums text-right text-slate-900">
                        {formatIdr(tx.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2 font-semibold">Bulan</th>
                  <th className="px-3 py-2 font-semibold">Tugas Selesai</th>
                  <th className="px-3 py-2 font-semibold">Mata Kuliah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.archive.archivedAssignments.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-6 text-center text-slate-400">
                      Belum ada tugas terarsip / No archived tasks
                    </td>
                  </tr>
                ) : (
                  data.archive.archivedAssignments.map((a) => (
                    <tr key={a.id}>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {a.archiveMonth}
                      </td>
                      <td className="px-3 py-2 text-slate-800">{a.title}</td>
                      <td className="px-3 py-2 text-slate-600">{a.courseName}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Confirmation Dialogs */}
      <ConfirmModal
        open={confirmSyncOpen}
        title="Konfirmasi Sinkronisasi Google Sheets / Confirm Spreadsheet Update"
        description="Aksi ini akan memperbarui dan menulis ulang isi 8 tab pada spreadsheet Google Sheets Anda agar sesuai dengan data terbaru di website."
        details={[
          `Spreadsheet: Manajemen Kehidupan - ${username}`,
          'Tab: Transaksi_Keuangan, Jadwal_Harian, Log_Kehidupan, Akademik_MataKuliah, Pelacak_Tugas, Target_Karier, Rencana_Induk, Arsip_Bulanan',
        ]}
        confirmLabel="Ya, Sinkronkan / Confirm Sync"
        loading={syncingSheets}
        onConfirm={handleConfirmSync}
        onCancel={() => setConfirmSyncOpen(false)}
      />

      <ConfirmModal
        open={confirmArchiveOpen}
        title="Konfirmasi Pengarsipan Bulanan / Confirm Monthly Archive"
        description="Data transaksi bulan lalu dan tugas selesai akan dipindahkan dari daftar aktif ke Lembar Arsip Bulanan (dan disinkronkan ke tab Arsip_Bulanan jika Google Sheets terhubung)."
        details={[
          `${candidates.oldTransactions.length} transaksi bulan sebelumnya akan diarsipkan`,
          `${includeAllCompleted ? allCompletedTasksCount : candidates.completedOldAssignments.length} tugas selesai akan dipindahkan ke arsip`,
        ]}
        confirmLabel="Arsipkan Sekarang / Archive Now"
        tone="danger"
        loading={archiving}
        onConfirm={handleConfirmArchive}
        onCancel={() => setConfirmArchiveOpen(false)}
      />
    </div>
  );
}
