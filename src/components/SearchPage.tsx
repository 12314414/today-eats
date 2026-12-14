import { useEffect, useMemo, useState } from 'react';
import { Search, ChefHat, Clock, ListChecks, Gauge, X, History } from 'lucide-react';
import { listHistoryFor } from '@/lib/repo';
import { useAuth } from '@/context/AuthContext';
import type { Dish, RecipePlan } from '@/types/types';

/**
 * 搜索页：从本机 + 云端真实历史记录中搜索食材/菜品/方案
 */

interface SearchResult {
  dish: Dish;
  plan: RecipePlan;
  source: string; // 方案名
}

export function SearchPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [allPlans, setAllPlans] = useState<RecipePlan[]>([]);
  const [loaded, setLoaded] = useState(false);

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

  const results = useMemo<SearchResult[]>(() => {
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

  return (
    <div className="min-h-screen pb-24">
      {/* 搜索框 */}
      <div className="sticky top-0 z-10 border-b border-black/5 bg-white/90 px-4 py-3 backdrop-blur-lg">
        <div className="flex items-center gap-2 rounded-full bg-black/5 px-4 py-2.5">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索食材、菜品，如：番茄、虾仁、低脂"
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
              {loaded && allPlans.length === 0
                ? '还没有生成过菜谱，先去首页拍张冰箱生成吧'
                : '输入关键词，在历史菜谱中搜索想学的菜'}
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
            {loaded && allPlans.length > 0 && (
              <p className="mt-4 flex items-center gap-1 text-[10px] text-muted-foreground">
                <History className="h-3 w-3" />
                已收录 {allPlans.length} 套历史菜谱
              </p>
            )}
          </div>
        ) : results.length === 0 ? (
          <div className="pt-20 text-center text-sm text-muted-foreground">
            没找到「{query}」相关的菜，换个关键词试试
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">找到 {results.length} 道菜</p>
            {results.map((r, i) => (
              <button
                key={`${r.source}-${r.dish.name}-${i}`}
                onClick={() => setSelected(r)}
                className="w-full rounded-2xl bg-white p-4 text-left shadow-sm transition active:scale-[0.98]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-foreground">{r.dish.name}</h3>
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
      </div>

      {/* 菜品详情弹窗 */}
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
