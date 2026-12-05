import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDocs,
  getDocsFromServer,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { INITIAL_CATEGORIES, INITIAL_FIGURES } from '../data/seed-examples';
import type { Category, Figure, FigureStatus } from '../types/gallery';
import { LIMITS, slugify, validateCategoryInput, validateFigureInput } from './validation';

interface FirebaseClients {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let cachedClients: FirebaseClients | null = null;
let emulatorsConnected = false;

export function getFirebaseWebConfig() {
  return {
    apiKey: (import.meta.env.PUBLIC_FIREBASE_API_KEY || '').trim(),
    authDomain: (import.meta.env.PUBLIC_FIREBASE_AUTH_DOMAIN || '').trim(),
    projectId: (import.meta.env.PUBLIC_FIREBASE_PROJECT_ID || '').trim(),
    appId: (import.meta.env.PUBLIC_FIREBASE_APP_ID || '').trim(),
    messagingSenderId: (import.meta.env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '').trim(),
  };
}

export function isFirebaseConfigured(): boolean {
  const cfg = getFirebaseWebConfig();
  return Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
}

export function getConfiguredOwnerUid(): string {
  return (import.meta.env.PUBLIC_OWNER_UID || '').trim();
}

export function getFirebaseClients(): FirebaseClients {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Falta la configuración de Firebase (variables PUBLIC_FIREBASE_*). Revisa .env o las variables de GitHub Actions.',
    );
  }

  if (cachedClients) return cachedClients;

  const config = getFirebaseWebConfig();
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);

  if (!emulatorsConnected && import.meta.env.PUBLIC_USE_FIREBASE_EMULATORS === 'true') {
    const authUrl =
      import.meta.env.PUBLIC_FIREBASE_AUTH_EMULATOR_HOST || 'http://127.0.0.1:9099';
    const fsHostPort =
      import.meta.env.PUBLIC_FIREBASE_FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
    const [fsHost, fsPortRaw] = fsHostPort.split(':');
    const fsPort = Number(fsPortRaw || 8080);

    connectAuthEmulator(auth, authUrl, { disableWarnings: true });
    connectFirestoreEmulator(db, fsHost || '127.0.0.1', fsPort);
    emulatorsConnected = true;
  }

  cachedClients = { app, auth, db };
  return cachedClients;
}

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function mapCategory(id: string, data: Record<string, unknown>): Category {
  return {
    id,
    name: String(data.name ?? ''),
    slug: String(data.slug ?? id),
    order: typeof data.order === 'number' ? data.order : 0,
    published: Boolean(data.published),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapFigure(id: string, data: Record<string, unknown>): Figure {
  return {
    id,
    name: String(data.name ?? ''),
    categoryId: String(data.categoryId ?? ''),
    description: String(data.description ?? ''),
    code: String(data.code ?? ''),
    thumbnailUrl: String(data.thumbnailUrl ?? ''),
    status: data.status === 'draft' ? 'draft' : 'published',
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function sortCategories(items: Category[]): Category[] {
  return [...items].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'es'));
}

function sortFigures(items: Figure[]): Figure[] {
  return [...items].sort((a, b) => {
    const timeA = a.updatedAt?.getTime() ?? a.createdAt?.getTime() ?? 0;
    const timeB = b.updatedAt?.getTime() ?? b.createdAt?.getTime() ?? 0;
    if (timeB !== timeA) return timeB - timeA;
    return a.name.localeCompare(b.name, 'es');
  });
}

export function subscribePublishedCategories(
  onData: (categories: Category[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const { db } = getFirebaseClients();
  // Filtro explícito para cumplir con las Security Rules (las reglas no son filtros).
  const q = query(collection(db, 'categories'), where('published', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapCategory(d.id, d.data()));
      onData(sortCategories(items));
    },
    (err) => onError(err),
  );
}

export function subscribePublishedFigures(
  onData: (figures: Figure[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const { db } = getFirebaseClients();
  // Filtro explícito para cumplir con las Security Rules de lectura pública.
  const q = query(collection(db, 'figures'), where('status', '==', 'published'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapFigure(d.id, d.data()));
      onData(sortFigures(items));
    },
    (err) => onError(err),
  );
}

export function subscribeAllCategories(
  onData: (categories: Category[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const { db } = getFirebaseClients();
  return onSnapshot(
    collection(db, 'categories'),
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapCategory(d.id, d.data()));
      onData(sortCategories(items));
    },
    (err) => onError(err),
  );
}

export function subscribeAllFigures(
  onData: (figures: Figure[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const { db } = getFirebaseClients();
  return onSnapshot(
    collection(db, 'figures'),
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapFigure(d.id, d.data()));
      onData(sortFigures(items));
    },
    (err) => onError(err),
  );
}

export async function refreshAllFiguresFromServer(): Promise<Figure[]> {
  const { db } = getFirebaseClients();
  const snapshot = await getDocsFromServer(collection(db, 'figures'));
  return sortFigures(snapshot.docs.map((d) => mapFigure(d.id, d.data())));
}

export function observeAuthState(callback: (user: User | null) => void): Unsubscribe {
  const { auth } = getFirebaseClients();
  return onAuthStateChanged(auth, callback);
}

export async function signInOwner(email: string, password: string): Promise<User> {
  const { auth } = getFirebaseClients();
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function signOutOwner(): Promise<void> {
  const { auth } = getFirebaseClients();
  await signOut(auth);
}

function buildUniqueId(baseName: string, maxLen: number): string {
  const base = slugify(baseName) || 'elemento';
  const suffix = Math.random().toString(36).slice(2, 7);
  const trimmedBase = base.slice(0, Math.max(1, maxLen - suffix.length - 1));
  return `${trimmedBase}-${suffix}`;
}

export async function createCategory(input: {
  name: string;
  order: number;
  published: boolean;
}): Promise<string> {
  const validation = validateCategoryInput(input);
  if (!validation.valid) {
    throw new Error(Object.values(validation.errors)[0]);
  }

  const { db } = getFirebaseClients();
  const baseSlug = slugify(input.name);
  const existing = await getDocs(collection(db, 'categories'));
  const existingIds = new Set(existing.docs.map((d) => d.id));
  const id = existingIds.has(baseSlug)
    ? buildUniqueId(input.name, LIMITS.CATEGORY_ID_MAX)
    : baseSlug;

  await setDoc(doc(db, 'categories', id), {
    id,
    name: input.name.trim(),
    slug: baseSlug,
    order: input.order,
    published: input.published,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return id;
}

export async function updateCategory(
  id: string,
  input: { name: string; order: number; published: boolean },
): Promise<void> {
  const validation = validateCategoryInput(input);
  if (!validation.valid) {
    throw new Error(Object.values(validation.errors)[0]);
  }

  const { db } = getFirebaseClients();
  await updateDoc(doc(db, 'categories', id), {
    name: input.name.trim(),
    slug: slugify(input.name),
    order: input.order,
    published: input.published,
    updatedAt: serverTimestamp(),
  });
}

export async function reorderCategories(orderedCategories: Category[]): Promise<void> {
  const { db } = getFirebaseClients();
  const batch = writeBatch(db);
  orderedCategories.forEach((cat, index) => {
    batch.update(doc(db, 'categories', cat.id), {
      order: index + 1,
      updatedAt: serverTimestamp(),
    });
  });
  await batch.commit();
}

export async function deleteCategoryWithReassignment(
  categoryId: string,
  targetCategoryId: string | null,
  allFigures: Figure[],
): Promise<number> {
  const affected = allFigures.filter((fig) => fig.categoryId === categoryId);
  if (affected.length > 0 && (!targetCategoryId || targetCategoryId === categoryId)) {
    throw new Error(
      `La categoría tiene ${affected.length} figura(s) asociada(s). Reasígnalas a otra categoría antes de eliminarla.`,
    );
  }

  const { db } = getFirebaseClients();
  const batch = writeBatch(db);

  for (const fig of affected) {
    batch.update(doc(db, 'figures', fig.id), {
      categoryId: targetCategoryId,
      updatedAt: serverTimestamp(),
    });
  }

  batch.delete(doc(db, 'categories', categoryId));
  await batch.commit();
  return affected.length;
}

export async function saveFigure(input: {
  id?: string;
  name: string;
  categoryId: string;
  description: string;
  code: string;
  thumbnailUrl: string;
  status: FigureStatus;
}): Promise<string> {
  const validation = validateFigureInput(input);
  if (!validation.valid) {
    throw new Error(Object.values(validation.errors)[0]);
  }

  const { db } = getFirebaseClients();
  const payload = {
    name: input.name.trim(),
    categoryId: input.categoryId.trim(),
    description: input.description.trim(),
    code: input.code,
    thumbnailUrl: input.thumbnailUrl.trim(),
    status: input.status,
    updatedAt: serverTimestamp(),
  };

  if (input.id) {
    await updateDoc(doc(db, 'figures', input.id), payload);
    return input.id;
  }

  const newId = buildUniqueId(input.name, LIMITS.FIGURE_ID_MAX);
  await setDoc(doc(db, 'figures', newId), {
    id: newId,
    ...payload,
    createdAt: serverTimestamp(),
  });
  return newId;
}

export async function removeFigure(figureId: string): Promise<void> {
  const { db } = getFirebaseClients();
  await deleteDoc(doc(db, 'figures', figureId));
}

export async function seedInitialContent(): Promise<{
  categoriesAdded: number;
  figuresAdded: number;
}> {
  const { db } = getFirebaseClients();
  const [catSnap, figSnap] = await Promise.all([
    getDocs(collection(db, 'categories')),
    getDocs(collection(db, 'figures')),
  ]);

  const existingCats = new Set(catSnap.docs.map((d) => d.id));
  const existingFigs = new Set(figSnap.docs.map((d) => d.id));

  const batch = writeBatch(db);
  let categoriesAdded = 0;
  let figuresAdded = 0;

  for (const cat of INITIAL_CATEGORIES) {
    if (!existingCats.has(cat.id)) {
      batch.set(doc(db, 'categories', cat.id), {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      categoriesAdded += 1;
    }
  }

  for (const fig of INITIAL_FIGURES) {
    if (!existingFigs.has(fig.id)) {
      batch.set(doc(db, 'figures', fig.id), {
        ...fig,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      figuresAdded += 1;
    }
  }

  if (categoriesAdded > 0 || figuresAdded > 0) {
    await batch.commit();
  }

  return { categoriesAdded, figuresAdded };
}
