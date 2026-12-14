// Supabase 数据访问层：用户偏好 + 历史记录（云端）
import { supabase } from './supabase';
import type { IngredientTag, RecipePlan } from '@/types/types';

export interface CustomDisease {
  name: string;
  avoid: string[];
}

export interface PreferencesSnapshot {
  tastes: string[];
  diets: string[];
  diseases: string[];
  customDiets: string[];
  customDiseases: CustomDisease[];
}

export interface HistoryRecord {
  id: string;
  created_at: string;
  ingredients: IngredientTag[];
  plans: RecipePlan[];
  preferences: PreferencesSnapshot;
  /** false 表示仅存在于本机、尚未上传云端 */
  synced?: boolean;
}

/** 读取登录用户的偏好；无记录时返回 null */
export async function loadPreferences(userId: string): Promise<PreferencesSnapshot | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    console.warn('加载偏好失败:', error.message);
    return null;
  }
  if (!data) return null;
  const row = data as Record<string, unknown>;
  return {
    tastes: (row.tastes as string[]) ?? [],
    diets: (row.diets as string[]) ?? [],
    diseases: (row.diseases as string[]) ?? [],
    customDiets: (row.custom_diets as string[]) ?? [],
    customDiseases: (row.custom_diseases as CustomDisease[]) ?? [],
  };
}

/** 覆盖保存登录用户的偏好 */
export async function savePreferences(
  userId: string,
  prefs: PreferencesSnapshot
): Promise<void> {
  if (!supabase) return;
  const updatedAt = new Date().toISOString();
  const { error } = await supabase.from('user_preferences').upsert({
    user_id: userId,
    tastes: prefs.tastes,
    diets: prefs.diets,
    diseases: prefs.diseases,
    custom_diets: prefs.customDiets,
    custom_diseases: prefs.customDiseases,
    updated_at: updatedAt,
  });
  if (!error) return;

  // 兼容旧表结构（没有 tastes/diets/diseases 列）：退回只同步自定义忌口
  const fallback = await supabase.from('user_preferences').upsert({
    user_id: userId,
    custom_diets: prefs.customDiets,
    custom_diseases: prefs.customDiseases,
    updated_at: updatedAt,
  });
  if (fallback.error) console.warn('保存偏好失败:', fallback.error.message);
}

/** 写入一条云端历史记录；成功返回 true */
export async function saveHistory(
  userId: string,
  payload: {
    id?: string;
    ingredients: IngredientTag[];
    plans: RecipePlan[];
    preferences: PreferencesSnapshot;
  }
): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('recipe_history').insert({
    ...(payload.id ? { id: payload.id } : {}),
    user_id: userId,
    ingredients: payload.ingredients,
    plans: payload.plans,
    preferences: payload.preferences,
  });
  if (error) {
    // 23505 = 主键冲突：说明这条记录之前已经传上去了，视为成功
    if (error.code === '23505') return true;
    console.warn('保存历史记录失败:', error.message);
    return false;
  }
  return true;
}

/** 按时间倒序拉取当前用户的云端历史记录 */
export async function listHistory(
  userId: string
): Promise<{ records: HistoryRecord[]; error: string | null }> {
  if (!supabase) return { records: [], error: '未配置 Supabase' };
  const { data, error } = await supabase
    .from('recipe_history')
    .select('id, created_at, ingredients, plans, preferences')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) return { records: [], error: error.message };
  return { records: (data as HistoryRecord[]) ?? [], error: null };
}

/** 删除一条云端历史记录 */
export async function deleteHistory(userId: string, id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('recipe_history')
    .delete()
    .eq('user_id', userId)
    .eq('id', id);
  if (error) console.warn('删除云端历史失败:', error.message);
}

// ============================================
// 社区菜谱（community_recipes）
// ============================================

export interface CommunityRecipe {
  id: string;
  user_id: string;
  author: string;
  name: string;
  description: string;
  ingredients: string[];
  steps: string[];
  created_at: string;
}

/** 拉取社区菜谱（按时间倒序，最新 50 条），关键词过滤在前端本地做 */
export async function listCommunity(): Promise<{ recipes: CommunityRecipe[]; error: string | null }> {
  if (!supabase) return { recipes: [], error: '未配置 Supabase' };
  const { data, error } = await supabase
    .from('community_recipes')
    .select('id, user_id, author, name, description, ingredients, steps, created_at')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return { recipes: [], error: error.message };
  return { recipes: (data as CommunityRecipe[]) ?? [], error: null };
}

/** 发布一条社区菜谱，成功返回新记录 id */
export async function publishCommunity(payload: {
  user_id: string;
  author: string;
  name: string;
  description: string;
  ingredients: string[];
  steps: string[];
}): Promise<{ id: string | null; error: string | null }> {
  if (!supabase) return { id: null, error: '未配置 Supabase' };
  const { data, error } = await supabase
    .from('community_recipes')
    .insert(payload)
    .select('id')
    .single();
  if (error) return { id: null, error: error.message };
  return { id: (data as { id: string }).id, error: null };
}

/** 删除一条社区菜谱（仅作者本人） */
export async function deleteCommunity(userId: string, id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('community_recipes')
    .delete()
    .eq('user_id', userId)
    .eq('id', id);
  if (error) console.warn('删除社区菜谱失败:', error.message);
}
