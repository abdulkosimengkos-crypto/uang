import * as XLSX from 'xlsx';
import { DAY_LABELS, getTodayIsoDate } from '../constants/defaults';
import { LifeManagementData } from '../types';

export function exportFullWorkbookXlsx(
  data: LifeManagementData,
  username: string
): void {
  const wb = XLSX.utils.book_new();
  const storageMap = new Map(data.finance.storages.map((s) => [s.id, s.name]));

  // 1. Keuangan / Finance
  const txRows = data.finance.transactions.map((tx) => ({
    ID: tx.id,
    'Tanggal & Waktu / Date & Time': tx.dateTime,
    'Arus / Flow': tx.flow === 'income' ? 'Pemasukan / Income' : 'Pengeluaran / Expense',
    'Kategori / Category':
      tx.flow === 'income'
        ? 'Pemasukan / Income'
        : tx.category === 'needs'
          ? 'Kebutuhan / Needs'
          : tx.category === 'obligations'
            ? 'Kewajiban / Obligations'
            : tx.customCategoryLabel || data.finance.customOtherCategoryName,
    'Nominal / Amount': tx.amount,
    'Sumber Dana / Source': tx.incomeSource || '-',
    'Penyimpanan / Storage': storageMap.get(tx.storageId) || tx.storageId,
    'Kode Referensi / Ref Code': tx.referenceCode,
    'Keterangan / Description': tx.description,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(txRows.length ? txRows : [{ Info: 'Belum ada transaksi' }]),
    'Keuangan'
  );

  // 2. Jadwal Harian / Daily Schedule
  const schedRows: Record<string, string>[] = [];
  for (const d of DAY_LABELS) {
    const ds = data.schedule.daySchedules[d.key];
    for (const r of ds.rows) {
      schedRows.push({
        'Hari / Day': `${d.id} / ${d.en}`,
        'Status Hari / Day Status': ds.dayStatus,
        'Waktu / Time': r.time,
        'Aktivitas Utama / Main Activity': r.mainActivity,
        'Kerja atau Kuliah / Shift': r.workStudyShift,
        'Jadwal Salat / Prayer': r.prayerTime,
        'Istirahat / Break': r.breakTime,
        'Ketenangan / Notes': r.notesPeace,
        'Target Produktivitas / Target': r.productivityTarget,
        'Status Selesai / Done': r.completed ? 'Selesai / Done' : 'Belum / Pending',
      });
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(schedRows.length ? schedRows : [{ Info: 'Kosong' }]),
    'Jadwal_Harian'
  );

  // 3. Log Tidur, Makan & Jurnal
  const lifeRows = [
    ...data.schedule.sleepLogs.map((s) => ({
      'Jenis / Type': 'Tidur / Sleep',
      'Tanggal / Date': s.date,
      'Ringkasan / Summary': `${s.bedTime} -> ${s.wakeTime}`,
      'Nilai / Metric': `${s.durationHours} jam`,
      'Catatan / Notes': s.qualityNote,
    })),
    ...data.schedule.mealLogs.map((m) => ({
      'Jenis / Type': 'Makan / Meal',
      'Tanggal / Date': m.date,
      'Ringkasan / Summary': `${m.mealType}: ${m.menu}`,
      'Nilai / Metric': `Rp ${m.cost}`,
      'Catatan / Notes': m.regularityNote,
    })),
    ...data.schedule.dailyJournals.map((j) => ({
      'Jenis / Type': 'Jurnal / Journal',
      'Tanggal / Date': j.date,
      'Ringkasan / Summary': j.mood,
      'Nilai / Metric': j.evaluation,
      'Catatan / Notes': j.gratitude,
    })),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(lifeRows.length ? lifeRows : [{ Info: 'Belum ada log' }]),
    'Log_Kehidupan'
  );

  // 4. Akademik & Tugas
  const courseRows = data.academic.courses.map((c) => ({
    'Mata Kuliah / Course': c.courseName,
    'Dosen / Lecturer': c.lecturer,
    'Hari / Day': c.day,
    'Jam / Time': c.timeSlot,
    'SKS / Credits': c.credits,
    'Ruang / Room': c.room,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(courseRows.length ? courseRows : [{ Info: 'Kosong' }]),
    'Mata_Kuliah'
  );

  const assignmentRows = data.academic.assignments.map((a) => ({
    'Tugas / Assignment': a.title,
    'Mata Kuliah / Course': a.courseName,
    'Tenggat / Deadline': a.deadline,
    'Status / Completed': a.completed ? 'Selesai / Completed' : 'Belum / Pending',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(assignmentRows.length ? assignmentRows : [{ Info: 'Kosong' }]),
    'Daftar_Tugas'
  );

  // 5. Karier / Career
  const careerRows = [
    ...data.career.formalEmployment.map((f) => ({
      'Kategori / Category': 'Formal',
      'Peran / Role': f.jobRole,
      'Instansi / Company': f.company,
      'Jam Kerja / Hours': f.workingHours,
      'Target / Targets': f.operationalTargets,
    })),
    ...data.career.partTimeGig.map((g) => ({
      'Kategori / Category': 'Paruh Waktu / Part-Time',
      'Peran / Role': g.platform,
      'Instansi / Company': `${g.actualOrders}/${g.dailyOrderTarget} order`,
      'Jam Kerja / Hours': g.activeHours,
      'Target / Targets': `Rp ${g.actualIncome} / Rp ${g.dailyIncomeTarget} (${g.routeNotes})`,
    })),
    ...data.career.wfhCreator.map((w) => ({
      'Kategori / Category': w.category,
      'Peran / Role': w.channelName,
      'Instansi / Company': `${w.actualUploads}/${w.dailyUploadTarget} upload`,
      'Jam Kerja / Hours': `${w.actualViews}/${w.viewsTarget} views`,
      'Target / Targets': `${w.engagementMetric} | Est. Rp ${w.estimatedRevenue}`,
    })),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(careerRows.length ? careerRows : [{ Info: 'Kosong' }]),
    'Target_Karier'
  );

  // 6. Rencana Induk / Master Plan
  const masterRows = data.masterPlan.map((p) => ({
    'Pilar / Pillar': `${p.titleId} / ${p.titleEn}`,
    'Visi / Vision': p.vision,
    'Tonggak / Milestones': p.milestones,
    'Komitmen / Commitment': p.commitmentRule,
    'Diperbarui / Updated': p.updatedAt,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(masterRows), 'Rencana_Induk');

  // 7. Arsip Bulanan / Monthly Archive
  const archiveRows = [
    ...data.archive.archivedTransactions.map((tx) => ({
      'Tipe / Type': 'Transaksi / Transaction',
      'Bulan Arsip / Archive Month': tx.archiveMonth || '-',
      'Tanggal / Date': tx.dateTime,
      'Detail / Detail': `${tx.referenceCode} - ${tx.description}`,
      'Nominal / Value': tx.amount,
    })),
    ...data.archive.archivedAssignments.map((a) => ({
      'Tipe / Type': 'Tugas Selesai / Completed Task',
      'Bulan Arsip / Archive Month': a.archiveMonth || '-',
      'Tanggal / Date': a.deadline,
      'Detail / Detail': `${a.title} (${a.courseName})`,
      'Nominal / Value': 'Selesai / Done',
    })),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(archiveRows.length ? archiveRows : [{ Info: 'Belum ada arsip' }]),
    'Arsip_Bulanan'
  );

  const safeUser = username.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `Manajemen_Kehidupan_${safeUser}_${getTodayIsoDate()}.xlsx`);
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
