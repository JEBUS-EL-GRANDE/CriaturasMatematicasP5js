import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const OWNER_UID = 'owner-uid-test-123';
const OTHER_UID = 'other-user-uid-999';

const rawRules = readFileSync(resolve(import.meta.dirname, '../../firestore.rules'), 'utf8');
const testRules = rawRules.replace(
  "'REEMPLAZAR_CON_UID_DEL_PROPIETARIO'",
  `'${OWNER_UID}'`,
);

let testEnv: RulesTestEnvironment;

function parseHostPort(envVal: string | undefined, defaultHost: string, defaultPort: number) {
  if (!envVal) return { host: defaultHost, port: defaultPort };
  const [host, portStr] = envVal.split(':');
  return { host: host || defaultHost, port: Number(portStr || defaultPort) };
}

beforeAll(async () => {
  const { host, port } = parseHostPort(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1', 8080);
  testEnv = await initializeTestEnvironment({
    projectId: 'math-art-gallery-test',
    firestore: {
      host,
      port,
      rules: testRules,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'categories', 'funciones'), {
      id: 'funciones',
      name: 'Funciones',
      slug: 'funciones',
      order: 1,
      published: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'categories', 'oculta'), {
      id: 'oculta',
      name: 'Oculta',
      slug: 'oculta',
      order: 2,
      published: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'figures', 'lissajous-pub'), {
      id: 'lissajous-pub',
      name: 'Lissajous',
      categoryId: 'funciones',
      description: 'Curva armónica',
      code: 'function setup() { createCanvas(400, 300); }',
      thumbnailUrl: 'thumbnails/lissajous.svg',
      status: 'published',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'figures', 'borrador-sec'), {
      id: 'borrador-sec',
      name: 'Borrador secreto',
      categoryId: 'funciones',
      description: 'Solo propietario',
      code: 'function setup() { createCanvas(400, 300); }',
      thumbnailUrl: 'thumbnails/placeholder.svg',
      status: 'draft',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe('Firestore Security Rules · Galería de Arte Matemático', () => {
  it('a) Visitante no autenticado lee publicados, pero no borradores ni puede escribir', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();

    // Lectura permitida de publicados
    await assertSucceeds(getDoc(doc(anonDb, 'figures', 'lissajous-pub')));
    await assertSucceeds(getDoc(doc(anonDb, 'categories', 'funciones')));
    const pubFigs = await assertSucceeds(
      getDocs(query(collection(anonDb, 'figures'), where('status', '==', 'published'))),
    );
    expect(pubFigs.size).toBe(1);

    // Lectura sin filtro explícito o lectura directa de borrador denegada
    await assertFails(getDocs(collection(anonDb, 'figures')));
    await assertFails(getDoc(doc(anonDb, 'figures', 'borrador-sec')));
    await assertFails(getDoc(doc(anonDb, 'categories', 'oculta')));

    // Escrituras denegadas
    await assertFails(
      setDoc(doc(anonDb, 'figures', 'hack'), {
        id: 'hack',
        name: 'Hack',
        categoryId: 'funciones',
        description: '',
        code: 'setup()',
        thumbnailUrl: 'thumbnails/placeholder.svg',
        status: 'published',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(deleteDoc(doc(anonDb, 'figures', 'lissajous-pub')));
    await assertFails(deleteDoc(doc(anonDb, 'categories', 'funciones')));
  });

  it('b) Otro usuario autenticado tampoco puede leer borradores ni escribir', async () => {
    const otherDb = testEnv
      .authenticatedContext(OTHER_UID, { email: 'intruso@example.com', isAdmin: true })
      .firestore();

    await assertSucceeds(getDoc(doc(otherDb, 'figures', 'lissajous-pub')));
    await assertFails(getDoc(doc(otherDb, 'figures', 'borrador-sec')));
    await assertFails(getDocs(collection(otherDb, 'figures')));

    await assertFails(
      setDoc(doc(otherDb, 'categories', 'otra'), {
        id: 'otra',
        name: 'Otra',
        slug: 'otra',
        order: 3,
        published: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(otherDb, 'figures', 'lissajous-pub'), {
        name: 'Modificado por intruso',
      }),
    );
    await assertFails(deleteDoc(doc(otherDb, 'figures', 'lissajous-pub')));
  });

  it('c) Solo el UID del propietario puede administrar figuras, borradores y categorías válidas', async () => {
    const ownerDb = testEnv.authenticatedContext(OWNER_UID, { email: 'owner@example.com' }).firestore();

    // Puede leer borradores y listar todo
    await assertSucceeds(getDoc(doc(ownerDb, 'figures', 'borrador-sec')));
    const allFigs = await assertSucceeds(getDocs(collection(ownerDb, 'figures')));
    expect(allFigs.size).toBe(2);

    // Crear categoría y figura válida en batch
    const batch = writeBatch(ownerDb);
    batch.set(doc(ownerDb, 'categories', 'abstractas'), {
      id: 'abstractas',
      name: 'Figuras abstractas',
      slug: 'figuras-abstractas',
      order: 3,
      published: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(ownerDb, 'figures', 'rosa-maurer'), {
      id: 'rosa-maurer',
      name: 'Rosa de Maurer',
      categoryId: 'abstractas',
      description: 'Rosa polar',
      code: 'function setup() { createCanvas(300, 300); }',
      thumbnailUrl: 'thumbnails/rosa-maurer.svg',
      status: 'draft',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(batch.commit());

    // Actualizar figura a publicada
    await assertSucceeds(
      updateDoc(doc(ownerDb, 'figures', 'rosa-maurer'), {
        status: 'published',
        updatedAt: serverTimestamp(),
      }),
    );

    // Crear figura válida individual (setDoc)
    await assertSucceeds(
      setDoc(doc(ownerDb, 'figures', 'single-valid'), {
        id: 'single-valid',
        name: 'Figura Individual',
        categoryId: 'funciones',
        description: '',
        code: 'function setup() { createCanvas(300, 300); }',
        thumbnailUrl: 'thumbnails/placeholder.svg',
        status: 'published',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    // Rechaza base64 en thumbnailUrl (mayúsculas y minúsculas)
    await assertFails(
      setDoc(doc(ownerDb, 'figures', 'bad-thumb'), {
        id: 'bad-thumb',
        name: 'Bad',
        categoryId: 'funciones',
        description: '',
        code: 'setup()',
        thumbnailUrl: 'DATA:image/png;base64,iVBORw0KGgo=',
        status: 'published',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    // Rechaza campos no permitidos (como isAdmin)
    await assertFails(
      setDoc(doc(ownerDb, 'figures', 'extra-field'), {
        id: 'extra-field',
        name: 'Extra',
        categoryId: 'funciones',
        description: '',
        code: 'setup()',
        thumbnailUrl: 'thumbnails/placeholder.svg',
        status: 'published',
        isAdmin: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    // Rechaza referencia a categoría inexistente
    await assertFails(
      setDoc(doc(ownerDb, 'figures', 'broken-cat'), {
        id: 'broken-cat',
        name: 'Broken',
        categoryId: 'no-existe',
        description: '',
        code: 'setup()',
        thumbnailUrl: 'thumbnails/placeholder.svg',
        status: 'published',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    // Eliminar figura y categoría
    await assertSucceeds(deleteDoc(doc(ownerDb, 'figures', 'rosa-maurer')));
    await assertSucceeds(deleteDoc(doc(ownerDb, 'categories', 'abstractas')));
  });
});

