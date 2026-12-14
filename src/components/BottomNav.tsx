import { Home, Search, User } from 'lucide-react';
import { cn } from '@/lib/utils';

export type TabKey = 'home' | 'search' | 'profile';

interface BottomNavProps {
  active: TabKey;
  onChange: (tab: TabKey) => void;
  homeBadge?: number; // 营养角标
}

export function BottomNav({ active, onChange, homeBadge = 0 }: BottomNavProps) {
  const tabs: { key: TabKey; label: string; icon: typeof Home }[] = [
    { key: 'home', label: '首页', icon: Home },
    { key: 'search', label: '搜索', icon: Search },
    { key: 'profile', label: '我的', icon: User },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-3xl border-t border-black/5 bg-white/90 backdrop-blur-lg">
      <div className="flex h-16 items-stretch justify-around">
        {tabs.map((tab) => {
          const isActive = active === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => onChange(tab.key)}
              className={cn(
                'relative flex flex-1 flex-col items-center justify-center gap-0.5 transition active:bg-black/5',
                isActive ? 'text-primary' : 'text-muted-foreground'
              )}
            >
              <div className="relative">
                <tab.icon className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.8} />
                {tab.key === 'home' && homeBadge > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-0.5 text-[8px] font-bold text-primary-foreground">
                    {homeBadge > 99 ? '99+' : homeBadge}
                  </span>
                )}
              </div>
              <span className={cn('text-[10px]', isActive && 'font-semibold')}>{tab.label}</span>
            </button>
          );
        })}
      </div>
      {/* iOS 安全区 */}
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
