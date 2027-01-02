/**
 * armorStandCommand.ts
 * ---------------------------------------------------------------------------
 * Converts an internal ArmorStandState into a valid `/summon` command for
 * three Minecraft Java version tiers. Zero dependencies, pure functions.
 *
 *   '1.21.5+'        unified `equipment` tag, SNBT text components
 *   '1.20.5-1.21.4'  item components + ArmorItems/HandItems, JSON-string names
 *   '1.13-1.20.4'    classic `tag:{...}` item NBT, JSON-string names
 *
 * Adding a new tier = add a TierSerializer to TIERS and a McVersion literal.
 */

// ───────────────────────────── Public types ────────────────────────────────

export type Vec3 = readonly [number, number, number];

export type McVersion = '1.21.5+' | '1.20.5-1.21.4' | '1.13-1.20.4';
export const MC_VERSIONS: readonly McVersion[] = ['1.21.5+', '1.20.5-1.21.4', '1.13-1.20.4'];

export type PoseKey = 'Head' | 'Body' | 'LeftArm' | 'RightArm' | 'LeftLeg' | 'RightLeg';
export type EquipmentSlot = 'head' | 'chest' | 'legs' | 'feet' | 'mainhand' | 'offhand';

/** A text component. A plain string is shorthand for `{ text: string }`. */
export interface TextComponent {
  text: string;
  /** Named colour ("gold") or hex ("#ff8800"). */
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underlined?: boolean;
  strikethrough?: boolean;
  obfuscated?: boolean;
}

export interface TrimData {
  /** e.g. "coast" or "minecraft:coast" */
  pattern: string;
  /** e.g. "gold" or "minecraft:gold" */
  material: string;
}

/** Player-head owner: a username, or a base64 `textures` property value. */
export type HeadProfile =
  | { kind: 'username'; name: string }
  | { kind: 'texture'; value: string; /** optional dashed UUID; derived from `value` when absent (legacy tier needs one) */ id?: string };

export interface ItemStack {
  /** "diamond_sword" or "minecraft:diamond_sword" */
  id: string;
  /** Stack size, default 1. */
  count?: number;
  /** Dye colour as 0xRRGGBB (leather armor etc.). */
  dyedColor?: number;
  trim?: TrimData;
  /** Only meaningful for `player_head`. */
  profile?: HeadProfile;
}

export interface ArmorStandState {
  /** Summon coordinates; default ['~','~','~']. */
  position?: readonly [string | number, string | number, string | number];
  showArms?: boolean;
  /** true => NoBasePlate:1b (base plate hidden). */
  noBasePlate?: boolean;
  invisible?: boolean;
  small?: boolean;
  noGravity?: boolean;
  marker?: boolean;
  invulnerable?: boolean;
  /** DisabledSlots bitfield (1<<slot remove, 1<<(slot+8) replace, 1<<(slot+16) place); 0/absent omits the tag. */
  disabledSlots?: number;
  /** Yaw in degrees; 0 is omitted. */
  rotation?: number;
  customName?: string | TextComponent;
  customNameVisible?: boolean;
  /** Entity tags, e.g. ["statue_group"] (selectable with @e[tag=statue_group]). */
  tags?: readonly string[];
  /** Euler angles in degrees. Missing entries and entries equal to the vanilla default are omitted. */
  pose?: Partial<Record<PoseKey, Vec3>>;
  /** Empty or absent slots are omitted. */
  equipment?: Partial<Record<EquipmentSlot, ItemStack | null>>;
}

export interface GenerateOptions {
  /** Command word, default "summon" (e.g. "armor" for a custom server command). */
  verb?: string;
  /** Prefix the command with "/", default true. */
  leadingSlash?: boolean;
  /** Drop arm poses while showArms is false (they are invisible anyway), default true. */
  pruneHiddenArms?: boolean;
  /** Write all six pose arrays, even those equal to the vanilla default, default false. */
  fullPose?: boolean;
  /** Set false to emit only the stand and its pose/flags (no worn or held items), default true. */
  includeEquipment?: boolean;
}

// ───────────────────────────── SNBT primitives ─────────────────────────────

/** 12.5 -> "12.5f", 45 -> "45f", -0 / tiny noise -> "0f". Rounded to 4 decimals. */
export function fmtFloat(n: number): string {
  const r = Math.round(n * 1e4) / 1e4;
  return !Number.isFinite(r) || r === 0 ? '0f' : `${r}f`;
}

/** What a freshly summoned armor stand uses when `Pose` is absent (arms/legs are NOT zero in vanilla). */
export const VANILLA_POSE: Readonly<Record<PoseKey, Vec3>> = {
  Head: [0, 0, 0],
  Body: [0, 0, 0],
  LeftArm: [-10, 0, -10],
  RightArm: [-15, 0, 10],
  LeftLeg: [-1, 0, -1],
  RightLeg: [1, 0, 1],
};
const sameVec = (a: Vec3, b: Vec3): boolean => a.every((n, i) => fmtFloat(n) === fmtFloat(b[i]));
const fmtVec = (v: Vec3): string => `[${v.map(fmtFloat).join(',')}]`;

