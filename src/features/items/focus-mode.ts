export function continuousFocusFallback(focusModes: string[] | undefined): 'continuous' | null {
  if (focusModes?.includes('single-shot')) return null;
  return focusModes?.includes('continuous') ? 'continuous' : null;
}
