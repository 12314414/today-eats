import { Camera } from 'lucide-react';

interface EmptyStateProps {
  /** 可选的操作按钮（例如关闭弹窗回到首页拍照） */
  onAction?: () => void;
}

/** 历史记录空状态：纯 CSS 画一只冒热气的碗 */
export function EmptyState({ onAction }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <div className="relative h-24 w-24" aria-hidden="true">
        <span className="absolute inset-0 rounded-full border-2 border-dashed border-primary/20" />
        {/* 蒸汽 */}
        <span className="steam absolute left-[40%] top-[20%] h-4 w-1 rounded-full bg-primary/30" />
        <span
          className="steam absolute left-[52%] top-[16%] h-5 w-1 rounded-full bg-primary/25"
          style={{ animationDelay: '0.8s' }}
        />
        {/* 碗口 */}
        <span className="absolute left-1/2 top-[50%] h-1.5 w-14 -translate-x-1/2 rounded-full bg-primary/20" />
        {/* 碗身 */}
        <span className="absolute left-1/2 top-[52%] h-8 w-14 -translate-x-1/2 rounded-b-[30px] rounded-t-[3px] border-2 border-t-0 border-primary/30 bg-white/70" />
        {/* 碗底 */}
        <span className="absolute bottom-[12%] left-1/2 h-1 w-7 -translate-x-1/2 rounded-full bg-primary/15" />
      </div>

      <p className="mt-5 text-sm font-medium text-foreground">还没有做过饭哦，快去拍张冰箱吧</p>
      <p className="mt-1.5 max-w-[240px] text-xs leading-relaxed text-muted-foreground">
        生成第一份菜单后，会自动保存在这里，方便随时回看
      </p>

      {onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow-sm active:opacity-90"
        >
          <Camera className="h-3.5 w-3.5" />
          去拍照
        </button>
      )}
    </div>
  );
}
