import { FormEvent, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckSquare,
  Download,
  Edit3,
  GraduationCap,
  Lock,
  Plus,
  Save,
  Square,
  Trash2,
} from 'lucide-react';
import { getCurrentYearMonth, getTodayIsoDate } from '../constants/defaults';
import { exportRowsToCsv } from '../services/exportData';
import {
  AcademicState,
  AssignmentSlot,
  CourseSlot,
  EducationHistory,
  ExamScheduleSlot,
  SemesterRoadmap,
} from '../types';
import { SimpleBarChart, TrendAreaChart } from './Charts';

interface AcademicModuleProps {
  academic: AcademicState;
  onSaveAcademic: (next: AcademicState) => Promise<void>;
  saving: boolean;
}

const DEFAULT_EDUCATION: EducationHistory = {
  elementaryType: 'SD',
  elementarySchool: '',
  juniorHighType: 'SMP',
  juniorHighSchool: '',
  seniorHighType: 'SMA',
  seniorHighSchool: '',
  universityName: '',
  studyProgram: '',
};

export function AcademicModule({
  academic,
  onSaveAcademic,
  saving,
}: AcademicModuleProps) {
  const [local, setLocal] = useState<AcademicState>(academic);
  const [notice, setNotice] = useState<string | null>(null);
  const [examFilter, setExamFilter] = useState<'ALL' | 'UTS' | 'UAS'>('ALL');
  const [editingEducation, setEditingEducation] = useState(false);

  // Quick add assignment form
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCourse, setNewTaskCourse] = useState(
    academic.courses[0]?.courseName || ''
  );
  const [newTaskDeadline, setNewTaskDeadline] = useState(getTodayIsoDate());

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const edu: EducationHistory = local.educationHistory || DEFAULT_EDUCATION;

  const handleEducationChange = <K extends keyof EducationHistory>(
    field: K,
    value: EducationHistory[K]
  ) => {
    setLocal({
      ...local,
      educationHistory: {
        ...edu,
        [field]: value,
      },
    });
  };

  const handleSaveEducation = async () => {
    const nextLocal: AcademicState = {
      ...local,
      educationHistory: edu,
    };
    setLocal(nextLocal);
    await onSaveAcademic(nextLocal);
    setEditingEducation(false);
    showNotice('Riwayat sekolah & universitas berhasil disimpan / Education profile saved');
  };

  const handleRoadmapChange = (
    semester: number,
    field: keyof SemesterRoadmap,
    value: string | number | null
  ) => {
    setLocal({
      ...local,
      roadmap: local.roadmap.map((r) =>
        r.semester === semester ? { ...r, [field]: value } : r
      ),
    });
  };

  const handleAddSemester = () => {
    if (local.roadmap.length >= 12) {
      showNotice('Maksimal 12 semester telah tercapai / Maximum 12 semesters reached');
      return;
    }
    const existingNums = new Set(local.roadmap.map((r) => r.semester));
    let nextNum = local.roadmap.length + 1;
    while (existingNums.has(nextNum) && nextNum <= 12) {
      nextNum++;
    }
    if (nextNum > 12) return;

    const newSem: SemesterRoadmap = {
      semester: nextNum,
      title: `Semester ${nextNum} / Pengembangan Lanjutan`,
      targetGpa: local.semesterGpaTarget || 3.75,
      achievedGpa: null,
      targetMilestones:
        nextNum > 8
          ? 'Penyelesaian tugas akhir, riset lanjutan, atau akselerasi karier.'
          : 'Pencapaian target mata kuliah dan proyek semester.',
      status: 'planned',
    };
    const nextRoadmap = [...local.roadmap, newSem].sort(
      (a, b) => a.semester - b.semester
    );
    setLocal({
      ...local,
      roadmap: nextRoadmap,
    });
  };

  const handleDeleteSemester = (semester: number) => {
    if (local.roadmap.length <= 1) return;
    setLocal({
      ...local,
      roadmap: local.roadmap.filter((r) => r.semester !== semester),
    });
  };

  const handleCourseChange = (
    id: string,
    field: keyof CourseSlot,
    value: string | number
  ) => {
    setLocal({
      ...local,
      courses: local.courses.map((c) =>
        c.id === id ? { ...c, [field]: value } : c
      ),
    });
  };

  const handleAddCourse = () => {
    const newCourse: CourseSlot = {
      id: `crs-${Date.now()}`,
      courseName: 'Mata Kuliah Baru / New Course',
      lecturer: 'Nama Dosen / Lecturer',
      day: 'Senin / Monday',
      timeSlot: '08:00 - 10:00',
      credits: 2,
      room: 'R. 101',
      utsSchedule: '',
      uasSchedule: '',
    };
    setLocal({
      ...local,
      courses: [...local.courses, newCourse],
    });
  };

  const handleDeleteCourse = (id: string) => {
    setLocal({
      ...local,
      courses: local.courses.filter((c) => c.id !== id),
    });
  };

  const examList = local.examSchedules || [];
  const filteredExams = examList.filter(
    (ex) => examFilter === 'ALL' || ex.examType === examFilter
  );

  const handleAddExam = (examType: 'UTS' | 'UAS') => {
    const newExam: ExamScheduleSlot = {
      id: `exm-${Date.now()}`,
      examType,
      courseName: local.courses[0]?.courseName || 'Mata Kuliah / Course',
      examDate: getTodayIsoDate(),
      timeSlot: '08:00 - 10:00',
      roomOrFormat: 'R. Ujian / Luring',
      notes: examType === 'UTS' ? 'Materi Pertemuan 1–7' : 'Materi Pertemuan 8–14',
    };
    setLocal({
      ...local,
      examSchedules: [...examList, newExam],
    });
  };

  const handleExamChange = (
    id: string,
    field: keyof ExamScheduleSlot,
    value: string
  ) => {
    setLocal({
      ...local,
      examSchedules: examList.map((ex) =>
        ex.id === id ? { ...ex, [field]: value } : ex
      ),
    });
  };

  const handleDeleteExam = (id: string) => {
    setLocal({
      ...local,
      examSchedules: examList.filter((ex) => ex.id !== id),
    });
  };

  const handleAddAssignment = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    if (local.assignments.length >= 20) {
      showNotice(
        'Batas 20 daftar tugas aktif tercapai — arsipkan tugas selesai terlebih dahulu / 20 active assignment slots reached'
      );
      return;
    }

    const newAsg: AssignmentSlot = {
      id: `asg-${Date.now()}`,
      title: newTaskTitle.trim(),
      courseName: newTaskCourse || local.courses[0]?.courseName || 'Umum / General',
      deadline: newTaskDeadline || getTodayIsoDate(),
      completed: false,
      createdMonth: getCurrentYearMonth(),
    };
    const next = {
      ...local,
      assignments: [newAsg, ...local.assignments],
    };
    setLocal(next);
    await onSaveAcademic(next);
    setNewTaskTitle('');
    showNotice('Tugas berhasil ditambahkan / Assignment added');
  };

  const handleToggleAssignment = async (id: string) => {
    const next = {
      ...local,
      assignments: local.assignments.map((a) =>
        a.id === id ? { ...a, completed: !a.completed } : a
      ),
    };
    setLocal(next);
    await onSaveAcademic(next);
  };

  const handleDeleteAssignment = async (id: string) => {
    const next = {
      ...local,
      assignments: local.assignments.filter((a) => a.id !== id),
    };
    setLocal(next);
    await onSaveAcademic(next);
  };

  const handleSaveAllAcademic = async () => {
    await onSaveAcademic(local);
    showNotice('Data akademik & mata kuliah disimpan / Academic data saved');
  };

  const completedCount = local.assignments.filter((a) => a.completed).length;
  const completionPct =
    local.assignments.length > 0
      ? Math.round((completedCount / local.assignments.length) * 100)
      : 0;

  const handleExportAcademicCsv = () => {
    exportRowsToCsv(
      'Akademik_MataKuliah_UTS_UAS_Tugas.csv',
      ['Tipe / Type', 'Judul / Title', 'Detail / Course or Milestones', 'Waktu / Deadline or Credits', 'Status / Room'],
      [
        [
          'Riwayat Pendidikan',
          `${edu.elementaryType}: ${edu.elementarySchool || '-'} | ${edu.juniorHighType}: ${edu.juniorHighSchool || '-'}`,
          `${edu.seniorHighType}: ${edu.seniorHighSchool || '-'}`,
          `Universitas: ${edu.universityName || '-'}`,
          `Prodi: ${edu.studyProgram || '-'}`,
        ],
        ...local.courses.map((c) => [
          'Mata Kuliah / Course',
          c.courseName,
          `${c.lecturer} · ${c.day} ${c.timeSlot} (${c.room})`,
          `${c.credits} SKS | UTS: ${c.utsSchedule || '-'} | UAS: ${c.uasSchedule || '-'}`,
          'Aktif',
        ]),
        ...examList.map((ex) => [
          `Jadwal ${ex.examType}`,
          ex.courseName,
          ex.notes || '-',
          `${ex.examDate} · ${ex.timeSlot}`,
          ex.roomOrFormat,
        ]),
        ...local.assignments.map((a) => [
          'Tugas / Assignment',
          a.title,
          a.courseName,
          a.deadline,
          a.completed ? 'Selesai / Done' : 'Belum / Active',
        ]),
      ]
    );
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-semibold text-blue-900">
          {notice}
        </div>
      )}

      {/* Top Education Background Card: SD/MI, SMP/MTs, SMA/SMK, Universitas & Prodi */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Riwayat Sekolah & Universitas / Education Profile
              </h2>
              <p className="text-xs text-slate-500">
                Isi nama sekolah SD/MI, SMP/MTs, SMA/SMK serta nama Universitas & Program Studi (Prodi) Anda
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {editingEducation ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setLocal({
                      ...local,
                      educationHistory: academic.educationHistory || DEFAULT_EDUCATION,
                    });
                    setEditingEducation(false);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal / Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEducation}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan / Save'}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setEditingEducation(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100 whitespace-nowrap"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Riwayat Pendidikan / Edit</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* SD / MI */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-violet-700">
                Sekolah Dasar (SD / MI)
              </span>
              {!editingEducation && <Lock className="h-3 w-3 text-slate-400" />}
            </div>
            {editingEducation ? (
              <div className="space-y-2">
                <select
                  value={edu.elementaryType}
                  onChange={(e) =>
                    handleEducationChange(
                      'elementaryType',
                      e.target.value as 'SD' | 'MI'
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                >
                  <option value="SD">SD (Sekolah Dasar)</option>
                  <option value="MI">MI (Madrasah Ibtidaiyah)</option>
                </select>
                <input
                  type="text"
                  value={edu.elementarySchool}
                  onChange={(e) =>
                    handleEducationChange('elementarySchool', e.target.value)
                  }
                  placeholder={`Nama ${edu.elementaryType}...`}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            ) : (
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {edu.elementarySchool
                    ? `${edu.elementaryType} — ${edu.elementarySchool}`
                    : `${edu.elementaryType} — Belum diisi`}
                </p>
              </div>
            )}
          </div>

          {/* SMP / MTs */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-blue-600">
                Sekolah Menengah Pertama (SMP / MTs)
              </span>
              {!editingEducation && <Lock className="h-3 w-3 text-slate-400" />}
            </div>
            {editingEducation ? (
              <div className="space-y-2">
                <select
                  value={edu.juniorHighType}
                  onChange={(e) =>
                    handleEducationChange(
                      'juniorHighType',
                      e.target.value as 'SMP' | 'MTs'
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                >
                  <option value="SMP">SMP (Sekolah Menengah Pertama)</option>
                  <option value="MTs">MTs (Madrasah Tsanawiyah)</option>
                </select>
                <input
                  type="text"
                  value={edu.juniorHighSchool}
                  onChange={(e) =>
                    handleEducationChange('juniorHighSchool', e.target.value)
                  }
                  placeholder={`Nama ${edu.juniorHighType}...`}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            ) : (
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {edu.juniorHighSchool
                    ? `${edu.juniorHighType} — ${edu.juniorHighSchool}`
                    : `${edu.juniorHighType} — Belum diisi`}
                </p>
              </div>
            )}
          </div>

          {/* SMA / SMK / MA */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-orange-600">
                Sekolah Menengah Atas (SMA / SMK / MA)
              </span>
              {!editingEducation && <Lock className="h-3 w-3 text-slate-400" />}
            </div>
            {editingEducation ? (
              <div className="space-y-2">
                <select
                  value={edu.seniorHighType}
                  onChange={(e) =>
                    handleEducationChange(
                      'seniorHighType',
                      e.target.value as 'SMA' | 'SMK' | 'MA'
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                >
                  <option value="SMA">SMA (Sekolah Menengah Atas)</option>
                  <option value="SMK">SMK (Sekolah Menengah Kejuruan)</option>
                  <option value="MA">MA (Madrasah Aliyah)</option>
                </select>
                <input
                  type="text"
                  value={edu.seniorHighSchool}
                  onChange={(e) =>
                    handleEducationChange('seniorHighSchool', e.target.value)
                  }
                  placeholder={`Nama ${edu.seniorHighType}...`}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            ) : (
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {edu.seniorHighSchool
                    ? `${edu.seniorHighType} — ${edu.seniorHighSchool}`
                    : `${edu.seniorHighType} — Belum diisi`}
                </p>
              </div>
            )}
          </div>

          {/* Universitas & Program Studi (Prodi) */}
          <div className="rounded-lg border border-violet-200 bg-violet-50/50 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-violet-700">
                Universitas & Program Studi (Prodi)
              </span>
              {!editingEducation && <Lock className="h-3 w-3 text-slate-400" />}
            </div>
            {editingEducation ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={edu.universityName}
                  onChange={(e) =>
                    handleEducationChange('universityName', e.target.value)
                  }
                  placeholder="Nama Universitas / Kampus..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900"
                />
                <input
                  type="text"
                  value={edu.studyProgram}
                  onChange={(e) =>
                    handleEducationChange('studyProgram', e.target.value)
                  }
                  placeholder="Program Studi / Prodi (cth: Informatika)..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            ) : (
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-slate-900">
                  {edu.universityName || 'Universitas belum diisi'}
                </p>
                <p className="text-[11px] text-slate-600">
                  Prodi: {edu.studyProgram || 'Belum diisi'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Academic Targets Header & GPA Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Target Akademik & IPK / Academic & GPA Targets
              </h2>
              <p className="text-xs text-slate-500">
                Tetapkan target IPK semester, IPK kumulatif, dan rasio penyelesaian tugas
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportAcademicCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh CSV / Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAllAcademic}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Data / Save Data'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <label className="block text-xs font-semibold text-slate-600">
              Target IPK Semester / Semester GPA Target
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="4"
              value={local.semesterGpaTarget}
              onChange={(e) =>
                setLocal({ ...local, semesterGpaTarget: Number(e.target.value) })
              }
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-lg font-bold tabular-nums text-blue-600"
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <label className="block text-xs font-semibold text-slate-600">
              Target IPK Kumulatif / Cumulative GPA Target
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="4"
              value={local.cumulativeGpaTarget}
              onChange={(e) =>
                setLocal({ ...local, cumulativeGpaTarget: Number(e.target.value) })
              }
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-lg font-bold tabular-nums text-violet-700"
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <label className="block text-xs font-semibold text-slate-600">
              IPK Kumulatif Saat Ini / Current GPA
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="4"
              value={local.currentCumulativeGpa}
              onChange={(e) =>
                setLocal({ ...local, currentCumulativeGpa: Number(e.target.value) })
              }
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-lg font-bold tabular-nums text-slate-900"
            />
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <label className="block text-xs font-semibold text-slate-600">
              Target Selesai Tugas / Task Target (%)
            </label>
            <div className="mt-2 flex items-center justify-between gap-2">
              <input
                type="number"
                min="0"
                max="100"
                value={local.assignmentCompletionTargetPct}
                onChange={(e) =>
                  setLocal({
                    ...local,
                    assignmentCompletionTargetPct: Number(e.target.value),
                  })
                }
                className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-lg font-bold tabular-nums text-orange-600"
              />
              <span className="font-mono text-xs text-slate-600 tabular-nums">
                Aktual: {completionPct}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Per-Semester GPA Analytics Charts (up to Semester 12) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SimpleBarChart
          title="Grafik Capaian & Target IPK Tiap Semester / GPA Per Semester"
          subtitle="Membandingkan IPK aktual (ungu/biru) atau target rencana (oranye) per semester"
          data={local.roadmap.map((sem) => {
            const val = sem.achievedGpa !== null ? sem.achievedGpa : sem.targetGpa;
            const color =
              sem.achievedGpa !== null
                ? sem.achievedGpa >= sem.targetGpa
                  ? '#7c3aed'
                  : '#2563eb'
                : '#f97316';
            return {
              label: `S${sem.semester}`,
              value: val,
              color,
              formattedValue:
                sem.achievedGpa !== null
                  ? `${sem.achievedGpa.toFixed(2)}`
                  : `T:${sem.targetGpa.toFixed(2)}`,
            };
          })}
        />

        <TrendAreaChart
          title="Tren Perkembangan IPK Akademik / GPA Trajectory"
          subtitle="Kurva perkembangan nilai dari Semester 1 hingga semester terakhir Anda"
          points={local.roadmap.map((sem) => {
            const val = sem.achievedGpa !== null ? sem.achievedGpa : sem.targetGpa;
            return {
              label: `Sem ${sem.semester}`,
              value: val,
              formattedValue:
                sem.achievedGpa !== null
                  ? `Aktual ${sem.achievedGpa.toFixed(2)}`
                  : `Target ${sem.targetGpa.toFixed(2)}`,
            };
          })}
          color="#2563eb"
        />
      </div>

      {/* Editable Up-to-12-Semester Academic Roadmap */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Peta Jalan Kuliah (Semester 1–{local.roadmap.length} / Maks. 12) / Academic Roadmap (Up to 12 Semesters)
            </h3>
            <p className="text-xs text-slate-500">
              Ubah target, nilai IPK, atau tambah hingga Semester 12 untuk memantau grafik kuliah Anda
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddSemester}
              disabled={local.roadmap.length >= 12}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Semester (Maks. 12)</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAllAcademic}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan / Save</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {local.roadmap.map((sem) => (
            <div
              key={sem.semester}
              className={`rounded-xl border p-4 space-y-2.5 ${
                sem.status === 'active'
                  ? 'border-blue-400 bg-blue-50/40'
                  : sem.status === 'completed'
                    ? 'border-violet-200 bg-violet-50/30'
                    : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-bold text-slate-900">
                    Semester
                  </span>
                  <select
                    value={sem.semester}
                    onChange={(e) =>
                      handleRoadmapChange(
                        sem.semester,
                        'semester',
                        Number(e.target.value)
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-xs font-bold text-slate-900"
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((num) => (
                      <option key={num} value={num}>
                        {num}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-1">
                  <select
                    value={sem.status}
                    onChange={(e) =>
                      handleRoadmapChange(
                        sem.semester,
                        'status',
                        e.target.value as SemesterRoadmap['status']
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    <option value="completed">Selesai / Done</option>
                    <option value="active">Aktif / Active</option>
                    <option value="planned">Rencana / Planned</option>
                  </select>
                  {local.roadmap.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteSemester(sem.semester)}
                      className="rounded p-1 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
                      aria-label={`Hapus Semester ${sem.semester}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              <input
                type="text"
                value={sem.title}
                onChange={(e) =>
                  handleRoadmapChange(sem.semester, 'title', e.target.value)
                }
                className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900"
              />

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-500">Target IPK</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="4"
                    value={sem.targetGpa}
                    onChange={(e) =>
                      handleRoadmapChange(
                        sem.semester,
                        'targetGpa',
                        Number(e.target.value)
                      )
                    }
                    className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono tabular-nums"
                  />
                </div>
                <div>
                  <span className="text-slate-500">Capaian / Actual</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="4"
                    value={sem.achievedGpa ?? ''}
                    placeholder="-"
                    onChange={(e) =>
                      handleRoadmapChange(
                        sem.semester,
                        'achievedGpa',
                        e.target.value === '' ? null : Number(e.target.value)
                      )
                    }
                    className="mt-0.5 w-full rounded border border-slate-200 bg-white px-2 py-1 font-mono tabular-nums"
                  />
                </div>
              </div>

              <textarea
                rows={2}
                value={sem.targetMilestones}
                onChange={(e) =>
                  handleRoadmapChange(
                    sem.semester,
                    'targetMilestones',
                    e.target.value
                  )
                }
                className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Editable Course Table (10+ course slots) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Manajemen Mata Kuliah ({local.courses.length} Slot) / Editable Course Table
            </h3>
            <p className="text-xs text-slate-500">
              Ubah nama mata kuliah, dosen, hari, dan jam kuliah kapan saja saat berganti semester
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddCourse}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Mata Kuliah / Add Course</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAllAcademic}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan / Save</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-2.5 py-2.5 font-semibold">No</th>
                <th className="px-2.5 py-2.5 font-semibold">Mata Kuliah / Course Name</th>
                <th className="px-2.5 py-2.5 font-semibold">Dosen / Lecturer</th>
                <th className="px-2.5 py-2.5 font-semibold">Hari / Day</th>
                <th className="px-2.5 py-2.5 font-semibold">Jam Kuliah / Time Slot</th>
                <th className="px-2.5 py-2.5 font-semibold">SKS</th>
                <th className="px-2.5 py-2.5 font-semibold">Ruang / Room</th>
                <th className="px-2.5 py-2.5 font-semibold">Jadwal UTS / Midterm</th>
                <th className="px-2.5 py-2.5 font-semibold">Jadwal UAS / Final Exam</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {local.courses.map((c, idx) => (
                <tr key={c.id} className="hover:bg-slate-50/50">
                  <td className="px-2.5 py-2 font-mono text-slate-500">{idx + 1}</td>
                  <td className="px-2 py-2 min-w-[200px]">
                    <input
                      type="text"
                      value={c.courseName}
                      onChange={(e) =>
                        handleCourseChange(c.id, 'courseName', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-900"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[160px]">
                    <input
                      type="text"
                      value={c.lecturer}
                      onChange={(e) =>
                        handleCourseChange(c.id, 'lecturer', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-800"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[130px]">
                    <input
                      type="text"
                      value={c.day}
                      onChange={(e) =>
                        handleCourseChange(c.id, 'day', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-800"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[120px]">
                    <input
                      type="text"
                      value={c.timeSlot}
                      onChange={(e) =>
                        handleCourseChange(c.id, 'timeSlot', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 font-mono text-xs text-slate-800"
                    />
                  </td>
                  <td className="px-2 py-2 w-16">
                    <input
                      type="number"
                      min="1"
                      max="6"
                      value={c.credits}
                      onChange={(e) =>
                        handleCourseChange(c.id, 'credits', Number(e.target.value))
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 font-mono text-xs text-slate-800 tabular-nums"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[90px]">
                    <input
                      type="text"
                      value={c.room}
                      onChange={(e) =>
                        handleCourseChange(c.id, 'room', e.target.value)
                      }
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-800"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[140px]">
                    <input
                      type="text"
                      value={c.utsSchedule || ''}
                      onChange={(e) =>
                        handleCourseChange(c.id, 'utsSchedule', e.target.value)
                      }
                      placeholder="Tgl & Jam UTS"
                      className="w-full rounded border border-blue-200 bg-blue-50/40 px-2 py-1 font-mono text-xs text-slate-900 placeholder:text-slate-400"
                    />
                  </td>
                  <td className="px-2 py-2 min-w-[140px]">
                    <input
                      type="text"
                      value={c.uasSchedule || ''}
                      onChange={(e) =>
                        handleCourseChange(c.id, 'uasSchedule', e.target.value)
                      }
                      placeholder="Tgl & Jam UAS"
                      className="w-full rounded border border-orange-200 bg-orange-50/40 px-2 py-1 font-mono text-xs text-slate-900 placeholder:text-slate-400"
                    />
                  </td>
                  <td className="px-2 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleDeleteCourse(c.id)}
                      className="rounded p-1 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
                      aria-label="Hapus mata kuliah"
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

      {/* Dedicated UTS & UAS Exam Schedule Section */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <Calendar className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Jadwal Ujian UTS & UAS ({examList.length} Slot) / Midterm & Final Exam Schedule
              </h3>
              <p className="text-xs text-slate-500">
                Catat tanggal, jam, ruang/tautan, serta materi ujian UTS dan UAS tiap semester
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['ALL', 'UTS', 'UAS'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setExamFilter(tab)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    examFilter === tab
                      ? 'bg-white text-violet-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'ALL' ? 'Semua' : tab}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => handleAddExam('UTS')}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah UTS</span>
            </button>

            <button
              type="button"
              onClick={() => handleAddExam('UAS')}
              className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-100 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah UAS</span>
            </button>

            <button
              type="button"
              onClick={handleSaveAllAcademic}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan / Save</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-2.5 py-2.5 font-semibold">Jenis / Type</th>
                <th className="px-2.5 py-2.5 font-semibold">Mata Kuliah / Course</th>
                <th className="px-2.5 py-2.5 font-semibold">Tanggal / Date</th>
                <th className="px-2.5 py-2.5 font-semibold">Jam / Time</th>
                <th className="px-2.5 py-2.5 font-semibold">Ruang atau Mode / Room</th>
                <th className="px-2.5 py-2.5 font-semibold">Materi & Catatan / Notes</th>
                <th className="px-2.5 py-2.5 font-semibold text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredExams.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                    Belum ada jadwal ujian {examFilter === 'ALL' ? 'UTS/UAS' : examFilter} — klik &ldquo;Tambah UTS&rdquo; atau &ldquo;Tambah UAS&rdquo; di atas.
                  </td>
                </tr>
              ) : (
                filteredExams.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50/50">
                    <td className="px-2 py-2 w-24">
                      <select
                        value={ex.examType}
                        onChange={(e) =>
                          handleExamChange(
                            ex.id,
                            'examType',
                            e.target.value as 'UTS' | 'UAS'
                          )
                        }
                        className={`w-full rounded border px-2 py-1 font-mono text-xs font-bold ${
                          ex.examType === 'UTS'
                            ? 'border-blue-300 bg-blue-50 text-blue-800'
                            : 'border-orange-300 bg-orange-50 text-orange-800'
                        }`}
                      >
                        <option value="UTS">UTS</option>
                        <option value="UAS">UAS</option>
                      </select>
                    </td>
                    <td className="px-2 py-2 min-w-[200px]">
                      <input
                        type="text"
                        list="academic-course-options"
                        value={ex.courseName}
                        onChange={(e) =>
                          handleExamChange(ex.id, 'courseName', e.target.value)
                        }
                        className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-900"
                      />
                    </td>
                    <td className="px-2 py-2 w-36">
                      <input
                        type="date"
                        value={ex.examDate}
                        onChange={(e) =>
                          handleExamChange(ex.id, 'examDate', e.target.value)
                        }
                        className="w-full rounded border border-slate-200 px-2 py-1 font-mono text-xs text-slate-800"
                      />
                    </td>
                    <td className="px-2 py-2 min-w-[120px]">
                      <input
                        type="text"
                        value={ex.timeSlot}
                        onChange={(e) =>
                          handleExamChange(ex.id, 'timeSlot', e.target.value)
                        }
                        placeholder="08:00 - 10:00"
                        className="w-full rounded border border-slate-200 px-2 py-1 font-mono text-xs text-slate-800"
                      />
                    </td>
                    <td className="px-2 py-2 min-w-[140px]">
                      <input
                        type="text"
                        value={ex.roomOrFormat}
                        onChange={(e) =>
                          handleExamChange(ex.id, 'roomOrFormat', e.target.value)
                        }
                        placeholder="R. 301 / Luring"
                        className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-800"
                      />
                    </td>
                    <td className="px-2 py-2 min-w-[180px]">
                      <input
                        type="text"
                        value={ex.notes}
                        onChange={(e) =>
                          handleExamChange(ex.id, 'notes', e.target.value)
                        }
                        placeholder="Materi Bab 1–7, Open Book"
                        className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-800"
                      />
                    </td>
                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteExam(ex.id)}
                        className="rounded p-1 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
                        aria-label="Hapus jadwal ujian"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <datalist id="academic-course-options">
            {local.courses.map((c) => (
              <option key={c.id} value={c.courseName} />
            ))}
          </datalist>
        </div>
      </div>

      {/* Assignment Tracker (up to 20 slots) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Daftar Pelacak Tugas ({local.assignments.length} / 20 Slot) / Assignment Tracker
            </h3>
            <p className="text-xs text-slate-500">
              Pantau tenggat waktu dan tandai tugas selesai (maksimal 20 tugas aktif per periode)
            </p>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-violet-700">
            {completedCount} / {local.assignments.length} Selesai ({completionPct}%)
          </span>
        </div>

        <form
          onSubmit={handleAddAssignment}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4"
        >
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-semibold text-slate-600">
              Nama Tugas / Assignment Title
            </label>
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Contoh: Makalah Etika Profesi Bab 2"
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-semibold text-slate-600">
              Mata Kuliah / Course
            </label>
            <select
              value={newTaskCourse}
              onChange={(e) => setNewTaskCourse(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              {local.courses.map((c) => (
                <option key={c.id} value={c.courseName}>
                  {c.courseName}
                </option>
              ))}
              <option value="Lainnya / Other">Lainnya / Other</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-600">
              Tenggat / Deadline
            </label>
            <input
              type="date"
              value={newTaskDeadline}
              onChange={(e) => setNewTaskDeadline(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
            />
          </div>
          <div className="sm:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={local.assignments.length >= 20 || saving}
              className="w-full rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50 whitespace-nowrap"
            >
              Tambah Tugas / Add
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 font-semibold">Nama Tugas / Assignment</th>
                <th className="px-3 py-2.5 font-semibold">Mata Kuliah / Course</th>
                <th className="px-3 py-2.5 font-semibold">Tenggat Waktu / Deadline</th>
                <th className="px-3 py-2.5 font-semibold text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {local.assignments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-slate-500">
                    Belum ada tugas aktif / No active assignments yet.
                  </td>
                </tr>
              ) : (
                local.assignments.map((asg) => (
                  <tr key={asg.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleAssignment(asg.id)}
                        className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-violet-700"
                      >
                        {asg.completed ? (
                          <CheckSquare className="h-4 w-4 text-violet-600" />
                        ) : (
                          <Square className="h-4 w-4 text-slate-400" />
                        )}
                        <span className={asg.completed ? 'text-violet-700' : 'text-slate-600'}>
                          {asg.completed ? 'Selesai' : 'Aktif'}
                        </span>
                      </button>
                    </td>
                    <td
                      className={`px-3 py-2.5 font-medium ${
                        asg.completed ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {asg.title}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{asg.courseName}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-slate-700">
                      {asg.deadline}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteAssignment(asg.id)}
                        className="rounded p-1 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
                        aria-label="Hapus tugas"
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
    </div>
  );
}
