/**
 * qolTools.ts - quality-of-life utilities for Armor Stand Studio. Zero dependencies, pure functions
 * (the share helpers use the browser/Node built-ins CompressionStream, Blob, btoa, TextEncoder).
 *
 *   1. Shareable links     encodeShare / decodeShare / sanitizeScene   (#s=<token>)
 *   2. Command length      commandLength / lengthStatus
 *   3. DisabledSlots       encodeDisabledSlots / decodeDisabledSlots + row/column/preset helpers
 */

/* ============================== 3. DisabledSlots ============================== */

export type SlotId = 'mainhand' | 'boots' | 'leggings' | 'chestplate' | 'helmet' | 'offhand';
export type LockActionId = 'remove' | 'replace' | 'place';
export type SlotLocks = Record<SlotId, Record<LockActionId, boolean>>;

/** Equipment slot indexes used by Minecraft's DisabledSlots (note: offhand is 5, armor is 1-4). */
export const SLOTS: ReadonlyArray<{ id: SlotId; label: string; index: number; armor: boolean }> = [
  { id: 'mainhand', label: 'Mainhand', index: 0, armor: false },
  { id: 'boots', label: 'Boots', index: 1, armor: true },
  { id: 'leggings', label: 'Leggings', index: 2, armor: true },
  { id: 'chestplate', label: 'Chestplate', index: 3, armor: true },
  { id: 'helmet', label: 'Helmet', index: 4, armor: true },
  { id: 'offhand', label: 'Offhand', index: 5, armor: false },
];
/** Bit for (slot, action) = 1 << (slot.index + shift). */
export const LOCK_ACTIONS: ReadonlyArray<{ id: LockActionId; label: string; short: string; shift: number }> = [
  { id: 'remove', label: 'Lock Remove/Take', short: 'Remove', shift: 0 },
  { id: 'replace', label: 'Lock Replace/Swap', short: 'Replace', shift: 8 },
  { id: 'place', label: 'Lock Place', short: 'Place', shift: 16 },
];

const bit = (slot: SlotId, action: LockActionId): number => {
  const s = SLOTS.find((x) => x.id === slot)!, a = LOCK_ACTIONS.find((x) => x.id === action)!;
  return 1 << (s.index + a.shift);
};
const maskOf = (slots: readonly SlotId[], actions: readonly LockActionId[]): number => {
  let m = 0;
  for (const s of slots) for (const a of actions) m |= bit(s, a);
  return m;
};
const ALL_SLOTS = SLOTS.map((s) => s.id), ARMOR_SLOTS = SLOTS.filter((s) => s.armor).map((s) => s.id), ALL_ACTIONS = LOCK_ACTIONS.map((a) => a.id);

/** Every bit the game defines (18 of 32): 0x3F3F3F. */
export const VALID_MASK = maskOf(ALL_SLOTS, ALL_ACTIONS);

export function emptyLocks(): SlotLocks {
  const o = {} as SlotLocks;
  for (const s of SLOTS) o[s.id] = { remove: false, replace: false, place: false };
  return o;
}
/** Checkbox matrix -> integer. Missing entries count as unlocked. */
export function encodeDisabledSlots(locks: Partial<Record<SlotId, Partial<Record<LockActionId, boolean>>>>): number {
  let m = 0;
  for (const s of SLOTS) for (const a of LOCK_ACTIONS) if (locks[s.id]?.[a.id]) m |= bit(s.id, a.id);
  return m;
}
/** Integer -> checkbox matrix. Bits the game does not use are ignored. */
export function decodeDisabledSlots(mask: number): SlotLocks {
  const m = normalizeDisabledSlots(mask), o = emptyLocks();
  for (const s of SLOTS) for (const a of LOCK_ACTIONS) o[s.id][a.id] = (m & bit(s.id, a.id)) !== 0;
  return o;
}
/** Any input -> a safe integer containing only meaningful bits (garbage becomes 0). */
export function normalizeDisabledSlots(v: unknown): number {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n)) return 0;
  return (Math.trunc(n) & VALID_MASK) >>> 0;
}
export type LockPreset = 'lockAll' | 'lockArmor' | 'clear';
export function presetMask(p: LockPreset): number {
  return p === 'lockAll' ? VALID_MASK : p === 'lockArmor' ? maskOf(ARMOR_SLOTS, ALL_ACTIONS) : 0;
}
export const rowMask = (slot: SlotId): number => maskOf([slot], ALL_ACTIONS);
export const columnMask = (action: LockActionId): number => maskOf(ALL_SLOTS, [action]);
export const isLocked = (mask: number, slot: SlotId, action: LockActionId): boolean => (mask & bit(slot, action)) !== 0;
export const setLock = (mask: number, slot: SlotId, action: LockActionId, on: boolean): number => (on ? mask | bit(slot, action) : mask & ~bit(slot, action)) >>> 0;
/** Row/column header click: fully locked -> clear it, otherwise lock all of it. */
export const toggleMask = (mask: number, group: number): number => ((mask & group) === group ? mask & ~group : mask | group) >>> 0;
/** "DisabledSlots:<int>" or "" when nothing is locked (the tag is omitted). */
export const disabledSlotsTag = (mask: number): string => { const m = normalizeDisabledSlots(mask); return m ? `DisabledSlots:${m}` : ''; };

