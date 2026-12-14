// ============================================================
// 本地数据库（SQLite）
// - Android / iOS（Capacitor 原生壳）：@capacitor-community/sqlite
// - 浏览器（npm run dev / Vercel / GitHub Pages）：localStorage 回退
// 三张表：user_preferences / history_recipes / custom_exclusions
// ============================================================
import { Capacitor } from '@capacitor/core';
import {
  CapacitorSQLite,
  SQLiteConnection,
  type SQLiteDBConnection,
} from '@capacitor-community/sqlite';
import type { IngredientTag, RecipePlan } from '@/types/types';
import type { PreferencesSnapshot } from '@/lib/db';

/** 自定义忌口类型：饮食忌口 / 疾病忌口 */
export type ExclusionKind = 'diet' | 'disease';

/** 本地历史记录（比云端多一个 synced 标记，用于登录后补传） */
export interface LocalHistoryRecord {
  id: string;
  created_at: string;
  ingredients: IngredientTag[];
  plans: RecipePlan[];
  preferences: PreferencesSnapshot;
  /** 是否已同步到 Supabase */
  synced: boolean;
}

export interface CustomExclusion {
  id: string;
  kind: ExclusionKind;
  name: string;
  avoid: string[];
  created_at: string;
}

export const DB_NAME = 'today_eats';
const DB_VERSION = 1;

