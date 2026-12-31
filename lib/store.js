// All state is one small JSON file in Vercel Blob storage: { places: [...] }.
// Writes only succeed if the file hasn't changed since it was read, so two people
// adding at the same moment can't create a duplicate or overwrite each other.
import { get, head, put, BlobNotFoundError, BlobPreconditionFailedError } from '@vercel/blob';

// Preview deployments get their own file, so testing never touches the real map.
const FILE = process.env.VERCEL_ENV === 'production' ? 'places.json' : 'places-preview.json';
const MAX_PLACES = 500;

export class NotConnected extends Error {}
export class Full extends Error {}

const blobStore = {
  async read() {
    if (!process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN) throw new NotConnected();
    const file = await get(FILE, { access: 'private', useCache: false });
    if (!file) return { places: [], etag: null };
    return { places: (await new Response(file.stream).json()).places, etag: file.blob.etag };
  },
  // The version tag has to come from head(): once the file is big enough to be
  // compressed, get() returns a changed tag that never matches on save.
  // Asking for it before reading is safe; a save in between just means a retry.
  async readForUpdate() {
    if (!process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN) throw new NotConnected();
    try {
      const { etag } = await head(FILE);
      return { places: (await this.read()).places, etag };
    } catch (err) {
      if (err instanceof BlobNotFoundError) return { places: [], etag: null };
      throw err;
    }
  },
  /** Returns false if someone else saved first. */
  async write(places, etag) {
    try {
      await put(FILE, JSON.stringify({ places }), {
        access: 'private',
        contentType: 'application/json',
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
      });
      return true;
    } catch (err) {
      if (err instanceof BlobPreconditionFailedError) return false;
      // Creating the very first file: fails if someone else just created it.
      if (!etag && (await this.read()).etag) return false;
      throw err;
    }
  },
};

// Local preview and tests only, see dev.js.
const memoryStore = {
  data: '[]',
  version: 0,
  async read() { return { places: JSON.parse(this.data), etag: this.version }; },
  readForUpdate() { return this.read(); },
  async write(places, etag) {
    if (etag !== this.version) return false;
    this.data = JSON.stringify(places);
    this.version += 1;
    return true;
  },
};

const store = process.env.STORE === 'memory' ? memoryStore : blobStore;

export const listPlaces = async () => (await store.read()).places;

/** Adds a place unless that city is already there. Returns { added, places }. */
export async function addPlace(place) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const { places, etag } = await store.readForUpdate();
    if (places.some((p) => p.id === place.id)) return { added: false, places };
    if (places.length >= MAX_PLACES) throw new Full();
    const next = [...places, place];
    if (await store.write(next, etag)) return { added: true, places: next };
    await new Promise((r) => setTimeout(r, 50 + Math.random() * 150 * (attempt + 1)));
  }
  throw new Error('Too many people saving at once');
}
