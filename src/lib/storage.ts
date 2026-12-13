import type {
  AppSettings,
  WorkbookDocumentMeta,
  WorkbookStudyState,
} from '../types/workbook';

const DB_NAME = 'FolioMedLocalDB';
const DB_VERSION = 1;
const STORE_DOCS = 'documents';
const STORE_BLOBS = 'pdfBlobs';
const STORE_STATES = 'studyStates';

const SETTINGS_KEY = 'foliomed_settings_v1';
const OPEN_TABS_KEY = 'foliomed_open_tabs_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'paper',
  dockPosition: 'bottom',
  dockAutoHide: false,
  defaultTapeColor: 'azure',
  snapPages: false,
  fitMode: 'page',
  rightPanelPinned: true,
  syncPanelToPage: true,
  showTopicHighlights: true,
};

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function loadOpenTabHashes(): string[] {
  try {
    const raw = localStorage.getItem(OPEN_TABS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((h): h is string => typeof h === 'string' && h.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function saveOpenTabHashes(hashes: string[]): void {
  try {
    localStorage.setItem(OPEN_TABS_KEY, JSON.stringify(hashes));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export async function computeSHA256(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DOCS)) {
        db.createObjectStore(STORE_DOCS, { keyPath: 'hash' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS, { keyPath: 'hash' });
      }
      if (!db.objectStoreNames.contains(STORE_STATES)) {
        db.createObjectStore(STORE_STATES, { keyPath: 'docHash' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function runTransaction<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDB().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const request = executor(store);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );
}

export async function listDocuments(): Promise<WorkbookDocumentMeta[]> {
  const docs = await runTransaction<WorkbookDocumentMeta[]>(
    STORE_DOCS,
    'readonly',
    (s) => s.getAll(),
  );
  return docs.sort((a, b) => b.lastOpenedAt - a.lastOpenedAt);
}

export async function getDocumentMeta(hash: string): Promise<WorkbookDocumentMeta | undefined> {
  return runTransaction<WorkbookDocumentMeta | undefined>(
    STORE_DOCS,
    'readonly',
    (s) => s.get(hash),
  );
}

export async function saveDocumentMeta(meta: WorkbookDocumentMeta): Promise<void> {
  await runTransaction(STORE_DOCS, 'readwrite', (s) => s.put(meta));
}

export async function savePdfBlob(hash: string, blob: Blob): Promise<void> {
  await runTransaction(STORE_BLOBS, 'readwrite', (s) => s.put({ hash, blob }));
}

export async function getPdfBlob(hash: string): Promise<Blob | null> {
  const record = await runTransaction<{ hash: string; blob: Blob } | undefined>(
    STORE_BLOBS,
    'readonly',
    (s) => s.get(hash),
  );
  return record?.blob ?? null;
}

export async function getStudyState(docHash: string): Promise<WorkbookStudyState | undefined> {
  return runTransaction<WorkbookStudyState | undefined>(
    STORE_STATES,
    'readonly',
    (s) => s.get(docHash),
  );
}

export async function listAllStudyStates(): Promise<WorkbookStudyState[]> {
  return runTransaction<WorkbookStudyState[]>(
    STORE_STATES,
    'readonly',
    (s) => s.getAll(),
  );
}

export async function saveStudyState(state: WorkbookStudyState): Promise<void> {
  await runTransaction(STORE_STATES, 'readwrite', (s) =>
    s.put({ ...state, updatedAt: Date.now() }),
  );
}

export async function deleteDocument(hash: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_DOCS, STORE_BLOBS, STORE_STATES], 'readwrite');
    tx.objectStore(STORE_DOCS).delete(hash);
    tx.objectStore(STORE_BLOBS).delete(hash);
    tx.objectStore(STORE_STATES).delete(hash);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function createEmptyStudyState(docHash: string): WorkbookStudyState {
  return {
    docHash,
    annotations: {
      strokes: [],
      stickyNotes: [],
      mnemonics: [],
    },
    occlusionMasks: [],
    spacedRepetitionStats: {},
    studyPacks: {},
    mcqProgress: {},
    bookmarkedPages: [],
    toc: [],
    updatedAt: Date.now(),
  };
}