/* ============================== 2. Command length ============================== */

export const CHAT_LIMIT = 256;
export const COMMAND_BLOCK_LIMIT = 32500;
export type LengthLevel = 'ok' | 'warn' | 'error';

/** chars = Java String length (what Minecraft counts); bytes = UTF-8 size. */
export function commandLength(cmd: string): { chars: number; bytes: number } {
  return { chars: cmd.length, bytes: new TextEncoder().encode(cmd).length };
}
export function lengthStatus(chars: number): { level: LengthLevel; label: string; hint: string } {
  if (chars > COMMAND_BLOCK_LIMIT) return { level: 'error', label: 'Exceeds Command Block Limit \u2014 Use .mcfunction', hint: `Over ${COMMAND_BLOCK_LIMIT.toLocaleString('en-US')} characters: not even a command block can hold it.` };
  if (chars > CHAT_LIMIT) return { level: 'warn', label: 'Requires Command Block', hint: `Over the ${CHAT_LIMIT}-character chat limit: paste it into a command block or a function file.` };
  return { level: 'ok', label: 'Fits in Chat', hint: `Within the ${CHAT_LIMIT}-character chat limit.` };
}

/* ============================== 1. Shareable links ============================== */

export interface Equipment { armor: string | null; trim: string | null; color: string; main: ToolItem | null; off: ToolItem | null; glint: boolean; skull: { src: string } | null }
export interface ToolItem { type: string; mat?: string }
export type Vec3 = [number, number, number];
export interface StandOpts { showArms: boolean; baseplate: boolean; invisible: boolean; small: boolean; noGravity: boolean; rotation: number; disabledSlots: number }
export interface SceneStand { name: string; offset: Vec3; opts: StandOpts; pose: Record<string, Vec3>; equipment: Equipment; keyframes: { tick: number; pose: Record<string, Vec3> }[] }
export interface Scene {
  v: 1; version: string; group: string; fullPose: boolean; includeEquipment: boolean;
  active: number; selected: string; anim: { ns: string; name: string; step: number; loop: boolean }; stands: SceneStand[];
}
/** What the app accepts; everything else in a shared link is dropped. */
export interface SceneSchema {
  versions: readonly string[]; armor: readonly string[]; trims: readonly string[]; colors: readonly string[];
  toolTypes: ReadonlyArray<{ id: string; mats: boolean }>; toolMats: readonly string[];
  poseKeys: readonly string[]; poseDefaults: Record<string, Vec3>;
}

const MAX_STANDS = 64, MAX_KEYFRAMES = 256, MAX_TICK = 72000, MAX_SKULL = 12000, MAX_JSON_BYTES = 1 << 20;

const num = (v: unknown, def: number, lo: number, hi: number): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
};
const bool = (v: unknown, def: boolean): boolean => (typeof v === 'boolean' ? v : def);
const str = (v: unknown, def: string, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max) : def);
const oneOf = <T extends string>(v: unknown, list: readonly T[], def: T): T => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : def);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const r2 = (n: number): number => Math.round(n * 100) / 100 + 0;
const tag = (v: unknown, def: string): string => str(v, def, 40).trim().replace(/[^A-Za-z0-9_.+\-]/g, '_') || def;
const slug = (v: unknown, def: string): string => str(v, def, 30).toLowerCase().replace(/[^a-z0-9_.\-]/g, '_') || def;

function cleanPose(raw: unknown, schema: SceneSchema): Record<string, Vec3> {
  const src = isObj(raw) ? raw : {}, out: Record<string, Vec3> = {};
  for (const k of schema.poseKeys) {
    const d = schema.poseDefaults[k], a = Array.isArray(src[k]) ? (src[k] as unknown[]) : [];
    out[k] = [0, 1, 2].map((i) => r2(num(a[i], d[i], -360, 360))) as Vec3;
  }
  return out;
}
function cleanTool(raw: unknown, schema: SceneSchema): ToolItem | null {
  if (!isObj(raw)) return null;
  const t = schema.toolTypes.find((x) => x.id === raw.type);
  if (!t) return null;
  return t.mats ? { type: t.id, mat: oneOf(raw.mat, schema.toolMats, schema.toolMats[0]) } : { type: t.id };
}
function cleanEquipment(raw: unknown, schema: SceneSchema): Equipment {
  const e = isObj(raw) ? raw : {};
  const skull = isObj(e.skull) && typeof e.skull.src === 'string' && e.skull.src.length > 0 && e.skull.src.length <= MAX_SKULL ? { src: e.skull.src } : null;
  return {
    armor: typeof e.armor === 'string' && schema.armor.includes(e.armor) ? e.armor : null,
    trim: typeof e.trim === 'string' && schema.trims.includes(e.trim) ? e.trim : null,
    color: oneOf(e.color, schema.colors, 'gold'),
    main: cleanTool(e.main, schema), off: cleanTool(e.off, schema), glint: bool(e.glint, false), skull,
  };
}

