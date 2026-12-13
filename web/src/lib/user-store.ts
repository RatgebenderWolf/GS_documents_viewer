import { useSyncExternalStore } from 'react';

/**
 * Persönliche Daten (Merkliste, zuletzt angesehen).
 *
 * Prototyp: im Browser des Geräts (localStorage). Nach Einführung der
 * Anmeldung kann eine serverseitige Implementierung dieselbe Schnittstelle
 * erfüllen – die Oberfläche bleibt unverändert.
 */
export interface UserStore {
  favorites(): string[];
  toggleFavorite(id: string): void;
  recent(): string[];
  addRecent(id: string): void;
  clearRecent(): void;
  subscribe(fn: () => void): () => void;
}

const FAV_KEY = 'gs.favorites';
const RECENT_KEY = 'gs.recent';
const MAX_RECENT = 20;

class LocalUserStore implements UserStore {
  private listeners = new Set<() => void>();
  private cache = new Map<string, string[]>();

  constructor() {
    // Änderungen aus anderen Tabs übernehmen
    window.addEventListener('storage', (e) => {
      if (e.key === FAV_KEY || e.key === RECENT_KEY) {
        this.cache.delete(e.key);
        this.emit();
      }
    });
  }

  private read(key: string): string[] {
    if (!this.cache.has(key)) {
      let v: string[] = [];
      try {
        const parsed = JSON.parse(localStorage.getItem(key) ?? '[]');
        if (Array.isArray(parsed)) v = parsed.filter((x) => typeof x === 'string');
      } catch {
        /* beschädigter Eintrag: ignorieren */
      }
      this.cache.set(key, v);
    }
    return this.cache.get(key)!;
  }

  private write(key: string, v: string[]) {
    this.cache.set(key, v);
    localStorage.setItem(key, JSON.stringify(v));
    this.emit();
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  favorites = () => this.read(FAV_KEY);
  toggleFavorite = (id: string) => {
    const f = this.favorites();
    this.write(FAV_KEY, f.includes(id) ? f.filter((x) => x !== id) : [id, ...f]);
  };
  recent = () => this.read(RECENT_KEY);
  addRecent = (id: string) => {
    const r = this.recent();
    if (r[0] === id) return;
    this.write(RECENT_KEY, [id, ...r.filter((x) => x !== id)].slice(0, MAX_RECENT));
  };
  clearRecent = () => this.write(RECENT_KEY, []);
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
}

export const userStore: UserStore = new LocalUserStore();

export function useFavorites(): string[] {
  return useSyncExternalStore(userStore.subscribe, userStore.favorites);
}
export function useRecent(): string[] {
  return useSyncExternalStore(userStore.subscribe, userStore.recent);
}
