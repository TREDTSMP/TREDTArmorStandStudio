// Run:  node --experimental-strip-types --test armorStandCommand.test.ts   (Node 22.6+)
// or:   npx tsx --test armorStandCommand.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateCommand, fmtFloat, uuidToIntArray } from './armorStandCommand.ts';
import type { ArmorStandState } from './armorStandCommand.ts';

/** Posed stand, gold bold name, custom texture head, dyed leather set (chestplate also trimmed). */
const sample: ArmorStandState = {
  showArms: true,
  noBasePlate: true,
  noGravity: true,
  rotation: 45,
  customName: { text: 'Statue', color: 'gold', bold: true },
  customNameVisible: true,
  tags: ['statue_group', 'statue_group_1'],
  // LeftArm equals the vanilla default -> omitted; LeftLeg [0,0,0] differs from vanilla [-1,0,-1] -> kept
  pose: { Head: [12.5, 0, -5], LeftArm: [-10, 0, -10], RightArm: [-90, 0, 0], LeftLeg: [0, 0, 0] },
  equipment: {
    head: { id: 'player_head', profile: { kind: 'texture', value: 'dGV4dHVyZQ==', id: '069a79f4-44e9-4726-a5be-fca90e38aaf5' } },
    chest: { id: 'leather_chestplate', dyedColor: 0xff0000, trim: { pattern: 'coast', material: 'gold' } },
    legs: { id: 'leather_leggings', dyedColor: 0x3ab3da },
    feet: { id: 'leather_boots', dyedColor: 0x3ab3da },
    mainhand: { id: 'diamond_sword' },
  },
};

const POSE = `Pose:{Head:[12.5f,0f,-5f],RightArm:[-90f,0f,0f],LeftLeg:[0f,0f,0f]}`;
const HEAD_PROFILE = `{id:[I;110787060,1156138790,-1514210135,238594805],properties:[{name:"textures",value:"dGV4dHVyZQ=="}]}`;

test('1.21.5+ : equipment compound, SNBT CustomName, profile/dyed_color/trim components', () => {
  assert.equal(
    generateCommand(sample, '1.21.5+'),
    `/summon minecraft:armor_stand ~ ~ ~ {ShowArms:1b,NoBasePlate:1b,NoGravity:1b,Rotation:[45f],Tags:["statue_group","statue_group_1"],` +
      `CustomName:{text:"Statue",color:"gold",bold:true},CustomNameVisible:1b,` +
      `equipment:{head:{id:"minecraft:player_head",components:{"minecraft:profile":${HEAD_PROFILE}}},` +
      `chest:{id:"minecraft:leather_chestplate",components:{"minecraft:dyed_color":16711680,"minecraft:trim":{pattern:"minecraft:coast",material:"minecraft:gold"}}},` +
      `legs:{id:"minecraft:leather_leggings",components:{"minecraft:dyed_color":3847130}},` +
      `feet:{id:"minecraft:leather_boots",components:{"minecraft:dyed_color":3847130}},` +
      `mainhand:{id:"minecraft:diamond_sword"}},${POSE}}`,
  );
});

test('1.20.5-1.21.4 : ArmorItems/HandItems with components, JSON-string CustomName', () => {
  assert.equal(
    generateCommand(sample, '1.20.5-1.21.4'),
    `/summon minecraft:armor_stand ~ ~ ~ {ShowArms:1b,NoBasePlate:1b,NoGravity:1b,Rotation:[45f],Tags:["statue_group","statue_group_1"],` +
      `CustomName:'{"text":"Statue","color":"gold","bold":true}',CustomNameVisible:1b,` +
      `ArmorItems:[{id:"minecraft:leather_boots",components:{"minecraft:dyed_color":3847130}},` +
      `{id:"minecraft:leather_leggings",components:{"minecraft:dyed_color":3847130}},` +
      `{id:"minecraft:leather_chestplate",components:{"minecraft:dyed_color":16711680,"minecraft:trim":{pattern:"minecraft:coast",material:"minecraft:gold"}}},` +
      `{id:"minecraft:player_head",components:{"minecraft:profile":${HEAD_PROFILE}}}],` +
      `HandItems:[{id:"minecraft:diamond_sword"},{}],${POSE}}`,
  );
});

test('1.13-1.20.4 : classic tag NBT, SkullOwner with Properties, display.color', () => {
  assert.equal(
    generateCommand(sample, '1.13-1.20.4'),
    `/summon minecraft:armor_stand ~ ~ ~ {ShowArms:1b,NoBasePlate:1b,NoGravity:1b,Rotation:[45f],Tags:["statue_group","statue_group_1"],` +
      `CustomName:'{"text":"Statue","color":"gold","bold":true}',CustomNameVisible:1b,` +
      `ArmorItems:[{id:"minecraft:leather_boots",Count:1b,tag:{display:{color:3847130}}},` +
      `{id:"minecraft:leather_leggings",Count:1b,tag:{display:{color:3847130}}},` +
      `{id:"minecraft:leather_chestplate",Count:1b,tag:{display:{color:16711680},Trim:{pattern:"minecraft:coast",material:"minecraft:gold"}}},` +
      `{id:"minecraft:player_head",Count:1b,tag:{SkullOwner:{Id:[I;110787060,1156138790,-1514210135,238594805],Properties:{textures:[{Value:"dGV4dHVyZQ=="}]}}}}],` +
      `HandItems:[{id:"minecraft:diamond_sword",Count:1b},{}],${POSE}}`,
  );
});

