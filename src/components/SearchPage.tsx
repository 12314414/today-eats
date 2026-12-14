import { useEffect, useMemo, useState } from 'react';
import { Search, ChefHat, Clock, ListChecks, Gauge, X, Plus, Upload, Trash2, CloudOff, Loader2 } from 'lucide-react';
import { listHistoryFor } from '@/lib/repo';
import { useAuth } from '@/context/AuthContext';
import {
  listCommunity,
  publishCommunity,
  deleteCommunity,
  type CommunityRecipe,
} from '@/lib/db';
import { useToast } from '@/components/ui/toast';
import type { Dish, RecipePlan } from '@/types/types';

/**
 * 搜索页：历史菜谱 + 真实云端社区菜谱
 * - 社区数据从 Supabase community_recipes 表读取
 * - 未登录可浏览，登录后可发布/删除自己的
 * - 本机旧 localStorage 数据单独分组「仅本机」展示，不混进社区
 */

interface SearchResult {
  dish: Dish;
  plan: RecipePlan;
  source: string;
}

// 本机旧社区数据（仅本机、他人不可见）
const COMMUNITY_KEY = 'today-eats:community-recipes';

interface LocalRecipe {
  id: string;
  name: string;
  desc: string;
  ingredients: string[];
  steps: string[];
  author: string;
  time: string;
}

