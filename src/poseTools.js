/**
 * poseTools.js - pure, dependency-free helpers shared by the viewport and the exporters.
 * Works in the browser (window.PoseTools) and in Node (require).
 *
 * COORDINATE CONVENTIONS
 * ----------------------
 * Minecraft model space : +X = entity's left, +Y = DOWN, +Z = back; every ModelPart is rotated by
 *                         Quaternionf().rotationZYX(zRot, yRot, xRot)  ==  Rz * Ry * Rx
 *                         (X is applied first, then Y, then Z - all about the part's own pivot).
 * Entity render space   : poseStack.scale(-1,-1,1) then yaw 180deg  ==  diag(1,-1,-1)
 *                         (a 180deg turn about X), world = (x, 24 - y, -z) in pixels.
 * Three.js scene (here) : +X east, +Y up, +Z south (the stand faces +Z), 1 unit = 1 pixel = 1/16 block.
 *
 * Conjugating a rotation by diag(1,-1,-1) keeps X-rotations and flips the sign of Y and Z rotations, so
 *   Three Euler (order 'ZYX')  =  ( +pitchX , -yawY , -rollZ )   in radians
 * where pitchX/yawY/rollZ are the three numbers of the NBT Pose array, converted from degrees.
 * Three's 'ZYX' order builds Rz*Ry*Rx, i.e. exactly the same product Minecraft uses.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PoseTools = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DEG = Math.PI / 180;

  /** Exact pivots in scene pixels (x right, y up, z toward the viewer). Minecraft model pivots are
   *  Head (0,1,0), Body (0,0,0), RightArm (-5,2,0), LeftArm (5,2,0), RightLeg (-1.9,12,0),
   *  LeftLeg (1.9,12,0) with y pointing DOWN from y=24; scene y = 24 - model y. */
  var PIVOTS = {
    Head:     [0, 23, 0],
    Body:     [0, 24, 0],
    RightArm: [-5, 22, 0],
    LeftArm:  [5, 22, 0],
    RightLeg: [-1.9, 12, 0],
    LeftLeg:  [1.9, 12, 0]
  };
  var POSE_KEYS = ['Head', 'Body', 'LeftArm', 'RightArm', 'LeftLeg', 'RightLeg'];
  var VANILLA_POSE = {
    Head: [0, 0, 0], Body: [0, 0, 0], LeftArm: [-10, 0, -10], RightArm: [-15, 0, 10], LeftLeg: [-1, 0, -1], RightLeg: [1, 0, 1]
  };

  /** NBT pose triple (degrees) -> Three.js Euler triple (radians, use with rotation.order = 'ZYX'). */
  function toThreeEuler(p) { return [p[0] * DEG, -p[1] * DEG, -p[2] * DEG]; }
  /** Three.js Euler triple (radians, order 'ZYX') -> NBT pose triple (degrees). */
  function fromThreeEuler(e) { return [e[0] / DEG, -e[1] / DEG, -e[2] / DEG].map(function (v) { return v + 0; }); }

  function wrap180(a) { a = ((a + 180) % 360 + 360) % 360 - 180; return a === -180 ? 180 : a; }

  /** A ZYX Euler decomposition has two equivalent solutions (x,y,z) and (x+180, 180-y, z+180) (angles in degrees).
   *  Pick the one closest to `prev`, so dragging a gizmo never makes the sliders flip by 180 degrees. */
  function nearestPose(prev, next) {
    var alt = [next[0] + 180, 180 - next[1], next[2] + 180];
    function dist(a) { return Math.abs(wrap180(a[0] - prev[0])) + Math.abs(wrap180(a[1] - prev[1])) + Math.abs(wrap180(a[2] - prev[2])); }
    var best = dist(next) <= dist(alt) ? next : alt;
    return best.map(function (v) { return Math.round(wrap180(v) * 10) / 10 + 0; });
  }

  function clonePose(p) { var o = {}; Object.keys(p).forEach(function (k) { o[k] = p[k].slice(); }); return o; }

  /**
   * Copy one side's limbs onto the other: X rotation is copied, Y and Z are negated
   * (arms and legs only; Head and Body are untouched). Returns a new pose object.
   * @param {Object<string, number[]>} pose
   * @param {'L_TO_R'|'R_TO_L'} direction
   */
  function mirrorPose(pose, direction) {
    if (direction !== 'L_TO_R' && direction !== 'R_TO_L') throw new Error('direction must be L_TO_R or R_TO_L');
    var from = direction === 'L_TO_R' ? 'Left' : 'Right', to = direction === 'L_TO_R' ? 'Right' : 'Left';
    var out = clonePose(pose);
    ['Arm', 'Leg'].forEach(function (limb) {
      var s = pose[from + limb];
      if (s) out[to + limb] = [s[0], 0 - s[1], 0 - s[2]];
    });
    return out;
  }

  /* ---------------------------- keyframes ---------------------------------
   * Keyframe = { tick: integer >= 0, pose: { Head:[x,y,z], Body:[...], LeftArm, RightArm, LeftLeg, RightLeg } }
   * A stand owns `keyframes: Keyframe[]` (kept sorted by tick, one per tick).
   * -------------------------------------------------------------------- */
  function sortKeyframes(kfs) { return kfs.slice().sort(function (a, b) { return a.tick - b.tick; }); }

  /** Linear interpolation of the whole pose at an arbitrary tick (clamped before the first / after the last keyframe). */
  function samplePose(kfs, tick) {
    var k = sortKeyframes(kfs);
    if (!k.length) return null;
    if (tick <= k[0].tick) return clonePose(k[0].pose);
    if (tick >= k[k.length - 1].tick) return clonePose(k[k.length - 1].pose);
    var i = 0; while (k[i + 1].tick < tick) i++;
    var a = k[i], b = k[i + 1], t = (tick - a.tick) / (b.tick - a.tick), out = {};
    POSE_KEYS.forEach(function (key) {
      var pa = a.pose[key] || VANILLA_POSE[key], pb = b.pose[key] || VANILLA_POSE[key];
      out[key] = pa.map(function (v, j) { return Math.round((v + (pb[j] - v) * t) * 100) / 100 + 0; });
    });
    return out;
  }

  function fmtF(n) { var r = Math.round(n * 100) / 100; return (r === 0 ? 0 : r) + 'f'; }
  function poseNbt(pose, keys) { return 'Pose:{' + keys.map(function (k) { return k + ':[' + pose[k].map(fmtF).join(',') + ']'; }).join(',') + '}'; }

  /**
   * Compile keyframes into datapack functions.
   * @param {{ stands: {index:number, keyframes:Keyframe[]}[], group:string, namespace:string, name:string, step?:number, loop?:boolean }} cfg
   *   index is 0-based; the stand is selected with tag `<group>_<index+1>` (the tag the .mcfunction export gives it).
   *   step > 0 adds an interpolated frame every `step` ticks between keyframes (Minecraft itself never tweens).
   * @returns {{ path:string, text:string }[]}  start.mcfunction, t<tick>.mcfunction ..., stop.mcfunction
   */
  function buildAnimation(cfg) {
    var step = cfg.step > 0 ? Math.floor(cfg.step) : 0, base = cfg.namespace + ':' + cfg.name;
    var byTick = {}, maxTick = 0;
    function put(tick, cmd) { (byTick[tick] = byTick[tick] || []).push(cmd); if (tick > maxTick) maxTick = tick; }
    cfg.stands.forEach(function (s) {
      var kfs = sortKeyframes(s.keyframes); if (!kfs.length) return;
      var ticks = { 0: true };
      kfs.forEach(function (k) { ticks[k.tick] = true; });
      if (step) for (var i = 0; i + 1 < kfs.length; i++) for (var t = kfs[i].tick + step; t < kfs[i + 1].tick; t += step) ticks[t] = true;
      var sel = '@e[type=minecraft:armor_stand,tag=' + cfg.group + '_' + (s.index + 1) + ',limit=1]', prev = null;
      Object.keys(ticks).map(Number).sort(function (a, b) { return a - b; }).forEach(function (tick) {
        var pose = samplePose(kfs, tick);
        var keys = POSE_KEYS.filter(function (k) { return !prev || pose[k].some(function (v, j) { return fmtF(v) !== fmtF(prev[k][j]); }); });
        if (keys.length) put(tick, 'data merge entity ' + sel + ' {' + poseNbt(pose, keys) + '}');
        prev = pose;
      });
    });
    var ticks = Object.keys(byTick).map(Number).sort(function (a, b) { return a - b; });
    if (ticks.length > 1200) throw new Error('Too many animation frames (' + ticks.length + '); raise the smoothing step.');
    var dir = cfg.name + '/';
    var files = [], later = ticks.filter(function (t) { return t > 0; });
    var start = ['# Animation "' + cfg.name + '" - run with: /function ' + base + '/start',
                 '# Stop it with:               /function ' + base + '/stop',
                 '# Targets stands tagged ' + cfg.group + '_1, ' + cfg.group + '_2 ... (see the .mcfunction export)'];
    (byTick[0] || []).forEach(function (c) { start.push(c); });
    later.forEach(function (t) { start.push('schedule function ' + cfg.namespace + ':' + dir + 't' + t + ' ' + t + 't append'); });
    files.push({ path: dir + 'start.mcfunction', text: start.join('\n') + '\n' });
    later.forEach(function (t) {
      var lines = byTick[t].slice();
      if (cfg.loop && t === later[later.length - 1]) lines.push('schedule function ' + base + '/start 1t append');
      files.push({ path: dir + 't' + t + '.mcfunction', text: lines.join('\n') + '\n' });
    });
    var stop = ['schedule clear ' + base + '/start'].concat(later.map(function (t) { return 'schedule clear ' + base + '/t' + t; }));
    files.push({ path: dir + 'stop.mcfunction', text: stop.join('\n') + '\n' });
    return files;
  }

  /* ------------------------- player-head sources --------------------------
   * Accepts: "Notch" | "https://.../skin.png" | "data:image/png;base64,..." |
   *          a 64-hex texture hash | the base64 `textures` property value.
   * -------------------------------------------------------------------- */
  function parseHeadSource(input) {
    var s = String(input || '').trim();
    if (!s) return null;
    if (/^data:image\/png;base64,/i.test(s)) return { kind: 'dataurl', url: s };
    if (/^https?:\/\//i.test(s)) return { kind: 'url', url: s.replace(/^http:/i, 'https:') };
    if (/^[0-9a-f]{60,64}$/i.test(s)) return { kind: 'url', url: 'https://textures.minecraft.net/texture/' + s.toLowerCase() };
    if (/^[A-Za-z0-9_]{1,16}$/.test(s)) return { kind: 'username', name: s, url: 'https://mc-heads.net/skin/' + s };
    if (/^[A-Za-z0-9+/=]{24,}$/.test(s)) {
      try {
        var j = JSON.parse(typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('utf8'));
        var u = j && j.textures && j.textures.SKIN && j.textures.SKIN.url;
        if (u) return { kind: 'base64', value: s, url: String(u).replace(/^http:/i, 'https:') };
      } catch (e) { /* not a texture property */ }
    }
    return null;
  }
  /** base64 `textures` property for a skin URL (what /give and the profile component expect). */
  function textureProperty(url) {
    var json = JSON.stringify({ textures: { SKIN: { url: url } } });
    return typeof btoa === 'function' ? btoa(json) : Buffer.from(json, 'utf8').toString('base64');
  }

  return { PIVOTS: PIVOTS, POSE_KEYS: POSE_KEYS, VANILLA_POSE: VANILLA_POSE, DEG: DEG, toThreeEuler: toThreeEuler, fromThreeEuler: fromThreeEuler,
           wrap180: wrap180, nearestPose: nearestPose, clonePose: clonePose, mirrorPose: mirrorPose, sortKeyframes: sortKeyframes,
           samplePose: samplePose, buildAnimation: buildAnimation, parseHeadSource: parseHeadSource, textureProperty: textureProperty };
});
