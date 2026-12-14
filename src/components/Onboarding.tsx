import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, ListChecks, SlidersHorizontal } from 'lucide-react';

const STORAGE_KEY = 'today-eats:onboarding-read';

const STEPS = [
  {
    icon: Camera,
    title: '拍一张冰箱照片',
    desc: 'AI 自动识别里面的食材，不用一样样手输',
    tint: 'bg-primary/10 text-primary',
  },
  {
    icon: SlidersHorizontal,
    title: '设置口味和忌口',
    desc: '选好口味、饮食忌口和疾病忌口，菜谱会自动避开',
    tint: 'bg-emerald-500/10 text-emerald-700',
  },
  {
    icon: ListChecks,
    title: '生成三套菜单',
    desc: '勾选想做的菜，自动排出协同烹饪顺序，历史随时回看',
    tint: 'bg-amber-500/10 text-amber-700',
  },
];

/** 首次安装引导页：3 张可滑动卡片，localStorage 记录已读 */
export function Onboarding() {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [index, setIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);

  const finish = () => {
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // 隐私模式下无法写入，忽略即可
    }
    setOpen(false);
  };

  const go = (next: number) => {
    const target = Math.max(0, Math.min(STEPS.length - 1, next));
    setIndex(target);
    const el = trackRef.current;
    if (el) el.scrollTo({ left: el.clientWidth * target, behavior: 'smooth' });
  };

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[90] flex flex-col bg-[#FDFBF6]/95 backdrop-blur-lg">
      <div className="flex justify-end px-5 pt-5">
        <button
          type="button"
          onClick={finish}
          className="rounded-full px-3 py-1.5 text-xs text-muted-foreground active:bg-black/5"
        >
          跳过
        </button>
      </div>

      <div
        ref={trackRef}
        className="no-scrollbar flex flex-1 snap-x snap-mandatory overflow-x-auto overscroll-contain"
        onScroll={(e) => {
          const el = e.currentTarget;
          const current = Math.round(el.scrollLeft / el.clientWidth);
          if (current !== index) setIndex(current);
        }}
      >
        {STEPS.map((step) => (
          <div
            key={step.title}
            className="flex w-full shrink-0 snap-center flex-col items-center justify-center px-8 text-center"
          >
            <div className={`flex h-20 w-20 items-center justify-center rounded-[26px] ${step.tint}`}>
              <step.icon className="h-9 w-9" strokeWidth={1.8} />
            </div>
            <h2 className="mt-6 text-xl font-bold text-[#2A2521]">{step.title}</h2>
            <p className="mt-3 max-w-[280px] text-sm leading-6 text-[#6C635A]">{step.desc}</p>
          </div>
        ))}
      </div>

      <div className="px-8 pb-10">
        <div className="mb-6 flex justify-center gap-2">
          {STEPS.map((step, i) => (
            <button
              key={step.title}
              type="button"
              aria-label={`第 ${i + 1} 页`}
              onClick={() => go(i)}
              className={`h-2 rounded-full transition-all ${
                i === index ? 'w-6 bg-primary' : 'w-2 bg-black/15'
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => (index === STEPS.length - 1 ? finish() : go(index + 1))}
          className="w-full rounded-xl bg-primary py-3 text-sm font-medium text-primary-foreground shadow-md active:opacity-90"
        >
          {index === STEPS.length - 1 ? '开始使用' : '下一步'}
        </button>
      </div>
    </div>,
    document.body
  );
}
