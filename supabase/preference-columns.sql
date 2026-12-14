-- ============================================
-- 今天吃什么 · Supabase 偏好表扩展
-- 用途：让登录后也能同步「口味 / 饮食忌口 / 疾病忌口」，而不只是自定义忌口
-- 用法：Supabase 控制台 → SQL Editor → 粘贴本文件 → Run（只需执行一次）
-- 不执行也不影响使用：前端会自动退回到只同步自定义忌口
-- ============================================

alter table public.user_preferences
  add column if not exists tastes jsonb not null default '[]'::jsonb,
  add column if not exists diets jsonb not null default '[]'::jsonb,
  add column if not exists diseases jsonb not null default '[]'::jsonb;
