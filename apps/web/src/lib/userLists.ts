const KEY = 'morich_user_lists_v1';
export type UserLists = { watchLater: string[]; favTitles: string[]; favChannels: string[]; favServers: string[] };
export function getLists(): UserLists {
  try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); return { watchLater: d.watchLater || [], favTitles: d.favTitles || [], favChannels: d.favChannels || [], favServers: d.favServers || [] }; }
  catch { return { watchLater: [], favTitles: [], favChannels: [], favServers: [] }; }
}
export function toggleList(field: keyof UserLists, val: string): UserLists {
  const cur = getLists();
  const has = cur[field].includes(val);
  cur[field] = has ? cur[field].filter((x) => x !== val) : [val, ...cur[field]];
  try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch {}
  return cur;
}
