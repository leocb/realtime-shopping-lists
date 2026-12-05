export type Isle = {
  id: string;
  name: string;
  emoji: string;
};

export type Place = {
  id: string;
  ownerId: string;
  name: string;
  emoji: string;
  isles: Isle[];
};

export type PlaceDraft = {
  name: string;
  emoji: string;
  isles: Isle[];
};
