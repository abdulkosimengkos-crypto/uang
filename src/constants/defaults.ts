import type {
  DayOfWeek,
  DayScheduleData,
  LifeManagementData,
  ScheduleRow,
} from '../types.ts';

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentYearMonth(): string {
  return getTodayIsoDate().slice(0, 7);
}

export const DAY_LABELS: { key: DayOfWeek; id: string; en: string }[] = [
  { key: 'senin', id: 'Senin', en: 'Monday' },
  { key: 'selasa', id: 'Selasa', en: 'Tuesday' },
  { key: 'rabu', id: 'Rabu', en: 'Wednesday' },
  { key: 'kamis', id: 'Kamis', en: 'Thursday' },
  { key: 'jumat', id: 'Jumat', en: 'Friday' },
  { key: 'sabtu', id: 'Sabtu', en: 'Saturday' },
  { key: 'minggu', id: 'Minggu', en: 'Sunday' },
];

function createDefaultRows(dayPrefix: string, isRest = false): ScheduleRow[] {
  return [
    {
      id: `${dayPrefix}-1`,
      time: '04:30 - 06:00',
      mainActivity: 'Bangun, Ibadah Pagi & Persiapan Diri',
      workStudyShift: isRest ? 'Istirahat' : 'Pagi',
      prayerTime: 'Subuh / Doa Pagi',
      breakTime: '15 menit',
      notesPeace: 'Awali hari dengan syukur & tenang',
      productivityTarget: 'Persiapan fisik & mental prima',
      completed: false,
    },
    {
      id: `${dayPrefix}-2`,
      time: '08:00 - 12:00',
      mainActivity: isRest ? 'Keluarga & Kebersihan Kamar' : 'Kerja Fokus / Kuliah Sesi Pagi',
      workStudyShift: isRest ? 'Rumah' : 'Kuliah / Kerja',
      prayerTime: 'Dhuha / Refleksi',
      breakTime: '10 menit/jam',
      notesPeace: 'Jaga fokus tanpa distraksi',
      productivityTarget: 'Selesaikan 1 target prioritas utama',
      completed: false,
    },
    {
      id: `${dayPrefix}-3`,
      time: '12:00 - 13:30',
      mainActivity: 'Ibadah Siang, Makan & Istirahat',
      workStudyShift: 'Jeda Siang',
      prayerTime: 'Dzuhur / Ibadah',
      breakTime: '60 menit',
      notesPeace: 'Makan teratur & tenangkan pikiran',
      productivityTarget: 'Pulihkan energi siang',
      completed: false,
    },
    {
      id: `${dayPrefix}-4`,
      time: '19:30 - 21:30',
      mainActivity: 'Evaluasi Keuangan, Tugas Kuliah & Kreator',
      workStudyShift: 'Malam',
      prayerTime: 'Isya / Doa Malam',
      breakTime: '15 menit',
      notesPeace: 'Catat syukur sebelum tidur 22:00',
      productivityTarget: 'Update catatan & persiapan esok hari',
      completed: false,
    },
  ];
}

function createDayData(dayPrefix: string, dayStatus: DayScheduleData['dayStatus']): DayScheduleData {
  return {
    dayStatus,
    rows: createDefaultRows(dayPrefix, dayStatus === 'rest'),
  };
}

