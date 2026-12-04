import fs from 'node:fs';
import path from 'node:path';

export interface GameToggleEntry {
  enabled: boolean;
  updatedAt: string;
}

export class GameConfigStore {
  private readonly gameIds: readonly string[];
  private readonly filePath?: string;
  private state: Record<string, GameToggleEntry> = {};

  constructor(gameIds: readonly string[], filePath?: string) {
    this.gameIds = gameIds;
    this.filePath = filePath;
    const now = new Date().toISOString();
    for (const id of gameIds) {
      this.state[id] = { enabled: true, updatedAt: now };
    }
    this.loadFromDisk();
  }

  getAll(): Record<string, GameToggleEntry> {
    const copy: Record<string, GameToggleEntry> = {};
    for (const id of this.gameIds) {
      copy[id] = { ...this.state[id] };
    }
    return copy;
  }

  isEnabled(gameId: string): boolean {
    if (!(gameId in this.state)) return false;
    return this.state[gameId].enabled;
  }

  setEnabled(gameId: string, enabled: boolean): GameToggleEntry {
    if (!this.gameIds.includes(gameId)) {
      throw new Error(`Unknown game: ${gameId}`);
    }
    const entry: GameToggleEntry = {
      enabled: Boolean(enabled),
      updatedAt: new Date().toISOString(),
    };
    this.state[gameId] = entry;
    this.saveToDisk();
    return { ...entry };
  }

  private loadFromDisk(): void {
    if (!this.filePath || !fs.existsSync(this.filePath)) return;
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, Partial<GameToggleEntry>>;
      for (const id of this.gameIds) {
        if (parsed[id] && typeof parsed[id].enabled === 'boolean') {
          this.state[id] = {
            enabled: parsed[id].enabled,
            updatedAt:
              typeof parsed[id].updatedAt === 'string'
                ? parsed[id].updatedAt
                : this.state[id].updatedAt,
          };
        }
      }
    } catch {
      // Ignore corrupt config file and keep defaults
    }
  }

  private saveToDisk(): void {
    if (!this.filePath) return;
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), 'utf8');
    } catch {
      // Ignore write failures on read-only filesystems
    }
  }
}
