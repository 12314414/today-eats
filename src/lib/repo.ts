// ============================================================
// 统一数据层（本地优先 + 云端同步）
// 未登录：偏好与历史全部落在本地 SQLite（浏览器回退 localStorage）
// 已登录：写本地后同步 Supabase；登录时把本机未同步的历史补传
// ============================================================
import {
  loadPreferences as cloudLoadPreferences,
  savePreferences as cloudSavePreferences,
  saveHistory as cloudSaveHistory,
  listHistory as cloudListHistory,
  deleteHistory as cloudDeleteHistory,
  type HistoryRecord,
  type PreferencesSnapshot,
} from './db';
import {
  addLocalHistory,
  deleteLocalHistory,
  getLocalPreferences,
  listLocalHistory,
  listUnsyncedHistory,
  markLocalHistorySynced,
  setLocalPreferences,
  uid,
  type LocalHistoryRecord,
} from './localdb';
import type { IngredientTag, RecipePlan } from '@/types/types';

export const EMPTY_PREFERENCES: PreferencesSnapshot = {
  tastes: [],
  diets: [],
  diseases: [],
  customDiets: [],
  customDiseases: [],
};

export interface HistoryPayload {
  ingredients: IngredientTag[];
  plans: RecipePlan[];
  preferences: PreferencesSnapshot;
}

/** 读取偏好：本地优先；登录后以云端为准，云端为空则把本地推上去 */
export async function restorePreferences(
  userId: string | null
): Promise<PreferencesSnapshot> {
  let local = EMPTY_PREFERENCES;
  try {
    local = (await getLocalPreferences()) ?? EMPTY_PREFERENCES;
  } catch (err) {
    console.warn('读取本地偏好失败:', err);
  }

  if (!userId) return local;

  const cloud = await cloudLoadPreferences(userId);
  if (cloud) {
    try {
      await setLocalPreferences(cloud);
    } catch (err) {
      console.warn('写入本地偏好失败:', err);
    }
    return cloud;
  }

  await cloudSavePreferences(userId, local);
  return local;
}

/** 保存偏好：始终写本地，登录后再写云端 */
export async function persistPreferences(
  userId: string | null,
  prefs: PreferencesSnapshot
): Promise<void> {
  try {
    await setLocalPreferences(prefs);
  } catch (err) {
    console.warn('保存本地偏好失败:', err);
  }
  if (userId) await cloudSavePreferences(userId, prefs);
}

/** 保存一次生成结果：先落本地，登录用户同时传云端并标记已同步 */
export async function recordHistory(
  userId: string | null,
  payload: HistoryPayload
): Promise<void> {
  const record: LocalHistoryRecord = {
    id: uid(),
    created_at: new Date().toISOString(),
    ingredients: payload.ingredients,
    plans: payload.plans,
    preferences: payload.preferences,
    synced: false,
  };

  try {
    await addLocalHistory(record);
  } catch (err) {
    console.warn('保存本地历史失败:', err);
  }

  if (!userId) return;

  const ok = await cloudSaveHistory(userId, {
    id: record.id,
    ingredients: record.ingredients,
    plans: record.plans,
    preferences: record.preferences,
  });
  if (ok) {
    try {
      await markLocalHistorySynced(record.id);
    } catch (err) {
      console.warn('更新同步状态失败:', err);
    }
  }
}

/** 历史列表：未登录只看本机；登录后合并云端与本机未同步记录 */
export async function listHistoryFor(
  userId: string | null
): Promise<{ records: HistoryRecord[]; error: string | null }> {
  let local: LocalHistoryRecord[] = [];
  try {
    local = await listLocalHistory();
  } catch (err) {
    console.warn('读取本地历史失败:', err);
  }

  if (!userId) {
    return { records: local.map((r) => ({ ...r })), error: null };
  }

  const { records: cloud, error } = await cloudListHistory(userId);
  if (error) {
    // 云端不可用时仍展示本机记录，避免页面空白
    return { records: local.map((r) => ({ ...r })), error: null };
  }

  const seen = new Set(cloud.map((r) => r.id));
  const merged: HistoryRecord[] = [
    ...cloud.map((r) => ({ ...r, synced: true })),
    ...local.filter((r) => !seen.has(r.id)),
  ];
  merged.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  return { records: merged, error: null };
}

/** 登录后把本机未同步的历史补传到 Supabase */
export async function syncPendingToCloud(userId: string): Promise<void> {
  try {
    const pending = await listUnsyncedHistory();
    for (const record of pending) {
      const ok = await cloudSaveHistory(userId, {
        id: record.id,
        ingredients: record.ingredients,
        plans: record.plans,
        preferences: record.preferences,
      });
      if (ok) await markLocalHistorySynced(record.id);
    }
  } catch (err) {
    console.warn('历史记录同步失败:', err);
  }
}

/** 删除一条历史：本地必删；已登录则同时删云端 */
export async function deleteHistoryFor(
  userId: string | null,
  id: string
): Promise<void> {
  try {
    await deleteLocalHistory(id);
  } catch (err) {
    console.warn('删除本地历史失败:', err);
  }
  if (userId) await cloudDeleteHistory(userId, id);
}