/** 三张表的建表语句（与 sqlite/schema.sql 保持一致） */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS user_preferences (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  tastes TEXT NOT NULL DEFAULT '[]',
  diets TEXT NOT NULL DEFAULT '[]',
  diseases TEXT NOT NULL DEFAULT '[]',
  custom_diets TEXT NOT NULL DEFAULT '[]',
  custom_diseases TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS history_recipes (
  id TEXT PRIMARY KEY,
  ingredients TEXT NOT NULL DEFAULT '[]',
  plans TEXT NOT NULL DEFAULT '[]',
  preferences TEXT NOT NULL DEFAULT '{}',
  synced INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS custom_exclusions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  avoid TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  UNIQUE (kind, name)
);

CREATE INDEX IF NOT EXISTS idx_history_created_at ON history_recipes (created_at DESC);
`;

// ============ 工具函数 ============

/** 生成 UUID（本地记录主键；同时作为云端主键，避免登录后重复） */
export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/** 是否是原生环境（只有原生壳里才使用真正的 SQLite） */
export function isNativeSqlite(): boolean {
  return Capacitor.isNativePlatform();
}

// ============ 原生 SQLite 初始化 ============

const sqlite = new SQLiteConnection(CapacitorSQLite);
let nativeDb: SQLiteDBConnection | null = null;
let initTask: Promise<void> | null = null;

async function openNativeDb(): Promise<void> {
  const consistency = await sqlite
    .checkConnectionsConsistency()
    .catch(() => ({ result: false }));
  const exists = await sqlite.isConnection(DB_NAME, false).catch(() => ({ result: false }));

  if (consistency.result && exists.result) {
    nativeDb = await sqlite.retrieveConnection(DB_NAME, false);
  } else {
    nativeDb = await sqlite.createConnection(DB_NAME, false, 'no-encryption', DB_VERSION, false);
  }
  await nativeDb.open();
  // 幂等建表：重复启动不会报错
  await nativeDb.execute(SCHEMA_SQL);
}

/** 初始化本地数据库（幂等，可重复调用）。浏览器环境直接返回。 */
export function initLocalDb(): Promise<void> {
  if (!initTask) {
    initTask = (async () => {
      if (!isNativeSqlite()) return;
      await openNativeDb();
    })().catch((err) => {
      // 初始化失败时允许下次重试
      initTask = null;
      throw err;
    });
  }
  return initTask;
}

async function requireDb(): Promise<SQLiteDBConnection> {
  await initLocalDb();
  if (!nativeDb) throw new Error('本地数据库未初始化');
  return nativeDb;
}

// ============ 浏览器 localStorage 回退 ============

const WEB_KEYS = {
  preferences: 'today-eats:preferences',
  history: 'today-eats:history',
  exclusions: 'today-eats:custom-exclusions',
} as const;

function readWeb<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeWeb(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 存储空间不足时静默忽略，不影响页面功能
  }
}

// ============ user_preferences ============

/** 读取本地偏好；没有记录时返回 null */
export async function getLocalPreferences(): Promise<PreferencesSnapshot | null> {
  if (!isNativeSqlite()) {
    return readWeb<PreferencesSnapshot | null>(WEB_KEYS.preferences, null);
  }
  const db = await requireDb();
  const res = await db.query('SELECT * FROM user_preferences WHERE id = 1');
  const row = ((res.values ?? []) as Record<string, unknown>[])[0];
  if (!row) return null;
  return {
    tastes: parseJson<string[]>(row.tastes, []),
    diets: parseJson<string[]>(row.diets, []),
    diseases: parseJson<string[]>(row.diseases, []),
    customDiets: parseJson<string[]>(row.custom_diets, []),
    customDiseases: parseJson<PreferencesSnapshot['customDiseases']>(row.custom_diseases, []),
  };
}

/** 覆盖保存本地偏好，并同步 custom_exclusions 表 */
export async function setLocalPreferences(prefs: PreferencesSnapshot): Promise<void> {
  if (!isNativeSqlite()) {
    writeWeb(WEB_KEYS.preferences, prefs);
  } else {
    const db = await requireDb();
    await db.run(
      `INSERT INTO user_preferences
         (id, tastes, diets, diseases, custom_diets, custom_diseases, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         tastes = excluded.tastes,
         diets = excluded.diets,
         diseases = excluded.diseases,
         custom_diets = excluded.custom_diets,
         custom_diseases = excluded.custom_diseases,
         updated_at = excluded.updated_at`,
      [
        JSON.stringify(prefs.tastes),
        JSON.stringify(prefs.diets),
        JSON.stringify(prefs.diseases),
        JSON.stringify(prefs.customDiets),
        JSON.stringify(prefs.customDiseases),
        new Date().toISOString(),
      ]
    );
  }
  await syncCustomExclusions(prefs);
}

// ============ custom_exclusions ============

/** 新增/更新一条自定义忌口 */
export async function addCustomExclusion(
  kind: ExclusionKind,
  name: string,
  avoid: string[] = []
): Promise<void> {
  if (!isNativeSqlite()) {
    const rows = readWeb<CustomExclusion[]>(WEB_KEYS.exclusions, []);
    const index = rows.findIndex((r) => r.kind === kind && r.name === name);
    if (index >= 0) {
      rows[index] = { ...rows[index], avoid };
    } else {
      rows.push({ id: uid(), kind, name, avoid, created_at: new Date().toISOString() });
    }
    writeWeb(WEB_KEYS.exclusions, rows);
    return;
  }
  const db = await requireDb();
  await db.run(
    `INSERT INTO custom_exclusions (id, kind, name, avoid, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(kind, name) DO UPDATE SET avoid = excluded.avoid`,
    [uid(), kind, name, JSON.stringify(avoid), new Date().toISOString()]
  );
}

/** 删除一条自定义忌口 */
export async function removeCustomExclusion(kind: ExclusionKind, name: string): Promise<void> {
  if (!isNativeSqlite()) {
    const rows = readWeb<CustomExclusion[]>(WEB_KEYS.exclusions, []);
    writeWeb(
      WEB_KEYS.exclusions,
      rows.filter((r) => !(r.kind === kind && r.name === name))
    );
    return;
  }
  const db = await requireDb();
  await db.run('DELETE FROM custom_exclusions WHERE kind = ? AND name = ?', [kind, name]);
}

/** 列出全部自定义忌口（可按类型过滤） */
export async function listCustomExclusions(kind?: ExclusionKind): Promise<CustomExclusion[]> {
  if (!isNativeSqlite()) {
    const rows = readWeb<CustomExclusion[]>(WEB_KEYS.exclusions, []);
    return kind ? rows.filter((r) => r.kind === kind) : rows;
  }
  const db = await requireDb();
  const res = kind
    ? await db.query('SELECT * FROM custom_exclusions WHERE kind = ? ORDER BY created_at ASC', [kind])
    : await db.query('SELECT * FROM custom_exclusions ORDER BY created_at ASC');
  return ((res.values ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    kind: row.kind === 'disease' ? 'disease' : 'diet',
    name: String(row.name),
    avoid: parseJson<string[]>(row.avoid, []),
    created_at: String(row.created_at),
  }));
}

/** 让 custom_exclusions 表与偏好快照保持一致（增、改、删） */
async function syncCustomExclusions(prefs: PreferencesSnapshot): Promise<void> {
  const desired: { kind: ExclusionKind; name: string; avoid: string[] }[] = [
    ...prefs.customDiets.map((name) => ({ kind: 'diet' as const, name, avoid: [] as string[] })),
    ...prefs.customDiseases.map((d) => ({
      kind: 'disease' as const,
      name: d.name,
      avoid: d.avoid,
    })),
  ];

  const existing = await listCustomExclusions();
  for (const row of existing) {
    if (!desired.some((d) => d.kind === row.kind && d.name === row.name)) {
      await removeCustomExclusion(row.kind, row.name);
    }
  }
  for (const item of desired) {
    await addCustomExclusion(item.kind, item.name, item.avoid);
  }
}

// ============ history_recipes ============

/** 写入一条历史记录（本地） */
export async function addLocalHistory(record: LocalHistoryRecord): Promise<void> {
  if (!isNativeSqlite()) {
    const rows = readWeb<LocalHistoryRecord[]>(WEB_KEYS.history, []);
    rows.unshift(record);
    writeWeb(WEB_KEYS.history, rows);
    return;
  }
  const db = await requireDb();
  await db.run(
    `INSERT INTO history_recipes (id, ingredients, plans, preferences, synced, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      record.id,
      JSON.stringify(record.ingredients),
      JSON.stringify(record.plans),
      JSON.stringify(record.preferences),
      record.synced ? 1 : 0,
      record.created_at,
    ]
  );
}

/** 历史记录列表（按时间倒序） */
export async function listLocalHistory(): Promise<LocalHistoryRecord[]> {
  if (!isNativeSqlite()) {
    const rows = readWeb<LocalHistoryRecord[]>(WEB_KEYS.history, []);
    return [...rows].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  }
  const db = await requireDb();
  const res = await db.query('SELECT * FROM history_recipes ORDER BY created_at DESC');
  return ((res.values ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    created_at: String(row.created_at),
    ingredients: parseJson<IngredientTag[]>(row.ingredients, []),
    plans: parseJson<RecipePlan[]>(row.plans, []),
    preferences: parseJson<PreferencesSnapshot>(row.preferences, {
      tastes: [],
      diets: [],
      diseases: [],
      customDiets: [],
      customDiseases: [],
    }),
    synced: Number(row.synced) === 1,
  }));
}

