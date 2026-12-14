import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const HOLD_DELAY_MS = 350;
const HOLD_REPEAT_MS = 70;
const HOLD_ESCALATE_MS = 1000;

function RepeatButton({
  dir,
  disabled,
  label,
  onStep,
}: {
  dir: -1 | 1;
  disabled: boolean;
  label: string;
  onStep: (dir: -1 | 1, amount: number) => boolean;
}) {
  const timer = useRef<number | null>(null);
  const escalate = useRef<number | null>(null);

  const stop = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (escalate.current !== null) window.clearTimeout(escalate.current);
    timer.current = null;
    escalate.current = null;
  };

  useEffect(() => stop, []);

  const begin = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.focus({ preventScroll: true });
    event.preventDefault();
    if (!onStep(dir, 1)) return;
    stop();
    let amount = 1;
    const escalateStep = () => {
      amount *= 2;
      escalate.current = window.setTimeout(escalateStep, HOLD_ESCALATE_MS);
    };
    const tick = () => {
      if (!onStep(dir, amount)) {
        stop();
        return;
      }
      timer.current = window.setTimeout(tick, HOLD_REPEAT_MS);
    };
    timer.current = window.setTimeout(tick, HOLD_DELAY_MS);
    escalate.current = window.setTimeout(escalateStep, HOLD_ESCALATE_MS);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      onPointerDown={begin}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onStep(dir, 1);
        }
      }}
      onContextMenu={(event) => event.preventDefault()}
      className="grid size-11 shrink-0 place-items-center rounded-2xl border border-line bg-surface text-ink transition-all active:scale-90 hover:bg-surface-2 disabled:opacity-40"
      style={{ touchAction: 'none', userSelect: 'none' }}
    >
      {dir < 0 ? <Minus size={24} aria-hidden /> : <Plus size={24} aria-hidden />}
    </button>
  );
}

type QuantityStepperProps = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
};

const decimals = (step: number): number => {
  const text = String(step);
  const dot = text.indexOf('.');
  return dot < 0 ? 0 : text.length - dot - 1;
};

export function QuantityStepper({
  value,
  onChange,
  min = 0.001,
  max = 9999,
  step = 1,
}: QuantityStepperProps) {
  const { t } = useTranslation();
  const current = useRef(value);

  useEffect(() => {
    current.current = value;
  }, [value]);

  const handle = (dir: -1 | 1, amount: number): boolean => {
    const factor = 10 ** decimals(step);
    const raw =
      dir > 0
        ? Math.min(max, current.current + step * amount)
        : Math.max(min, current.current - step * amount);
    const next = Math.round(raw * factor) / factor;
    if (next === current.current) return false;
    current.current = next;
    onChange(next);
    return true;
  };

  return (
    <div className="flex items-center gap-2">
      <RepeatButton dir={-1} disabled={value <= min} label={t('items.decrease')} onStep={handle} />
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        value={value}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next) && next > 0) {
            current.current = next;
            onChange(next);
          }
        }}
        aria-label={t('items.quantityLabel')}
        className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface px-3 text-center text-lg font-bold tabular-nums outline-none focus:border-accent"
      />
      <RepeatButton dir={1} disabled={value >= max} label={t('items.increase')} onStep={handle} />
    </div>
  );
}
