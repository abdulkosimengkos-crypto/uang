import type { WorldReligion } from '../types.ts';

export interface DailyQuoteEntry {
  quoteId: string;
  quoteEn: string;
  source: string;
  themeId: string;
  themeEn: string;
}

export interface ReligionOption {
  id: WorldReligion;
  nameId: string;
  nameEn: string;
  worshipColumnId: string;
  worshipColumnEn: string;
  dailyQuotes: DailyQuoteEntry[];
}

export const WORLD_RELIGIONS: ReligionOption[] = [
  {
    id: 'islam',
    nameId: 'Islam',
    nameEn: 'Islam',
    worshipColumnId: 'Jadwal Salat & Ibadah',
    worshipColumnEn: 'Prayer & Worship',
    dailyQuotes: [
      {
        quoteId: 'Sesungguhnya bersama kesulitan ada kemudahan. Tetaplah melangkah dengan sabar dan doa.',
        quoteEn: 'Verily, with hardship comes ease. Keep moving forward with patience and prayer.',
        source: 'QS. Al-Insyirah: 6',
        themeId: 'Keteguhan Hati',
        themeEn: 'Resilience',
      },
      {
        quoteId: 'Barang siapa bersyukur, niscaya Allah akan menambah nikmat-Nya kepadamu.',
        quoteEn: 'If you are grateful, I will surely increase you in favor.',
        source: 'QS. Ibrahim: 7',
        themeId: 'Rasa Syukur',
        themeEn: 'Gratitude',
      },
      {
        quoteId: 'Sebaik-baik manusia adalah yang paling bermanfaat bagi manusia lainnya.',
        quoteEn: 'The best of people are those who bring the greatest benefit to others.',
        source: 'HR. Ahmad & Ath-Thabrani',
        themeId: 'Kebermanfaatan',
        themeEn: 'Contribution',
      },
    ],
  },
  {
    id: 'kristen',
    nameId: 'Kristen Protestan',
    nameEn: 'Protestant Christianity',
    worshipColumnId: 'Saat Teduh & Doa',
    worshipColumnEn: 'Devotion & Prayer',
    dailyQuotes: [
      {
        quoteId: 'Segala perkara dapat kutanggung di dalam Dia yang memberi kekuatan kepadaku.',
        quoteEn: 'I can do all things through Him who strengthens me.',
        source: 'Filipi 4:13',
        themeId: 'Kekuatan & Iman',
        themeEn: 'Strength & Faith',
      },
      {
        quoteId: 'Apa pun yang kamu perbuat, perbuatlah dengan segenap hatimu seperti untuk Tuhan.',
        quoteEn: 'Whatever you do, work at it with all your heart, as working for the Lord.',
        source: 'Kolose 3:23',
        themeId: 'Etos Kerja Mulia',
        themeEn: 'Excellence',
      },
    ],
  },
  {
    id: 'katolik',
    nameId: 'Katolik',
    nameEn: 'Catholic',
    worshipColumnId: 'Doa Harian & Refleksi',
    worshipColumnEn: 'Daily Prayer & Reflection',
    dailyQuotes: [
      {
        quoteId: 'Kasihilah sesamamu manusia seperti dirimu sendiri dan tetaplah berpengharapan dalam sukacita.',
        quoteEn: 'Love your neighbor as yourself and remain joyful in hope.',
        source: 'Injil & Tradisi Katolik',
        themeId: 'Kasih & Harapan',
        themeEn: 'Love & Hope',
      },
      {
        quoteId: 'Kesetiaan dalam perkara kecil adalah jalan menuju tanggung jawab yang besar.',
        quoteEn: 'Faithfulness in small matters leads to trust in great responsibilities.',
        source: 'Lukas 16:10',
        themeId: 'Kedisiplinan Harian',
        themeEn: 'Daily Discipline',
      },
    ],
  },
  {
    id: 'hindu',
    nameId: 'Hindu',
    nameEn: 'Hinduism',
    worshipColumnId: 'Puja & Tri Sandhya',
    worshipColumnEn: 'Puja & Meditation',
    dailyQuotes: [
      {
        quoteId: 'Laksanakan kewajibanmu dengan tulus tanpa terikat cemas akan hasil, karena ketenangan ada dalam dharma.',
        quoteEn: 'Perform your duty wholeheartedly without anxiety over outcomes; peace lives in dharma.',
        source: 'Bhagavad Gita 2.47',
        themeId: 'Karma Yoga',
        themeEn: 'Selfless Action',
      },
      {
        quoteId: 'Pikiran yang tenang dan disiplin menjadi sahabat terbaik bagi pertumbuhan diri.',
        quoteEn: 'A calm and disciplined mind is the greatest friend to self-growth.',
        source: 'Bhagavad Gita 6.6',
        themeId: 'Pengendalian Diri',
        themeEn: 'Self-Mastery',
      },
    ],
  },
  {
    id: 'buddha',
    nameId: 'Buddha',
    nameEn: 'Buddhism',
    worshipColumnId: 'Meditasi & Sila',
    worshipColumnEn: 'Mindfulness & Practice',
    dailyQuotes: [
      {
        quoteId: 'Kemenangan terbaik adalah menaklukkan diri sendiri melalui kesadaran penuh dan welas asih.',
        quoteEn: 'The greatest victory is conquering oneself through mindfulness and compassion.',
        source: 'Dhammapada 103',
        themeId: 'Kesadaran Penuh',
        themeEn: 'Mindfulness',
      },
      {
        quoteId: 'Setetes demi setetes tempayan akan terisi; demikian pula kebaikan kecil yang dilakukan rutin.',
        quoteEn: 'Drop by drop the water pot fills; likewise small good habits accumulate into wisdom.',
        source: 'Dhammapada 122',
        themeId: 'Konsistensi Baik',
        themeEn: 'Steady Habits',
      },
    ],
  },
  {
    id: 'konghucu',
    nameId: 'Konghucu',
    nameEn: 'Confucianism',
    worshipColumnId: 'Renungan Kebajikan & Doa',
    worshipColumnEn: 'Virtue Reflection',
    dailyQuotes: [
      {
        quoteId: 'Orang bijak menuntut keteguhan dari dirinya sendiri dan menjaga keharmonisan dengan sesama.',
        quoteEn: 'The noble person seeks discipline within and harmony with all people.',
        source: 'Lun Yu / Sabda Suci',
        themeId: 'Integritas & Kebajikan',
        themeEn: 'Integrity',
      },
      {
        quoteId: 'Belajarlah tanpa jemu dan praktikkan kebaikan dengan tulus setiap hari.',
        quoteEn: 'Learn tirelessly and practice goodness sincerely each day.',
        source: 'Lun Yu VII:2',
        themeId: 'Ketekunan Belajar',
        themeEn: 'Lifelong Learning',
      },
    ],
  },
  {
    id: 'yahudi',
    nameId: 'Yahudi',
    nameEn: 'Judaism',
    worshipColumnId: 'Tefilah & Refleksi',
    worshipColumnEn: 'Tefillah & Study',
    dailyQuotes: [
      {
        quoteId: 'Jika bukan aku yang menata diriku, siapa lagi? Dan jika bukan sekarang, kapan lagi?',
        quoteEn: 'If I am not for myself, who will be? And if not now, when?',
        source: 'Pirkei Avot 1:14',
        themeId: 'Tanggung Jawab',
        themeEn: 'Responsibility',
      },
      {
        quoteId: 'Siapakah orang yang kaya? Ia yang merasa cukup dan bersyukur atas bagiannya.',
        quoteEn: 'Who is rich? One who rejoices in their portion.',
        source: 'Pirkei Avot 4:1',
        themeId: 'Rasa Cukup',
        themeEn: 'Contentment',
      },
    ],
  },
  {
    id: 'sikh',
    nameId: 'Sikh',
    nameEn: 'Sikhism',
    worshipColumnId: 'Simran & Seva',
    worshipColumnEn: 'Simran & Service',
    dailyQuotes: [
      {
        quoteId: 'Bekerjalah dengan jujur, ingat Sang Pencipta setiap waktu, dan bagilah rezeki dengan sesama.',
        quoteEn: 'Earn honestly, meditate on the Divine, and share generously with others.',
        source: 'Prinsip Naam Japo, Kirat Karo, Vand Chhako',
        themeId: 'Kejujuran & Pelayanan',
        themeEn: 'Honest Living & Service',
      },
      {
        quoteId: 'Di mana pun ada kebaikan hati dan keberanian, di situlah kedamaian bersemayam.',
        quoteEn: 'Wherever kindness and courage dwell, peace abides there.',
        source: 'Guru Granth Sahib Wisdom',
        themeId: 'Keberanian & Damai',
        themeEn: 'Courage & Peace',
      },
    ],
  },
];

export function getReligionOption(religion?: WorldReligion): ReligionOption {
  const found = WORLD_RELIGIONS.find((r) => r.id === religion);
  return found || WORLD_RELIGIONS[0];
}

export function getDailyQuote(
  dateIso: string,
  religion: WorldReligion,
  offset = 0
): DailyQuoteEntry {
  const opt = getReligionOption(religion);
  const numericSeed = dateIso
    .split('-')
    .reduce((acc, part) => acc + (Number(part) || 0), 0);
  const idx = Math.abs(numericSeed + offset) % opt.dailyQuotes.length;
  return opt.dailyQuotes[idx];
}
