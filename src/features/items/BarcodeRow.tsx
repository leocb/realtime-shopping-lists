import type { ReactNode } from 'react';
import { Barcode, RefreshCw } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export function BarcodeRow({
  label,
  barcode,
  refreshLabel,
  refreshing,
  disabled = false,
  onRefresh,
  extraAction,
}: {
  label: string;
  barcode: string;
  refreshLabel: string;
  refreshing: boolean;
  disabled?: boolean;
  onRefresh?: (() => void) | undefined;
  extraAction?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface-2 px-3 py-2">
      <Barcode size={18} className="shrink-0 text-muted" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">{label}</p>
        <p className="truncate text-sm font-semibold tabular-nums">{barcode}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {onRefresh ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 px-2 text-xs"
            loading={refreshing}
            disabled={disabled}
            onClick={onRefresh}
          >
            <RefreshCw size={14} aria-hidden />
            {refreshLabel}
          </Button>
        ) : null}
        {extraAction}
      </div>
    </div>
  );
}
