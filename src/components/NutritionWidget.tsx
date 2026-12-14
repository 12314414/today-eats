import { useEffect, useRef, useState } from 'react';
import { BarChart3, X, Flame, Beef, Droplet, Wheat, Settings, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * 「今日营养摄入」折叠卡片
 * 默认：页头小方块（带累加数字角标）；展开：底部抽屉面板。
 * 进度条平滑加载动画；超过目标值变红并闪烁警告。
 * 数据来源：用户勾选菜品的 calories/protein/fat 累加。
 * 目标值可在面板内齿轮设置，存入 localStorage。
 */

// 默认每日目标（中国居民膳食营养素参考摄入量，轻体力活动中值）
const DEFAULT_GOALS = {
  calories: 2100,
  protein: 65,
  fat: 60,
  carbs: 300,
  fiber: 25,
};

const GOALS_KEY = 'today-eats:nutrition-goals';

interface StoredGoals {
  calories: number;
  protein: number;
  fat: number;
}

function loadGoals(): StoredGoals {
  try {
    const raw = localStorage.getItem(GOALS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        calories: Number(parsed.calories) || DEFAULT_GOALS.calories,
        protein: Number(parsed.protein) || DEFAULT_GOALS.protein,
        fat: Number(parsed.fat) || DEFAULT_GOALS.fat,
      };
    }
  } catch { /* ignore */ }
  return { ...DEFAULT_GOALS };
}

interface Props {
  /** 当前已累加的热量（kcal） */
  calories: number;
  /** 当前已累加的蛋白质（g） */
  protein: number;
  /** 当前已累加的脂肪（g） */
  fat: number;
}

