import { ASSETS } from '../types/cockpit';

export interface GalleryMediaItem {
  id: string;
  src: string;
  label: string;
  format: string;
  isUserUploaded?: boolean;
  createdAt: number;
}

export const GALLERY_UPDATED_EVENT = 'ds-gallery-updated';

const DB_NAME = 'ds_cockpit_gallery_db';
const STORE_NAME = 'media_items';
const DB_VERSION = 1;

// Built-in showcase items including an animated SVG/GIF-style pulse + cockpit photos
const DEFAULT_GALLERY_ITEMS: GalleryMediaItem[] = [
  {
    id: 'builtin-ds-logo',
    src: ASSETS.dsLogoSplash,
    label: 'Emblema DS Automobiles',
    format: 'JPEG',
    createdAt: 1,
  },
  {
    id: 'builtin-ds5-rear',
    src: ASSETS.dsCarRear,
    label: 'DS5 Traseira Sport',
    format: 'PNG',
    createdAt: 2,
  },
  {
    id: 'builtin-ds5-cockpit',
    src: ASSETS.page9CarCockpit,
    label: 'DS5 Cockpit Noturno',
    format: 'JPG',
    createdAt: 3,
  },
  {
    id: 'builtin-ds5-profile',
    src: ASSETS.page10CarProfile,
    label: 'DS5 Perfil Lateral',
    format: 'PNG',
    createdAt: 4,
  },
  {
    id: 'builtin-ds5-frame',
    src: ASSETS.cockpitCarFrame,
    label: 'Painel Multimídia DS5',
    format: 'JPG',
    createdAt: 5,
  },
  {
    id: 'builtin-ds5-speed',
    src: ASSETS.cockpitSpeedRef,
    label: 'Instrumentos DS5',
    format: 'JPG',
    createdAt: 6,
  },
];

function openGalleryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllGalleryItems(): Promise<GalleryMediaItem[]> {
  try {
    const db = await openGalleryDb();
    const userItems = await new Promise<GalleryMediaItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result || []) as Array<
          GalleryMediaItem & { blob?: Blob }
        >;
        const mapped = rows
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((row) => ({
            id: row.id,
            src: row.blob ? URL.createObjectURL(row.blob) : row.src,
            label: row.label,
            format: row.format,
            isUserUploaded: true,
            createdAt: row.createdAt,
          }));
        resolve(mapped);
      };
      req.onerror = () => reject(req.error);
    });
    return [...userItems, ...DEFAULT_GALLERY_ITEMS];
  } catch {
    return DEFAULT_GALLERY_ITEMS;
  }
}

export async function addGalleryFiles(files: FileList | File[]): Promise<GalleryMediaItem[]> {
  const list = Array.from(files);
  const added: GalleryMediaItem[] = [];

  for (const file of list) {
    const isImageLike =
      file.type.startsWith('image/') ||
      /\.(gif|png|jpe?g|webp|svg|bmp|avif|ico|tiff?)$/i.test(file.name);
    if (!isImageLike) continue;

    const extMatch = file.name.match(/\.([a-z0-9]+)$/i);
    const mimeSubtype = file.type.split('/')[1]?.split('+')[0];
    const format = (extMatch?.[1] || mimeSubtype || 'IMG').toUpperCase();
    const id = `user-img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const createdAt = Date.now();
    const label = file.name.replace(/\.[^.]+$/, '') || `Imagem ${format}`;

    try {
      const db = await openGalleryDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          id,
          label,
          format,
          blob: file,
          isUserUploaded: true,
          createdAt,
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Even if IndexedDB fails, keep the session ObjectURL
    }

    added.push({
      id,
      src: URL.createObjectURL(file),
      label,
      format,
      isUserUploaded: true,
      createdAt,
    });
  }

  if (added.length > 0) {
    window.dispatchEvent(new CustomEvent(GALLERY_UPDATED_EVENT));
  }
  return added;
}

export async function removeGalleryItem(id: string): Promise<void> {
  try {
    const db = await openGalleryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore DB errors
  }
  window.dispatchEvent(new CustomEvent(GALLERY_UPDATED_EVENT));
}
