import groupsData from "@/public/data/groups.json";

export type Groups = Record<string, { name: string; enforcement_aliases?: string[] }>;

export const GROUPS: Groups = groupsData;

export const groupNameOf = (slug: string | undefined): string | undefined => (slug ? GROUPS[slug]?.name : undefined);
