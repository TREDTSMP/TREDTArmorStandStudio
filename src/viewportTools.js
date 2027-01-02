/**
 * viewportTools.js - browser-only Three.js helpers: rotate gizmo, player-head skins.
 * Needs the global THREE (r128) and PoseTools.
 *
 * RotateGizmo mirrors the API of THREE.TransformControls in `rotate` mode (attach / detach / 'dragging-changed' /
 * 'objectChange' events, world-aligned rings, constant screen size). TransformControls itself is not part of the
 * three.min.js bundle shipped with the studio, so this self-contained version is used instead; to swap in the
 * official one, keep the same four calls (attach, detach, dragging-changed, objectChange) - see index.html.
 */
(function (root) {
  'use strict';
  var T = root.THREE, PT = root.PoseTools;
  var AXIS_COLORS = [0xff4d6d, 0x34d399, 0x38bdf8], AXIS_HOT = [0xffa3b3, 0x86efc0, 0xa5e3ff];

  class RotateGizmo extends T.EventDispatcher {
   constructor(camera, domElement, scene) {
    super();
    this.camera = camera; this.dom = domElement; this.object = null; this.dragging = false; this.enabled = true;
    this.group = new T.Group(); this.group.visible = false; scene.add(this.group);
    this.rings = []; this.pickers = [];
    var self = this;
    [0, 1, 2].forEach(function (i) {
      var mat = new T.MeshBasicMaterial({ color: AXIS_COLORS[i], transparent: true, opacity: 0.9, depthTest: false, depthWrite: false });
      var ring = new T.Mesh(new T.TorusGeometry(1, 0.018, 8, 64), mat); ring.renderOrder = 1000;
      var pick = new T.Mesh(new T.TorusGeometry(1, 0.1, 6, 32), new T.MeshBasicMaterial({ visible: false }));
      [ring, pick].forEach(function (m) {                      // torus axis is +Z; turn it onto X / Y
        if (i === 0) m.rotation.y = Math.PI / 2; else if (i === 1) m.rotation.x = Math.PI / 2;
        m.userData.axis = i; self.group.add(m);
      });
      self.rings.push(ring); self.pickers.push(pick);
    });
    this._ray = new T.Raycaster(); this._ndc = new T.Vector2(); this._hot = -1; this._drag = null;
   }
  }
  Object.assign(RotateGizmo.prototype, {

    /** Attach to an Object3D whose rotation.order is 'ZYX'. */
    attach: function (object) { this.object = object; this.group.visible = true; this.update(); return this; },
    detach: function () { this.object = null; this.group.visible = false; this._endDrag(); return this; },

    /** Call every frame: follow the pivot, keep the parent's orientation and a constant on-screen size. */
    update: function () {
      var o = this.object; if (!o) return;
      var show = this.enabled && o.visible && this._visibleChain(o);
      this.group.visible = show; if (!show) return;
      var pos = new T.Vector3(); o.getWorldPosition(pos);
      var pq = new T.Quaternion(); if (o.parent) o.parent.getWorldQuaternion(pq);
      this.group.position.copy(pos); this.group.quaternion.copy(pq);
      this.group.scale.setScalar(Math.max(0.001, this.camera.position.distanceTo(pos) * 0.115));
      for (var i = 0; i < 3; i++) { this.rings[i].material.color.setHex(i === this._hot || (this._drag && this._drag.axis === i) ? AXIS_HOT[i] : AXIS_COLORS[i]); }
    },
    _visibleChain: function (o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; },

    _setRay: function (e) {
      var r = this.dom.getBoundingClientRect();
      this._ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this._ray.setFromCamera(this._ndc, this.camera);
    },
    _hitAxis: function (e) {
      if (!this.object || !this.group.visible) return -1;
      this._setRay(e);
      this.group.updateMatrixWorld(true);
      var hit = this._ray.intersectObjects(this.pickers, false)[0];
      return hit ? hit.object.userData.axis : -1;
    },
    /** Angle of the pointer around the ring axis (in the ring's plane). */
    _angle: function (axis) {
      var n = new T.Vector3(axis === 0, axis === 1, axis === 2).applyQuaternion(this.group.quaternion);
      var c = this.group.position, plane = new T.Plane().setFromNormalAndCoplanarPoint(n, c), p = new T.Vector3();
      if (!this._ray.ray.intersectPlane(plane, p)) return null;
      var a = new T.Vector3(1, 0, 0).applyQuaternion(this.group.quaternion);
      if (Math.abs(a.dot(n)) > 0.9) a.set(0, 1, 0).applyQuaternion(this.group.quaternion);
      a.sub(n.clone().multiplyScalar(a.dot(n))).normalize();
      var b = new T.Vector3().crossVectors(n, a), v = p.sub(c);
      return Math.atan2(v.dot(b), v.dot(a));
    },

    /** Returns true when the press landed on a ring (the caller must then skip orbit / limb dragging). */
    pointerDown: function (e) {
      var axis = this._hitAxis(e); if (axis < 0 || !this.object) return false;
      var a0 = this._angle(axis); if (a0 === null) return false;
      this._drag = { axis: axis, last: a0, total: 0, q0: this.object.quaternion.clone() };
      this.dragging = true; this.dispatchEvent({ type: 'dragging-changed', value: true });
      return true;
    },
    pointerMove: function (e) {
      if (!this._drag) return false;
      this._setRay(e);
      var a = this._angle(this._drag.axis); if (a === null) return true;
      var d = a - this._drag.last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;   // unwrap
      this._drag.last = a; this._drag.total += d;
      var axis = new T.Vector3(this._drag.axis === 0, this._drag.axis === 1, this._drag.axis === 2);     // axis in the parent's frame
      var q = new T.Quaternion().setFromAxisAngle(axis, this._drag.total).multiply(this._drag.q0);
      var prev = PT.fromThreeEuler([this.object.rotation.x, this.object.rotation.y, this.object.rotation.z]);
      var eu = new T.Euler().setFromQuaternion(q, 'ZYX');
      var pose = PT.nearestPose(prev, PT.fromThreeEuler([eu.x, eu.y, eu.z]));      // [pitch, yaw, roll] in degrees
      var r = PT.toThreeEuler(pose); this.object.rotation.set(r[0], r[1], r[2]);
      this.dispatchEvent({ type: 'objectChange', pose: pose });
      return true;
    },
    pointerUp: function () { var was = this.dragging; this._endDrag(); return was; },
    _endDrag: function () { if (this.dragging) { this.dragging = false; this._drag = null; this.dispatchEvent({ type: 'dragging-changed', value: false }); } this._drag = null; },
    /** Hover feedback; returns the hovered axis or -1. */
    hover: function (e) { var h = this._hitAxis(e); this._hot = h; return h; }
  });

  /* ------------------------------ player-head skins ------------------------------ */
  var skinCache = {};
  /** Resolve a username / URL / data URL / base64 texture property to a loaded <img> (or null). */
  function loadSkin(source) {
    var info = PT.parseHeadSource(source); if (!info) return Promise.resolve(null);
    var key = info.url; if (skinCache[key]) return skinCache[key];
    return (skinCache[key] = new Promise(function (resolve) {
      var im = new Image();
      if (info.kind !== 'dataurl') im.crossOrigin = 'anonymous';           // needed to use the pixels in WebGL
      im.onload = function () { resolve(im); };
      im.onerror = function () { delete skinCache[key]; resolve(null); };
      im.src = info.url;
    }));
  }

  /** Face rectangles on a 64x64 skin: [x, y, w, h] in the BoxGeometry group order +X, -X, +Y, -Y, +Z, -Z
   *  (+X = the entity's LEFT side, -X = its right, +Z = front). `dx` shifts to the hat layer (+32). */
  function faceRects(dx) {
    return [[16 + dx, 8, 8, 8], [0 + dx, 8, 8, 8], [8 + dx, 0, 8, 8], [16 + dx, 0, 8, 8], [8 + dx, 8, 8, 8], [24 + dx, 8, 8, 8]];
  }
  /** Re-map a BoxGeometry's UVs onto skin rectangles. BoxGeometry faces are already "upright as seen from outside". */
  function mapSkinUV(geo, rects, W, H) {
    var uv = geo.attributes.uv;
    for (var f = 0; f < 6; f++) {
      var r = rects[f], u0 = r[0] / W, u1 = (r[0] + r[2]) / W, vTop = 1 - r[1] / H, vBot = 1 - (r[1] + r[3]) / H;
      for (var k = 0; k < 4; k++) {
        var i = f * 4 + k;
        uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), vBot + (vTop - vBot) * uv.getY(i));
      }
    }
    uv.needsUpdate = true; return geo;
  }
  /**
   * 8x8x8 head + hat layer, drawn the way the game draws a worn player head (block scaled 1.1875).
   * The returned group's origin is the neck pivot; the cube stands on it. Pixel-crisp: NearestFilter, no mipmaps.
   */
  function buildSkullGroup(img) {
    var W = img.width, H = img.height, s = 1.1875 * 8;
    var tex = new T.Texture(img); tex.magFilter = T.NearestFilter; tex.minFilter = T.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    var g = new T.Group();
    var base = new T.Mesh(mapSkinUV(new T.BoxGeometry(s, s, s), faceRects(0), W, H),
      new T.MeshLambertMaterial({ map: tex, alphaTest: 0.1 }));
    var hs = s + 1.1875, hat = new T.Mesh(mapSkinUV(new T.BoxGeometry(hs, hs, hs), faceRects(32), W, H),
      new T.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.1, side: T.DoubleSide }));
    base.position.y = hat.position.y = s / 2;
    g.add(base); g.add(hat); g.userData.base = base;
    return g;
  }

  root.ViewportTools = { RotateGizmo: RotateGizmo, loadSkin: loadSkin, buildSkullGroup: buildSkullGroup, mapSkinUV: mapSkinUV, faceRects: faceRects };
})(typeof self !== 'undefined' ? self : this);
