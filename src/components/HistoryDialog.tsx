import { useEffect, useState } from 'react';
import { ArrowLeft, History, Loader2, Soup as SoupIcon, Trash2, RotateCcw } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/EmptyState';
import { useAuth } from '@/context/AuthContext';
import type { HistoryRecord } from '@/lib/db';
import { listHistoryFor, deleteHistoryFor } from '@/lib/repo';

interface HistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 复用某条历史：把该记录的食材与方案填回首页 */
  onReuse?: (record: HistoryRecord) => void;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** 从一条历史记录中提取概要：方案一的前几道菜名 */
function summarize(record: HistoryRecord): string {
  const dishes = record.plans?.[0]?.dishes?.map((d) => d.name) ?? [];
  return dishes.length > 0 ? dishes.join('、') : '菜谱方案';
}

export function HistoryDialog({ open, onOpenChange, onReuse }: HistoryDialogProps) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [detail, setDetail] = useState<HistoryRecord | null>(null);

  const reload = () => {
    setLoading(true);
    setError(null);
    listHistoryFor(userId).then(({ records, error }) => {
      setRecords(records);
      setError(error);
      setLoading(false);
    });
  };

  useEffect(() => {
    if (!open) return;
    setDetail(null);
    reload();
  }, [open, userId]);

  const handleDelete = async (id: string) => {
    if (!window.confirm('确定删除这条历史记录吗？')) return;
    await deleteHistoryFor(userId, id);
    setDetail(null);
    reload();
  };

  const handleReuse = (record: HistoryRecord) => {
    onReuse?.(record);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} maxWidth="max-w-lg">
      {detail ? (
        /* ======== 详情视图 ======== */
        <div>
          <button
            onClick={() => setDetail(null)}
            className="mb-3 flex items-center gap-1 text-sm text-muted-foreground active:text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            返回列表
          </button>
          <h2 className="pr-8 text-lg font-semibold">{formatTime(detail.created_at)} 的菜谱</h2>

          {/* 偏好摘要 */}
          <div className="mt-3 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground space-y-1">
            {detail.preferences?.tastes?.length > 0 && <div>口味：{detail.preferences.tastes.join('、')}</div>}
            {(detail.preferences?.diets?.length > 0 || detail.preferences?.customDiets?.length > 0) && (
              <div>忌口：{[...detail.preferences.diets, ...detail.preferences.customDiets].join('、')}</div>
            )}
            {(detail.preferences?.diseases?.length > 0 || detail.preferences?.customDiseases?.length > 0) && (
              <div>
                疾病：{[...detail.preferences.diseases, ...detail.preferences.customDiseases.map((d) => d.name)].join('、')}
              </div>
            )}
          </div>

          {/* 食材 */}
          {detail.ingredients?.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-medium">识别食材</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {detail.ingredients.map((ing, i) => (
                  <span key={i} className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs text-emerald-700">
                    {ing.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 方案与菜品 */}
          <div className="mt-4 space-y-3">
            {detail.plans?.map((plan) => (
              <div key={plan.id} className="rounded-lg border border-border p-3">
                <div className="text-sm font-semibold">{plan.name}</div>
                <div className="mt-2 space-y-1">
                  {plan.dishes.map((dish) => (
                    <div key={dish.name} className="flex items-center gap-2 text-sm text-muted-foreground">
                      {dish.isSoup ? (
                        <SoupIcon className="h-3.5 w-3.5 text-amber-600" />
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full bg-primary/60" />
                      )}
                      <span className="text-foreground">{dish.name}</span>
                      <span className="text-xs">· {dish.difficulty} · {dish.duration}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* 操作按钮：复用 / 删除 */}
          <div className="mt-5 flex gap-3">
            <button
              onClick={() => handleReuse(detail)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-sm font-medium text-primary-foreground active:opacity-90"
            >
              <RotateCcw className="h-4 w-4" />
              照这套再来一次
            </button>
            <button
              onClick={() => void handleDelete(detail.id)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-red-50 px-4 py-2.5 text-sm font-medium text-red-600 active:bg-red-100"
            >
              <Trash2 className="h-4 w-4" />
              删除
            </button>
          </div>
        </div>
      ) : (
        /* ======== 列表视图 ======== */
        <div>
          <h2 className="flex items-center gap-2 pr-8 text-lg font-semibold">
            <History className="h-5 w-5 text-primary" />
            历史菜谱
          </h2>

          <div className="mt-4">
            {loading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : error ? (
              <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                加载失败：{error}
                <br />
                请确认已在 Supabase SQL Editor 执行 supabase/schema.sql 建表。
              </p>
            ) : records.length === 0 ? (
              <>
                <EmptyState onAction={() => onOpenChange(false)} />
                {!user && (
                  <p className="pb-2 text-center text-xs text-muted-foreground">
                    未登录时记录只保存在本机，登录后会自动同步到云端
                  </p>
                )}
              </>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border">
                {records.map((r) => (
                  <li key={r.id}>
                    <button
                      onClick={() => setDetail(r)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition active:bg-muted/60"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-foreground">{summarize(r)}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{formatTime(r.created_at)}</span>
                          {r.synced === false && (
                            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-700">
                              仅本机
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs text-primary">查看详情</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