/** Strip control characters (they cannot be written portably across versions). */
const clean = (s: string): string => s.replace(/[\u0000-\u001f\u007f]/g, ' ');

/** "text" with \ and " escaped. */
const dq = (s: string): string => `"${clean(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** 'text' with \ and ' escaped (used to wrap JSON strings for legacy NBT). */
const sq = (s: string): string => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

const withNamespace = (id: string): string => (id.includes(':') ? id : `minecraft:${id}`);

/** Dashed or plain UUID -> signed int32 quad, as `[I;a,b,c,d]`. */
export function uuidToIntArray(uuid: string): string {
  const hex = uuid.replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) throw new Error(`Invalid UUID: ${uuid}`);
  const ints = [0, 8, 16, 24].map((i) => parseInt(hex.slice(i, i + 8), 16) | 0);
  return `[I;${ints.join(',')}]`;
}

/** Deterministic pseudo-UUID (4 x FNV-1a) so texture-only legacy heads still get a stable Id. */
function derivedIntArray(seed: string): string {
  const ints = [0x811c9dc5, 0x01000193, 0x9e3779b1, 0x85ebca6b].map((basis) => {
    let h = basis >>> 0;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193) >>> 0;
    return h | 0;
  });
  return `[I;${ints.join(',')}]`;
}

// ───────────────────────────── Text components ─────────────────────────────

const STYLE_KEYS = ['bold', 'italic', 'underlined', 'strikethrough', 'obfuscated'] as const;

function normText(c: string | TextComponent): TextComponent {
  return typeof c === 'string' ? { text: c } : c;
}

/** 1.21.5+: `{text:"Statue",color:"gold",bold:true}` */
function textSnbt(c: TextComponent): string {
  const parts = [`text:${dq(c.text)}`];
  if (c.color) parts.push(`color:${dq(c.color)}`);
  for (const k of STYLE_KEYS) if (c[k] !== undefined) parts.push(`${k}:${c[k] ? 'true' : 'false'}`);
  return `{${parts.join(',')}}`;
}

/** <=1.21.4: JSON wrapped in single quotes: `'{"text":"Statue","color":"gold"}'` */
function textJsonString(c: TextComponent): string {
  const o: Record<string, string | boolean> = { text: clean(c.text) };
  if (c.color) o.color = c.color;
  for (const k of STYLE_KEYS) if (c[k] !== undefined) o[k] = !!c[k];
  return sq(JSON.stringify(o));
}

// ───────────────────────────── Item serializers ────────────────────────────

const trimSnbt = (t: TrimData): string =>
  `{pattern:${dq(withNamespace(t.pattern))},material:${dq(withNamespace(t.material))}}`;

const dyeInt = (rgb: number): number => Math.max(0, Math.min(0xffffff, Math.trunc(rgb)));

/** 1.20.5+ player-head profile component value. */
function profileComponent(p: HeadProfile): string {
  if (p.kind === 'username') return `{name:${dq(p.name)}}`;
  const id = p.id ? `id:${uuidToIntArray(p.id)},` : '';
  return `{${id}properties:[{name:"textures",value:${dq(p.value)}}]}`;
}

/** Item with data components (1.20.5+). `count` is omitted when 1 (the default). */
function componentItem(s: ItemStack): string {
  const comps: string[] = [];
  if (s.dyedColor !== undefined) comps.push(`"minecraft:dyed_color":${dyeInt(s.dyedColor)}`);
  if (s.trim) comps.push(`"minecraft:trim":${trimSnbt(s.trim)}`);
  if (s.profile) comps.push(`"minecraft:profile":${profileComponent(s.profile)}`);
  const parts = [`id:${dq(withNamespace(s.id))}`];
  if (s.count !== undefined && s.count !== 1) parts.push(`count:${Math.max(1, Math.trunc(s.count))}`);
  if (comps.length) parts.push(`components:{${comps.join(',')}}`);
  return `{${parts.join(',')}}`;
}

/** Item with classic `tag:{...}` NBT (1.13 - 1.20.4). Trim needs 1.19.4+ and is ignored by older clients. */
function legacyItem(s: ItemStack): string {
  const tag: string[] = [];
  if (s.dyedColor !== undefined) tag.push(`display:{color:${dyeInt(s.dyedColor)}}`);
  if (s.trim) tag.push(`Trim:${trimSnbt(s.trim)}`);
  if (s.profile) {
    const p = s.profile;
    tag.push(
      p.kind === 'username'
        ? `SkullOwner:{Name:${dq(p.name)}}`
        : `SkullOwner:{Id:${p.id ? uuidToIntArray(p.id) : derivedIntArray(p.value)},Properties:{textures:[{Value:${dq(p.value)}}]}}`,
    );
  }
  const count = s.count === undefined ? 1 : Math.max(1, Math.trunc(s.count));
  return `{id:${dq(withNamespace(s.id))},Count:${count}b${tag.length ? `,tag:{${tag.join(',')}}` : ''}}`;
}

// ───────────────────────────── Version tiers ───────────────────────────────

type Slots = Partial<Record<EquipmentSlot, ItemStack | null>>;

interface TierSerializer {
  /** Right-hand side of `CustomName:`. */
  customName(c: TextComponent): string;
  /** Zero or more top-level tags describing worn/held items. */
  equipment(slots: Slots): string[];
}

/** 1.20.5 - 1.21.4: ArmorItems = [feet, legs, chest, head], HandItems = [mainhand, offhand]. */
function legacyListTags(slots: Slots, item: (s: ItemStack) => string): string[] {
  const at = (k: EquipmentSlot): string => (slots[k] ? item(slots[k] as ItemStack) : '{}');
  const tags: string[] = [];
  if (slots.feet || slots.legs || slots.chest || slots.head)
    tags.push(`ArmorItems:[${(['feet', 'legs', 'chest', 'head'] as const).map(at).join(',')}]`);
  if (slots.mainhand || slots.offhand) tags.push(`HandItems:[${at('mainhand')},${at('offhand')}]`);
  return tags;
}

const TIERS: Record<McVersion, TierSerializer> = {
  '1.21.5+': {
    customName: (c) => textSnbt(c),
    equipment(slots) {
      const order: EquipmentSlot[] = ['head', 'chest', 'legs', 'feet', 'mainhand', 'offhand'];
      const parts = order.filter((k) => slots[k]).map((k) => `${k}:${componentItem(slots[k] as ItemStack)}`);
      return parts.length ? [`equipment:{${parts.join(',')}}`] : [];
    },
  },
  '1.20.5-1.21.4': {
    customName: (c) => textJsonString(c),
    equipment: (slots) => legacyListTags(slots, componentItem),
  },
  '1.13-1.20.4': {
    customName: (c) => textJsonString(c),
    equipment: (slots) => legacyListTags(slots, legacyItem),
  },
};

// ───────────────────────────── Entry point ─────────────────────────────────

const POSE_ORDER: readonly PoseKey[] = ['Head', 'Body', 'LeftArm', 'RightArm', 'LeftLeg', 'RightLeg'];

/**
 * Build the full command string. Only values that differ from Minecraft's
 * defaults are written (pose arrays are compared with the vanilla default pose); an untouched stand yields `/summon minecraft:armor_stand ~ ~ ~`.
 */
export function generateCommand(state: ArmorStandState, version: McVersion, options: GenerateOptions = {}): string {
  const tier = TIERS[version];
  if (!tier) throw new Error(`Unsupported Minecraft version target: ${String(version)}`);
  const { verb = 'summon', leadingSlash = true, pruneHiddenArms = true, includeEquipment = true, fullPose = false } = options;

  const tags: string[] = [];
  const flag = (on: boolean | undefined, name: string): void => {
    if (on) tags.push(`${name}:1b`);
  };
  flag(state.showArms, 'ShowArms');
  flag(state.noBasePlate, 'NoBasePlate');
  flag(state.invisible, 'Invisible');
  flag(state.small, 'Small');
  flag(state.noGravity, 'NoGravity');
  flag(state.marker, 'Marker');
  flag(state.invulnerable, 'Invulnerable');
  const slots = Math.trunc(state.disabledSlots ?? 0) & 0x3f3f3f;
  if (slots > 0) tags.push(`DisabledSlots:${slots}`);

  if (state.rotation !== undefined && fmtFloat(state.rotation) !== '0f') tags.push(`Rotation:[${fmtFloat(state.rotation)}]`);

  if (state.tags && state.tags.length) tags.push(`Tags:[${state.tags.map(dq).join(',')}]`);

  if (state.customName !== undefined && normText(state.customName).text !== '')
    tags.push(`CustomName:${tier.customName(normText(state.customName))}`);
  flag(state.customNameVisible, 'CustomNameVisible');

  if (includeEquipment && state.equipment) tags.push(...tier.equipment(state.equipment));

  const pose = POSE_ORDER.filter((k) => {
    if (pruneHiddenArms && !state.showArms && (k === 'LeftArm' || k === 'RightArm')) return false;
    const v = state.pose?.[k];
    return fullPose || (!!v && !sameVec(v, VANILLA_POSE[k]));
  }).map((k) => `${k}:${fmtVec(state.pose?.[k] ?? VANILLA_POSE[k])}`);
  if (pose.length) tags.push(`Pose:{${pose.join(',')}}`);

  const pos = (state.position ?? ['~', '~', '~']).join(' ');
  return `${leadingSlash ? '/' : ''}${verb} minecraft:armor_stand ${pos}${tags.length ? ` {${tags.join(',')}}` : ''}`;
}
