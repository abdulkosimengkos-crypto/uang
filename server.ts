import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import { createDefaultLifeData } from './src/constants/defaults.ts';
import type {
  AdminAnalyticsResponse,
  AdminAnnouncement,
  AdminAnnouncementCategory,
  AdminUserSummary,
  AuthUser,
  CareerEmotionalNote,
  CommunityEvent,
  CommunityMessage,
  CommunityMonthlyArchiveMeta,
  CommunityRoom,
  LifeManagementData,
  MembershipTier,
  PasswordResetRequestSummary,
  UserRole,
} from './src/types.ts';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;
const THREE_MONTHS_MS = 90 * 24 * 60 * 60 * 1000;
const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
const RESET_CODE_TTL_MS = 24 * 60 * 60 * 1000;
const CHAT_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes repeating cooldown per user
const BASIC_BIWEEKLY_EDIT_LIMIT = 30;
const MAX_PHOTO_BASE64_LEN = 5_600_000; // Preserves original uploaded photo up to ~4MB

interface StoredUser {
  username: string;
  email?: string;
  photoDataUrl?: string | null;
  birthDate?: string | null;
  passwordHash: string;
  hasCustomPasscode?: boolean;
  createdAt: string;
  trialEndsAt?: string;
  isPremiumLifetime?: boolean;
  premiumActivatedAt?: string | null;
  premiumCode?: string;
  weeklyEditCount?: number;
  weeklyEditWindowStart?: string;
  lastActiveAt?: string;
  loginCount?: number;
  activityCount?: number;
  lastPasswordChangedAt?: string;
  lastCommunityChatAt?: string;
}

interface StoredAdminAccount {
  email: string;
  username: string;
  passwordHash: string;
  createdAt: string;
  lastActiveAt?: string;
}

interface StoredCommunityMessage {
  id: string;
  roomId: string;
  senderKey: string;
  senderRole: UserRole;
  senderUsername: string;
  senderEmail?: string | null;
  senderPhotoDataUrl?: string | null;
  content: string;
  youtubeUrl?: string | null;
  createdAt: string;
}

interface StoredCommunityArchive {
  month: string;
  archivedAt: string;
  messages: StoredCommunityMessage[];
}

interface StoredPasswordResetRequest {
  userKey: string;
  username: string;
  email?: string;
  status: 'pending' | 'approved';
  requestedAt: string;
  resetCodeHash?: string | null;
  issuedAt?: string | null;
  expiresAt?: string | null;
}

interface UsageDayBucket {
  date: string;
  activeUserKeys: string[];
  totalActions: number;
  newUsers: number;
}

interface StoreSchema {
  users: Record<string, StoredUser>;
  lifeData: Record<string, LifeManagementData>;
  adminAccounts?: Record<string, StoredAdminAccount>;
  announcements: AdminAnnouncement[];
  communityRooms: CommunityRoom[];
  communityMessages: StoredCommunityMessage[];
  communityArchives: StoredCommunityArchive[];
  communityEvents: CommunityEvent[];
  passwordResetRequests: Record<string, StoredPasswordResetRequest>;
  usageDaily: Record<string, UsageDayBucket>;
  careerJournalPasscodes?: Record<string, string>;
  careerJournals?: Record<string, CareerEmotionalNote[]>;
}

function getDefaultCommunityRooms(): CommunityRoom[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'room-kehidupan-baik',
      name: 'Komunitas Kehidupan yang Baik (Sharing & Curhat)',
      description:
        'Ruang saling berbagi cerita, curhat positif, membangun kebiasaan teratur, aman, disiplin, berani, dan produktif serta menambah teman.',
      allowUserChat: true,
      createdAt: now,
      createdBy: 'Admin',
    },
    {
      id: 'room-arahan-admin',
      name: 'Kanal Arahan & Materi Pembina (Khusus Admin)',
      description:
        'Kanal informasi resmi, video motivasi & ringkasan arahan langsung dari Admin tanpa komentar umum.',
      allowUserChat: false,
      createdAt: now,
      createdBy: 'Admin',
    },
  ];
}

function isValidYouTubeUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtu.be' ||
      host === 'www.youtu.be'
    );
  } catch {
    return false;
  }
}

function isValidMeetingUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      host.startsWith('169.254.')
    ) {
      return false;
    }
    return Boolean(host.includes('.'));
  } catch {
    return false;
  }
}

function censorMiddleName(rawName: string): string {
  const clean = (rawName || 'Member').trim();
  if (clean.length <= 2) return `${clean[0] || 'M'}*`;
  if (clean.length <= 5) {
    return `${clean[0]}***${clean[clean.length - 1]}`;
  }
  return `${clean.slice(0, 2)}***${clean.slice(-2)}`;
}

function toClientCommunityMessage(
  msg: StoredCommunityMessage,
  viewerRole: UserRole
): CommunityMessage {
  if (viewerRole === 'admin') {
    return {
      id: msg.id,
      roomId: msg.roomId,
      senderRole: msg.senderRole,
      senderDisplayName: msg.senderUsername,
      senderEmail: msg.senderEmail || null,
      senderPhotoDataUrl: msg.senderPhotoDataUrl || null,
      content: msg.content,
      youtubeUrl: msg.youtubeUrl || null,
      createdAt: msg.createdAt,
    };
  }

  return {
    id: msg.id,
    roomId: msg.roomId,
    senderRole: msg.senderRole,
    senderDisplayName:
      msg.senderRole === 'admin'
        ? msg.senderUsername
        : censorMiddleName(msg.senderUsername),
    content: msg.content,
    youtubeUrl: msg.youtubeUrl || null,
    createdAt: msg.createdAt,
  };
}

function runMonthlyCommunityPurgeIfNeeded(store: StoreSchema): boolean {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const keepMessages: StoredCommunityMessage[] = [];
  const groupedOld = new Map<string, StoredCommunityMessage[]>();

  for (const m of store.communityMessages) {
    const mMonth = (m.createdAt || '').slice(0, 7);
    if (mMonth && mMonth < currentMonth) {
      const bucket = groupedOld.get(mMonth) || [];
      bucket.push(m);
      groupedOld.set(mMonth, bucket);
    } else {
      keepMessages.push(m);
    }
  }

  if (groupedOld.size === 0) return false;

  const archiveMap = new Map<string, StoredCommunityArchive>();
  for (const arc of store.communityArchives) {
    archiveMap.set(arc.month, arc);
  }

  const nowIso = new Date().toISOString();
  for (const [month, msgs] of groupedOld.entries()) {
    const existing = archiveMap.get(month);
    if (existing) {
      const knownIds = new Set(existing.messages.map((x) => x.id));
      for (const msg of msgs) {
        if (!knownIds.has(msg.id)) existing.messages.push(msg);
      }
      existing.archivedAt = nowIso;
    } else {
      archiveMap.set(month, {
        month,
        archivedAt: nowIso,
        messages: msgs,
      });
    }
  }

  // Retain strictly the 5 most recent archived months for Admin download
  const nextArchives = Array.from(archiveMap.values())
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 5);

  store.communityArchives = nextArchives;
  store.communityMessages = keepMessages;
  return true;
}

function recordUserActivity(
  store: StoreSchema,
  userKey: string,
  kind: 'login' | 'register' | 'action'
): void {
  const today = new Date().toISOString().slice(0, 10);
  if (!store.usageDaily[today]) {
    store.usageDaily[today] = {
      date: today,
      activeUserKeys: [],
      totalActions: 0,
      newUsers: 0,
    };
  }
  const bucket = store.usageDaily[today];
  if (!bucket.activeUserKeys.includes(userKey)) {
    bucket.activeUserKeys.push(userKey);
  }
  bucket.totalActions += 1;
  if (kind === 'register') {
    bucket.newUsers += 1;
  }

  const user = store.users[userKey];
  if (user) {
    user.lastActiveAt = new Date().toISOString();
    user.activityCount = (user.activityCount || 0) + 1;
    if (kind === 'login' || kind === 'register') {
      user.loginCount = (user.loginCount || 0) + 1;
    }
  }
}

function buildResetSummary(
  userRecord: StoredUser,
  reqRecord?: StoredPasswordResetRequest
): PasswordResetRequestSummary {
  const lastChangedMs = userRecord.lastPasswordChangedAt
    ? Date.parse(userRecord.lastPasswordChangedAt)
    : NaN;
  const cooldownUntil =
    !Number.isNaN(lastChangedMs) && Date.now() - lastChangedMs < TWO_DAYS_MS
      ? new Date(lastChangedMs + TWO_DAYS_MS).toISOString()
      : null;

  if (!reqRecord) {
    return { status: 'none', cooldownUntil };
  }
  if (
    reqRecord.status === 'approved' &&
    reqRecord.expiresAt &&
    Date.now() > Date.parse(reqRecord.expiresAt)
  ) {
    return { status: 'none', cooldownUntil };
  }
  return {
    status: reqRecord.status,
    requestedAt: reqRecord.requestedAt,
    issuedAt: reqRecord.issuedAt || null,
    expiresAt: reqRecord.expiresAt || null,
    cooldownUntil,
  };
}

function collectAllPremiumCodes(store: StoreSchema, excludeKey?: string): Set<string> {
  const used = new Set<string>();
  for (const [k, u] of Object.entries(store.users)) {
    if (k === excludeKey) continue;
    if (u.premiumCode) {
      used.add(u.premiumCode.toUpperCase());
    }
  }
  return used;
}

