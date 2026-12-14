export function Switch({
  checked,
  onCheckedChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
    >
      <span
        aria-hidden
        className={`relative grid h-7 w-12 items-center rounded-full border transition-colors ${
          checked ? 'border-accent bg-accent' : 'border-line bg-surface-2'
        }`}
      >
        <span
          className={`absolute left-1 size-5 rounded-full bg-on-accent shadow-sm transition-transform ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </span>
    </button>
  );
}
