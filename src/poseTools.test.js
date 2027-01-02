// Run: node --test src/poseTools.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('./poseTools.js');
const THREE = require('../vendor/three.min.js');

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} !~ ${b}`);

test('pivots = vanilla model pivots with y flipped (scene y = 24 - model y)', () => {
  const model = { Head: [0, 1, 0], Body: [0, 0, 0], RightArm: [-5, 2, 0], LeftArm: [5, 2, 0], RightLeg: [-1.9, 12, 0], LeftLeg: [1.9, 12, 0] };
  for (const k of Object.keys(model)) assert.deepEqual(P.PIVOTS[k].map((v) => v + 0), [model[k][0], 24 - model[k][1], -model[k][2] + 0], k);
});

test('Three ZYX Euler == Minecraft Rz*Ry*Rx conjugated into scene space, for random poses', () => {
  const C = new THREE.Matrix4().makeScale(1, -1, -1);                 // model space (y down) -> scene
  for (let n = 0; n < 200; n++) {
    const p = [0, 0, 0].map(() => (Math.random() * 720 - 360));
    const [x, y, z] = p.map((d) => d * P.DEG);
    // what Minecraft does: Quaternionf.rotationZYX(z, y, x) == Rz * Ry * Rx, in model space
    const mc = new THREE.Matrix4().makeRotationZ(z).multiply(new THREE.Matrix4().makeRotationY(y)).multiply(new THREE.Matrix4().makeRotationX(x));
    const expected = new THREE.Matrix4().copy(C).multiply(mc).multiply(C);
    const e = P.toThreeEuler(p);
    const got = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(e[0], e[1], e[2], 'ZYX'));
    expected.elements.forEach((v, i) => near(v, got.elements[i], 1e-9));
  }
});

test('quaternion -> pose round trip keeps the rotation (and picks the nearest equivalent triple)', () => {
  for (let n = 0; n < 200; n++) {
    const p = [0, 0, 0].map(() => Math.random() * 360 - 180);
    const e = P.toThreeEuler(p);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(e[0], e[1], e[2], 'ZYX'));
    const eu = new THREE.Euler().setFromQuaternion(q, 'ZYX');
    const back = P.nearestPose(p, P.fromThreeEuler([eu.x, eu.y, eu.z]));
    const e2 = P.toThreeEuler(back);
    const q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(e2[0], e2[1], e2[2], 'ZYX'));
    assert.ok(Math.abs(q.dot(q2)) > 0.99999, JSON.stringify([p, back]));
    back.forEach((v, i) => assert.ok(Math.abs(P.wrap180(v - p[i])) < 0.06, `${p} vs ${back}`));   // sliders do not jump
  }
});

test('mirrorPose copies X, negates Y and Z; both directions; head/body untouched; input not mutated', () => {
  const pose = { Head: [1, 2, 3], Body: [4, 5, 6], LeftArm: [-10, 20, -30], RightArm: [0, 0, 0], LeftLeg: [7, -8, 9], RightLeg: [0, 0, 0] };
  const copy = JSON.stringify(pose);
  const lr = P.mirrorPose(pose, 'L_TO_R');
  assert.deepEqual(lr.RightArm, [-10, -20, 30]);
  assert.deepEqual(lr.RightLeg, [7, 8, -9]);
  assert.deepEqual(lr.LeftArm, pose.LeftArm);
  assert.deepEqual(lr.Head, [1, 2, 3]);
  const rl = P.mirrorPose(lr, 'R_TO_L');
  assert.deepEqual(rl.LeftArm, [-10, 20, -30]);
  assert.equal(JSON.stringify(pose), copy);
  assert.throws(() => P.mirrorPose(pose, 'LEFT'));
});

test('samplePose interpolates and clamps', () => {
  const kf = [{ tick: 20, pose: { Head: [0, 90, 0], Body: [0, 0, 0], LeftArm: [0, 0, 0], RightArm: [0, 0, 0], LeftLeg: [0, 0, 0], RightLeg: [0, 0, 0] } },
              { tick: 0, pose: { Head: [0, 0, 0], Body: [0, 0, 0], LeftArm: [0, 0, 0], RightArm: [0, 0, 0], LeftLeg: [0, 0, 0], RightLeg: [0, 0, 0] } }];
  assert.deepEqual(P.samplePose(kf, 5).Head, [0, 22.5, 0]);
  assert.deepEqual(P.samplePose(kf, 99).Head, [0, 90, 0]);
  assert.deepEqual(P.samplePose(kf, -3).Head, [0, 0, 0]);
});

test('buildAnimation: grouped by tick, only changed parts, scheduled from start, loop + stop', () => {
  const zero = () => ({ Head: [0, 0, 0], Body: [0, 0, 0], LeftArm: [-10, 0, -10], RightArm: [-15, 0, 10], LeftLeg: [-1, 0, -1], RightLeg: [1, 0, 1] });
  const b = zero(); b.RightArm = [-90, 0, 0];
  const files = P.buildAnimation({ group: 'statue_group', namespace: 'statue', name: 'wave', loop: true,
    stands: [{ index: 0, keyframes: [{ tick: 0, pose: zero() }, { tick: 20, pose: b }] }] });
  const by = Object.fromEntries(files.map((f) => [f.path, f.text]));
  assert.deepEqual(Object.keys(by), ['wave/start.mcfunction', 'wave/t20.mcfunction', 'wave/stop.mcfunction']);
  const sel = '@e[type=minecraft:armor_stand,tag=statue_group_1,limit=1]';
  assert.ok(by['wave/start.mcfunction'].includes(`data merge entity ${sel} {Pose:{Head:[0f,0f,0f],Body:[0f,0f,0f],LeftArm:[-10f,0f,-10f],RightArm:[-15f,0f,10f],LeftLeg:[-1f,0f,-1f],RightLeg:[1f,0f,1f]}}`));
  assert.ok(by['wave/start.mcfunction'].includes('schedule function statue:wave/t20 20t append'));
  assert.equal(by['wave/t20.mcfunction'], `data merge entity ${sel} {Pose:{RightArm:[-90f,0f,0f]}}\nschedule function statue:wave/start 1t append\n`);
  assert.equal(by['wave/stop.mcfunction'], 'schedule clear statue:wave/start\nschedule clear statue:wave/t20\n');
  const smooth = P.buildAnimation({ group: 'g', namespace: 'n', name: 'a', step: 5, stands: [{ index: 1, keyframes: [{ tick: 0, pose: zero() }, { tick: 20, pose: b }] }] });
  assert.deepEqual(smooth.map((f) => f.path), ['a/start.mcfunction', 'a/t5.mcfunction', 'a/t10.mcfunction', 'a/t15.mcfunction', 'a/t20.mcfunction', 'a/stop.mcfunction']);
  assert.ok(smooth[2].text.includes('RightArm:[-52.5f,0f,5f]'));
});

test('parseHeadSource', () => {
  assert.equal(P.parseHeadSource('Notch').kind, 'username');
  assert.equal(P.parseHeadSource('http://x.y/z.png').url, 'https://x.y/z.png');
  assert.equal(P.parseHeadSource('data:image/png;base64,AAAA').kind, 'dataurl');
  const prop = P.textureProperty('https://textures.minecraft.net/texture/abc123');
  assert.deepEqual(P.parseHeadSource(prop), { kind: 'base64', value: prop, url: 'https://textures.minecraft.net/texture/abc123' });
  assert.equal(P.parseHeadSource('not a valid thing!'), null);
});
