export type DayOfWeek =
  | 'senin'
  | 'selasa'
  | 'rabu'
  | 'kamis'
  | 'jumat'
  | 'sabtu'
  | 'minggu';

export type DayStatus = 'work' | 'campus' | 'rest';

export type TransactionFlow = 'income' | 'expense';
export type ExpenseCategory = 'needs' | 'obligations' | 'others';

export interface MoneyStorage {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet' | 'other';
  initialBalance: number;
}

export interface Transaction {
  id: string;
  dateTime: string;
  flow: TransactionFlow;
  amount: number;
  category: ExpenseCategory | 'income';
  customCategoryLabel?: string;
  incomeSource?: string;
  storageId: string;
  referenceCode: string;
  description: string;
  archivedAt?: string;
  archiveMonth?: string;
}

export interface FinanceState {
  customOtherCategoryName: string;
  incomeSources: string[];
  storages: MoneyStorage[];
  transactions: Transaction[];
}

export interface ScheduleRow {
  id: string;
  time: string;
  mainActivity: string;
  workStudyShift: string;
  prayerTime: string;
  breakTime: string;
  notesPeace: string;
  productivityTarget: string;
  completed: boolean;
}

export interface DayScheduleData {
  dayStatus: DayStatus;
  rows: ScheduleRow[];
}

export interface SleepLog {
  id: string;
  date: string;
  bedTime: string;
  wakeTime: string;
  durationHours: number;
  qualityNote: string;
}

export interface MealLog {
  id: string;
  date: string;
  mealType: string;
  menu: string;
  cost: number;
  regularityNote: string;
}

export interface DailyJournal {
  id: string;
  date: string;
  mood: string;
  evaluation: string;
  gratitude: string;
}

export type WorldReligion =
  | 'islam'
  | 'kristen'
  | 'katolik'
  | 'hindu'
  | 'buddha'
  | 'konghucu'
  | 'yahudi'
  | 'sikh';

export interface ScheduleState {
  selectedReligion?: WorldReligion;
  daySchedules: Record<DayOfWeek, DayScheduleData>;
  sleepLogs: SleepLog[];
  mealLogs: MealLog[];
  dailyJournals: DailyJournal[];
}

export interface SemesterRoadmap {
  semester: number;
  title: string;
  targetGpa: number;
  achievedGpa: number | null;
  targetMilestones: string;
  status: 'completed' | 'active' | 'planned';
}

export interface CourseSlot {
  id: string;
  courseName: string;
  lecturer: string;
  day: string;
  timeSlot: string;
  credits: number;
  room: string;
  utsSchedule?: string;
  uasSchedule?: string;
}

export interface ExamScheduleSlot {
  id: string;
  examType: 'UTS' | 'UAS';
  courseName: string;
  examDate: string;
  timeSlot: string;
  roomOrFormat: string;
  notes: string;
}

export interface AssignmentSlot {
  id: string;
  title: string;
  courseName: string;
  deadline: string;
  completed: boolean;
  createdMonth: string;
  archivedAt?: string;
  archiveMonth?: string;
}

export interface EducationHistory {
  elementaryType: 'SD' | 'MI';
  elementarySchool: string;
  juniorHighType: 'SMP' | 'MTs';
  juniorHighSchool: string;
  seniorHighType: 'SMA' | 'SMK' | 'MA';
  seniorHighSchool: string;
  universityName: string;
  studyProgram: string;
}

export interface AcademicState {
  educationHistory?: EducationHistory;
  semesterGpaTarget: number;
  cumulativeGpaTarget: number;
  currentCumulativeGpa: number;
  assignmentCompletionTargetPct: number;
  roadmap: SemesterRoadmap[];
  courses: CourseSlot[];
  examSchedules?: ExamScheduleSlot[];
  assignments: AssignmentSlot[];
}

export interface FormalWorkRow {
  id: string;
  jobRole: string;
  company: string;
  workingHours: string;
  operationalTargets: string;
}

export interface PartTimeGigRow {
  id: string;
  platform: string;
  dailyOrderTarget: number;
  actualOrders: number;
  dailyIncomeTarget: number;
  actualIncome: number;
  activeHours: string;
  routeNotes: string;
}

export interface WfhCreatorRow {
  id: string;
  channelName: string;
  category: 'Jualan Online / Online Store' | 'Afiliasi / Affiliate Marketing' | 'TikTok / TikTok Creator' | 'YouTube / YouTube Channel';
  dailyUploadTarget: number;
  actualUploads: number;
  viewsTarget: number;
  actualViews: number;
  engagementMetric: string;
  estimatedRevenue: number;
}

export interface CareerState {
  formalEmployment: FormalWorkRow[];
  partTimeGig: PartTimeGigRow[];
  wfhCreator: WfhCreatorRow[];
}

