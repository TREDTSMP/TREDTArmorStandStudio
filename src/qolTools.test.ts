// Run: node --experimental-strip-types --test src/qolTools.test.ts   (Node 22.6+)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Q from './qolTools.ts';
import type { SceneSchema } from './qolTools.ts';

/* ---------------- DisabledSlots ---------------- */
test('bit layout: remove = 1<<slot, replace = 1<<(slot+8), place = 1<<(slot+16)', () => {
  assert.equal(Q.encodeDisabledSlots({ helmet: { remove: true } }), 16);                 // 1 << 4
  assert.equal(Q.encodeDisabledSlots({ chestplate: { replace: true } }), 2048);          // 1 << (3 + 8)
  assert.equal(Q.encodeDisabledSlots({ offhand: { place: true } }), 2097152);            // 1 << (5 + 16)
  assert.equal(Q.encodeDisabledSlots({ mainhand: { remove: true, replace: true, place: true } }), 1 + 256 + 65536);
});
test('presets: lock all / armor only / clear', () => {
  assert.equal(Q.presetMask('lockAll'), 0x3f3f3f);            // 4144959
  assert.equal(Q.presetMask('lockArmor'), 0x1e1e1e);          // 1973790 (boots, leggings, chestplate, helmet; every action)
  assert.equal(Q.presetMask('clear'), 0);
  const d = Q.decodeDisabledSlots(Q.presetMask('lockArmor'));
  assert.deepEqual([d.mainhand.remove, d.offhand.place, d.boots.place, d.helmet.replace], [false, false, true, true]);
});
test('encode(decode(n)) round-trips every valid mask; stray bits are dropped', () => {
  for (let i = 0; i < 2000; i++) {
    const m = Math.floor(Math.random() * 0x40) | (Math.floor(Math.random() * 0x40) << 8) | (Math.floor(Math.random() * 0x40) << 16);
    assert.equal(Q.encodeDisabledSlots(Q.decodeDisabledSlots(m)), m);
  }
  assert.equal(Q.normalizeDisabledSlots(0xffffffff), 0x3f3f3f);
  assert.equal(Q.normalizeDisabledSlots(-1), 0x3f3f3f);
  for (const bad of [NaN, Infinity, 'x', null, undefined, {}, '']) assert.equal(Q.normalizeDisabledSlots(bad), 0);
  assert.equal(Q.normalizeDisabledSlots('16'), 16);
  assert.equal(Q.normalizeDisabledSlots(16.9), 16);
});
test('row / column / single toggles and the tag', () => {
  let m = 0;
  m = Q.toggleMask(m, Q.rowMask('helmet'));        assert.equal(m, 16 + 4096 + 1048576);
  m = Q.toggleMask(m, Q.rowMask('helmet'));        assert.equal(m, 0);                               // second click clears
  m = Q.toggleMask(m, Q.columnMask('place'));      assert.equal(m, 0x3f0000);
  m = Q.setLock(m, 'boots', 'place', false);       assert.equal(Q.isLocked(m, 'boots', 'place'), false);
  assert.equal(Q.toggleMask(1 << 20, Q.columnMask('place')), 0x3f0000);                              // partially set column -> fill
  assert.equal(Q.disabledSlotsTag(0), '');
  assert.equal(Q.disabledSlotsTag(Q.presetMask('lockAll')), 'DisabledSlots:4144959');
});

/* ---------------- length guard ---------------- */
test('length thresholds: <=256 ok, >256 warn, >32500 error', () => {
  assert.equal(Q.lengthStatus(0).level, 'ok');
  assert.equal(Q.lengthStatus(256).level, 'ok');       assert.equal(Q.lengthStatus(256).label, 'Fits in Chat');
  assert.equal(Q.lengthStatus(257).level, 'warn');     assert.equal(Q.lengthStatus(257).label, 'Requires Command Block');
  assert.equal(Q.lengthStatus(32500).level, 'warn');
  assert.equal(Q.lengthStatus(32501).level, 'error');  assert.match(Q.lengthStatus(32501).label, /Use \.mcfunction/);
  assert.deepEqual(Q.commandLength('abc'), { chars: 3, bytes: 3 });
  assert.deepEqual(Q.commandLength('\u00e9\u20ac'), { chars: 2, bytes: 5 });            // chars != bytes for non-ASCII names
});

