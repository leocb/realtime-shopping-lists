import { Check } from 'lucide-react';

type ItemThumbProps = {
  photoUrl: string | null;
  emoji: string;
  checked?: boolean;
};

export function ItemThumb({ photoUrl, emoji, checked = false }: ItemThumbProps) {
  return (
    <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-xl">
      {photoUrl ? (
        <img src={photoUrl} alt="" className="size-10 rounded-xl object-cover" />
      ) : (
        <span aria-hidden>{emoji}</span>
      )}
      {checked ? (
        <span
          className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-accent text-on-accent ring-2 ring-surface"
          aria-hidden
        >
          <Check size={12} />
        </span>
      ) : null}
    </span>
  );
}
