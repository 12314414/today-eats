import { useState } from 'react';
import { Palette, Check } from 'lucide-react';
import { THEME_OPTIONS } from '@/data/mock';
import { useTheme } from '@/context/ThemeContext';
import { Dialog, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export function ThemePicker() {
  const [open, setOpen] = useState(false);
  const { theme, setTheme } = useTheme();

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={cn(
          'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition',
          open ? 'bg-[#F6C453] text-[#4B433C] shadow-sm' : 'text-[#4B433C] active:text-primary'
        )}
      >
        <Palette className="h-4 w-4" />
        主题
      </button>

      {/* 屏幕居中的弹窗，避免下拉面板被屏幕边缘裁切 */}
      <Dialog open={open} onOpenChange={setOpen} maxWidth="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-primary" />
            选择背景配色
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          {THEME_OPTIONS.map((t) => {
            const active = theme === t.key;
            return (
              <button
                key={t.key}
                onClick={() => {
                  setTheme(t.key);
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition',
                  active
                    ? 'border-primary bg-primary/5'
                    : 'border-black/10 bg-white active:bg-secondary/70'
                )}
              >
                <span
                  className="h-7 w-7 shrink-0 rounded-full shadow-inner ring-1 ring-black/5"
                  style={{
                    background: `linear-gradient(135deg, ${t.colors[0]} 0%, ${t.colors[1]} 55%, ${t.colors[2]} 100%)`,
                  }}
                />
                <span className="flex-1 text-sm font-medium text-foreground">{t.label}</span>
                {active && <Check className="h-4 w-4 shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
      </Dialog>
    </>
  );
}
