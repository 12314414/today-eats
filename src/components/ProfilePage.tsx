import { useState } from 'react';
import { ChefHat, Flame, Beef, Droplet, LogOut, Mail, Lock, UserPlus, LogIn, ChevronRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

interface ProfilePageProps {
  calories: number;
  protein: number;
  fat: number;
}

/**
 * 「我的」页面：登录 / 用户信息 / 今日热量分析
 */
export function ProfilePage({ calories, protein, fat }: ProfilePageProps) {
  const { user, loading, signIn, signUp, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    if (!email || !password) {
      setError('请输入邮箱和密码');
      return;
    }
    setBusy(true);
    setError(null);
    const err = mode === 'signin' ? await signIn(email, password) : await signUp(email, password);
    setBusy(false);
    if (err) setError(err);
  };

  const nutritionRows = [
    { label: '热量', amount: calories, goal: 2100, color: 'bg-orange-500', unit: 'kcal' },
    { label: '蛋白质', amount: protein, goal: 65, color: 'bg-blue-500', unit: 'g' },
    { label: '脂肪', amount: fat, goal: 60, color: 'bg-green-500', unit: 'g' },
  ];

  return (
    <div className="min-h-screen pb-24">
      {/* 用户信息头 */}
      <div className="border-b border-black/5 bg-white/50 px-5 py-8">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <ChefHat className="h-8 w-8 text-primary" />
          </div>
          <div>
            {loading ? (
              <p className="text-sm text-muted-foreground">加载中…</p>
            ) : user ? (
              <>
                <h2 className="text-lg font-bold text-foreground">
                  {user.email?.split('@')[0] ?? '美食家'}
                </h2>
                <p className="text-xs text-muted-foreground">{user.email}</p>
              </>
            ) : (
              <>
                <h2 className="text-lg font-bold text-foreground">未登录</h2>
                <p className="text-xs text-muted-foreground">登录后同步历史与偏好到云端</p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 今日热量分析 */}
      <div className="px-4 py-5">
        <h3 className="mb-3 text-sm font-semibold text-foreground">今日营养摄入</h3>
        <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          {nutritionRows.map((row) => {
            const pct = Math.min((row.amount / row.goal) * 100, 100);
            const over = row.amount > row.goal;
            return (
              <div key={row.label}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{row.label}</span>
                  <span className={cn('tabular-nums', over && 'font-semibold text-red-500')}>
                    {row.amount} / {row.goal} {row.unit}
                    {over && ' ⚠️'}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-black/5">
                  <div
                    className={cn('h-full rounded-full transition-all duration-500', row.color, over && 'animate-pulse bg-red-500')}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
          {calories === 0 && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              回到首页勾选菜品后，这里会自动累加营养数据
            </p>
          )}
        </div>
      </div>

      {/* 登录 / 未登录 */}
      {!user && !loading && (
        <div className="px-4 py-4">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="mb-4 flex rounded-full bg-black/5 p-1">
              {(['signin', 'signup'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    setMode(m);
                    setError(null);
                  }}
                  className={cn(
                    'flex-1 rounded-full py-2 text-xs font-medium transition',
                    mode === m ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground'
                  )}
                >
                  {m === 'signin' ? '登录' : '注册'}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-2 rounded-xl border border-input bg-background px-3 py-2.5">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="邮箱"
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-input bg-background px-3 py-2.5">
                <Lock className="h-4 w-4 text-muted-foreground" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && void handleSubmit()}
                  placeholder="密码"
                  className="w-full bg-transparent text-sm outline-none"
                />
              </div>

              {error && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>
              )}

              <button
                onClick={() => void handleSubmit()}
                disabled={busy}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground transition active:opacity-90 disabled:opacity-50"
              >
                {mode === 'signin' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                {busy ? '请稍候…' : mode === 'signin' ? '登录' : '注册'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 已登录：退出 */}
      {user && (
        <div className="px-4 py-4">
          <button
            onClick={() => void signOut()}
            className="flex w-full items-center justify-between rounded-2xl bg-white p-4 text-sm shadow-sm transition active:bg-black/5"
          >
            <span className="flex items-center gap-2 text-foreground">
              <LogOut className="h-4 w-4 text-muted-foreground" />
              退出登录
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>
      )}

      {/* 营养图例 */}
      <div className="px-4 py-2">
        <div className="flex items-center justify-center gap-4 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1"><Flame className="h-3 w-3 text-orange-500" />热量</span>
          <span className="flex items-center gap-1"><Beef className="h-3 w-3 text-blue-500" />蛋白质</span>
          <span className="flex items-center gap-1"><Droplet className="h-3 w-3 text-green-500" />脂肪</span>
        </div>
      </div>
    </div>
  );
}
