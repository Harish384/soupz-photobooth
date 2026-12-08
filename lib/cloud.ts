// =====================================================================
//  The cloud: Firebase Firestore, talked to with plain fetch() through
//  its REST API (ordinary web requests that send and receive JSON).
//  Each strip is one "document" in the "strips" collection:
//    strips/{id} = { version, grid, theme, quote, font,
//                    starter: { date, photos }, finisher: { date, photos } }
//  Photos are JPEG "data URLs" (an image written as text).
// =====================================================================

const PROJECT_ID = "soupz-photobooth";
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

/** One person's half as it is stored. */
export interface CloudHalf {
  date: string;
  photos: string[];
}

/** A whole strip as it is stored. Older strips have no grid (they were all 4 × 2). */
export interface CloudStrip {
  version?: string;
  grid?: string;
  theme?: string;
  quote?: string;
  font?: string;
  starter?: CloudHalf;
  finisher?: CloudHalf;
}

/** Create a new strip (the starter's half) under a new id. */
export async function createStrip(id: string, data: CloudStrip) {
  const res = await fetch(`${BASE}/strips?documentId=${id}`, {
    method: "POST",                                // POST = "create something"
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: toFields(data) }),
  });
  if (!res.ok) throw new Error(`upload failed (${res.status})`);
}

/** Load a strip. Returns null if there's no strip with that id. */
export async function getStrip(id: string): Promise<CloudStrip | null> {
  const res = await fetch(`${BASE}/strips/${id}`); // GET = "give me this"
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`load failed (${res.status})`);
  const doc = await res.json();
  return fromFields(doc.fields ?? {}) as CloudStrip;
}

/** Add the finisher's half. Nothing else in the strip changes. */
export async function addFinisher(id: string, half: CloudHalf) {
  const q = "updateMask.fieldPaths=finisher&currentDocument.exists=true";
  const res = await fetch(`${BASE}/strips/${id}?${q}`, {
    method: "PATCH",                               // PATCH = "change part of something"
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { finisher: toValue(half) } }),
  });
  if (!res.ok) throw new Error(`upload failed (${res.status})`);
}

/** A random id like "Kp3xQm8vRt2wZa" — long enough that nobody can guess it. */
export function randomId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/** Ids in links must look like this — anything else is rejected before we ask the database. */
export const isValidId = (id: string) => /^[A-Za-z0-9]{8,40}$/.test(id);

// ---------- Firestore labels every value with its type: "hi" → { stringValue: "hi" } ----------
type FsValue =
  | { stringValue: string }
  | { arrayValue: { values?: FsValue[] } }
  | { mapValue: { fields?: Record<string, FsValue> } }
  | { nullValue: null };

function toValue(v: unknown): FsValue {
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } };
  if (v && typeof v === "object") return { mapValue: { fields: toFields(v as Record<string, unknown>) } };
  return { nullValue: null };
}
function toFields(obj: object) {
  const fields: Record<string, FsValue> = {};
  for (const [key, v] of Object.entries(obj)) if (v !== undefined) fields[key] = toValue(v);
  return fields;
}
function fromValue(v: FsValue): unknown {
  if ("stringValue" in v) return v.stringValue;
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(fromValue);
  if ("mapValue" in v) return fromFields(v.mapValue.fields ?? {});
  return null;
}
function fromFields(fields: Record<string, FsValue>) {
  const obj: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(fields)) obj[key] = fromValue(v);
  return obj;
}