export interface MasterPlanPillar {
  key: string;
  isCore?: boolean;
  titleId: string;
  titleEn: string;
  vision: string;
  milestones: string;
  commitmentRule: string;
  targetDate?: string;
  reminderTime?: string;
  calendarNote?: string;
  calendarEventId?: string | null;
  updatedAt: string;
}

export interface ArchiveState {
  archivedTransactions: Transaction[];
  archivedAssignments: AssignmentSlot[];
  lastAutoArchiveMonth: string;
}

export interface SyncMeta {
  googleSheetId: string | null;
  googleSheetUrl: string | null;
  lastSyncedAt: string | null;
}

export interface CareerEmotionalNote {
  id: string;
  title: string;
  mood: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export interface CustomUserQuote {
  text: string;
  enabled: boolean;
  updatedAt: string;
}

export interface LifeManagementData {
  finance: FinanceState;
  schedule: ScheduleState;
  academic: AcademicState;
  career: CareerState;
  masterPlan: MasterPlanPillar[];
  archive: ArchiveState;
  syncMeta: SyncMeta;
  customQuote?: CustomUserQuote;
}

export type MembershipTier = 'trial' | 'basic' | 'premium';
export type UserRole = 'user' | 'admin';

export interface AuthUser {
  username: string;
  email?: string;
  photoDataUrl?: string | null;
  birthDate?: string | null;
  createdAt: string;
  role?: UserRole;
  membershipTier?: MembershipTier;
  trialEndsAt?: string;
  isPremiumLifetime?: boolean;
  premiumActivatedAt?: string | null;
  weeklyEditCount?: number;
  weeklyEditWindowStart?: string | null;
  weeklyEditsRemaining?: number | null;
  nextWeeklyResetAt?: string | null;
  activatedPremiumCode?: string | null;
  lastPasswordChangedAt?: string | null;
}

export type AdminAnnouncementCategory = 'umum' | 'motivasi' | 'lainnya';

export interface AdminAnnouncement {
  id: string;
  title: string;
  category: AdminAnnouncementCategory;
  content: string;
  photoDataUrl?: string | null;
  photoWidth?: number | null;
  photoHeight?: number | null;
  youtubeUrl?: string | null;
  authorName: string;
  createdAt: string;
}

export interface PasswordResetRequestSummary {
  status: 'none' | 'pending' | 'approved';
  requestedAt?: string | null;
  issuedAt?: string | null;
  expiresAt?: string | null;
  cooldownUntil?: string | null;
}

export interface AdminUserSummary {
  key: string;
  username: string;
  email?: string;
  photoDataUrl?: string | null;
  createdAt: string;
  membershipTier: MembershipTier;
  trialEndsAt: string;
  isPremiumLifetime: boolean;
  premiumActivatedAt?: string | null;
  premiumCode: string;
  weeklyEditCount: number;
  weeklyEditsRemaining: number | null;
  lastActiveAt?: string | null;
  loginCount?: number;
  activityCount?: number;
  lastPasswordChangedAt?: string | null;
  resetRequest?: PasswordResetRequestSummary;
}

export interface UsageGrowthDayPoint {
  date: string;
  activeUsers: number;
  totalActions: number;
  newUsers: number;
}

export interface UsageActiveMemberInfo {
  username: string;
  membershipTier: MembershipTier;
  lastActiveAt: string | null;
  loginCount: number;
  activityCount: number;
}

export interface AdminAnalyticsResponse {
  dailyPoints: UsageGrowthDayPoint[];
  totalRegisteredUsers: number;
  totalPremiumUsers: number;
  onlineCount: number;
  activeUsers: UsageActiveMemberInfo[];
}

export interface CommunityRoom {
  id: string;
  name: string;
  description: string;
  allowUserChat: boolean;
  createdAt: string;
  createdBy: string;
}

export interface CommunityMessage {
  id: string;
  roomId: string;
  senderRole: UserRole;
  /** Always middle-censored for non-admin users; full name for admin */
  senderDisplayName: string;
  /** Only populated for admin viewers */
  senderEmail?: string | null;
  /** Only populated for admin viewers */
  senderPhotoDataUrl?: string | null;
  content: string;
  youtubeUrl?: string | null;
  createdAt: string;
}

export interface CommunityEvent {
  id: string;
  title: string;
  topic: string;
  description: string;
  eventDateTime: string;
  zoomLink: string;
  youtubeUrl?: string | null;
  createdBy: string;
  createdAt: string;
}

export interface CommunityMonthlyArchiveMeta {
  month: string;
  messageCount: number;
  archivedAt: string;
}

export interface AdminStaffSummary {
  key: string;
  email: string;
  username: string;
  createdAt: string;
  lastActiveAt?: string | null;
}

