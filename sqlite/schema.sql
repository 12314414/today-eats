-- ============================================================
-- 今天吃什么 · 本地 SQLite 建表语句（Android App 内）
-- 运行时由 src/lib/localdb.ts 自动执行，无需手动运行
-- 仅用于课程提交与查看结构
-- ============================================================

-- 1. 用户偏好：口味 / 饮食忌口 / 疾病忌口 / 自定义忌口（全局只有一行，id 固定为 1）
CREATE TABLE IF NOT EXISTS user_preferences (
  id              INTEGER PRIMARY KEY CHECK (id = 1),
  tastes          TEXT NOT NULL DEFAULT '[]',   -- string[]  口味偏好
  diets           TEXT NOT NULL DEFAULT '[]',   -- string[]  饮食忌口
  diseases        TEXT NOT NULL DEFAULT '[]',   -- string[]  疾病忌口
  custom_diets    TEXT NOT NULL DEFAULT '[]',   -- string[]  自定义饮食忌口
  custom_diseases TEXT NOT NULL DEFAULT '[]',   -- { name, avoid[] }[]  自定义疾病忌口
  updated_at      TEXT NOT NULL
);

-- 2. 历史菜谱：每次生成的三套方案 + 识别出的食材 + 时间
CREATE TABLE IF NOT EXISTS history_recipes (
  id          TEXT PRIMARY KEY,                 -- UUID（同时作为云端主键，避免重复）
  ingredients TEXT NOT NULL DEFAULT '[]',       -- { name, category }[]
  plans       TEXT NOT NULL DEFAULT '[]',       -- RecipePlan[]
  preferences TEXT NOT NULL DEFAULT '{}',       -- 生成时使用的偏好快照
  synced      INTEGER NOT NULL DEFAULT 0,       -- 0=仅本机 1=已同步 Supabase
  created_at  TEXT NOT NULL
);

-- 3. 自定义忌口：单条记录，支持增删改查
CREATE TABLE IF NOT EXISTS custom_exclusions (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL,                     -- 'diet' | 'disease'
  name       TEXT NOT NULL,
  avoid      TEXT NOT NULL DEFAULT '[]',        -- 疾病对应的忌口食材
  created_at TEXT NOT NULL,
  UNIQUE (kind, name)
);

CREATE INDEX IF NOT EXISTS idx_history_created_at ON history_recipes (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_exclusions_kind ON custom_exclusions (kind);