/** 标记某条本地历史已同步到云端 */
export async function markLocalHistorySynced(id: string): Promise<void> {
  if (!isNativeSqlite()) {
    const rows = readWeb<LocalHistoryRecord[]>(WEB_KEYS.history, []);
    writeWeb(
      WEB_KEYS.history,
      rows.map((r) => (r.id === id ? { ...r, synced: true } : r))
    );
    return;
  }
  const db = await requireDb();
  await db.run('UPDATE history_recipes SET synced = 1 WHERE id = ?', [id]);
}

/** 尚未同步到云端的历史记录（登录后补传用） */
export async function listUnsyncedHistory(): Promise<LocalHistoryRecord[]> {
  if (!isNativeSqlite()) {
    const rows = readWeb<LocalHistoryRecord[]>(WEB_KEYS.history, []);
    return rows.filter((r) => !r.synced);
  }
  const db = await requireDb();
  const res = await db.query('SELECT * FROM history_recipes WHERE synced = 0 ORDER BY created_at ASC');
  return ((res.values ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    created_at: String(row.created_at),
    ingredients: parseJson<IngredientTag[]>(row.ingredients, []),
    plans: parseJson<RecipePlan[]>(row.plans, []),
    preferences: parseJson<PreferencesSnapshot>(row.preferences, {
      tastes: [],
      diets: [],
      diseases: [],
      customDiets: [],
      customDiseases: [],
    }),
    synced: false,
  }));
}

/** 删除一条本地历史（CRUD 完整性） */
export async function deleteLocalHistory(id: string): Promise<void> {
  if (!isNativeSqlite()) {
    const rows = readWeb<LocalHistoryRecord[]>(WEB_KEYS.history, []);
    writeWeb(
      WEB_KEYS.history,
      rows.filter((r) => r.id !== id)
    );
    return;
  }
  const db = await requireDb();
  await db.run('DELETE FROM history_recipes WHERE id = ?', [id]);
}
