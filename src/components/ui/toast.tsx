import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

type ToastKind = 'error' | 'success' | 'info';

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastApi {
  show: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const STYLES: Record<ToastKind, { box: string; icon: typeof Info }> = {
  error: { box: 'border-rose-200 bg-rose-50 text-rose-800', icon: AlertCircle },
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-800', icon: CheckCircle2 },
  info: { box: 'border-border bg-white text-foreground', icon: Info },
};

/** 轻量 Toast：屏幕顶部居中，3 秒自动消失，可点击关闭 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const show = useCallback((message: string, kind: ToastKind = 'error') => {
    const id = ++seq.current;
    // 最多同时显示 3 条，避免刷屏
    setItems((prev) => [...prev, { id, message, kind }].slice(-3));
    window.setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4">
          {items.map((item) => {
            const { box, icon: Icon } = STYLES[item.kind];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setItems((prev) => prev.filter((t) => t.id !== item.id))}
                className={`pointer-events-auto flex max-w-md items-start gap-2 rounded-xl border px-4 py-3 text-sm shadow-lg backdrop-blur-sm animate-fade-in-up active:scale-[0.99] ${box}`}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="text-left leading-relaxed">{item.message}</span>
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast 必须在 ToastProvider 内使用');
  return ctx;
}