export function NutritionWidget({ calories = 0, protein = 0, fat = 0 }: Props) {
  const [open, setOpen] = useState(false);
  const [animate, setAnimate] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [goals, setGoals] = useState<StoredGoals>(loadGoals);
  // 设置面板输入
  const [calInput, setCalInput] = useState(String(goals.calories));
  const [proteinInput, setProteinInput] = useState(String(goals.protein));
  const [fatInput, setFatInput] = useState(String(goals.fat));
  // 展开防抖：避免快速误触
  const openTimer = useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      const t = requestAnimationFrame(() => setAnimate(true));
      return () => cancelAnimationFrame(t);
    }
    setAnimate(false);
  }, [open]);

  useEffect(() => {
    return () => {
      if (openTimer.current) window.clearTimeout(openTimer.current);
    };
  }, []);

  const handleOpen = () => {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(() => {
      setShowSettings(false);
      setOpen(true);
    }, 200);
  };

  const handleClose = () => {
    setOpen(false);
    setShowSettings(false);
  };

  const saveGoals = () => {
    const next = {
      calories: Math.max(0, Number(calInput) || DEFAULT_GOALS.calories),
      protein: Math.max(0, Number(proteinInput) || DEFAULT_GOALS.protein),
      fat: Math.max(0, Number(fatInput) || DEFAULT_GOALS.fat),
    };
    setGoals(next);
    try {
      localStorage.setItem(GOALS_KEY, JSON.stringify(next));
    } catch { /* ignore */ }
    setShowSettings(false);
  };

  const rows = [
    {
      key: 'calories',
      label: '热量',
      unit: 'kcal',
      icon: Flame,
      color: '#F59E0B',
      amount: Math.round(calories),
      goal: goals.calories,
    },
    {
      key: 'protein',
      label: '蛋白质',
      unit: 'g',
      icon: Beef,
      color: '#3B82F6',
      amount: Math.round(protein),
      goal: goals.protein,
    },
    {
      key: 'fat',
      label: '脂肪',
      unit: 'g',
      icon: Droplet,
      color: '#10B981',
      amount: Math.round(fat),
      goal: goals.fat,
    },
    {
      key: 'carbs',
      label: '碳水',
      unit: 'g',
      icon: Wheat,
      color: '#8B5CF6',
      amount: Math.round((calories * 0.55) / 4), // 按热量 55% 估算
      goal: DEFAULT_GOALS.carbs,
    },
  ];

  return (
    <>
      {/* 默认状态：页头小方块，带数字角标 */}
      <button
        onClick={handleOpen}
        title="今日营养摄入"
        className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-[#4B433C] shadow-sm transition active:bg-white"
      >
        <BarChart3 className="h-4 w-4" />
        {calories > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
            {calories > 999 ? '999+' : calories}
          </span>
        )}
      </button>

      {/* 遮罩层：展开时半透明黑，不遮挡上传区的视觉 */}
      <div
        onClick={handleClose}
        className={cn(
          'fixed inset-0 z-[60] bg-black/40 backdrop-blur-[2px] transition-opacity duration-300',
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
      />

      {/* 底部抽屉：自适应高度，max-h-[80dvh] 可滚动；关闭时完全移出屏幕 */}
      <div
        className={cn(
          'fixed inset-x-0 bottom-0 z-[60] mx-auto max-h-[80dvh] max-w-3xl overflow-y-auto overscroll-contain rounded-t-3xl bg-white shadow-2xl transition-transform duration-300 ease-out',
          open ? 'translate-y-0' : 'translate-y-full pointer-events-none'
        )}
        aria-hidden={!open}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-black/15" />

        <div className="flex items-center justify-between px-5 pt-3">
          <h3 className="text-base font-semibold text-foreground">今日营养摄入</h3>
          <div className="flex items-center gap-2">
            {/* 齿轮设置 */}
            <button
              onClick={() => {
                setCalInput(String(goals.calories));
                setProteinInput(String(goals.protein));
                setFatInput(String(goals.fat));
                setShowSettings((v) => !v);
              }}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full transition',
                showSettings ? 'bg-primary/15 text-primary' : 'bg-black/5 text-foreground active:bg-black/10'
              )}
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              onClick={handleClose}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/5 text-foreground transition active:bg-black/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <p className="px-5 pt-1 text-xs text-muted-foreground">
          勾选菜品后自动累加；目标值可点击右上角齿轮修改
        </p>

        {/* 设置面板 */}
        {showSettings && (
          <div className="mx-5 mt-4 space-y-3 rounded-xl bg-secondary/50 p-4">
            <p className="text-xs font-medium text-foreground">每日目标值</p>
            {[
              { label: '热量 (kcal)', value: calInput, set: setCalInput },
              { label: '蛋白质 (g)', value: proteinInput, set: setProteinInput },
              { label: '脂肪 (g)', value: fatInput, set: setFatInput },
            ].map((f) => (
              <label key={f.label} className="flex items-center justify-between gap-3 text-xs">
                <span className="text-foreground">{f.label}</span>
                <input
                  type="number"
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  className="w-24 rounded-lg border border-input bg-background px-2 py-1.5 text-right text-xs outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
            ))}
            <button
              onClick={saveGoals}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary py-2 text-xs font-medium text-primary-foreground active:opacity-90"
            >
              <Check className="h-3.5 w-3.5" />
              保存目标
            </button>
          </div>
        )}

        {/* 进度条列表 */}
        <div className="space-y-4 px-5 pb-8 pt-4">
          {rows.map((row) => {
            const pct = Math.min((row.amount / row.goal) * 100, 100);
            const over = row.amount > row.goal;
            const barColor = over ? '#EF4444' : row.color;

            return (
              <div key={row.key}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                    <row.icon className="h-4 w-4" style={{ color: barColor }} />
                    {row.label}
                  </span>
                  <span className={cn('text-xs tabular-nums', over ? 'font-semibold text-red-500' : 'text-muted-foreground')}>
                    {row.amount} / {row.goal} {row.unit}
                    {over && ' ⚠️ 超标'}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/5">
                  <div
                    className={cn('h-full rounded-full transition-all duration-700 ease-out', over && 'animate-pulse')}
                    style={{
                      width: animate ? `${pct}%` : '0%',
                      backgroundColor: barColor,
                    }}
                  />
                </div>
              </div>
            );
          })}

          {calories === 0 && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              还没有勾选菜品，去「三菜一汤」勾选想吃的菜吧。
            </p>
          )}
        </div>
      </div>
    </>
  );
}
