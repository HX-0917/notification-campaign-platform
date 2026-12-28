import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import type { MobileCampaignSummary } from '../api/campaigns';

const WEB_STORAGE_KEY = 'notifyops_cached_campaigns_v1';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('notifyops_cache.db');
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS cached_campaigns (
          id TEXT PRIMARY KEY NOT NULL,
          payload TEXT NOT NULL,
          cached_at TEXT NOT NULL
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

export async function saveCampaignsToOfflineCache(campaigns: MobileCampaignSummary[]): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.setItem(WEB_STORAGE_KEY, JSON.stringify(campaigns));
    } catch {
      // Ignore web quota errors
    }
    return;
  }
  const db = await getDb();
  await db.execAsync('DELETE FROM cached_campaigns;');
  const now = new Date().toISOString();
  for (const c of campaigns) {
    await db.runAsync(
      'INSERT OR REPLACE INTO cached_campaigns (id, payload, cached_at) VALUES (?, ?, ?);',
      [c.id, JSON.stringify(c), now]
    );
  }
}

export async function loadCampaignsFromOfflineCache(): Promise<MobileCampaignSummary[]> {
  if (Platform.OS === 'web') {
    try {
      const raw = localStorage.getItem(WEB_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as MobileCampaignSummary[]) : [];
    } catch {
      return [];
    }
  }
  const db = await getDb();
  const rows = await db.getAllAsync<{ payload: string }>('SELECT payload FROM cached_campaigns;');
  return rows.map((r) => JSON.parse(r.payload) as MobileCampaignSummary);
}
