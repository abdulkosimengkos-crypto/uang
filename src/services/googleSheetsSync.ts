import { DAY_LABELS } from '../constants/defaults';
import { LifeManagementData } from '../types';

const REQUIRED_TABS = [
  'Transaksi_Keuangan',
  'Jadwal_Harian',
  'Log_Kehidupan',
  'Akademik_MataKuliah',
  'Pelacak_Tugas',
  'Target_Karier',
  'Rencana_Induk',
  'Arsip_Bulanan',
] as const;

interface SheetMetadataResponse {
  spreadsheetId: string;
  spreadsheetUrl: string;
  sheets?: Array<{
    properties?: {
      sheetId?: number;
      title?: string;
    };
  }>;
}

async function fetchSheetsJson<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    let message = `Google Sheets API Error (${res.status})`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.error?.message) {
        message = parsed.error.message;
      }
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function ensureSpreadsheet(
  accessToken: string,
  existingSheetId: string | null,
  username: string
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  if (existingSheetId) {
    try {
      const meta = await fetchSheetsJson<SheetMetadataResponse>(
        `https://sheets.googleapis.com/v4/spreadsheets/${existingSheetId}?fields=spreadsheetId,spreadsheetUrl,sheets.properties.title`,
        accessToken
      );
      const existingTitles = new Set(
        (meta.sheets || [])
          .map((s) => s.properties?.title)
          .filter((t): t is string => Boolean(t))
      );
      const missingTabs = REQUIRED_TABS.filter((tab) => !existingTitles.has(tab));
      if (missingTabs.length > 0) {
        await fetchSheetsJson(
          `https://sheets.googleapis.com/v4/spreadsheets/${meta.spreadsheetId}:batchUpdate`,
          accessToken,
          {
            method: 'POST',
            body: JSON.stringify({
              requests: missingTabs.map((title) => ({
                addSheet: { properties: { title } },
              })),
            }),
          }
        );
      }
      return {
        spreadsheetId: meta.spreadsheetId,
        spreadsheetUrl:
          meta.spreadsheetUrl ||
          `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}`,
      };
    } catch {
      // If existing sheet is deleted or inaccessible, create a fresh one below
    }
  }

  const created = await fetchSheetsJson<SheetMetadataResponse>(
    'https://sheets.googleapis.com/v4/spreadsheets',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          title: `Manajemen Kehidupan - ${username}`,
        },
        sheets: REQUIRED_TABS.map((title) => ({
          properties: { title },
        })),
      }),
    }
  );

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}`,
  };
}

export async function syncAllToGoogleSheets(
  accessToken: string,
  spreadsheetId: string,
  data: LifeManagementData
): Promise<{ syncedAt: string }> {
  const storageMap = new Map(data.finance.storages.map((s) => [s.id, s.name]));

  const financeRows: (string | number)[][] = [
    [
      'ID',
      'Tanggal & Waktu / Date & Time',
      'Arus / Flow',
      'Kategori / Category',
      'Nominal (IDR) / Amount',
      'Sumber Dana / Source',
      'Penyimpanan / Storage',
      'Kode Referensi / Reference Code',
      'Keterangan / Description',
    ],
    ...data.finance.transactions.map((tx) => [
      tx.id,
      tx.dateTime,
      tx.flow === 'income' ? 'Pemasukan / Income' : 'Pengeluaran / Expense',
      tx.flow === 'income'
        ? 'Pemasukan / Income'
        : tx.category === 'needs'
          ? 'Kebutuhan / Needs'
          : tx.category === 'obligations'
            ? 'Kewajiban / Obligations'
            : tx.customCategoryLabel || data.finance.customOtherCategoryName,
      tx.amount,
      tx.incomeSource || '-',
      storageMap.get(tx.storageId) || tx.storageId,
      tx.referenceCode,
      tx.description,
    ]),
  ];

  const scheduleRows: (string | number)[][] = [
    [
      'Hari / Day',
      'Status Hari / Day Status',
      'Waktu / Time',
      'Aktivitas Utama / Main Activity',
      'Jadwal Kerja-Kuliah / Shift',
      'Jadwal Salat / Prayer',
      'Waktu Istirahat / Break',
      'Keterangan & Ketenangan / Notes',
      'Target Produktivitas / Target',
      'Selesai / Done',
    ],
  ];
  for (const day of DAY_LABELS) {
    const ds = data.schedule.daySchedules[day.key];
    for (const row of ds.rows) {
      scheduleRows.push([
        `${day.id} / ${day.en}`,
        ds.dayStatus,
        row.time,
        row.mainActivity,
        row.workStudyShift,
        row.prayerTime,
        row.breakTime,
        row.notesPeace,
        row.productivityTarget,
        row.completed ? 'Ya / Yes' : 'Belum / No',
      ]);
    }
  }

  const lifeLogRows: (string | number)[][] = [
    ['Tipe Log / Log Type', 'Tanggal / Date', 'Detail Utama / Primary Detail', 'Durasi atau Biaya / Metric', 'Catatan / Notes'],
    ...data.schedule.sleepLogs.map((s) => [
      'Tidur / Sleep',
      s.date,
      `${s.bedTime} - ${s.wakeTime}`,
      `${s.durationHours} jam`,
      s.qualityNote,
    ]),
    ...data.schedule.mealLogs.map((m) => [
      'Makan / Meal',
      m.date,
      `${m.mealType}: ${m.menu}`,
      m.cost,
      m.regularityNote,
    ]),
    ...data.schedule.dailyJournals.map((j) => [
      'Jurnal / Journal',
      j.date,
      j.mood,
      j.evaluation,
      j.gratitude,
    ]),
  ];

  const courseRows: (string | number)[][] = [
    ['Mata Kuliah / Course', 'Dosen / Lecturer', 'Hari / Day', 'Jam / Time', 'SKS / Credits', 'Ruang / Room'],
    ...data.academic.courses.map((c) => [
      c.courseName,
      c.lecturer,
      c.day,
      c.timeSlot,
      c.credits,
      c.room,
    ]),
  ];

  const assignmentRows: (string | number)[][] = [
    ['ID', 'Nama Tugas / Assignment', 'Mata Kuliah / Course', 'Tenggat / Deadline', 'Status / Completed', 'Bulan / Month'],
    ...data.academic.assignments.map((a) => [
      a.id,
      a.title,
      a.courseName,
      a.deadline,
      a.completed ? 'Selesai / Done' : 'Berjalan / Active',
      a.createdMonth,
    ]),
  ];

  const careerRows: (string | number)[][] = [
    ['Kategori / Category', 'Peran atau Platform / Role or Platform', 'Target Utama / Primary Target', 'Aktual / Actual', 'Metrik & Jam / Metrics & Hours', 'Catatan / Notes'],
    ...data.career.formalEmployment.map((f) => [
      'Pekerjaan Formal / Formal Work',
      `${f.jobRole} (${f.company})`,
      f.operationalTargets,
      '-',
      f.workingHours,
      '-',
    ]),
    ...data.career.partTimeGig.map((g) => [
      'Paruh Waktu / Part-Time',
      g.platform,
      `${g.dailyOrderTarget} order · Rp${g.dailyIncomeTarget}`,
      `${g.actualOrders} order · Rp${g.actualIncome}`,
      g.activeHours,
      g.routeNotes,
    ]),
    ...data.career.wfhCreator.map((w) => [
      w.category,
      w.channelName,
      `${w.dailyUploadTarget} upload · ${w.viewsTarget} views`,
      `${w.actualUploads} upload · ${w.actualViews} views`,
      w.engagementMetric,
      `Est. Rp${w.estimatedRevenue}`,
    ]),
  ];

  const masterPlanRows: (string | number)[][] = [
    ['Pilar / Pillar', 'Tanggal Kalender / Target Date', 'Jam / Time', 'Visi Jangka Panjang / Vision', 'Tonggak / Milestones', 'Aturan Komitmen / Commitment Rule', 'Diperbarui / Updated'],
    ...data.masterPlan.map((p) => [
      `${p.titleId} / ${p.titleEn}`,
      p.targetDate || '-',
      p.reminderTime || '-',
      p.vision,
      p.milestones,
      p.commitmentRule,
      p.updatedAt,
    ]),
  ];

  const archiveRows: (string | number)[][] = [
    ['Jenis Arsip / Archive Type', 'Bulan Arsip / Archive Month', 'Tanggal Asli / Original Date', 'Judul atau Keterangan / Title or Description', 'Nominal atau Detail / Metric', 'Diarsipkan Pada / Archived At'],
    ...data.archive.archivedTransactions.map((tx) => [
      'Transaksi Keuangan / Financial Transaction',
      tx.archiveMonth || '-',
      tx.dateTime,
      `${tx.referenceCode} - ${tx.description}`,
      tx.amount,
      tx.archivedAt || '-',
    ]),
    ...data.archive.archivedAssignments.map((a) => [
      'Tugas Selesai / Completed Assignment',
      a.archiveMonth || '-',
      a.deadline,
      `${a.title} (${a.courseName})`,
      'Selesai / Completed',
      a.archivedAt || '-',
    ]),
  ];

  // Clear existing ranges before writing clean updated tables
  const clearRanges = REQUIRED_TABS.map((tab) => `${tab}!A:Z`);
  await fetchSheetsJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ ranges: clearRanges }),
    }
  );

  await fetchSheetsJson(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: 'Transaksi_Keuangan!A1', values: financeRows },
          { range: 'Jadwal_Harian!A1', values: scheduleRows },
          { range: 'Log_Kehidupan!A1', values: lifeLogRows },
          { range: 'Akademik_MataKuliah!A1', values: courseRows },
          { range: 'Pelacak_Tugas!A1', values: assignmentRows },
          { range: 'Target_Karier!A1', values: careerRows },
          { range: 'Rencana_Induk!A1', values: masterPlanRows },
          { range: 'Arsip_Bulanan!A1', values: archiveRows },
        ],
      }),
    }
  );

  return { syncedAt: new Date().toISOString() };
}
