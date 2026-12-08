import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";

import type { AttendanceStatus } from "../sessions/api";

export type EntryPerformance = "EXCELLENT" | "GOOD" | "WEAK";
export type EntryHomework = "DONE" | "INCOMPLETE" | "NOT_DONE" | "NO_HOMEWORK";
export type EntrySyncState = "pending" | "synced" | "error" | "conflict";

export type LocalEntry = {
  status: AttendanceStatus | null;
  performance: EntryPerformance | null;
  homework: EntryHomework | null;
  note: string;
  updatedAt: string | null;
};

export type ReporterDraft = {
  ownerId: string;
  classId: string;
  date: string;
  entries: Record<string, LocalEntry>;
  syncState: EntrySyncState;
  syncError: string | null;
  savedAt: string;
};

type DraftRow = {
  payload: string;
};

const DATABASE_NAME = "instrimate-reporter.db";
const WEB_PREFIX = "instrimate.reporter.draft.";
const WEB_CACHE_PREFIX = "instrimate.reporter.cache.";

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(DATABASE_NAME).then(async (db) => {
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS reporter_drafts (
          owner_id TEXT NOT NULL,
          class_id TEXT NOT NULL,
          report_date TEXT NOT NULL,
          payload TEXT NOT NULL,
          sync_state TEXT NOT NULL,
          saved_at TEXT NOT NULL,
          PRIMARY KEY (owner_id, class_id, report_date)
        );
        CREATE TABLE IF NOT EXISTS reporter_cache (
          owner_id TEXT NOT NULL,
          cache_key TEXT NOT NULL,
          payload TEXT NOT NULL,
          PRIMARY KEY (owner_id, cache_key)
        );
      `);
      return db;
    });
  }
  return databasePromise;
}

function draftStorageKey(ownerId: string, classId: string, date: string): string {
  return `${WEB_PREFIX}${ownerId}.${classId}.${date}`;
}

function cacheStorageKey(ownerId: string, key: string): string {
  return `${WEB_CACHE_PREFIX}${ownerId}.${key}`;
}

export async function getDraft(
  ownerId: string,
  classId: string,
  date: string,
): Promise<ReporterDraft | null> {
  if (Platform.OS === "web") {
    const raw = window.localStorage.getItem(draftStorageKey(ownerId, classId, date));
    return raw ? (JSON.parse(raw) as ReporterDraft) : null;
  }
  const db = await getDatabase();
  const row = await db.getFirstAsync<DraftRow>(
    `SELECT payload FROM reporter_drafts
     WHERE owner_id = ? AND class_id = ? AND report_date = ?`,
    ownerId,
    classId,
    date,
  );
  return row ? (JSON.parse(row.payload) as ReporterDraft) : null;
}

export async function saveDraft(draft: ReporterDraft): Promise<void> {
  if (Platform.OS === "web") {
    window.localStorage.setItem(
      draftStorageKey(draft.ownerId, draft.classId, draft.date),
      JSON.stringify(draft),
    );
    return;
  }
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO reporter_drafts
       (owner_id, class_id, report_date, payload, sync_state, saved_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(owner_id, class_id, report_date) DO UPDATE SET
       payload = excluded.payload,
       sync_state = excluded.sync_state,
       saved_at = excluded.saved_at`,
    draft.ownerId,
    draft.classId,
    draft.date,
    JSON.stringify(draft),
    draft.syncState,
    draft.savedAt,
  );
}

export async function getPendingDrafts(ownerId: string): Promise<ReporterDraft[]> {
  if (Platform.OS === "web") {
    const result: ReporterDraft[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (!key?.startsWith(`${WEB_PREFIX}${ownerId}.`)) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const draft = JSON.parse(raw) as ReporterDraft;
      if (draft.syncState === "pending" || draft.syncState === "error") result.push(draft);
    }
    return result;
  }
  const db = await getDatabase();
  const rows = await db.getAllAsync<DraftRow>(
    `SELECT payload FROM reporter_drafts
     WHERE owner_id = ? AND sync_state IN ('pending', 'error')
     ORDER BY saved_at ASC`,
    ownerId,
  );
  return rows.map(({ payload }) => JSON.parse(payload) as ReporterDraft);
}

export async function saveCachedData(
  ownerId: string,
  key: string,
  value: unknown,
): Promise<void> {
  const payload = JSON.stringify(value);
  if (Platform.OS === "web") {
    window.localStorage.setItem(cacheStorageKey(ownerId, key), payload);
    return;
  }
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO reporter_cache (owner_id, cache_key, payload)
     VALUES (?, ?, ?)
     ON CONFLICT(owner_id, cache_key) DO UPDATE SET payload = excluded.payload`,
    ownerId,
    key,
    payload,
  );
}

export async function getCachedData<T>(ownerId: string, key: string): Promise<T | null> {
  if (Platform.OS === "web") {
    const raw = window.localStorage.getItem(cacheStorageKey(ownerId, key));
    return raw ? (JSON.parse(raw) as T) : null;
  }
  const db = await getDatabase();
  const row = await db.getFirstAsync<DraftRow>(
    "SELECT payload FROM reporter_cache WHERE owner_id = ? AND cache_key = ?",
    ownerId,
    key,
  );
  return row ? (JSON.parse(row.payload) as T) : null;
}
