var QOL = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/qolTools.ts
  var qolTools_exports = {};
  __export(qolTools_exports, {
    CHAT_LIMIT: () => CHAT_LIMIT,
    COMMAND_BLOCK_LIMIT: () => COMMAND_BLOCK_LIMIT,
    LOCK_ACTIONS: () => LOCK_ACTIONS,
    SLOTS: () => SLOTS,
    VALID_MASK: () => VALID_MASK,
    columnMask: () => columnMask,
    commandLength: () => commandLength,
    decodeDisabledSlots: () => decodeDisabledSlots,
    decodeShare: () => decodeShare,
    disabledSlotsTag: () => disabledSlotsTag,
    emptyLocks: () => emptyLocks,
    encodeDisabledSlots: () => encodeDisabledSlots,
    encodeShare: () => encodeShare,
    isLocked: () => isLocked,
    lengthStatus: () => lengthStatus,
    normalizeDisabledSlots: () => normalizeDisabledSlots,
    presetMask: () => presetMask,
    readShareToken: () => readShareToken,
    rowMask: () => rowMask,
    sanitizeScene: () => sanitizeScene,
    setLock: () => setLock,
    shareHash: () => shareHash,
    toggleMask: () => toggleMask
  });
  var SLOTS = [
    { id: "mainhand", label: "Mainhand", index: 0, armor: false },
    { id: "boots", label: "Boots", index: 1, armor: true },
    { id: "leggings", label: "Leggings", index: 2, armor: true },
    { id: "chestplate", label: "Chestplate", index: 3, armor: true },
    { id: "helmet", label: "Helmet", index: 4, armor: true },
    { id: "offhand", label: "Offhand", index: 5, armor: false }
  ];
  var LOCK_ACTIONS = [
    { id: "remove", label: "Lock Remove/Take", short: "Remove", shift: 0 },
    { id: "replace", label: "Lock Replace/Swap", short: "Replace", shift: 8 },
    { id: "place", label: "Lock Place", short: "Place", shift: 16 }
  ];
  var bit = (slot, action) => {
    const s = SLOTS.find((x) => x.id === slot), a = LOCK_ACTIONS.find((x) => x.id === action);
    return 1 << s.index + a.shift;
  };
  var maskOf = (slots, actions) => {
    let m = 0;
    for (const s of slots) for (const a of actions) m |= bit(s, a);
    return m;
  };
  var ALL_SLOTS = SLOTS.map((s) => s.id);
  var ARMOR_SLOTS = SLOTS.filter((s) => s.armor).map((s) => s.id);
  var ALL_ACTIONS = LOCK_ACTIONS.map((a) => a.id);
  var VALID_MASK = maskOf(ALL_SLOTS, ALL_ACTIONS);
  function emptyLocks() {
    const o = {};
    for (const s of SLOTS) o[s.id] = { remove: false, replace: false, place: false };
    return o;
  }
  function encodeDisabledSlots(locks) {
    let m = 0;
    for (const s of SLOTS) for (const a of LOCK_ACTIONS) if (locks[s.id]?.[a.id]) m |= bit(s.id, a.id);
    return m;
  }
  function decodeDisabledSlots(mask) {
    const m = normalizeDisabledSlots(mask), o = emptyLocks();
    for (const s of SLOTS) for (const a of LOCK_ACTIONS) o[s.id][a.id] = (m & bit(s.id, a.id)) !== 0;
    return o;
  }
  function normalizeDisabledSlots(v) {
    const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
    if (typeof n !== "number" || !Number.isFinite(n)) return 0;
    return (Math.trunc(n) & VALID_MASK) >>> 0;
  }
  function presetMask(p) {
    return p === "lockAll" ? VALID_MASK : p === "lockArmor" ? maskOf(ARMOR_SLOTS, ALL_ACTIONS) : 0;
  }
  var rowMask = (slot) => maskOf([slot], ALL_ACTIONS);
  var columnMask = (action) => maskOf(ALL_SLOTS, [action]);
  var isLocked = (mask, slot, action) => (mask & bit(slot, action)) !== 0;
  var setLock = (mask, slot, action, on) => (on ? mask | bit(slot, action) : mask & ~bit(slot, action)) >>> 0;
  var toggleMask = (mask, group) => ((mask & group) === group ? mask & ~group : mask | group) >>> 0;
  var disabledSlotsTag = (mask) => {
    const m = normalizeDisabledSlots(mask);
    return m ? `DisabledSlots:${m}` : "";
  };
  var CHAT_LIMIT = 256;
  var COMMAND_BLOCK_LIMIT = 32500;
  function commandLength(cmd) {
    return { chars: cmd.length, bytes: new TextEncoder().encode(cmd).length };
  }
  function lengthStatus(chars) {
    if (chars > COMMAND_BLOCK_LIMIT) return { level: "error", label: "Exceeds Command Block Limit \u2014 Use .mcfunction", hint: `Over ${COMMAND_BLOCK_LIMIT.toLocaleString("en-US")} characters: not even a command block can hold it.` };
    if (chars > CHAT_LIMIT) return { level: "warn", label: "Requires Command Block", hint: `Over the ${CHAT_LIMIT}-character chat limit: paste it into a command block or a function file.` };
    return { level: "ok", label: "Fits in Chat", hint: `Within the ${CHAT_LIMIT}-character chat limit.` };
  }
  var MAX_STANDS = 64;
  var MAX_KEYFRAMES = 256;
  var MAX_TICK = 72e3;
  var MAX_SKULL = 12e3;
  var MAX_JSON_BYTES = 1 << 20;
  var num = (v, def, lo, hi) => {
    const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
  };
  var bool = (v, def) => typeof v === "boolean" ? v : def;
  var str = (v, def, max) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, max) : def;
  var oneOf = (v, list, def) => typeof v === "string" && list.includes(v) ? v : def;
  var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
  var r2 = (n) => Math.round(n * 100) / 100 + 0;
  var tag = (v, def) => str(v, def, 40).trim().replace(/[^A-Za-z0-9_.+\-]/g, "_") || def;
  var slug = (v, def) => str(v, def, 30).toLowerCase().replace(/[^a-z0-9_.\-]/g, "_") || def;
  function cleanPose(raw, schema) {
    const src = isObj(raw) ? raw : {}, out = {};
    for (const k of schema.poseKeys) {
      const d = schema.poseDefaults[k], a = Array.isArray(src[k]) ? src[k] : [];
      out[k] = [0, 1, 2].map((i) => r2(num(a[i], d[i], -360, 360)));
    }
    return out;
  }
  function cleanTool(raw, schema) {
    if (!isObj(raw)) return null;
    const t = schema.toolTypes.find((x) => x.id === raw.type);
    if (!t) return null;
    return t.mats ? { type: t.id, mat: oneOf(raw.mat, schema.toolMats, schema.toolMats[0]) } : { type: t.id };
  }
  function cleanEquipment(raw, schema) {
    const e = isObj(raw) ? raw : {};
    const skull = isObj(e.skull) && typeof e.skull.src === "string" && e.skull.src.length > 0 && e.skull.src.length <= MAX_SKULL ? { src: e.skull.src } : null;
    return {
      armor: typeof e.armor === "string" && schema.armor.includes(e.armor) ? e.armor : null,
      trim: typeof e.trim === "string" && schema.trims.includes(e.trim) ? e.trim : null,
      color: oneOf(e.color, schema.colors, "gold"),
      main: cleanTool(e.main, schema),
      off: cleanTool(e.off, schema),
      glint: bool(e.glint, false),
      skull
    };
  }
  function sanitizeScene(raw, schema) {
    if (!isObj(raw)) return null;
    const list = Array.isArray(raw.stands) ? raw.stands.slice(0, MAX_STANDS) : [];
    const stands = list.filter(isObj).map((s, i) => {
      const o = isObj(s.opts) ? s.opts : {}, off = Array.isArray(s.offset) ? s.offset : [];
      const kfs = (Array.isArray(s.keyframes) ? s.keyframes.slice(0, MAX_KEYFRAMES) : []).filter(isObj).map((k) => ({ tick: Math.round(num(k.tick, 0, 0, MAX_TICK)), pose: cleanPose(k.pose, schema) }));
      const byTick = /* @__PURE__ */ new Map();
      kfs.forEach((k) => byTick.set(k.tick, k));
      return {
        name: str(s.name, `Stand ${i + 1}`, 60) || `Stand ${i + 1}`,
        offset: [0, 1, 2].map((j) => r2(num(off[j], 0, -512, 512))),
        opts: {
          showArms: bool(o.showArms, true),
          baseplate: bool(o.baseplate, true),
          invisible: bool(o.invisible, false),
          small: bool(o.small, false),
          noGravity: bool(o.noGravity, false),
          rotation: r2(num(o.rotation, 0, -180, 180)),
          disabledSlots: normalizeDisabledSlots(o.disabledSlots)
        },
        pose: cleanPose(s.pose, schema),
        equipment: cleanEquipment(s.equipment, schema),
        keyframes: [...byTick.values()].sort((a, b) => a.tick - b.tick)
      };
    });
    if (!stands.length) stands.push(sanitizeScene({ stands: [{}] }, schema).stands[0]);
    const an = isObj(raw.anim) ? raw.anim : {};
    return {
      v: 1,
      version: oneOf(raw.version, schema.versions, schema.versions[0]),
      group: tag(raw.group, "statue_group"),
      fullPose: bool(raw.fullPose, false),
      includeEquipment: bool(raw.includeEquipment, false),
      active: Math.round(num(raw.active, 0, 0, stands.length - 1)),
      selected: oneOf(raw.selected, schema.poseKeys, "Head"),
      anim: { ns: slug(an.ns, "statue"), name: slug(an.name, "anim"), step: Math.round(num(an.step, 0, 0, 200)), loop: bool(an.loop, true) },
      stands
    };
  }
  var toB64Url = (bytes) => {
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  var fromB64Url = (t) => {
    if (!/^[A-Za-z0-9_-]*$/.test(t)) throw new Error("Not a valid share token");
    const s = atob(t.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((t.length + 3) % 4));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  };
  var hasStreams = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function";
  async function encodeShare(scene) {
    const data = new TextEncoder().encode(JSON.stringify(scene));
    if (!hasStreams()) return "r" + toB64Url(data);
    const packed = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
    return "d" + toB64Url(packed);
  }
  async function inflate(bytes, maxBytes) {
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
    const chunks = [];
    let total = 0;
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Shared link is too large");
      }
      chunks.push(value);
    }
    const out = new Uint8Array(total);
    let o = 0;
    for (const c of chunks) {
      out.set(c, o);
      o += c.length;
    }
    return out;
  }
  async function decodeShare(token, schema) {
    if (token.length < 2 || token.length > 4e5) throw new Error("Not a valid share token");
    const kind = token[0], bytes = fromB64Url(token.slice(1));
    let json;
    if (kind === "r") json = bytes;
    else if (kind === "d") {
      if (!hasStreams()) throw new Error("This browser cannot open compressed links");
      json = await inflate(bytes, MAX_JSON_BYTES);
    } else throw new Error("Unknown share format");
    if (json.length > MAX_JSON_BYTES) throw new Error("Shared link is too large");
    const scene = sanitizeScene(JSON.parse(new TextDecoder().decode(json)), schema);
    if (!scene) throw new Error("Shared link has no scene");
    return scene;
  }
  function readShareToken(hash) {
    const t = new URLSearchParams(hash.replace(/^#/, "")).get("s");
    return t && t.length ? t : null;
  }
  var shareHash = (token) => `#s=${token}`;
  return __toCommonJS(qolTools_exports);
})();
