import type { ButtonHTMLAttributes } from 'react';
import { LoaderCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  loading?: boolean;
};

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-accent text-on-accent shadow-[0_14px_30px_-16px_var(--accent)] hover:bg-accent-strong disabled:opacity-60',
  secondary: 'border border-line bg-surface text-ink backdrop-blur-xl hover:bg-surface-2',
  ghost: 'text-muted hover:bg-surface-2 hover:text-ink',
  danger: 'bg-tomato text-on-accent shadow-sm shadow-tomato/25 hover:opacity-90',
};

export function Button({
  variant = 'primary',
  loading = false,
  disabled,
  className = '',
  children,
  ...props
}: ButtonProps) {
  const { t } = useTranslation();

  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold transition-transform duration-150 active:scale-[0.98] disabled:pointer-events-none ${VARIANTS[variant]} ${className}`}
    >
      {loading ? (
        <LoaderCircle size={18} className="animate-spin" aria-label={t('status.loading')} />
      ) : null}
      {children}
    </button>
  );
}