function generateUniquePremiumCode(existingCodes: Set<string>): string {
  for (let i = 0; i < 64; i++) {
    const partA = crypto.randomBytes(2).toString('hex').toUpperCase();
    const partB = crypto.randomBytes(2).toString('hex').toUpperCase();
    const candidate = `BK-${partA}-${partB}`;
    if (!existingCodes.has(candidate)) {
      existingCodes.add(candidate);
      return candidate;
    }
  }
  return `BK-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

function ensureUserMembership(
  user: StoredUser,
  store: StoreSchema,
  key: string
): boolean {
  let changed = false;
  if (!user.trialEndsAt) {
    const baseTime = Date.parse(user.createdAt) || Date.now();
    user.trialEndsAt = new Date(baseTime + SEVEN_DAYS_MS).toISOString();
    changed = true;
  }
  if (!user.premiumCode) {
    user.premiumCode = generateUniquePremiumCode(collectAllPremiumCodes(store, key));
    changed = true;
  }
  const now = Date.now();
  const windowStartMs = user.weeklyEditWindowStart
    ? Date.parse(user.weeklyEditWindowStart)
    : NaN;
  if (!user.weeklyEditWindowStart || Number.isNaN(windowStartMs)) {
    user.weeklyEditWindowStart = new Date(now).toISOString();
    user.weeklyEditCount = 0;
    changed = true;
  } else if (now - windowStartMs >= FOURTEEN_DAYS_MS) {
    user.weeklyEditWindowStart = new Date(now).toISOString();
    user.weeklyEditCount = 0;
    changed = true;
  }
  if (typeof user.weeklyEditCount !== 'number') {
    user.weeklyEditCount = 0;
    changed = true;
  }
  return changed;
}

function computeMembershipTier(user: StoredUser): MembershipTier {
  if (user.isPremiumLifetime) {
    return 'premium';
  }
  const trialMs = user.trialEndsAt
    ? Date.parse(user.trialEndsAt)
    : (Date.parse(user.createdAt) || Date.now()) + SEVEN_DAYS_MS;
  return Date.now() < trialMs ? 'trial' : 'basic';
}

function toAuthUser(
  user: StoredUser,
  store: StoreSchema,
  key: string
): AuthUser {
  ensureUserMembership(user, store, key);
  const tier = computeMembershipTier(user);
  const weeklyEditCount = user.weeklyEditCount || 0;
  const weeklyEditsRemaining =
    tier === 'basic' ? Math.max(0, BASIC_BIWEEKLY_EDIT_LIMIT - weeklyEditCount) : null;
  const nextWeeklyResetAt =
    tier === 'basic' && user.weeklyEditWindowStart
      ? new Date(Date.parse(user.weeklyEditWindowStart) + FOURTEEN_DAYS_MS).toISOString()
      : null;

  return {
    username: user.username,
    email: user.email,
    photoDataUrl: user.photoDataUrl || null,
    birthDate: user.birthDate || null,
    createdAt: user.createdAt,
    role: 'user',
    membershipTier: tier,
    trialEndsAt: user.trialEndsAt,
    isPremiumLifetime: Boolean(user.isPremiumLifetime),
    premiumActivatedAt: user.premiumActivatedAt || null,
    weeklyEditCount,
    weeklyEditWindowStart: user.weeklyEditWindowStart || null,
    weeklyEditsRemaining,
    nextWeeklyResetAt,
    activatedPremiumCode: user.isPremiumLifetime ? user.premiumCode || null : null,
    lastPasswordChangedAt: user.lastPasswordChangedAt || null,
  };
}

// Salted scrypt hash for the default manager second passcode (overrideable via ADMIN_SECOND_PASSCODE env var)
const DEFAULT_MANAGER_SECOND_PASSCODE_HASH =
  'd5f40c5cf1973e43a2bb6273ed071014:f03838dfa970a1a2402fb2b31bce8be7b602692bd47f4b82aabee4eac8401be759935b972b207c92eeef7fa276a953f0b79700c2915e52924e2cf6dd6cf00e61';

function verifyManagerSecondPasscode(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;
  const envPass = (process.env.ADMIN_SECOND_PASSCODE || '').trim();
  if (envPass) {
    const a = Buffer.from(trimmed, 'utf8');
    const b = Buffer.from(envPass, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  return verifyPassword(trimmed, DEFAULT_MANAGER_SECOND_PASSCODE_HASH);
}

function findUserByEmail(
  store: StoreSchema,
  rawEmail: string
): { key: string; user: StoredUser } | null {
  const cleanEmail = rawEmail.trim().toLowerCase();
  if (!cleanEmail) return null;
  if (store.users[cleanEmail]) {
    return { key: cleanEmail, user: store.users[cleanEmail] };
  }
  for (const [k, u] of Object.entries(store.users)) {
    if ((u.email || '').trim().toLowerCase() === cleanEmail) {
      return { key: k, user: u };
    }
  }
  return null;
}

function findAdminByEmail(
  store: StoreSchema,
  rawEmail: string
): { key: string; admin: StoredAdminAccount } | null {
  const cleanEmail = rawEmail.trim().toLowerCase();
  if (!cleanEmail) return null;
  const accounts = store.adminAccounts || {};
  if (accounts[cleanEmail]) {
    return { key: cleanEmail, admin: accounts[cleanEmail] };
  }
  for (const [k, adm] of Object.entries(accounts)) {
    if (adm.email.trim().toLowerCase() === cleanEmail) {
      return { key: k, admin: adm };
    }
  }
  return null;
}

function toAdminAuthUser(username: string, email: string, createdAt: string): AuthUser {
  return {
    username,
    email,
    photoDataUrl: null,
    birthDate: null,
    createdAt,
    role: 'admin',
    membershipTier: 'premium',
    isPremiumLifetime: true,
    weeklyEditsRemaining: null,
  };
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'store.json');

// Verify path confinement
if (!STORE_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration');
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function ensureStore(): StoreSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_FILE)) {
    const initial: StoreSchema = {
      users: {},
      lifeData: {},
      adminAccounts: {},
      announcements: [],
      communityRooms: getDefaultCommunityRooms(),
      communityMessages: [],
      communityArchives: [],
      communityEvents: [],
      passwordResetRequests: {},
      usageDaily: {},
      careerJournalPasscodes: {},
      careerJournals: {},
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    const rooms =
      Array.isArray(parsed.communityRooms) && parsed.communityRooms.length > 0
        ? parsed.communityRooms
        : getDefaultCommunityRooms();
    const store: StoreSchema = {
      users: parsed.users || {},
      lifeData: parsed.lifeData || {},
      adminAccounts: parsed.adminAccounts || {},
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      communityRooms: rooms,
      communityMessages: Array.isArray(parsed.communityMessages)
        ? parsed.communityMessages
        : [],
      communityArchives: Array.isArray(parsed.communityArchives)
        ? parsed.communityArchives
        : [],
      communityEvents: Array.isArray(parsed.communityEvents)
        ? parsed.communityEvents
        : [],
      passwordResetRequests: parsed.passwordResetRequests || {},
      usageDaily: parsed.usageDaily || {},
      careerJournalPasscodes: parsed.careerJournalPasscodes || {},
      careerJournals: parsed.careerJournals || {},
    };
    if (runMonthlyCommunityPurgeIfNeeded(store)) {
      saveStore(store);
    }
    return store;
  } catch {
    return {
      users: {},
      lifeData: {},
      adminAccounts: {},
      announcements: [],
      communityRooms: getDefaultCommunityRooms(),
      communityMessages: [],
      communityArchives: [],
      communityEvents: [],
      passwordResetRequests: {},
      usageDaily: {},
      careerJournalPasscodes: {},
      careerJournals: {},
    };
  }
}

function saveStore(store: StoreSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(DATA_DIR, 'store.json.tmp');
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function signSessionToken(username: string, role: UserRole = 'user'): string {
  const payload = Buffer.from(
    JSON.stringify({ username, role, exp: Date.now() + SESSION_TTL_MS }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(
  token: string
): { username: string; role: UserRole } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      username?: string;
      role?: UserRole;
      exp?: number;
    };
    if (!decoded.username || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return {
      username: decoded.username,
      role: decoded.role === 'admin' ? 'admin' : 'user',
    };
  } catch {
    return null;
  }
}

const CAREER_JOURNAL_TOKEN_TTL_MS = 1000 * 60 * 60 * 2; // 2 hours

function signCareerJournalToken(userKey: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      purpose: 'career-journal',
      userKey,
      exp: Date.now() + CAREER_JOURNAL_TOKEN_TTL_MS,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyCareerJournalToken(token: string, expectedUserKey: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      purpose?: string;
      userKey?: string;
      exp?: number;
    };
    return (
      decoded.purpose === 'career-journal' &&
      decoded.userKey === expectedUserKey &&
      Boolean(decoded.exp && decoded.exp >= Date.now())
    );
  } catch {
    return false;
  }
}

function purgeExpiredCareerNotes(rawNotes: CareerEmotionalNote[] | undefined): {
  kept: CareerEmotionalNote[];
  changed: boolean;
} {
  if (!Array.isArray(rawNotes) || rawNotes.length === 0) {
    return { kept: [], changed: false };
  }
  const nowMs = Date.now();
  const kept: CareerEmotionalNote[] = [];
  let changed = false;

  for (const item of rawNotes) {
    if (!item || typeof item !== 'object') {
      changed = true;
      continue;
    }
    const createdMs = Date.parse(item.createdAt || '');
    const baseCreatedMs = Number.isNaN(createdMs) ? nowMs : createdMs;
    const rawExpMs = Date.parse(item.expiresAt || '');
    const expiresAtMs = Number.isNaN(rawExpMs)
      ? baseCreatedMs + THREE_MONTHS_MS
      : rawExpMs;

    if (nowMs >= expiresAtMs) {
      changed = true;
      continue;
    }
    kept.push({
      id: String(item.id || `cj-${nowMs}`),
      title: String(item.title || '').slice(0, 160),
      mood: String(item.mood || 'Tenang / Refleksi').slice(0, 80),
      content: String(item.content || '').slice(0, 12000),
      createdAt: new Date(baseCreatedMs).toISOString(),
      updatedAt: item.updatedAt || new Date(baseCreatedMs).toISOString(),
      expiresAt: new Date(expiresAtMs).toISOString(),
    });
  }

  return { kept, changed };
}

interface AuthedRequest extends Request {
  authUsername?: string;
  authRole?: UserRole;
}

function resolveUserStorageKey(req: AuthedRequest): string {
  const norm = req.authUsername!.toLowerCase();
  return req.authRole === 'admin' ? `__admin__:${norm}` : norm;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak valid / Unauthorized' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Sesi kedaluwarsa / Session expired' });
    return;
  }

  const store = ensureStore();
  if (verified.role === 'admin') {
    const adminKey = verified.username.toLowerCase();
    const adminAcc = store.adminAccounts?.[adminKey];
    if (!adminAcc) {
      res.status(401).json({ error: 'Sesi pegawai/admin tidak valid / Invalid admin session' });
      return;
    }
    req.authUsername = adminKey;
    req.authRole = 'admin';
    next();
    return;
  }

  const normalizedKey = verified.username.toLowerCase();
  if (!store.users[normalizedKey]) {
    res.status(401).json({ error: 'Akun tidak ditemukan / Account not found' });
    return;
  }
  req.authUsername = normalizedKey;
  req.authRole = 'user';
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (req.authRole !== 'admin') {
    res.status(403).json({
      error: 'Akses ditolak: hanya untuk Admin / Admin access required',
    });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '8mb' }));

  // Real-time WebSocket server for Community Chat, Live Online Presence & Event/Announcement Push
  const wss = new WebSocketServer({ noServer: true });
  const connectedClients = new Map<
    WebSocket,
    { userKey: string; username: string; role: UserRole }
  >();

  function getOnlineUserCount(): number {
    const uniqueKeys = new Set<string>();
    for (const meta of connectedClients.values()) {
      uniqueKeys.add(meta.userKey.toLowerCase());
    }
    return uniqueKeys.size;
  }

  function broadcastToAll(type: string, payload: unknown): void {
    const serialized = JSON.stringify({ type, payload });
    for (const client of connectedClients.keys()) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  }

  function broadcastCommunityMessage(msg: StoredCommunityMessage): void {
    for (const [client, meta] of connectedClients.entries()) {
      if (client.readyState !== WebSocket.OPEN) continue;
      if (meta.role !== 'admin') {
        const store = ensureStore();
        const u = store.users[meta.userKey.toLowerCase()];
        if (!u || computeMembershipTier(u) === 'basic') continue;
      }
      client.send(
        JSON.stringify({
          type: 'community:message:new',
          payload: toClientCommunityMessage(msg, meta.role),
        })
      );
    }
  }

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const parsedUrl = new URL(request.url || '/', 'http://localhost');
      if (parsedUrl.pathname !== '/ws/community') {
        return; // Let Vite handle HMR websocket upgrades cleanly
      }
      const token = (parsedUrl.searchParams.get('token') || '').trim();
      const verified = verifySessionToken(token);
      if (!verified) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }
      const store = ensureStore();
      if (verified.role === 'admin') {
        if (!store.adminAccounts?.[verified.username.toLowerCase()]) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }
      } else if (!store.users[verified.username.toLowerCase()]) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, verified);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on(
    'connection',
    (ws: WebSocket, verified: { username: string; role: UserRole }) => {
      const userKey =
        verified.role === 'admin'
          ? `__admin__:${verified.username.toLowerCase()}`
          : verified.username.toLowerCase();

      connectedClients.set(ws, {
        userKey,
        username: verified.username,
        role: verified.role,
      });

      broadcastToAll('presence:update', { onlineCount: getOnlineUserCount() });

      ws.on('message', (raw) => {
        try {
          const parsed = JSON.parse(String(raw)) as { type?: string };
          if (parsed.type === 'ping') {
            ws.send(
              JSON.stringify({
                type: 'pong',
                payload: { onlineCount: getOnlineUserCount() },
              })
            );
          }
        } catch {
          // ignore malformed messages
        }
      });

      ws.on('close', () => {
        connectedClients.delete(ws);
        broadcastToAll('presence:update', { onlineCount: getOnlineUserCount() });
      });
    }
  );

  // Auth: Check if Email is already registered (helps Registration UI prompt user to log in directly)
  app.post('/api/auth/check-email', (req: Request, res: Response) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      res.json({ exists: false });
      return;
    }
    const store = ensureStore();
    const found = findUserByEmail(store, rawEmail);
    res.json({ exists: Boolean(found) });
  });

  // Auth: Register directly with Email + Name + Password (no Google / no OTP verification)
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const { email, username, password } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      typeof username !== 'string' ||
      typeof password !== 'string'
    ) {
      res.status(400).json({
        error: 'Email, Nama, dan Kata Sandi wajib diisi / Email, Name, and Password are required',
      });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const trimmedUsername = username.trim();
    const trimmedPassword = password.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({
        error: 'Format email tidak valid / Invalid email format',
      });
      return;
    }

    if (trimmedUsername.length < 2 || trimmedUsername.length > 80) {
      res.status(400).json({
        error: 'Nama minimal 2 karakter / Name must be at least 2 characters',
      });
      return;
    }

    if (password.length < 4) {
      res.status(400).json({
        error: 'Kata Sandi minimal 4 karakter / Password must be at least 4 characters',
      });
      return;
    }

    if (
      trimmedPassword.toLowerCase() === cleanEmail ||
      trimmedPassword.toLowerCase() === trimmedUsername.toLowerCase()
    ) {
      res.status(400).json({
        error: 'Kata Sandi tidak boleh sama dengan Email atau Nama',
      });
      return;
    }

    const store = ensureStore();
    const existingByEmail = findUserByEmail(store, cleanEmail);
    if (existingByEmail) {
      res.status(409).json({
        alreadyRegistered: true,
        error:
          'Email ini sudah pernah terdaftar di sistem. Silakan pindah ke tab Masuk dan masukkan kata sandi yang Anda buat saat daftar agar otomatis masuk.',
      });
      return;
    }

    const createdAt = new Date().toISOString();
    const newUser: StoredUser = {
      username: trimmedUsername,
      email: cleanEmail,
      passwordHash: hashPassword(password),
      hasCustomPasscode: true,
      createdAt,
      trialEndsAt: new Date(Date.now() + SEVEN_DAYS_MS).toISOString(),
      isPremiumLifetime: false,
      premiumCode: generateUniquePremiumCode(collectAllPremiumCodes(store)),
      weeklyEditCount: 0,
      weeklyEditWindowStart: createdAt,
    };
    store.users[cleanEmail] = newUser;
    store.lifeData[cleanEmail] = createDefaultLifeData();
    recordUserActivity(store, cleanEmail, 'register');
    saveStore(store);

    const token = signSessionToken(cleanEmail, 'user');
    res.status(201).json({
      token,
      user: toAuthUser(newUser, store, cleanEmail),
    });
  });

  // Auth: Direct Login with Email + remembered Password (no OTP / no Google)
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({
        error: 'Email dan Kata Sandi wajib diisi / Email and Password are required',
      });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const store = ensureStore();
    const match = findUserByEmail(store, cleanEmail);

    if (!match || !verifyPassword(password, match.user.passwordHash)) {
      res.status(401).json({
        error:
          'Email atau Kata Sandi salah. Pastikan Anda memasukkan kata sandi yang dibuat saat daftar.',
      });
      return;
    }

    const { key, user: userRecord } = match;
    ensureUserMembership(userRecord, store, key);
    if (!store.lifeData[key]) {
      store.lifeData[key] = createDefaultLifeData();
    }
    recordUserActivity(store, key, 'login');
    saveStore(store);

    const token = signSessionToken(key, 'user');
    res.json({
      token,
      user: toAuthUser(userRecord, store, key),
    });
  });

  // Auth: Premium-only Forgot Password -> Request Reset Code from Admin (by Email, enforces 2-day cooldown)
  app.post('/api/auth/password-reset/request', (req: Request, res: Response) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      res.status(400).json({ error: 'Masukkan alamat email akun Anda yang valid.' });
      return;
    }

    const store = ensureStore();
    const match = findUserByEmail(store, rawEmail);
    if (!match) {
      res.status(404).json({
        error: 'Email akun ini belum terdaftar di sistem.',
      });
      return;
    }
    const { key, user: userRecord } = match;

    if (!userRecord.isPremiumLifetime) {
      res.status(403).json({
        error:
          'Fitur Lupa / Ganti Kata Sandi hanya berlaku bagi akun Member Premium Selamanya.',
      });
      return;
    }

    const lastChangedMs = userRecord.lastPasswordChangedAt
      ? Date.parse(userRecord.lastPasswordChangedAt)
      : NaN;
    if (!Number.isNaN(lastChangedMs) && Date.now() - lastChangedMs < TWO_DAYS_MS) {
      const nextAllowed = new Date(lastChangedMs + TWO_DAYS_MS).toLocaleString('id-ID');
      res.status(429).json({
        error: `Kata Sandi dilindungi sistem dan hanya dapat diganti 2 hari sekali. Bisa diajukan kembali pada ${nextAllowed}.`,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    store.passwordResetRequests[key] = {
      userKey: key,
      username: userRecord.username,
      email: userRecord.email || rawEmail,
      status: 'pending',
      requestedAt: nowIso,
      resetCodeHash: null,
      issuedAt: null,
      expiresAt: null,
    };
    saveStore(store);

    res.json({
      ok: true,
      message:
        'Permintaan kode ganti kata sandi telah dikirim ke Admin. Silakan hubungi Admin untuk mendapatkan kode verifikasi ganti sandi Anda.',
    });
  });

  // Auth: Confirm Password Reset using Admin-issued code (by Email, Premium-only + 2-day cooldown)
  app.post('/api/auth/password-reset/confirm', (req: Request, res: Response) => {
    const { email, resetCode, newPasscode } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      typeof resetCode !== 'string' ||
      typeof newPasscode !== 'string'
    ) {
      res.status(400).json({
        error: 'Email akun, Kode dari Admin, dan Kata Sandi Baru wajib diisi.',
      });
      return;
    }

    const rawEmail = email.trim().toLowerCase();
    const store = ensureStore();
    const match = findUserByEmail(store, rawEmail);
    if (!match) {
      res.status(404).json({ error: 'Akun pengguna tidak ditemukan.' });
      return;
    }
    const { key, user: userRecord } = match;

    if (!userRecord.isPremiumLifetime) {
      res.status(403).json({
        error: 'Penggantian kata sandi hanya berlaku untuk akun Member Premium.',
      });
      return;
    }

    const lastChangedMs = userRecord.lastPasswordChangedAt
      ? Date.parse(userRecord.lastPasswordChangedAt)
      : NaN;
    if (!Number.isNaN(lastChangedMs) && Date.now() - lastChangedMs < TWO_DAYS_MS) {
      res.status(429).json({
        error: 'Kata Sandi hanya boleh diganti maksimal 1 kali setiap 2 hari.',
      });
      return;
    }

    const reqRecord = store.passwordResetRequests[key];
    if (
      !reqRecord ||
      reqRecord.status !== 'approved' ||
      !reqRecord.resetCodeHash ||
      !reqRecord.expiresAt ||
      Date.now() > Date.parse(reqRecord.expiresAt)
    ) {
      res.status(400).json({
        error:
          'Belum ada kode ganti sandi yang disetujui Admin atau kode sudah kedaluwarsa. Ajukan ulang ke Admin.',
      });
      return;
    }

    const cleanReset = resetCode.trim().toUpperCase();
    if (!verifyPassword(cleanReset, reqRecord.resetCodeHash)) {
      res.status(401).json({ error: 'Kode ganti sandi dari Admin tidak cocok.' });
      return;
    }

    const trimmedNew = newPasscode.trim();
    if (newPasscode.length < 4) {
      res.status(400).json({ error: 'Kata Sandi baru minimal 4 karakter.' });
      return;
    }
    if (
      trimmedNew.toLowerCase() === (userRecord.email || '').toLowerCase() ||
      trimmedNew.toLowerCase() === userRecord.username.toLowerCase()
    ) {
      res.status(400).json({
        error: 'Kata Sandi baru tidak boleh sama dengan nama atau email akun.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    userRecord.passwordHash = hashPassword(newPasscode);
    userRecord.hasCustomPasscode = true;
    userRecord.lastPasswordChangedAt = nowIso;
    delete store.passwordResetRequests[key];
    recordUserActivity(store, key, 'login');
    saveStore(store);

    const token = signSessionToken(key, 'user');
    res.json({
      token,
      user: toAuthUser(userRecord, store, key),
      message: 'Kata Sandi berhasil diperbarui! Sistem mengunci penggantian ulang selama 2 hari ke depan.',
    });
  });

  // Auth: Logged-in Premium User Direct Passcode Change (2-day cooldown protected)
  app.post('/api/auth/change-passcode', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.authRole === 'admin') {
      res.status(400).json({ error: 'Akun Pegawai/Admin dikelola melalui login Pegawai.' });
      return;
    }
    const { currentPasscode, newPasscode } = req.body ?? {};
    if (typeof currentPasscode !== 'string' || typeof newPasscode !== 'string') {
      res.status(400).json({ error: 'Kata Sandi lama dan baru wajib diisi.' });
      return;
    }

    const store = ensureStore();
    const key = req.authUsername!.toLowerCase();
    const userRecord = store.users[key];
    if (!userRecord) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    if (!userRecord.isPremiumLifetime) {
      res.status(403).json({
        error: 'Fitur Ganti Kata Sandi hanya berlaku untuk akun Member Premium.',
      });
      return;
    }

    const lastChangedMs = userRecord.lastPasswordChangedAt
      ? Date.parse(userRecord.lastPasswordChangedAt)
      : NaN;
    if (!Number.isNaN(lastChangedMs) && Date.now() - lastChangedMs < TWO_DAYS_MS) {
      const nextAllowed = new Date(lastChangedMs + TWO_DAYS_MS).toLocaleString('id-ID');
      res.status(429).json({
        error: `Kata Sandi dilindungi sistem dan hanya bisa diganti 2 hari sekali (tersedia kembali ${nextAllowed}).`,
      });
      return;
    }

    if (!verifyPassword(currentPasscode, userRecord.passwordHash)) {
      res.status(401).json({ error: 'Kata Sandi saat ini salah.' });
      return;
    }
    if (newPasscode.length < 4) {
      res.status(400).json({ error: 'Kata Sandi baru minimal 4 karakter.' });
      return;
    }

    userRecord.passwordHash = hashPassword(newPasscode);
    userRecord.lastPasswordChangedAt = new Date().toISOString();
    saveStore(store);
    res.json({
      user: toAuthUser(userRecord, store, key),
      message: 'Kata Sandi berhasil diperbarui. Perubahan berikutnya tersedia dalam 2 hari.',
    });
  });

  // Admin / Pegawai Auth: Check if staff email is already registered in database
  app.post('/api/auth/admin/check-email', (req: Request, res: Response) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      res.json({ exists: false });
      return;
    }
    const store = ensureStore();
    const found = findAdminByEmail(store, rawEmail);
    res.json({ exists: Boolean(found) });
  });

  // Admin / Pegawai Auth: Register new employee into Admin database using shared Manager 2nd Passcode
  app.post('/api/auth/admin/register', (req: Request, res: Response) => {
    const { email, username, password, secondPasscode } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      typeof secondPasscode !== 'string'
    ) {
      res.status(400).json({
        error: 'Email, Nama Pegawai, Kata Sandi, dan Kode Sandi Ke-2 Pengelola wajib diisi.',
      });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      res.status(400).json({ error: 'Format email pegawai tidak valid.' });
      return;
    }
    if (cleanUsername.length < 2 || cleanUsername.length > 80) {
      res.status(400).json({ error: 'Nama pegawai minimal 2 karakter.' });
      return;
    }
    if (password.length < 4) {
      res.status(400).json({ error: 'Kata Sandi minimal 4 karakter.' });
      return;
    }
    if (!verifyManagerSecondPasscode(secondPasscode)) {
      res.status(401).json({
        error:
          'Kode Sandi Ke-2 Pengelola salah. Pendaftaran otomatis ke database Admin hanya untuk pegawai dengan sandi ke-2 pengelola yang benar.',
      });
      return;
    }

    const store = ensureStore();
    if (!store.adminAccounts) store.adminAccounts = {};
    if (findAdminByEmail(store, cleanEmail)) {
      res.status(409).json({
        alreadyRegistered: true,
        error:
          'Email pegawai/admin ini sudah terdaftar di database. Silakan pindah ke Masuk Pegawai dan masukkan kata sandi Anda.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const createdAdmin: StoredAdminAccount = {
      email: cleanEmail,
      username: cleanUsername,
      passwordHash: hashPassword(password),
      createdAt: nowIso,
      lastActiveAt: nowIso,
    };
    store.adminAccounts[cleanEmail] = createdAdmin;
    const lifeKey = `__admin__:${cleanEmail}`;
    if (!store.lifeData[lifeKey]) {
      store.lifeData[lifeKey] = createDefaultLifeData();
    }
    saveStore(store);

    const token = signSessionToken(cleanEmail, 'admin');
    res.status(201).json({
      token,
      user: toAdminAuthUser(createdAdmin.username, createdAdmin.email, createdAdmin.createdAt),
    });
  });

  // Admin / Pegawai Auth: Login with Email + Password + Manager 2nd Passcode
  app.post('/api/auth/admin/login', (req: Request, res: Response) => {
    const { email, password, secondPasscode } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      typeof secondPasscode !== 'string' ||
      !email.trim() ||
      !password ||
      !secondPasscode.trim()
    ) {
      res.status(400).json({
        error: 'Lengkapi Email, Kata Sandi, dan Kode Sandi Ke-2 Pengelola.',
      });
      return;
    }

    if (!verifyManagerSecondPasscode(secondPasscode)) {
      res.status(401).json({
        error: 'Kode Sandi Ke-2 Pengelola tidak cocok.',
      });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const store = ensureStore();
    const match = findAdminByEmail(store, cleanEmail);

    if (!match || !verifyPassword(password, match.admin.passwordHash)) {
      res.status(401).json({
        error:
          'Email atau Kata Sandi Pegawai/Admin salah. Jika belum pernah daftar, pilih Daftar Pegawai Baru.',
      });
      return;
    }

    const { key, admin: adminAcc } = match;
    adminAcc.lastActiveAt = new Date().toISOString();
    const lifeKey = `__admin__:${key}`;
    if (!store.lifeData[lifeKey]) {
      store.lifeData[lifeKey] = createDefaultLifeData();
    }
    saveStore(store);

    const token = signSessionToken(key, 'admin');
    res.json({
      token,
      user: toAdminAuthUser(adminAcc.username, adminAcc.email, adminAcc.createdAt),
    });
  });

  // Auth: Current session check
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = ensureStore();
    if (req.authRole === 'admin') {
      const adminAcc = store.adminAccounts?.[req.authUsername!.toLowerCase()];
      if (!adminAcc) {
        res.status(401).json({ error: 'Akun admin tidak ditemukan' });
        return;
      }
      res.json({
        user: toAdminAuthUser(adminAcc.username, adminAcc.email, adminAcc.createdAt),
      });
      return;
    }

    const key = req.authUsername!.toLowerCase();
    const userRecord = store.users[key];
    const mutated = ensureUserMembership(userRecord, store, key);
    if (mutated) saveStore(store);
    res.json({
      user: toAuthUser(userRecord, store, key),
    });
  });

  // Auth: Update editable profile (display name, photo, birthDate)
  app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.authRole === 'admin') {
      res.status(400).json({
        error: 'Profil Admin dikelola melalui kredensial Admin',
      });
      return;
    }

    const { username, photoDataUrl, birthDate } = req.body ?? {};
    const store = ensureStore();
    const key = req.authUsername!.toLowerCase();
    const userRecord = store.users[key];
    ensureUserMembership(userRecord, store, key);
    const tier = computeMembershipTier(userRecord);

    if (tier === 'basic' && (userRecord.weeklyEditCount || 0) >= BASIC_BIWEEKLY_EDIT_LIMIT) {
      saveStore(store);
      res.status(403).json({
        code: 'WEEKLY_LIMIT_REACHED',
        error:
          'Batas edit 2 mingguan akun Basic (30 kali per 2 minggu) telah habis. Masukkan Kode Premium di halaman Profil untuk membuka akses selamanya!',
        user: toAuthUser(userRecord, store, key),
      });
      return;
    }

    if (username !== undefined) {
      if (typeof username !== 'string') {
        res.status(400).json({
          error: 'Format nama tidak valid / Invalid name format',
        });
        return;
      }
      const cleanName = username.trim();
      if (cleanName.length < 2 || cleanName.length > 80) {
        res.status(400).json({
          error: 'Nama harus 2–80 karakter / Name must be between 2 and 80 characters',
        });
        return;
      }
      userRecord.username = cleanName;
    }

    if (photoDataUrl !== undefined) {
      if (photoDataUrl === null || photoDataUrl === '') {
        userRecord.photoDataUrl = null;
      } else if (
        typeof photoDataUrl === 'string' &&
        /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(photoDataUrl) &&
        photoDataUrl.length <= 1_500_000
      ) {
        userRecord.photoDataUrl = photoDataUrl;
      } else {
        res.status(400).json({
          error: 'Format atau ukuran foto profil tidak valid (maks 1MB PNG/JPG/WebP) / Invalid profile photo',
        });
        return;
      }
    }

    if (birthDate !== undefined) {
      if (birthDate === null || birthDate === '') {
        userRecord.birthDate = null;
      } else if (
        typeof birthDate === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(birthDate) &&
        !Number.isNaN(Date.parse(birthDate))
      ) {
        userRecord.birthDate = birthDate;
      } else {
        res.status(400).json({
          error: 'Format tanggal lahir harus YYYY-MM-DD / Invalid birth date format',
        });
        return;
      }
    }

    if (tier === 'basic') {
      userRecord.weeklyEditCount = (userRecord.weeklyEditCount || 0) + 1;
    }
    recordUserActivity(store, key, 'action');
    saveStore(store);

    res.json({
      user: toAuthUser(userRecord, store, key),
    });
  });

  // Premium Activation: Redeem unique per-account Premium code
  app.post('/api/premium/redeem', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.authRole === 'admin') {
      res.status(400).json({ error: 'Akun Admin sudah memiliki akses penuh' });
      return;
    }

    const { code } = req.body ?? {};
    if (typeof code !== 'string' || !code.trim()) {
      res.status(400).json({
        error: 'Masukkan Kode Premium Anda / Please enter your Premium code',
      });
      return;
    }

    const cleanCode = code.trim().toUpperCase();
    const store = ensureStore();
    const key = req.authUsername!.toLowerCase();
    const userRecord = store.users[key];
    ensureUserMembership(userRecord, store, key);

    if (userRecord.isPremiumLifetime) {
      res.json({
        user: toAuthUser(userRecord, store, key),
        message: 'Akun Anda sudah Premium Selamanya',
      });
      return;
    }

    // Ensure code matches THIS account's unique assigned code (different per account)
    if (cleanCode !== (userRecord.premiumCode || '').toUpperCase()) {
      res.status(400).json({
        error:
          'Kode Premium tidak valid untuk akun ini. Setiap akun memiliki kode unik tersendiri — pastikan Anda membeli kode resmi melalui Bluekosstore.',
      });
      return;
    }

    userRecord.isPremiumLifetime = true;
    userRecord.premiumActivatedAt = new Date().toISOString();
    saveStore(store);

    res.json({
      user: toAuthUser(userRecord, store, key),
      message: 'Selamat! Akun Anda kini Member Premium Selamanya.',
    });
  });

  // Announcements Feed (All logged-in users can read admin broadcasts)
  app.get('/api/announcements', requireAuth, (_req: AuthedRequest, res: Response) => {
    const store = ensureStore();
    const sorted = [...store.announcements].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
    res.json({ announcements: sorted });
  });

  // Admin: List registered Pegawai/Admin accounts in the database
  app.get(
    '/api/admin/staff',
    requireAuth,
    requireAdmin,
    (_req: AuthedRequest, res: Response) => {
      const store = ensureStore();
      const staff = Object.entries(store.adminAccounts || {})
        .map(([key, adm]) => ({
          key,
          email: adm.email,
          username: adm.username,
          createdAt: adm.createdAt,
          lastActiveAt: adm.lastActiveAt || null,
        }))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      res.json({ staff });
    }
  );

  // Admin: List all registered users, unique codes & password reset requests
  app.get(
    '/api/admin/users',
    requireAuth,
    requireAdmin,
    (_req: AuthedRequest, res: Response) => {
      const store = ensureStore();
      let mutated = false;
      const users: AdminUserSummary[] = [];

      for (const [key, u] of Object.entries(store.users)) {
        if (ensureUserMembership(u, store, key)) {
          mutated = true;
        }
        const tier = computeMembershipTier(u);
        const weeklyEditCount = u.weeklyEditCount || 0;
        const weeklyEditsRemaining =
          tier === 'basic'
            ? Math.max(0, BASIC_BIWEEKLY_EDIT_LIMIT - weeklyEditCount)
            : null;
        users.push({
          key,
          username: u.username,
          email: u.email,
          photoDataUrl: u.photoDataUrl || null,
          createdAt: u.createdAt,
          membershipTier: tier,
          trialEndsAt: u.trialEndsAt!,
          isPremiumLifetime: Boolean(u.isPremiumLifetime),
          premiumActivatedAt: u.premiumActivatedAt || null,
          premiumCode: u.premiumCode!,
          weeklyEditCount,
          weeklyEditsRemaining,
          lastActiveAt: u.lastActiveAt || null,
          loginCount: u.loginCount || 0,
          activityCount: u.activityCount || 0,
          lastPasswordChangedAt: u.lastPasswordChangedAt || null,
          resetRequest: buildResetSummary(u, store.passwordResetRequests[key]),
        });
      }

      if (mutated) saveStore(store);
      users.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      res.json({ users });
    }
  );

  // Admin: Issue a single-use Forgot-Password Reset Code for a Premium user (2-day cooldown guarded)
  app.post(
    '/api/admin/users/:userKey/issue-reset-code',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const userKey = decodeURIComponent(req.params.userKey || '').toLowerCase();
      const store = ensureStore();
      const userRecord = store.users[userKey];
      if (!userRecord) {
        res.status(404).json({ error: 'Akun pengguna tidak ditemukan' });
        return;
      }
      if (!userRecord.isPremiumLifetime) {
        res.status(403).json({
          error: 'Penerbitan kode ganti sandi hanya berlaku untuk Member Premium.',
        });
        return;
      }

      const lastChangedMs = userRecord.lastPasswordChangedAt
        ? Date.parse(userRecord.lastPasswordChangedAt)
        : NaN;
      if (!Number.isNaN(lastChangedMs) && Date.now() - lastChangedMs < TWO_DAYS_MS) {
        const nextAllowed = new Date(lastChangedMs + TWO_DAYS_MS).toLocaleString('id-ID');
        res.status(429).json({
          error: `Penggantian sandi user masih dalam batas 2 hari sekali (tersedia ${nextAllowed}).`,
        });
        return;
      }

      const rawResetCode = `RST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const issuedAt = new Date().toISOString();
      const expiresAt = new Date(Date.now() + RESET_CODE_TTL_MS).toISOString();

      store.passwordResetRequests[userKey] = {
        userKey,
        username: userRecord.username,
        email: userRecord.email,
        status: 'approved',
        requestedAt: store.passwordResetRequests[userKey]?.requestedAt || issuedAt,
        resetCodeHash: hashPassword(rawResetCode),
        issuedAt,
        expiresAt,
      };
      saveStore(store);

      res.json({
        userKey,
        resetCode: rawResetCode,
        expiresAt,
      });
    }
  );

  // Admin: Privacy-Preserved Website Usage Growth Analytics (no user lifeData exposed)
  app.get(
    '/api/admin/analytics',
    requireAuth,
    requireAdmin,
    (_req: AuthedRequest, res: Response) => {
      const store = ensureStore();
      const dailyPoints: AdminAnalyticsResponse['dailyPoints'] = [];

      // Build continuous 14-day series
      for (let offset = 13; offset >= 0; offset--) {
        const d = new Date(Date.now() - offset * 24 * 60 * 60 * 1000);
        const dateKey = d.toISOString().slice(0, 10);
        const bucket = store.usageDaily[dateKey];
        dailyPoints.push({
          date: dateKey,
          activeUsers: bucket ? bucket.activeUserKeys.length : 0,
          totalActions: bucket ? bucket.totalActions : 0,
          newUsers: bucket ? bucket.newUsers : 0,
        });
      }

      const allUsers = Object.values(store.users);
      const totalRegisteredUsers = allUsers.length;
      const totalPremiumUsers = allUsers.filter((u) =>
        Boolean(u.isPremiumLifetime)
      ).length;
      const activeUsers = Object.entries(store.users)
        .map(([k, u]) => ({
          username: u.username,
          membershipTier: computeMembershipTier(u),
          lastActiveAt: u.lastActiveAt || u.createdAt || null,
          loginCount: u.loginCount || 0,
          activityCount: u.activityCount || 0,
          _key: k,
        }))
        .sort(
          (a, b) =>
            Date.parse(b.lastActiveAt || '1970-01-01') -
            Date.parse(a.lastActiveAt || '1970-01-01')
        )
        .map(({ _key, ...rest }) => rest);

      const payload: AdminAnalyticsResponse = {
        dailyPoints,
        totalRegisteredUsers,
        totalPremiumUsers,
        onlineCount: getOnlineUserCount(),
        activeUsers,
      };
      res.json(payload);
    }
  );

  // Admin: Refresh unique Premium code for a single user
  app.post(
    '/api/admin/users/:userKey/refresh-code',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const userKey = decodeURIComponent(req.params.userKey || '').toLowerCase();
      const store = ensureStore();
      const targetUser = store.users[userKey];
      if (!targetUser) {
        res.status(404).json({ error: 'Akun pengguna tidak ditemukan' });
        return;
      }

      const existing = collectAllPremiumCodes(store, userKey);
      if (targetUser.premiumCode) {
        existing.add(targetUser.premiumCode.toUpperCase());
      }
      targetUser.premiumCode = generateUniquePremiumCode(existing);
      saveStore(store);

      res.json({
        key: userKey,
        premiumCode: targetUser.premiumCode,
      });
    }
  );

  // Admin: Refresh unique Premium codes for all non-premium accounts
  app.post(
    '/api/admin/users/refresh-all-codes',
    requireAuth,
    requireAdmin,
    (_req: AuthedRequest, res: Response) => {
      const store = ensureStore();
      const usedCodes = new Set<string>();
      for (const u of Object.values(store.users)) {
        if (u.isPremiumLifetime && u.premiumCode) {
          usedCodes.add(u.premiumCode.toUpperCase());
        }
      }
      let refreshedCount = 0;
      for (const u of Object.values(store.users)) {
        if (!u.isPremiumLifetime) {
          u.premiumCode = generateUniquePremiumCode(usedCodes);
          refreshedCount++;
        }
      }
      saveStore(store);
      res.json({ refreshedCount });
    }
  );

  // Admin: Upload new announcement/post visible to all registered accounts (supports original photo size + YouTube video URL)
  app.post(
    '/api/admin/announcements',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const { title, category, content, photoDataUrl, photoWidth, photoHeight, youtubeUrl } =
        req.body ?? {};
      if (typeof title !== 'string' || typeof content !== 'string') {
        res.status(400).json({ error: 'Judul dan isi informasi wajib diisi' });
        return;
      }
      const cleanTitle = title.trim();
      const cleanContent = content.trim();
      if (cleanTitle.length < 2 || cleanTitle.length > 160) {
        res.status(400).json({ error: 'Judul informasi harus 2–160 karakter' });
        return;
      }
      if (cleanContent.length < 2 || cleanContent.length > 4000) {
        res.status(400).json({ error: 'Isi informasi harus 2–4000 karakter' });
        return;
      }

      const validCategories: AdminAnnouncementCategory[] = [
        'umum',
        'motivasi',
        'lainnya',
      ];
      const safeCategory: AdminAnnouncementCategory = validCategories.includes(
        category
      )
        ? category
        : 'umum';

      let safePhoto: string | null = null;
      if (photoDataUrl !== undefined && photoDataUrl !== null && photoDataUrl !== '') {
        if (
          typeof photoDataUrl === 'string' &&
          /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(photoDataUrl) &&
          photoDataUrl.length <= MAX_PHOTO_BASE64_LEN
        ) {
          safePhoto = photoDataUrl;
        } else {
          res.status(400).json({
            error: 'Format atau ukuran foto postingan tidak valid (maks 4MB PNG/JPG/WebP/GIF)',
          });
          return;
        }
      }

      let safeYoutubeUrl: string | null = null;
      if (typeof youtubeUrl === 'string' && youtubeUrl.trim()) {
        if (!isValidYouTubeUrl(youtubeUrl)) {
          res.status(400).json({
            error: 'Link video harus berasal dari YouTube (youtube.com atau youtu.be)',
          });
          return;
        }
        safeYoutubeUrl = youtubeUrl.trim();
      }

      const safeWidth =
        typeof photoWidth === 'number' && Number.isFinite(photoWidth) && photoWidth > 0
          ? Math.round(photoWidth)
          : null;
      const safeHeight =
        typeof photoHeight === 'number' && Number.isFinite(photoHeight) && photoHeight > 0
          ? Math.round(photoHeight)
          : null;

      const store = ensureStore();
      const actingAdmin = store.adminAccounts?.[req.authUsername!.toLowerCase()];
      const post: AdminAnnouncement = {
        id: `ann-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        title: cleanTitle,
        category: safeCategory,
        content: cleanContent,
        photoDataUrl: safePhoto,
        photoWidth: safeWidth,
        photoHeight: safeHeight,
        youtubeUrl: safeYoutubeUrl,
        authorName: actingAdmin
          ? `${actingAdmin.username} (Admin)`
          : 'Abdul Kosim (Admin)',
        createdAt: new Date().toISOString(),
      };
      store.announcements.unshift(post);
      saveStore(store);
      broadcastToAll('announcement:new', post);

      res.status(201).json({ announcement: post });
    }
  );

  // Admin: Delete an announcement post
  app.delete(
    '/api/admin/announcements/:id',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const targetId = req.params.id;
      const store = ensureStore();
      const before = store.announcements.length;
      store.announcements = store.announcements.filter((a) => a.id !== targetId);
      if (store.announcements.length === before) {
        res.status(404).json({ error: 'Postingan tidak ditemukan' });
        return;
      }
      saveStore(store);
      broadcastToAll('announcement:deleted', { id: targetId });
      res.json({ ok: true });
    }
  );

  // COMMUNITY ("Komunitas Kehidupan yang Baik") — Premium / Active Trial / Admin
  app.get('/api/community/state', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = ensureStore();
    if (runMonthlyCommunityPurgeIfNeeded(store)) {
      saveStore(store);
    }

    let chatCooldownRemainingMs = 0;
    let nextChatAllowedAt: string | null = null;
    if (req.authRole !== 'admin') {
      const key = req.authUsername!.toLowerCase();
      const userRecord = store.users[key];
      ensureUserMembership(userRecord, store, key);
      if (computeMembershipTier(userRecord) === 'basic') {
        res.status(403).json({
          error:
            'Komunitas Kehidupan yang Baik khusus Member Premium & Trial aktif. Masukkan Kode Premium di halaman Profil.',
        });
        return;
      }
      if (userRecord.lastCommunityChatAt) {
        const elapsed = Date.now() - Date.parse(userRecord.lastCommunityChatAt);
        if (!Number.isNaN(elapsed) && elapsed < CHAT_COOLDOWN_MS) {
          chatCooldownRemainingMs = CHAT_COOLDOWN_MS - elapsed;
          nextChatAllowedAt = new Date(
            Date.parse(userRecord.lastCommunityChatAt) + CHAT_COOLDOWN_MS
          ).toISOString();
        }
      }
    }

    const viewerRole: UserRole = req.authRole || 'user';
    const messages = store.communityMessages
      .slice(-250)
      .map((m) => toClientCommunityMessage(m, viewerRole));

    const events = [...store.communityEvents].sort(
      (a, b) => Date.parse(a.eventDateTime) - Date.parse(b.eventDateTime)
    );

    res.json({
      rooms: store.communityRooms,
      messages,
      events,
      onlineCount: getOnlineUserCount(),
      chatCooldownRemainingMs,
      nextChatAllowedAt,
      currentMonth: new Date().toISOString().slice(0, 7),
    });
  });

  // Community: Send Message (10-min repeating cooldown per user; respects allowUserChat room flag)
  app.post('/api/community/messages', requireAuth, (req: AuthedRequest, res: Response) => {
    const { roomId, content, youtubeUrl } = req.body ?? {};
    if (typeof roomId !== 'string' || typeof content !== 'string') {
      res.status(400).json({ error: 'Ruang komunitas dan isi pesan wajib diisi.' });
      return;
    }

    const cleanContent = content.trim();
    if (cleanContent.length < 1 || cleanContent.length > 1500) {
      res.status(400).json({ error: 'Pesan harus antara 1–1500 karakter.' });
      return;
    }

    const store = ensureStore();
    if (runMonthlyCommunityPurgeIfNeeded(store)) {
      saveStore(store);
    }

    const room = store.communityRooms.find((r) => r.id === roomId);
    if (!room) {
      res.status(404).json({ error: 'Ruang komunitas tidak ditemukan.' });
      return;
    }

    let safeYoutubeUrl: string | null = null;
    if (typeof youtubeUrl === 'string' && youtubeUrl.trim()) {
      if (req.authRole !== 'admin') {
        res.status(403).json({ error: 'Hanya Admin yang dapat melampirkan tautan video YouTube.' });
        return;
      }
      if (!isValidYouTubeUrl(youtubeUrl)) {
        res.status(400).json({ error: 'Link video harus berasal dari YouTube.' });
        return;
      }
      safeYoutubeUrl = youtubeUrl.trim();
    }

    const isAdmin = req.authRole === 'admin';
    if (!isAdmin && !room.allowUserChat) {
      res.status(403).json({
        error: 'Ruang komunitas ini khusus Admin saja (komentar pengguna dinonaktifkan).',
      });
      return;
    }

    let storedMsg: StoredCommunityMessage;
    let nextChatAllowedAt: string | null = null;

    if (isAdmin) {
      const adminAcc = store.adminAccounts?.[req.authUsername!.toLowerCase()];
      const adminEmail = adminAcc?.email || '';
      const adminName = adminAcc?.username || 'Admin';
      storedMsg = {
        id: `cmsg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        roomId: room.id,
        senderKey: `__admin__:${req.authUsername!.toLowerCase()}`,
        senderRole: 'admin',
        senderUsername: `${adminName} (Admin)`,
        senderEmail: adminEmail,
        senderPhotoDataUrl: null,
        content: cleanContent,
        youtubeUrl: safeYoutubeUrl,
        createdAt: new Date().toISOString(),
      };
    } else {
      const key = req.authUsername!.toLowerCase();
      const userRecord = store.users[key];
      ensureUserMembership(userRecord, store, key);
      if (computeMembershipTier(userRecord) === 'basic') {
        res.status(403).json({
          error:
            'Fitur chat Komunitas Kehidupan yang Baik khusus Member Premium. Aktifkan Kode Premium di Profil.',
        });
        return;
      }

      if (userRecord.lastCommunityChatAt) {
        const lastMs = Date.parse(userRecord.lastCommunityChatAt);
        const elapsed = Date.now() - lastMs;
        if (!Number.isNaN(elapsed) && elapsed < CHAT_COOLDOWN_MS) {
          const remainSec = Math.ceil((CHAT_COOLDOWN_MS - elapsed) / 1000);
          const mins = Math.floor(remainSec / 60);
          const secs = remainSec % 60;
          res.status(429).json({
            error: `Batas jeda chat 10 menit per pengguna sedang aktif. Silakan kirim lagi dalam ${mins}m ${secs}d.`,
            chatCooldownRemainingMs: CHAT_COOLDOWN_MS - elapsed,
            nextChatAllowedAt: new Date(lastMs + CHAT_COOLDOWN_MS).toISOString(),
          });
          return;
        }
      }

      const nowIso = new Date().toISOString();
      userRecord.lastCommunityChatAt = nowIso;
      nextChatAllowedAt = new Date(Date.now() + CHAT_COOLDOWN_MS).toISOString();
      recordUserActivity(store, key, 'action');

      storedMsg = {
        id: `cmsg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        roomId: room.id,
        senderKey: key,
        senderRole: 'user',
        senderUsername: userRecord.username,
        senderEmail: userRecord.email || null,
        senderPhotoDataUrl: userRecord.photoDataUrl || null,
        content: cleanContent,
        youtubeUrl: null,
        createdAt: nowIso,
      };
    }

    store.communityMessages.push(storedMsg);
    saveStore(store);
    broadcastCommunityMessage(storedMsg);

    res.status(201).json({
      message: toClientCommunityMessage(storedMsg, req.authRole || 'user'),
      chatCooldownRemainingMs: isAdmin ? 0 : CHAT_COOLDOWN_MS,
      nextChatAllowedAt,
    });
  });

  // Admin: Delete a Community Chat Message
  app.delete(
    '/api/community/messages/:id',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const targetId = req.params.id;
      const store = ensureStore();
      const before = store.communityMessages.length;
      store.communityMessages = store.communityMessages.filter((m) => m.id !== targetId);
      if (store.communityMessages.length === before) {
        res.status(404).json({ error: 'Pesan tidak ditemukan' });
        return;
      }
      saveStore(store);
      broadcastToAll('community:message:deleted', { id: targetId });
      res.json({ ok: true });
    }
  );

  // Admin: Create Community Room (open chat OR admin-only)
  app.post(
    '/api/community/rooms',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const { name, description, allowUserChat } = req.body ?? {};
      if (typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Nama ruang komunitas wajib diisi.' });
        return;
      }
      const store = ensureStore();
      const room: CommunityRoom = {
        id: `room-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        name: name.trim().slice(0, 100),
        description:
          typeof description === 'string' && description.trim()
            ? description.trim().slice(0, 300)
            : 'Ruang komunitas Manajemen Kehidupan.',
        allowUserChat: Boolean(allowUserChat),
        createdAt: new Date().toISOString(),
        createdBy: req.authUsername || 'Admin',
      };
      store.communityRooms.push(room);
      saveStore(store);
      broadcastToAll('community:rooms:updated', store.communityRooms);
      res.status(201).json({ room });
    }
  );

  // Admin: Toggle Room Chat Permissions (All Users vs Admin Only)
  app.patch(
    '/api/community/rooms/:id',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const { allowUserChat } = req.body ?? {};
      const store = ensureStore();
      const room = store.communityRooms.find((r) => r.id === req.params.id);
      if (!room) {
        res.status(404).json({ error: 'Ruang komunitas tidak ditemukan.' });
        return;
      }
      if (typeof allowUserChat === 'boolean') {
        room.allowUserChat = allowUserChat;
      }
      saveStore(store);
      broadcastToAll('community:rooms:updated', store.communityRooms);
      res.json({ room });
    }
  );

  // Admin: Delete Community Room
  app.delete(
    '/api/community/rooms/:id',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const store = ensureStore();
      if (store.communityRooms.length <= 1) {
        res.status(400).json({ error: 'Minimal harus tersedia 1 ruang komunitas aktif.' });
        return;
      }
      const before = store.communityRooms.length;
      store.communityRooms = store.communityRooms.filter((r) => r.id !== req.params.id);
      if (store.communityRooms.length === before) {
        res.status(404).json({ error: 'Ruang komunitas tidak ditemukan.' });
        return;
      }
      store.communityMessages = store.communityMessages.filter(
        (m) => m.roomId !== req.params.id
      );
      saveStore(store);
      broadcastToAll('community:rooms:updated', store.communityRooms);
      res.json({ ok: true });
    }
  );

  // Admin: Create Zoom / Community Event
  app.post(
    '/api/community/events',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const { title, topic, description, eventDateTime, zoomLink, youtubeUrl } =
        req.body ?? {};
      if (
        typeof title !== 'string' ||
        typeof eventDateTime !== 'string' ||
        typeof zoomLink !== 'string'
      ) {
        res.status(400).json({
          error: 'Judul acara, tanggal/jam acara, dan tautan Zoom/Meet wajib diisi.',
        });
        return;
      }
      if (!isValidMeetingUrl(zoomLink)) {
        res.status(400).json({
          error: 'Tautan Zoom/Meeting harus berupa URL https:// yang valid.',
        });
        return;
      }
      let safeYoutubeUrl: string | null = null;
      if (typeof youtubeUrl === 'string' && youtubeUrl.trim()) {
        if (!isValidYouTubeUrl(youtubeUrl)) {
          res.status(400).json({ error: 'Link video harus berasal dari YouTube.' });
          return;
        }
        safeYoutubeUrl = youtubeUrl.trim();
      }

      const store = ensureStore();
      const ev: CommunityEvent = {
        id: `ev-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        title: title.trim().slice(0, 140),
        topic:
          typeof topic === 'string' && topic.trim()
            ? topic.trim().slice(0, 140)
            : 'Perkenalan, Hidup Teratur, Aman, Disiplin, Berani & Produktif',
        description:
          typeof description === 'string' ? description.trim().slice(0, 1500) : '',
        eventDateTime: eventDateTime.trim(),
        zoomLink: zoomLink.trim(),
        youtubeUrl: safeYoutubeUrl,
        createdBy: 'Abdul Kosim (Admin)',
        createdAt: new Date().toISOString(),
      };
      store.communityEvents.unshift(ev);
      saveStore(store);
      broadcastToAll('community:event:new', ev);
      res.status(201).json({ event: ev });
    }
  );

  // Admin: Delete Community Event
  app.delete(
    '/api/community/events/:id',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const store = ensureStore();
      const before = store.communityEvents.length;
      store.communityEvents = store.communityEvents.filter((e) => e.id !== req.params.id);
      if (store.communityEvents.length === before) {
        res.status(404).json({ error: 'Acara tidak ditemukan.' });
        return;
      }
      saveStore(store);
      broadcastToAll('community:event:deleted', { id: req.params.id });
      res.json({ ok: true });
    }
  );

  // Admin: List up to 5 Months of Archived Community Chat Summaries
  app.get(
    '/api/admin/community/archives',
    requireAuth,
    requireAdmin,
    (_req: AuthedRequest, res: Response) => {
      const store = ensureStore();
      if (runMonthlyCommunityPurgeIfNeeded(store)) {
        saveStore(store);
      }

      const archives: CommunityMonthlyArchiveMeta[] = store.communityArchives.map(
        (arc) => ({
          month: arc.month,
          messageCount: arc.messages.length,
          archivedAt: arc.archivedAt,
        })
      );

      // Include current live month summary so Admin can also inspect/download current month
      const currentMonth = new Date().toISOString().slice(0, 7);
      res.json({
        archives,
        currentMonth,
        currentMonthMessageCount: store.communityMessages.length,
      });
    }
  );

  // Admin: Downloadable Monthly Community Recap Data (up to 5 archived months + current month)
  app.get(
    '/api/admin/community/archives/:month',
    requireAuth,
    requireAdmin,
    (req: AuthedRequest, res: Response) => {
      const targetMonth = (req.params.month || '').trim();
      const store = ensureStore();
      if (runMonthlyCommunityPurgeIfNeeded(store)) {
        saveStore(store);
      }

      const currentMonth = new Date().toISOString().slice(0, 7);
      let rawMessages: StoredCommunityMessage[] = [];
      if (targetMonth === currentMonth) {
        rawMessages = store.communityMessages;
      } else {
        const arc = store.communityArchives.find((a) => a.month === targetMonth);
        if (!arc) {
          res.status(404).json({ error: 'Arsip chat bulan tersebut tidak tersedia.' });
          return;
        }
        rawMessages = arc.messages;
      }

      const roomMap = new Map(store.communityRooms.map((r) => [r.id, r.name]));
      const rows = rawMessages.map((m) => ({
        id: m.id,
        roomName: roomMap.get(m.roomId) || m.roomId,
        senderUsername: m.senderUsername,
        senderEmail: m.senderEmail || '-',
        senderRole: m.senderRole,
        content: m.content,
        youtubeUrl: m.youtubeUrl || '',
        createdAt: m.createdAt,
      }));
      res.json({ month: targetMonth, messages: rows });
    }
  );

  // CAREER EMOTIONAL JOURNAL (Passcode-Locked, Auto-Saving, Auto-Deleted After 3 Months)
  app.get('/api/career-journal/status', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = ensureStore();
    const key = resolveUserStorageKey(req);
    const passcodes = store.careerJournalPasscodes || {};
    res.json({
      hasPasscode: Boolean(passcodes[key]),
    });
  });

  app.post(
    '/api/career-journal/setup-passcode',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const { passcode } = req.body ?? {};
      if (typeof passcode !== 'string' || passcode.trim().length < 4) {
        res.status(400).json({
          error: 'Kata sandi catatan minimal 4 karakter.',
        });
        return;
      }

      const store = ensureStore();
      const key = resolveUserStorageKey(req);
      if (!store.careerJournalPasscodes) store.careerJournalPasscodes = {};
      if (!store.careerJournals) store.careerJournals = {};

      if (store.careerJournalPasscodes[key]) {
        res.status(409).json({
          error: 'Kata sandi catatan sudah pernah dibuat. Silakan buka catatan dengan kata sandi Anda.',
        });
        return;
      }

      store.careerJournalPasscodes[key] = hashPassword(passcode);
      if (!Array.isArray(store.careerJournals[key])) {
        store.careerJournals[key] = [];
      }
      saveStore(store);

      res.status(201).json({
        ok: true,
        vaultToken: signCareerJournalToken(key),
        entries: store.careerJournals[key],
      });
    }
  );

  app.post('/api/career-journal/unlock', requireAuth, (req: AuthedRequest, res: Response) => {
    const { passcode } = req.body ?? {};
    if (typeof passcode !== 'string' || !passcode) {
      res.status(400).json({ error: 'Masukkan kata sandi catatan harian Anda.' });
      return;
    }

    const store = ensureStore();
    const key = resolveUserStorageKey(req);
    const storedHash = store.careerJournalPasscodes?.[key];
    if (!storedHash) {
      res.status(400).json({
        error: 'Kata sandi catatan belum dibuat. Buat sandi catatan terlebih dahulu.',
      });
      return;
    }
    if (!verifyPassword(passcode, storedHash)) {
      res.status(401).json({ error: 'Kata sandi catatan salah.' });
      return;
    }

    if (!store.careerJournals) store.careerJournals = {};
    const { kept, changed } = purgeExpiredCareerNotes(store.careerJournals[key]);
    if (changed) {
      store.careerJournals[key] = kept;
      saveStore(store);
    }

    res.json({
      ok: true,
      vaultToken: signCareerJournalToken(key),
      entries: kept,
    });
  });

  app.post(
    '/api/career-journal/change-passcode',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const { currentPasscode, newPasscode } = req.body ?? {};
      if (typeof currentPasscode !== 'string' || typeof newPasscode !== 'string') {
        res.status(400).json({ error: 'Sandi catatan lama dan baru wajib diisi.' });
        return;
      }
      if (newPasscode.trim().length < 4) {
        res.status(400).json({ error: 'Sandi catatan baru minimal 4 karakter.' });
        return;
      }

      const store = ensureStore();
      const key = resolveUserStorageKey(req);
      const storedHash = store.careerJournalPasscodes?.[key];
      if (!storedHash || !verifyPassword(currentPasscode, storedHash)) {
        res.status(401).json({ error: 'Sandi catatan saat ini salah.' });
        return;
      }

      store.careerJournalPasscodes![key] = hashPassword(newPasscode);
      saveStore(store);
      res.json({
        ok: true,
        vaultToken: signCareerJournalToken(key),
        message: 'Kata sandi catatan harian berhasil diperbarui.',
      });
    }
  );

  app.put('/api/career-journal/entries', requireAuth, (req: AuthedRequest, res: Response) => {
    const key = resolveUserStorageKey(req);
    const rawToken = String(req.headers['x-journal-token'] || '').trim();
    if (!rawToken || !verifyCareerJournalToken(rawToken, key)) {
      res.status(401).json({
        error: 'Sesi buka catatan telah terkunci atau kedaluwarsa. Masukkan sandi catatan lagi.',
      });
      return;
    }

    const incoming = req.body?.entries;
    if (!Array.isArray(incoming)) {
      res.status(400).json({ error: 'Format daftar catatan emosional tidak valid.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const sanitized: CareerEmotionalNote[] = incoming.slice(0, 120).map((item, idx) => {
      const createdMs = Date.parse(String(item?.createdAt || ''));
      const baseCreatedMs = Number.isNaN(createdMs) ? Date.now() : createdMs;
      const rawExpMs = Date.parse(String(item?.expiresAt || ''));
      const expiresMs = Number.isNaN(rawExpMs)
        ? baseCreatedMs + THREE_MONTHS_MS
        : rawExpMs;
      return {
        id:
          typeof item?.id === 'string' && item.id.trim()
            ? item.id.trim().slice(0, 80)
            : `cj-${Date.now()}-${idx}`,
        title: typeof item?.title === 'string' ? item.title.slice(0, 160) : '',
        mood:
          typeof item?.mood === 'string' && item.mood.trim()
            ? item.mood.trim().slice(0, 80)
            : 'Tenang / Refleksi',
        content: typeof item?.content === 'string' ? item.content.slice(0, 12000) : '',
        createdAt: new Date(baseCreatedMs).toISOString(),
        updatedAt: nowIso,
        expiresAt: new Date(expiresMs).toISOString(),
      };
    });

    const { kept } = purgeExpiredCareerNotes(sanitized);
    const store = ensureStore();
    if (!store.careerJournals) store.careerJournals = {};
    store.careerJournals[key] = kept;
    if (req.authRole !== 'admin') {
      recordUserActivity(store, key, 'action');
    }
    saveStore(store);

    res.json({
      ok: true,
      savedAt: nowIso,
      entries: kept,
    });
  });

  // Protected Life Management Data: GET
  app.get('/api/life-data', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = ensureStore();
    const key = resolveUserStorageKey(req);
    if (!store.lifeData[key]) {
      store.lifeData[key] = createDefaultLifeData();
      saveStore(store);
    }
    res.json({ data: store.lifeData[key] });
  });

  // Protected Life Management Data: PUT (enforces 30-edits / 2-weeks limit for Basic accounts)
  app.put('/api/life-data', requireAuth, (req: AuthedRequest, res: Response) => {
    const payload = req.body?.data as LifeManagementData | undefined;
    if (!payload || typeof payload !== 'object' || !payload.finance || !payload.schedule || !payload.academic || !payload.career) {
      res.status(400).json({
        error: 'Format data tidak valid / Invalid life management data payload',
      });
      return;
    }

    const store = ensureStore();
    if (req.authRole === 'admin') {
      const adminLifeKey = resolveUserStorageKey(req);
      store.lifeData[adminLifeKey] = payload;
      saveStore(store);
      res.json({ ok: true, savedAt: new Date().toISOString() });
      return;
    }

    const key = req.authUsername!.toLowerCase();
    const userRecord = store.users[key];
    ensureUserMembership(userRecord, store, key);
    const tier = computeMembershipTier(userRecord);

    if (tier === 'basic') {
      const currentCount = userRecord.weeklyEditCount || 0;
      if (currentCount >= BASIC_BIWEEKLY_EDIT_LIMIT) {
        saveStore(store);
        res.status(403).json({
          code: 'WEEKLY_LIMIT_REACHED',
          error:
            'Batas edit akun Basic (30 kali per 2 minggu) telah habis. Masukkan Kode Premium di halaman Profil untuk membuka akses selamanya!',
          user: toAuthUser(userRecord, store, key),
        });
        return;
      }
      userRecord.weeklyEditCount = currentCount + 1;
    }

    store.lifeData[key] = payload;
    recordUserActivity(store, key, 'action');
    saveStore(store);
    res.json({
      ok: true,
      savedAt: new Date().toISOString(),
      user: toAuthUser(userRecord, store, key),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Manajemen Kehidupan server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
