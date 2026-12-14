import type { RecipePlan } from '../types/types';
import { apiFetch, apiHeaders } from './api';

export interface GeneratePayload {
  ingredients: string[];
  tastes: string[];
  excludes: string[];
  diseases: string[];
}

const GENERATE_TIMEOUT = 120_000;

/** 调用后端接口，用大模型生成三套「三菜一汤」方案 */
export async function generateRecipes(payload: GeneratePayload): Promise<RecipePlan[]> {
  const resp = await apiFetch(
    '/api/generate-recipes',
    {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify(payload),
    },
    GENERATE_TIMEOUT
  );

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error ?? '菜谱生成失败，请稍后重试');
  }
  return data.plans as RecipePlan[];
}
