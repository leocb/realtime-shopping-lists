export type DigestAction = 'added' | 'bought' | 'updated' | 'removed';

export type DigestEvent = {
  action: string;
  itemName: string;
  actorName: string;
};

export type DigestMessage = {
  title: string;
  body: string;
};

type DigestCopy = {
  title: (count: number, listName: string) => string;
  actions: Record<DigestAction, (itemName: string) => string>;
};

const COPY: Record<'en-US' | 'pt-BR', DigestCopy> = {
  'en-US': {
    title: (count, listName) =>
      count === 1 ? `1 change in ${listName}` : `${count} changes in ${listName}`,
    actions: {
      added: (name) => `added ${name}`,
      bought: (name) => `bought ${name}`,
      updated: (name) => `updated ${name}`,
      removed: (name) => `removed ${name}`,
    },
  },
  'pt-BR': {
    title: (count, listName) =>
      count === 1 ? `1 mudança em ${listName}` : `${count} mudanças em ${listName}`,
    actions: {
      added: (name) => `adicionou ${name}`,
      bought: (name) => `comprou ${name}`,
      updated: (name) => `atualizou ${name}`,
      removed: (name) => `removeu ${name}`,
    },
  },
};

export function digestMessage(
  locale: string,
  listName: string,
  events: DigestEvent[],
): DigestMessage {
  const copy = COPY[locale === 'pt-BR' ? 'pt-BR' : 'en-US'];
  const body = events
    .slice(-4)
    .map((change) => {
      const action = copy.actions[change.action as DigestAction] ?? copy.actions.updated;
      const text = action(change.itemName);
      return change.actorName ? `${change.actorName} ${text}` : text;
    })
    .join(', ');

  return { title: copy.title(events.length, listName), body };
}