test('username heads', () => {
  const s: ArmorStandState = { equipment: { head: { id: 'player_head', profile: { kind: 'username', name: 'Notch' } } } };
  assert.equal(generateCommand(s, '1.21.5+'), `/summon minecraft:armor_stand ~ ~ ~ {equipment:{head:{id:"minecraft:player_head",components:{"minecraft:profile":{name:"Notch"}}}}}`);
  assert.equal(generateCommand(s, '1.13-1.20.4'), `/summon minecraft:armor_stand ~ ~ ~ {ArmorItems:[{},{},{},{id:"minecraft:player_head",Count:1b,tag:{SkullOwner:{Name:"Notch"}}}]}`);
});

test('untouched stand is minimal in every tier', () => {
  for (const v of ['1.21.5+', '1.20.5-1.21.4', '1.13-1.20.4'] as const)
    assert.equal(generateCommand({ pose: { Head: [0, -0, 0.00001] } }, v), '/summon minecraft:armor_stand ~ ~ ~');
});

test('hidden arms: arm poses pruned unless pruneHiddenArms=false', () => {
  const s: ArmorStandState = { pose: { LeftArm: [10, 0, 0], Body: [0, 90, 0] } };
  assert.equal(generateCommand(s, '1.21.5+'), '/summon minecraft:armor_stand ~ ~ ~ {Pose:{Body:[0f,90f,0f]}}');
  assert.equal(generateCommand(s, '1.21.5+', { pruneHiddenArms: false }), '/summon minecraft:armor_stand ~ ~ ~ {Pose:{Body:[0f,90f,0f],LeftArm:[10f,0f,0f]}}');
});

test('options: verb, slash, coordinates, includeEquipment=false', () => {
  const s: ArmorStandState = { position: [1, '~2', '~'], small: true, equipment: { mainhand: { id: 'shield', count: 2 } } };
  assert.equal(generateCommand(s, '1.21.5+', { verb: 'armor', leadingSlash: false }), 'armor minecraft:armor_stand 1 ~2 ~ {Small:1b,equipment:{mainhand:{id:"minecraft:shield",count:2}}}');
  assert.equal(generateCommand(s, '1.21.5+', { includeEquipment: false }), '/summon minecraft:armor_stand 1 ~2 ~ {Small:1b}');
});

test('escaping: quotes/backslashes survive both name formats', () => {
  const s: ArmorStandState = { customName: `It's "x"\\` };
  assert.equal(generateCommand(s, '1.21.5+'), `/summon minecraft:armor_stand ~ ~ ~ {CustomName:{text:"It's \\"x\\"\\\\"}}`);
  assert.equal(generateCommand(s, '1.13-1.20.4'), `/summon minecraft:armor_stand ~ ~ ~ {CustomName:'{"text":"It\\'s \\\\"x\\\\"\\\\\\\\"}'}`);
});

test('vanilla default pose is omitted; zeroed arms/legs are NOT (they differ from vanilla)', () => {
  const vanilla: ArmorStandState = { showArms: true, pose: { LeftArm: [-10, 0, -10], RightArm: [-15, 0, 10], LeftLeg: [-1, 0, -1], RightLeg: [1, 0, 1] } };
  assert.equal(generateCommand(vanilla, '1.21.5+'), '/summon minecraft:armor_stand ~ ~ ~ {ShowArms:1b}');
  const flat: ArmorStandState = { showArms: true, pose: { RightArm: [0, 0, 0] } };
  assert.equal(generateCommand(flat, '1.21.5+'), '/summon minecraft:armor_stand ~ ~ ~ {ShowArms:1b,Pose:{RightArm:[0f,0f,0f]}}');
});

test('fullPose writes all six arrays', () => {
  assert.equal(
    generateCommand({ showArms: true }, '1.21.5+', { fullPose: true }),
    '/summon minecraft:armor_stand ~ ~ ~ {ShowArms:1b,Pose:{Head:[0f,0f,0f],Body:[0f,0f,0f],LeftArm:[-10f,0f,-10f],RightArm:[-15f,0f,10f],LeftLeg:[-1f,0f,-1f],RightLeg:[1f,0f,1f]}}',
  );
});

test('DisabledSlots: written when non-zero, omitted when 0, unused bits masked off', () => {
  assert.equal(generateCommand({ disabledSlots: 4144959 }, '1.21.5+'), '/summon minecraft:armor_stand ~ ~ ~ {DisabledSlots:4144959}');
  assert.equal(generateCommand({ disabledSlots: 0 }, '1.13-1.20.4'), '/summon minecraft:armor_stand ~ ~ ~');
  assert.equal(generateCommand({ showArms: true, disabledSlots: 16 }, '1.20.5-1.21.4'), '/summon minecraft:armor_stand ~ ~ ~ {ShowArms:1b,DisabledSlots:16}');
  assert.equal(generateCommand({ disabledSlots: 0x80000000 }, '1.21.5+'), '/summon minecraft:armor_stand ~ ~ ~');
});

test('helpers', () => {
  assert.equal(fmtFloat(12.5), '12.5f');
  assert.equal(fmtFloat(-0), '0f');
  assert.equal(fmtFloat(1 / 3), '0.3333f');
  assert.equal(uuidToIntArray('00000000-0000-0000-ffff-ffffffffffff'), '[I;0,0,-1,-1]');
  assert.throws(() => generateCommand({}, '1.8' as never));
});