export function createDefaultLifeData(): LifeManagementData {
  const today = getTodayIsoDate();
  const currentMonth = getCurrentYearMonth();

  return {
    finance: {
      customOtherCategoryName: 'Hiburan & Pengembangan Diri',
      incomeSources: ['Gaji Kerja', 'Part-Time / Ojol', 'Kreator & Online Store', 'Orang Tua / Beasiswa'],
      storages: [
        { id: 'cash-1', name: 'Dompet Tunai / Cash', type: 'cash', initialBalance: 0 },
        { id: 'bank-1', name: 'Rekening Bank Utama', type: 'bank', initialBalance: 0 },
        { id: 'ewallet-1', name: 'E-Wallet Operasional', type: 'ewallet', initialBalance: 0 },
      ],
      transactions: [],
    },
    schedule: {
      selectedReligion: 'islam',
      daySchedules: {
        senin: createDayData('sen', 'work'),
        selasa: createDayData('sel', 'campus'),
        rabu: createDayData('rab', 'work'),
        kamis: createDayData('kam', 'campus'),
        jumat: createDayData('jum', 'work'),
        sabtu: createDayData('sab', 'campus'),
        minggu: createDayData('min', 'rest'),
      },
      sleepLogs: [
        {
          id: 'sleep-1',
          date: today,
          bedTime: '22:15',
          wakeTime: '04:45',
          durationHours: 6.5,
          qualityNote: 'Tidur cukup & bangun segar',
        },
      ],
      mealLogs: [
        {
          id: 'meal-1',
          date: today,
          mealType: 'Sarapan / Breakfast',
          menu: 'Nasi, telur & sayur hangat',
          cost: 0,
          regularityNote: 'Tepat waktu sebelum beraktivitas',
        },
      ],
      dailyJournals: [
        {
          id: 'jrn-1',
          date: today,
          mood: 'Tenang & Produktif / Calm & Productive',
          evaluation: 'Fokus menyelesaikan prioritas utama tepat waktu.',
          gratitude: 'Bersyukur masih diberi kesehatan, kesempatan belajar, dan bekerja.',
        },
      ],
    },
    academic: {
      educationHistory: {
        elementaryType: 'SD',
        elementarySchool: '',
        juniorHighType: 'SMP',
        juniorHighSchool: '',
        seniorHighType: 'SMA',
        seniorHighSchool: '',
        universityName: '',
        studyProgram: '',
      },
      semesterGpaTarget: 3.75,
      cumulativeGpaTarget: 3.7,
      currentCumulativeGpa: 3.62,
      assignmentCompletionTargetPct: 95,
      roadmap: [
        {
          semester: 1,
          title: 'Semester 1 — Fondasi Dasar',
          targetGpa: 3.6,
          achievedGpa: 3.62,
          targetMilestones: 'Adaptasi ritme kuliah sambil mengatur manajemen waktu',
          status: 'completed',
        },
        {
          semester: 2,
          title: 'Semester 2 — Penguatan Inti',
          targetGpa: 3.75,
          achievedGpa: null,
          targetMilestones: 'Kuasai mata kuliah inti & pertahankan tugas tepat waktu',
          status: 'active',
        },
      ],
      courses: [
        {
          id: 'crs-1',
          courseName: 'Manajemen & Pengantar Teknologi',
          lecturer: 'Dosen Pengampu',
          day: 'Selasa',
          timeSlot: '08:00 - 10:30',
          credits: 3,
          room: 'Ruang R-201',
          utsSchedule: 'Minggu ke-8 · 08:00',
          uasSchedule: 'Minggu ke-16 · 08:00',
        },
      ],
      examSchedules: [
        {
          id: 'exam-uts-1',
          examType: 'UTS',
          courseName: 'Manajemen & Pengantar Teknologi',
          examDate: today,
          timeSlot: '08:00 - 09:40',
          roomOrFormat: 'Ruang R-201 / Ujian Tertulis',
          notes: 'Siapkan rangkuman materi Bab 1–7',
        },
        {
          id: 'exam-uas-1',
          examType: 'UAS',
          courseName: 'Manajemen & Pengantar Teknologi',
          examDate: today,
          timeSlot: '09:00 - 11:00',
          roomOrFormat: 'Ruang R-201 / Proyek Akhir',
          notes: 'Presentasi & laporan akhir semester',
        },
      ],
      assignments: [
        {
          id: 'asg-1',
          title: 'Ringkasan Studi Kasus Manajemen Mingguan',
          courseName: 'Manajemen & Pengantar Teknologi',
          deadline: today,
          completed: false,
          createdMonth: currentMonth,
        },
      ],
    },
    career: {
      formalEmployment: [
        {
          id: 'work-1',
          jobRole: 'Staf Operasional / Karyawan',
          company: 'Perusahaan Tempat Bekerja',
          workingHours: '08:00 - 16:00',
          operationalTargets: 'Menjaga kualitas kerja & ketepatan laporan harian',
        },
      ],
      partTimeGig: [
        {
          id: 'gig-1',
          platform: 'Ojol / Freelance Harian',
          dailyOrderTarget: 0,
          actualOrders: 0,
          dailyIncomeTarget: 0,
          actualIncome: 0,
          activeHours: '16:30 - 19:00',
          routeNotes: 'Area strategis sekitar kampus & pusat kota',
        },
      ],
      wfhCreator: [
        {
          id: 'wfh-1',
          channelName: 'Konten Edukasi & Toko Online',
          category: 'TikTok / TikTok Creator',
          dailyUploadTarget: 0,
          actualUploads: 0,
          viewsTarget: 0,
          actualViews: 0,
          engagementMetric: '0% interaksi',
          estimatedRevenue: 0,
        },
      ],
    },
    masterPlan: [
      {
        key: 'spiritual',
        isCore: true,
        titleId: 'Fondasi Spiritual & Ketenangan Batin',
        titleEn: 'Spiritual Foundation & Inner Peace',
        vision: 'Menjaga hubungan baik dengan Tuhan agar setiap langkah hidup terarah, tenang, dan penuh keberkahan.',
        milestones: 'Ibadah wajib tepat waktu, refleksi syukur setiap malam, menjaga akhlak mulia.',
        commitmentRule: 'Tidak meninggalkan ibadah utama di tengah kesibukan apa pun.',
        targetDate: today,
        reminderTime: '05:00',
        calendarNote: 'Evaluasi Harian Ibadah & Ketenangan Batin',
        calendarEventId: null,
        updatedAt: today,
      },
      {
        key: 'financial',
        isCore: true,
        titleId: 'Kemandirian & Disiplin Keuangan',
        titleEn: 'Financial Independence & Discipline',
        vision: 'Memiliki dana darurat aman, arus kas sehat, dan bebas dari pemborosan.',
        milestones: 'Catat 100% pemasukan/pengeluaran, sisihkan minimal 20% tabungan bulanan.',
        commitmentRule: 'Catat setiap transaksi sebelum tidur malam.',
        targetDate: today,
        reminderTime: '20:30',
        calendarNote: 'Audit Catatan Keuangan & Tabungan',
        calendarEventId: null,
        updatedAt: today,
      },
      {
        key: 'academic',
        isCore: true,
        titleId: 'Keunggulan Kuliah & Ilmu Pengetahuan',
        titleEn: 'Academic Excellence & Mastery',
        vision: 'Lulus tepat waktu dengan IPK unggul serta ilmu yang benar-benar bermanfaat.',
        milestones: 'Kerjakan tugas H-2 deadline, siap matang menghadapi UTS & UAS.',
        commitmentRule: 'Belajar fokus minimal 60 menit per hari di luar jam kelas.',
        targetDate: today,
        reminderTime: '19:00',
        calendarNote: 'Review Tugas Kuliah & Persiapan UTS/UAS',
        calendarEventId: null,
        updatedAt: today,
      },
      {
        key: 'career',
        isCore: true,
        titleId: 'Pertumbuhan Karier & Karya Produktif',
        titleEn: 'Career Growth & Productive Craft',
        vision: 'Membangun keahlian profesional serta penghasilan mandiri yang terus bertumbuh.',
        milestones: 'Tingkatkan keahlian kerja utama, kelola part-time & konten kreatif konsisten.',
        commitmentRule: 'Berikan hasil kerja terbaik yang jujur dan terukur.',
        targetDate: today,
        reminderTime: '08:00',
        calendarNote: 'Check-in Target Produktivitas Kerja & Kreator',
        calendarEventId: null,
        updatedAt: today,
      },
      {
        key: 'health',
        isCore: true,
        titleId: 'Kesehatan Fisik, Tidur & Nutrisi',
        titleEn: 'Physical Health, Sleep & Nutrition',
        vision: 'Menjaga tubuh tetap bugar, tidur cukup, dan pola makan teratur sebagai modal utama beribadah dan berkarya.',
        milestones: 'Tidur 6.5–8 jam/hari, makan bergizi teratur, olahraga ringan 3x seminggu.',
        commitmentRule: 'Berhenti menatap layar maksimal pukul 22:00.',
        targetDate: today,
        reminderTime: '21:45',
        calendarNote: 'Pengingat Persiapan Tidur & Kesehatan',
        calendarEventId: null,
        updatedAt: today,
      },
      {
        key: 'legacy',
        isCore: true,
        titleId: 'Kontribusi Sosial & Lingkungan Baik',
        titleEn: 'Social Contribution & Positive Community',
        vision: 'Menjadi pribadi pemberani, amanah, dan membawa manfaat nyata bagi keluarga serta masyarakat.',
        milestones: 'Berbagi ilmu, menjalin relasi positif di komunitas, membantu sesama sesuai kemampuan.',
        commitmentRule: 'Selalu bersikap hormat, jujur, dan membawa solusi di lingkungan sekitar.',
        targetDate: today,
        reminderTime: '17:00',
        calendarNote: 'Refleksi Kebiasaan Baik & Kontribusi Sosial',
        calendarEventId: null,
        updatedAt: today,
      },
    ],
    archive: {
      archivedTransactions: [],
      archivedAssignments: [],
      lastAutoArchiveMonth: currentMonth,
    },
    syncMeta: {
      googleSheetId: null,
      googleSheetUrl: null,
      lastSyncedAt: null,
    },
  };
}