function loadLocalCommunity(): LocalRecipe[] {
  try {
    const raw = localStorage.getItem(COMMUNITY_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

export function SearchPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [allPlans, setAllPlans] = useState<RecipePlan[]>([]);
  const [loaded, setLoaded] = useState(false);

  // 云端社区
  const [community, setCommunity] = useState<CommunityRecipe[]>([]);
  const [communityLoading, setCommunityLoading] = useState(false);
  const [communityError, setCommunityError] = useState<string | null>(null);

  // 本机旧数据（未登录时展示）
  const [localCommunity, setLocalCommunity] = useState<LocalRecipe[]>(loadLocalCommunity);

  // 发布弹窗
  const [publishOpen, setPublishOpen] = useState(false);
  const [form, setForm] = useState({ name: '', desc: '', ingredients: '', steps: '' });
  const [publishing, setPublishing] = useState(false);

  // 拉取云端社区（只拉一次，关键词过滤在本地做）
  const fetchCommunity = async () => {
    setCommunityLoading(true);
    setCommunityError(null);
    const { recipes, error } = await listCommunity();
    if (error) {
      setCommunityError(error);
    } else {
      setCommunity(recipes);
    }
    setCommunityLoading(false);
  };

  useEffect(() => {
    fetchCommunity();
  }, []);

  // 关键词搜索云端社区（本地过滤）
  const communityResults = useMemo<CommunityRecipe[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return community;
    return community.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        (r.ingredients ?? []).some((i) => i.toLowerCase().includes(q)) ||
        (r.steps ?? []).some((s) => s.toLowerCase().includes(q))
    );
  }, [query, community]);

  // 搜索历史菜谱
  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    listHistoryFor(user?.id ?? null).then(({ records }) => {
      if (cancelled) return;
      const plans = records.flatMap((r) => r.plans ?? []);
      setAllPlans(plans);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // 本地过滤，无需重新拉云端
  // 搜索历史菜谱用 planResults

  const planResults = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const out: SearchResult[] = [];
    for (const plan of allPlans) {
      for (const dish of plan.dishes) {
        const haystack = [
          dish.name,
          dish.description,
          ...(dish.ingredients ?? []),
          plan.name,
          plan.tagline,
          plan.nutritionTip,
        ]
          .join(' ')
          .toLowerCase();
        if (haystack.includes(q)) {
          out.push({ dish, plan, source: plan.name });
        }
      }
    }
    return out.slice(0, 50);
  }, [query, allPlans]);

  // 本机旧数据按关键词过滤
  const localResults = useMemo<LocalRecipe[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return localCommunity.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.desc.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.toLowerCase().includes(q))
    );
  }, [query, localCommunity]);

  const handlePublish = async () => {
    if (!user) {
      toast.show('请先登录后再发布');
      return;
    }
    if (!form.name.trim() || !form.steps.trim()) return;
    setPublishing(true);
    // 脱敏昵称：邮箱前缀
    const author = user.email?.split('@')[0] ?? `美食家#${String(user.id).slice(-4)}`;
    const { error } = await publishCommunity({
      user_id: user.id,
      author,
      name: form.name.trim(),
      description: form.desc.trim(),
      ingredients: form.ingredients.split(/[,，、\n]/).map((s) => s.trim()).filter(Boolean),
      steps: form.steps.split(/\n/).map((s) => s.trim()).filter(Boolean),
    });
    setPublishing(false);
    if (error) {
      toast.show(`发布失败：${error}，请稍后重试`);
      return;
    }
    toast.show('发布成功！社区已收录这道菜');
    setPublishOpen(false);
    setForm({ name: '', desc: '', ingredients: '', steps: '' });
    // 清掉本机这条（如果同名）
    if (localCommunity.length > 0) {
      setLocalCommunity((prev) => prev.filter((r) => r.name !== form.name.trim()));
      localStorage.setItem(COMMUNITY_KEY, JSON.stringify([]));
    }
    fetchCommunity();
  };

  const handleDelete = async (id: string) => {
    if (!user) return;
    await deleteCommunity(user.id, id);
    toast.show('已删除');
    fetchCommunity();
  };

  return (
    <div className="min-h-screen pb-24">
      {/* 搜索框 */}
      <div className="sticky top-0 z-10 border-b border-black/5 bg-white/90 px-4 py-3 backdrop-blur-lg">
        <div className="flex items-center gap-2 rounded-full bg-black/5 px-4 py-2.5">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索食材、菜品、社区菜谱"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-muted-foreground active:text-foreground">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="px-4 py-4">
        {!query.trim() ? (
          <div className="flex flex-col items-center gap-3 pt-20 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <ChefHat className="h-8 w-8 text-primary" />
            </div>
            <p className="text-sm text-muted-foreground">
              {loaded && allPlans.length === 0 && community.length === 0
                ? '还没有菜谱，先去首页拍张冰箱生成，或点右下角加号发布'
                : '输入关键词，搜索历史菜谱和社区菜谱'}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {['番茄', '虾仁', '低脂', '西兰花', '汤'].map((tag) => (
                <button
                  key={tag}
                  onClick={() => setQuery(tag)}
                  className="rounded-full bg-white px-3 py-1.5 text-xs text-muted-foreground shadow-sm active:bg-black/5"
                >
                  {tag}
                </button>
              ))}
            </div>
            {community.length > 0 && (
              <p className="mt-4 flex items-center gap-1 text-[10px] text-muted-foreground">
                <Upload className="h-3 w-3" />
                社区共 {community.length} 道菜
              </p>
            )}
            {localCommunity.length > 0 && (
              <p className="mt-2 text-[10px] text-amber-600">
                有 {localCommunity.length} 道仅本机、他人不可见
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {/* 云端社区 */}
            <section>
              <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold text-foreground">
                社区菜谱
                {communityLoading && <Loader2 className="h-3 w-3 animate-spin" />}
              </h3>
              {communityError ? (
                <div className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                  <CloudOff className="h-4 w-4" />
                  加载社区失败：{communityError}
                  <button onClick={() => fetchCommunity()} className="ml-auto font-medium underline">
                    重试
                  </button>
                </div>
              ) : communityResults.length === 0 ? (
                <p className="rounded-xl bg-black/5 p-3 text-xs text-muted-foreground">
                  {query ? '社区暂无匹配菜谱' : '社区还没有菜谱，来发第一道吧'}
                </p>
              ) : (
                <div className="space-y-3">
                  {communityResults.map((r) => (
                    <div key={r.id} className="rounded-2xl bg-white p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-semibold text-foreground">{r.name}</h4>
                          {r.description && (
                            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{r.description}</p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] text-purple-700">社区</span>
                          {user?.id === r.user_id && (
                            <button
                              onClick={() => handleDelete(r.id)}
                              className="flex h-6 w-6 items-center justify-center rounded-full bg-red-50 text-red-500 active:bg-red-100"
                              title="删除"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {(r.ingredients ?? []).slice(0, 6).map((ing) => (
                          <span key={ing} className="rounded-full bg-black/5 px-2 py-0.5 text-[10px] text-foreground">
                            {ing}
                          </span>
                        ))}
                      </div>
                      <p className="mt-2 text-[10px] text-muted-foreground">
                        {r.author} · {new Date(r.created_at).toLocaleDateString('zh-CN')}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 本机旧数据（仅本机） */}
            {localResults.length > 0 && (
              <section>
                <h3 className="mb-2 text-xs font-semibold text-amber-700">仅本机（他人不可见，{localResults.length}）</h3>
                <div className="space-y-3">
                  {localResults.map((r) => (
                    <div key={r.id} className="rounded-2xl border border-dashed border-amber-300 bg-amber-50 p-4">
                      <h4 className="text-sm font-semibold text-foreground">{r.name}</h4>
                      <p className="mt-1 text-xs text-muted-foreground">{r.desc}</p>
                      <p className="mt-2 text-[10px] text-amber-700">
                        本机保存 · 登录后可一键发布到社区
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 历史菜谱 */}
            <section>
              <h3 className="mb-2 text-xs font-semibold text-foreground">我的历史（{planResults.length}）</h3>
              {planResults.length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  没找到「{query}」相关的菜，换个关键词试试
                </div>
              ) : (
                <div className="space-y-3">
                  {planResults.map((r, i) => (
                    <button
                      key={`${r.source}-${r.dish.name}-${i}`}
                      onClick={() => setSelected(r)}
                      className="w-full rounded-2xl bg-white p-4 text-left shadow-sm transition active:scale-[0.98]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-foreground">{r.dish.name}</h4>
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{r.dish.description}</p>
                        </div>
                        {r.dish.isSoup && (
                          <span className="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] text-blue-700">汤</span>
                        )}
                      </div>
                      <div className="mt-2 flex items-center gap-3 text-[10px] text-muted-foreground">
                        <span className="flex items-center gap-0.5">
                          <Clock className="h-3 w-3" /> {r.dish.duration}
                        </span>
                        <span className="flex items-center gap-0.5">
                          <Gauge className="h-3 w-3" /> {r.dish.difficulty}
                        </span>
                        <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-primary">{r.source}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* 右下角圆形加号 FAB */}
      <button
        onClick={() => {
          if (!user) {
            toast.show('请先登录后再发布');
            return;
          }
          setPublishOpen(true);
        }}
        className="fixed bottom-24 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition active:scale-95"
        title="发布自己的菜单"
      >
        <Plus className="h-6 w-6" strokeWidth={2.5} />
      </button>

      {/* 发布弹窗 */}
      {publishOpen && (
        <div
          onClick={() => setPublishOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85dvh] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 pb-8"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-black/15" />
            <div className="relative pr-8">
              <h2 className="text-base font-bold text-foreground">发布自己的菜单</h2>
              <p className="mt-1 text-xs text-muted-foreground">发布后其他用户也能在社区搜到</p>
              <button
                onClick={() => setPublishOpen(false)}
                className="absolute right-0 top-0 flex h-7 w-7 items-center justify-center rounded-full bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="菜品名称（必填），如：番茄炒蛋"
                className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none"
              />
              <input
                value={form.desc}
                onChange={(e) => setForm({ ...form, desc: e.target.value })}
                placeholder="一句话描述，如：家常快手菜，酸甜开胃"
                className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none"
              />
              <input
                value={form.ingredients}
                onChange={(e) => setForm({ ...form, ingredients: e.target.value })}
                placeholder="食材，用逗号分隔，如：番茄,鸡蛋,葱"
                className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none"
              />
              <textarea
                value={form.steps}
                onChange={(e) => setForm({ ...form, steps: e.target.value })}
                placeholder="做法步骤，每行一步（必填）&#10;1. 番茄切块，鸡蛋打散&#10;2. 热油炒蛋盛出&#10;3. 炒番茄，加蛋翻炒"
                rows={6}
                className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none"
              />
              <button
                onClick={handlePublish}
                disabled={!form.name.trim() || !form.steps.trim() || publishing}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground transition active:opacity-90 disabled:opacity-50"
              >
                {publishing && <Loader2 className="h-4 w-4 animate-spin" />}
                {publishing ? '发布中…' : '发布到社区'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 历史菜品详情弹窗 */}
      {selected && (
        <div
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85dvh] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 pb-8"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-black/15" />
            <div className="relative pr-8">
              <h2 className="text-base font-bold text-foreground">{selected.dish.name}</h2>
              <p className="mt-1 text-xs text-muted-foreground">{selected.dish.description}</p>
              <button
                onClick={() => setSelected(null)}
                className="absolute right-0 top-0 flex h-7 w-7 items-center justify-center rounded-full bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <section>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <ListChecks className="h-3.5 w-3.5 text-primary" />
                  所需食材
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(selected.dish.ingredients ?? []).map((ing) => (
                    <span key={ing} className="rounded-full bg-black/5 px-2 py-0.5 text-xs text-foreground">
                      {ing}
                    </span>
                  ))}
                </div>
              </section>

              <section>
                <h4 className="mb-2 text-xs font-semibold text-foreground">做法步骤</h4>
                <ol className="space-y-2">
                  {(selected.dish.steps ?? []).map((step, i) => (
                    <li key={i} className="flex gap-2 text-xs leading-5 text-foreground">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                        {i + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              </section>

              {selected.dish.calories && (
                <section className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                  预估热量 {selected.dish.calories} kcal · 蛋白质 {selected.dish.protein ?? 0}g · 脂肪 {selected.dish.fat ?? 0}g
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