/** Validate untrusted input (a decoded link) and rebuild it from scratch with defaults for anything missing. */
export function sanitizeScene(raw: unknown, schema: SceneSchema): Scene | null {
  if (!isObj(raw)) return null;
  const list = Array.isArray(raw.stands) ? raw.stands.slice(0, MAX_STANDS) : [];
  const stands: SceneStand[] = list.filter(isObj).map((s, i) => {
    const o = isObj(s.opts) ? s.opts : {}, off = Array.isArray(s.offset) ? s.offset : [];
    const kfs = (Array.isArray(s.keyframes) ? s.keyframes.slice(0, MAX_KEYFRAMES) : []).filter(isObj)
      .map((k) => ({ tick: Math.round(num(k.tick, 0, 0, MAX_TICK)), pose: cleanPose(k.pose, schema) }));
    const byTick = new Map<number, (typeof kfs)[number]>(); kfs.forEach((k) => byTick.set(k.tick, k));
    return {
      name: str(s.name, `Stand ${i + 1}`, 60) || `Stand ${i + 1}`,
      offset: [0, 1, 2].map((j) => r2(num(off[j], 0, -512, 512))) as Vec3,
      opts: { showArms: bool(o.showArms, true), baseplate: bool(o.baseplate, true), invisible: bool(o.invisible, false), small: bool(o.small, false),
              noGravity: bool(o.noGravity, false), rotation: r2(num(o.rotation, 0, -180, 180)), disabledSlots: normalizeDisabledSlots(o.disabledSlots) },
      pose: cleanPose(s.pose, schema), equipment: cleanEquipment(s.equipment, schema),
      keyframes: [...byTick.values()].sort((a, b) => a.tick - b.tick),
    };
  });
  if (!stands.length) stands.push(sanitizeScene({ stands: [{}] }, schema)!.stands[0]);   // never hydrate an empty scene
  const an = isObj(raw.anim) ? raw.anim : {};
  return {
    v: 1, version: oneOf(raw.version, schema.versions, schema.versions[0]), group: tag(raw.group, 'statue_group'),
    fullPose: bool(raw.fullPose, false), includeEquipment: bool(raw.includeEquipment, false),
    active: Math.round(num(raw.active, 0, 0, stands.length - 1)), selected: oneOf(raw.selected, schema.poseKeys, 'Head' as string),
    anim: { ns: slug(an.ns, 'statue'), name: slug(an.name, 'anim'), step: Math.round(num(an.step, 0, 0, 200)), loop: bool(an.loop, true) },
    stands,
  };
}

/* ---- compression: raw deflate via CompressionStream, URL-safe base64, 1-char format prefix ---- */
const toB64Url = (bytes: Uint8Array): string => {
  let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (t: string): Uint8Array => {
  if (!/^[A-Za-z0-9_-]*$/.test(t)) throw new Error('Not a valid share token');
  const s = atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4));
  const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};
const hasStreams = (): boolean => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

/** Scene -> token. 'd' = deflate-raw, 'r' = uncompressed fallback for browsers without CompressionStream. */
export async function encodeShare(scene: Scene): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify(scene));
  if (!hasStreams()) return 'r' + toB64Url(data);
  const packed = new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  return 'd' + toB64Url(packed);
}
async function inflate(bytes: Uint8Array, maxBytes: number): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks: Uint8Array[] = []; let total = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    total += value.length; if (total > maxBytes) { await reader.cancel(); throw new Error('Shared link is too large'); }
    chunks.push(value);
  }
  const out = new Uint8Array(total); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
/** Token -> validated Scene. Throws on malformed/oversized/unsupported tokens (callers fall back to defaults). */
export async function decodeShare(token: string, schema: SceneSchema): Promise<Scene> {
  if (token.length < 2 || token.length > 400000) throw new Error('Not a valid share token');
  const kind = token[0], bytes = fromB64Url(token.slice(1));
  let json: Uint8Array;
  if (kind === 'r') json = bytes;
  else if (kind === 'd') { if (!hasStreams()) throw new Error('This browser cannot open compressed links'); json = await inflate(bytes, MAX_JSON_BYTES); }
  else throw new Error('Unknown share format');
  if (json.length > MAX_JSON_BYTES) throw new Error('Shared link is too large');
  const scene = sanitizeScene(JSON.parse(new TextDecoder().decode(json)), schema);
  if (!scene) throw new Error('Shared link has no scene');
  return scene;
}
/** "#s=abc" (or "s=abc") -> "abc", else null. */
export function readShareToken(hash: string): string | null {
  const t = new URLSearchParams(hash.replace(/^#/, '')).get('s');
  return t && t.length ? t : null;
}
export const shareHash = (token: string): string => `#s=${token}`;