/* ---------------- share links ---------------- */
const schema: SceneSchema = {
  versions: ['1.21.5+', '1.20.5-1.21.4', '1.13-1.20.4'], armor: ['leather', 'iron', 'netherite'], trims: ['coast', 'wild'], colors: ['gold', 'amethyst'],
  toolTypes: [{ id: 'sword', mats: true }, { id: 'shield', mats: false }], toolMats: ['copper', 'iron'],
  poseKeys: ['Head', 'Body', 'LeftArm', 'RightArm', 'LeftLeg', 'RightLeg'],
  poseDefaults: { Head: [0, 0, 0], Body: [0, 0, 0], LeftArm: [-10, 0, -10], RightArm: [-15, 0, 10], LeftLeg: [-1, 0, -1], RightLeg: [1, 0, 1] },
};
const good = {
  v: 1, version: '1.20.5-1.21.4', group: 'my_statue', fullPose: true, includeEquipment: true, active: 1, selected: 'RightArm',
  anim: { ns: 'mymap', name: 'wave', step: 4, loop: false },
  stands: [
    { name: 'Head', offset: [0, 2, 0], opts: { showArms: false, baseplate: false, invisible: true, small: true, noGravity: true, rotation: 45, disabledSlots: 4144959 },
      pose: { Head: [12.5, 30, -5], Body: [0, 0, 0], LeftArm: [-10, 0, -10], RightArm: [-90, 0, 0], LeftLeg: [-1, 0, -1], RightLeg: [1, 0, 1] },
      equipment: { armor: 'iron', trim: 'coast', color: 'amethyst', main: { type: 'sword', mat: 'iron' }, off: { type: 'shield' }, glint: true, skull: { src: 'Notch' } },
      keyframes: [{ tick: 20, pose: {} }, { tick: 0, pose: { Head: [0, 90, 0] } }] },
    { name: 'Body', offset: [1.5, 0, -3], opts: {}, pose: {}, equipment: {}, keyframes: [] },
  ],
};
test('share token round-trips the whole scene', async () => {
  const scene = Q.sanitizeScene(good, schema)!;
  const token = await Q.encodeShare(scene);
  assert.match(token, /^d[A-Za-z0-9_-]+$/);                       // deflate-raw, URL-safe, no padding
  const back = await Q.decodeShare(token, schema);
  assert.deepEqual(back, scene);
  assert.equal(back.stands[0].opts.disabledSlots, 4144959);
  assert.deepEqual(back.stands[0].keyframes.map((k) => k.tick), [0, 20]);       // sorted
  assert.equal(Q.readShareToken('#s=' + token), token);
  assert.equal(Q.readShareToken('#other=1'), null);
});
test('compression actually shrinks a 20-stand scene', async () => {
  const big = { ...good, stands: Array.from({ length: 20 }, (_, i) => ({ ...good.stands[0], name: 'Part ' + i })) };
  const scene = Q.sanitizeScene(big, schema)!, token = await Q.encodeShare(scene);
  assert.ok(token.length < JSON.stringify(scene).length / 3, `${token.length} vs ${JSON.stringify(scene).length}`);
});
test('missing keys fall back to defaults', () => {
  const s = Q.sanitizeScene({ stands: [{}] }, schema)!;
  assert.equal(s.version, '1.21.5+'); assert.equal(s.group, 'statue_group'); assert.equal(s.includeEquipment, false);
  assert.deepEqual(s.stands[0].pose.RightArm, [-15, 0, 10]);
  assert.deepEqual(s.stands[0].opts, { showArms: true, baseplate: true, invisible: false, small: false, noGravity: false, rotation: 0, disabledSlots: 0 });
  assert.equal(s.stands[0].equipment.armor, null); assert.equal(s.stands[0].equipment.color, 'gold');
  assert.equal(Q.sanitizeScene({}, schema)!.stands.length, 1);                  // empty scene -> one default stand
  assert.equal(Q.sanitizeScene('nope', schema), null);
  assert.equal(Q.sanitizeScene([1, 2], schema), null);
});
test('hostile input is clamped / dropped / cannot pollute prototypes', () => {
  const evil = JSON.parse(`{"__proto__":{"polluted":1},"version":"9.9","group":"a b/../<x>","active":99,"selected":"Evil",
    "stands":[{"name":"${'x'.repeat(500)}","offset":[1e9,"abc",null],"opts":{"rotation":9999,"disabledSlots":-1,"showArms":"yes","__proto__":{"p":1}},
    "pose":{"Head":[1e9,"x"],"Evil":[1,2,3]},"equipment":{"armor":"unobtainium","trim":"x","color":"pink","main":{"type":"sword","mat":"dirt"},"off":{"type":"bomb"},"skull":{"src":${JSON.stringify('x'.repeat(13000))}}},
    "keyframes":[{"tick":-5,"pose":{}},{"tick":1e12,"pose":{}}]}]}`);
  const s = Q.sanitizeScene(evil, schema)!;
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(s.version, '1.21.5+'); assert.equal(s.group, 'a_b_..__x_'); assert.equal(s.active, 0); assert.equal(s.selected, 'Head');
  const st = s.stands[0];
  assert.equal(st.name.length, 60); assert.deepEqual(st.offset, [512, 0, 0]);
  assert.equal(st.opts.rotation, 180); assert.equal(st.opts.disabledSlots, 0x3f3f3f); assert.equal(st.opts.showArms, true);
  assert.deepEqual(st.pose.Head, [360, 0, 0]); assert.equal('Evil' in st.pose, false);
  assert.deepEqual(st.equipment, { armor: null, trim: null, color: 'gold', main: { type: 'sword', mat: 'copper' }, off: null, glint: false, skull: null });
  assert.deepEqual(st.keyframes.map((k) => k.tick), [0, 72000]);
});
test('bad tokens throw', async () => {
  await assert.rejects(Q.decodeShare('', schema));
  await assert.rejects(Q.decodeShare('zzzz', schema), /Unknown share format/);
  await assert.rejects(Q.decodeShare('d!!!!', schema), /valid share token/);
  await assert.rejects(Q.decodeShare('dAAAAAAAA', schema));                                   // not a deflate stream
  const bomb = 'd' + Buffer.from(await new Response(new Blob([new Uint8Array(5_000_000)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()).toString('base64url');
  await assert.rejects(Q.decodeShare(bomb, schema), /too large/);                              // decompression bomb capped at 1 MiB
  await assert.rejects(Q.decodeShare('r' + Buffer.from('not json').toString('base64url'), schema));
});
test('uncompressed fallback token (r) decodes', async () => {
  const scene = Q.sanitizeScene(good, schema)!;
  const token = 'r' + Buffer.from(JSON.stringify(scene)).toString('base64url');
  assert.deepEqual(await Q.decodeShare(token, schema), scene);
});
