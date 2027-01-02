var ASC = (() => {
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

  // src/armorStandCommand.ts
  var armorStandCommand_exports = {};
  __export(armorStandCommand_exports, {
    MC_VERSIONS: () => MC_VERSIONS,
    VANILLA_POSE: () => VANILLA_POSE,
    fmtFloat: () => fmtFloat,
    generateCommand: () => generateCommand,
    uuidToIntArray: () => uuidToIntArray
  });
  var MC_VERSIONS = ["1.21.5+", "1.20.5-1.21.4", "1.13-1.20.4"];
  function fmtFloat(n) {
    const r = Math.round(n * 1e4) / 1e4;
    return !Number.isFinite(r) || r === 0 ? "0f" : `${r}f`;
  }
  var VANILLA_POSE = {
    Head: [0, 0, 0],
    Body: [0, 0, 0],
    LeftArm: [-10, 0, -10],
    RightArm: [-15, 0, 10],
    LeftLeg: [-1, 0, -1],
    RightLeg: [1, 0, 1]
  };
  var sameVec = (a, b) => a.every((n, i) => fmtFloat(n) === fmtFloat(b[i]));
  var fmtVec = (v) => `[${v.map(fmtFloat).join(",")}]`;
  var clean = (s) => s.replace(/[\u0000-\u001f\u007f]/g, " ");
  var dq = (s) => `"${clean(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  var sq = (s) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
  var withNamespace = (id) => id.includes(":") ? id : `minecraft:${id}`;
  function uuidToIntArray(uuid) {
    const hex = uuid.replace(/-/g, "").toLowerCase();
    if (!/^[0-9a-f]{32}$/.test(hex)) throw new Error(`Invalid UUID: ${uuid}`);
    const ints = [0, 8, 16, 24].map((i) => parseInt(hex.slice(i, i + 8), 16) | 0);
    return `[I;${ints.join(",")}]`;
  }
  function derivedIntArray(seed) {
    const ints = [2166136261, 16777619, 2654435761, 2246822507].map((basis) => {
      let h = basis >>> 0;
      for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
      return h | 0;
    });
    return `[I;${ints.join(",")}]`;
  }
  var STYLE_KEYS = ["bold", "italic", "underlined", "strikethrough", "obfuscated"];
  function normText(c) {
    return typeof c === "string" ? { text: c } : c;
  }
  function textSnbt(c) {
    const parts = [`text:${dq(c.text)}`];
    if (c.color) parts.push(`color:${dq(c.color)}`);
    for (const k of STYLE_KEYS) if (c[k] !== void 0) parts.push(`${k}:${c[k] ? "true" : "false"}`);
    return `{${parts.join(",")}}`;
  }
  function textJsonString(c) {
    const o = { text: clean(c.text) };
    if (c.color) o.color = c.color;
    for (const k of STYLE_KEYS) if (c[k] !== void 0) o[k] = !!c[k];
    return sq(JSON.stringify(o));
  }
  var trimSnbt = (t) => `{pattern:${dq(withNamespace(t.pattern))},material:${dq(withNamespace(t.material))}}`;
  var dyeInt = (rgb) => Math.max(0, Math.min(16777215, Math.trunc(rgb)));
  function profileComponent(p) {
    if (p.kind === "username") return `{name:${dq(p.name)}}`;
    const id = p.id ? `id:${uuidToIntArray(p.id)},` : "";
    return `{${id}properties:[{name:"textures",value:${dq(p.value)}}]}`;
  }
  function componentItem(s) {
    const comps = [];
    if (s.dyedColor !== void 0) comps.push(`"minecraft:dyed_color":${dyeInt(s.dyedColor)}`);
    if (s.trim) comps.push(`"minecraft:trim":${trimSnbt(s.trim)}`);
    if (s.profile) comps.push(`"minecraft:profile":${profileComponent(s.profile)}`);
    const parts = [`id:${dq(withNamespace(s.id))}`];
    if (s.count !== void 0 && s.count !== 1) parts.push(`count:${Math.max(1, Math.trunc(s.count))}`);
    if (comps.length) parts.push(`components:{${comps.join(",")}}`);
    return `{${parts.join(",")}}`;
  }
  function legacyItem(s) {
    const tag = [];
    if (s.dyedColor !== void 0) tag.push(`display:{color:${dyeInt(s.dyedColor)}}`);
    if (s.trim) tag.push(`Trim:${trimSnbt(s.trim)}`);
    if (s.profile) {
      const p = s.profile;
      tag.push(
        p.kind === "username" ? `SkullOwner:{Name:${dq(p.name)}}` : `SkullOwner:{Id:${p.id ? uuidToIntArray(p.id) : derivedIntArray(p.value)},Properties:{textures:[{Value:${dq(p.value)}}]}}`
      );
    }
    const count = s.count === void 0 ? 1 : Math.max(1, Math.trunc(s.count));
    return `{id:${dq(withNamespace(s.id))},Count:${count}b${tag.length ? `,tag:{${tag.join(",")}}` : ""}}`;
  }
  function legacyListTags(slots, item) {
    const at = (k) => slots[k] ? item(slots[k]) : "{}";
    const tags = [];
    if (slots.feet || slots.legs || slots.chest || slots.head)
      tags.push(`ArmorItems:[${["feet", "legs", "chest", "head"].map(at).join(",")}]`);
    if (slots.mainhand || slots.offhand) tags.push(`HandItems:[${at("mainhand")},${at("offhand")}]`);
    return tags;
  }
  var TIERS = {
    "1.21.5+": {
      customName: (c) => textSnbt(c),
      equipment(slots) {
        const order = ["head", "chest", "legs", "feet", "mainhand", "offhand"];
        const parts = order.filter((k) => slots[k]).map((k) => `${k}:${componentItem(slots[k])}`);
        return parts.length ? [`equipment:{${parts.join(",")}}`] : [];
      }
    },
    "1.20.5-1.21.4": {
      customName: (c) => textJsonString(c),
      equipment: (slots) => legacyListTags(slots, componentItem)
    },
    "1.13-1.20.4": {
      customName: (c) => textJsonString(c),
      equipment: (slots) => legacyListTags(slots, legacyItem)
    }
  };
  var POSE_ORDER = ["Head", "Body", "LeftArm", "RightArm", "LeftLeg", "RightLeg"];
  function generateCommand(state, version, options = {}) {
    var _a, _b;
    const tier = TIERS[version];
    if (!tier) throw new Error(`Unsupported Minecraft version target: ${String(version)}`);
    const { verb = "summon", leadingSlash = true, pruneHiddenArms = true, includeEquipment = true, fullPose = false } = options;
    const tags = [];
    const flag = (on, name) => {
      if (on) tags.push(`${name}:1b`);
    };
    flag(state.showArms, "ShowArms");
    flag(state.noBasePlate, "NoBasePlate");
    flag(state.invisible, "Invisible");
    flag(state.small, "Small");
    flag(state.noGravity, "NoGravity");
    flag(state.marker, "Marker");
    flag(state.invulnerable, "Invulnerable");
    const slots = Math.trunc((_a = state.disabledSlots) != null ? _a : 0) & 4144959;
    if (slots > 0) tags.push(`DisabledSlots:${slots}`);
    if (state.rotation !== void 0 && fmtFloat(state.rotation) !== "0f") tags.push(`Rotation:[${fmtFloat(state.rotation)}]`);
    if (state.tags && state.tags.length) tags.push(`Tags:[${state.tags.map(dq).join(",")}]`);
    if (state.customName !== void 0 && normText(state.customName).text !== "")
      tags.push(`CustomName:${tier.customName(normText(state.customName))}`);
    flag(state.customNameVisible, "CustomNameVisible");
    if (includeEquipment && state.equipment) tags.push(...tier.equipment(state.equipment));
    const pose = POSE_ORDER.filter((k) => {
      var _a2;
      if (pruneHiddenArms && !state.showArms && (k === "LeftArm" || k === "RightArm")) return false;
      const v = (_a2 = state.pose) == null ? void 0 : _a2[k];
      return fullPose || !!v && !sameVec(v, VANILLA_POSE[k]);
    }).map((k) => {
      var _a2, _b2;
      return `${k}:${fmtVec((_b2 = (_a2 = state.pose) == null ? void 0 : _a2[k]) != null ? _b2 : VANILLA_POSE[k])}`;
    });
    if (pose.length) tags.push(`Pose:{${pose.join(",")}}`);
    const pos = ((_b = state.position) != null ? _b : ["~", "~", "~"]).join(" ");
    return `${leadingSlash ? "/" : ""}${verb} minecraft:armor_stand ${pos}${tags.length ? ` {${tags.join(",")}}` : ""}`;
  }
  return __toCommonJS(armorStandCommand_exports);
})();
