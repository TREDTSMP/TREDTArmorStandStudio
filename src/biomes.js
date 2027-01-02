/* Dimensions + biomes: block terrain built from game textures. Needs THREE and biome-textures.js. */
(function () {
  var TX = window.BIOME_TEX, B = 16, R = 24, CLEAR = 7, scene, group, imgs = {}, cache = {};
  // g: ground, p: patch blocks, t: [tree, density], f: [plants, density], x: features, h: hills [block, height]
  var W = '#3f76e4';
  var BIOMES = {}, ORDER = [];
  function add(dim, cat, name, o) { o.name = name; o.dim = dim; o.cat = cat; BIOMES[name] = o; ORDER.push(name); }
  function O(cat, name, o) { add('Overworld', cat, name, o); }
  var FL = ['dandelion', 'poppy', 'allium', 'azure_bluet', 'oxeye_daisy', 'cornflower', 'red_tulip', 'orange_tulip', 'pink_tulip', 'white_tulip', 'lily_of_the_valley'];
  var C = 'Forests';
  O(C, 'Forest', { tint: '#79c05a', t: ['oak', .05, 'birch', .01], f: [['short_grass', 'fern', 'poppy'], .08] });
  O(C, 'Flower Forest', { tint: '#79c05a', t: ['oak', .025, 'birch', .012], f: [FL.concat('short_grass'), .3] });
  O(C, 'Birch Forest', { tint: '#88bb67', t: ['birch', .055], f: [['short_grass', 'dandelion'], .07] });
  O(C, 'Old Growth Birch Forest', { tint: '#88bb67', t: ['tallbirch', .055], f: [['short_grass', 'wildflowers'], .08] });
  O(C, 'Dark Forest', { tint: '#507a32', sky: '#7497d8', t: ['darkoak', .085, 'redshroom', .004, 'brownshroom', .004], f: [['short_grass', 'brown_mushroom'], .06] });
  O(C, 'Pale Garden', { tint: '#778272', sky: '#b9b9b9', p: ['pale_moss_block', .45], t: ['paleoak', .07], f: [['closed_eyeblossom', 'open_eyeblossom', 'short_grass'], .08] });
  C = 'Taiga';
  O(C, 'Taiga', { tint: '#86b783', t: ['spruce', .055], f: [['fern', 'sweet_berry_bush_stage3'], .09] });
  O(C, 'Snowy Taiga', { g: 'grass_snow', sky: '#8cb3ff', t: ['snowspruce', .05], f: [['fern'], .04] });
  O(C, 'Old Growth Pine Taiga', { tint: '#86b87f', g: 'podzol_top', p: ['coarse_dirt', .25], t: ['pine', .05], f: [['fern', 'large_fern_top', 'brown_mushroom'], .1], x: ['boulder'] });
  O(C, 'Old Growth Spruce Taiga', { tint: '#86b87f', g: 'podzol_top', p: ['coarse_dirt', .2], t: ['bigspruce', .05], f: [['fern', 'large_fern_top'], .12], x: ['boulder'] });
  C = 'Jungle';
  O(C, 'Jungle', { tint: '#59c93c', t: ['jungle', .075, 'bush', .04], f: [['short_grass', 'fern'], .25] });
  O(C, 'Sparse Jungle', { tint: '#64c73f', t: ['jungle', .012, 'bush', .02], f: [['short_grass', 'fern'], .15], x: ['melon'] });
  O(C, 'Bamboo Jungle', { tint: '#59c93c', p: ['podzol_top', .3], t: ['bamboo', .22, 'jungle', .01], f: [['short_grass', 'fern'], .12] });
  C = 'Flatlands & Arid';
  O(C, 'Plains', { tint: '#91bd59', t: ['oak', .002], f: [['short_grass', 'short_grass', 'dandelion', 'poppy'], .1] });
  O(C, 'Sunflower Plains', { tint: '#91bd59', f: [['sunflower_front', 'short_grass'], .18] });
  O(C, 'Snowy Plains', { g: 'snow', sky: '#a9c4ff', t: ['snowspruce', .002], f: [['short_grass'], .02] });
  O(C, 'Ice Spikes', { g: 'snow', sky: '#a9c4ff', x: ['spikes'] });
  O(C, 'Desert', { g: 'sand', sky: '#87c0ff', t: ['cactus', .012], f: [['dead_bush', 'short_dry_grass', 'tall_dry_grass'], .03] });
  O(C, 'Savanna', { tint: '#bfb755', t: ['acacia', .014], f: [['short_grass', 'short_grass', 'tall_dry_grass'], .18] });
  O(C, 'Savanna Plateau', { tint: '#bfb755', t: ['acacia', .014], f: [['short_grass'], .12], h: ['grass', 5] });
  O(C, 'Windswept Savanna', { tint: '#bfb755', p: ['coarse_dirt', .15, 'stone', .07], t: ['acacia', .012], f: [['short_grass'], .08], h: ['stone', 14] });
  O(C, 'Badlands', { g: 'red_sand', f: [['dead_bush'], .02], h: ['bands', 9] });
  O(C, 'Wooded Badlands', { g: 'red_sand', p: ['coarse_dirt', .3], tint: '#90814d', t: ['oak', .016], f: [['dead_bush'], .03], h: ['bands', 7] });
  O(C, 'Eroded Badlands', { g: 'red_sand', p: ['orange_terracotta', .2], x: ['hoodoos'] });
  C = 'Highlands & Mountains';
  O(C, 'Meadow', { tint: '#83bb6d', f: [FL.slice(0, 6).concat('short_grass', 'short_grass', 'wildflowers'), .3], h: ['stone', 12] });
  O(C, 'Cherry Grove', { tint: '#b6db61', t: ['cherry', .028], f: [['pink_petals', 'short_grass'], .28], h: ['grass', 7] });
  O(C, 'Grove', { g: 'snow', sky: '#9fbcff', t: ['snowspruce', .05], h: ['snow', 10] });
  O(C, 'Snowy Slopes', { g: 'snow', sky: '#9fbcff', h: ['snow', 14] });
  O(C, 'Jagged Peaks', { g: 'snow', p: ['stone', .15], sky: '#8fb0ff', h: ['jagged', 22] });
  O(C, 'Frozen Peaks', { g: 'snow', p: ['packed_ice', .3], sky: '#9fbcff', h: ['frozen', 20] });
  O(C, 'Stony Peaks', { g: 'stone', p: ['calcite', .12, 'gravel', .1], h: ['stony', 18] });
  O(C, 'Windswept Hills', { tint: '#8ab689', p: ['stone', .22], t: ['spruce', .006, 'oak', .004], h: ['stone', 16] });
  O(C, 'Windswept Gravelly Hills', { g: 'gravel', p: ['grass', .2, 'stone', .15], tint: '#8ab689', h: ['gravel', 16] });
  O(C, 'Windswept Forest', { tint: '#8ab689', p: ['stone', .1], t: ['spruce', .025, 'oak', .02], h: ['stone', 13] });
  C = 'Wetlands & Coasts';
  O(C, 'Swamp', { tint: '#6a7039', water: '#617b64', sky: '#78a0d0', x: ['ponds', 'lilies'], t: ['swampoak', .018], f: [['short_grass', 'blue_orchid', 'brown_mushroom'], .08] });
  O(C, 'Mangrove Swamp', { g: 'mud', water: '#3a7a6a', tint: '#8db127', x: ['ponds'], t: ['mangrove', .04], f: [['seagrass'], .03] });
  O(C, 'River', { tint: '#8eb971', water: W, x: ['river'], f: [['short_grass', 'poppy'], .1], t: ['oak', .008] });
  O(C, 'Frozen River', { g: 'snow', water: '#3938c9', x: ['river', 'iced'], t: ['snowspruce', .006] });
  O(C, 'Beach', { g: 'sand', water: W, x: ['coast'], f: [['sugar_cane'], .01] });
  O(C, 'Snowy Beach', { g: 'snow', p: ['sand', .25], water: '#3d57d6', x: ['coast', 'floes'], sky: '#a9c4ff' });
  O(C, 'Stony Shore', { g: 'stone', p: ['gravel', .2], water: W, x: ['coast'], h: ['stone', 8] });
  O(C, 'Mushroom Fields', { g: 'mycelium_top', t: ['redshroom', .012, 'brownshroom', .012], f: [['red_mushroom', 'brown_mushroom'], .08] });
  C = 'Oceans';
  function sea(name, water, floor, x, f) { O(C, name, { g: floor, water: water, x: ['ocean'].concat(x || []), f: f ? [f, .06] : null, sea: true }); }
  sea('Ocean', '#3f76e4', 'gravel', null, ['seagrass']);
  sea('Deep Ocean', '#2a4fa8', 'gravel', null, ['kelp']);
  sea('Warm Ocean', '#43d5ee', 'sand', ['coral'], ['seagrass']);
  sea('Lukewarm Ocean', '#45adf2', 'sand', null, ['seagrass']);
  sea('Deep Lukewarm Ocean', '#2f7fc0', 'sand', null, ['seagrass', 'kelp']);
  sea('Cold Ocean', '#3d57d6', 'gravel', null, ['kelp']);
  sea('Deep Cold Ocean', '#2c3f9e', 'gravel', null, ['kelp']);
  sea('Frozen Ocean', '#3938c9', 'snow', ['floes', 'bergs']);
  sea('Deep Frozen Ocean', '#27278c', 'packed_ice', ['floes', 'bergs', 'bergs']);
  C = 'Caves';
  O(C, 'Lush Caves', { g: 'moss_block', p: ['stone', .25], sky: '#101a10', water: W, t: ['azalea', .025], f: [['short_grass', 'azalea_plant', 'big_dripleaf_top', 'spore_blossom'], .12], h: ['cave', 14], x: ['ponds'] });
  O(C, 'Dripstone Caves', { g: 'stone', p: ['dripstone_block', .4], sky: '#15100c', h: ['cave', 14], x: ['drips'] });
  O(C, 'Deep Dark', { g: 'deepslate', p: ['sculk', .5], sky: '#02070a', h: ['deep', 14], f: [['glow_lichen'], .02] });
  function N(name, o) { add('Nether', 'Nether', name, o); }
  N('Nether Wastes', { g: 'netherrack', p: ['gravel', .06, 'glowstone', .02], sky: '#330808', x: ['lava'], f: [['crimson_roots', 'brown_mushroom', 'red_mushroom'], .02], h: ['netherrack', 13] });
  N('Crimson Forest', { g: 'crimson_nylium', p: ['netherrack', .15, 'nether_wart_block', .06], sky: '#3a0707', t: ['crimson', .04], f: [['crimson_roots', 'crimson_fungus'], .16], h: ['netherrack', 10] });
  N('Warped Forest', { g: 'warped_nylium', p: ['netherrack', .12, 'warped_wart_block', .06], sky: '#1a0b2a', t: ['warped', .04], f: [['warped_roots', 'warped_fungus'], .16], h: ['netherrack', 10] });
  N('Soul Sand Valley', { g: 'soul_sand', p: ['soul_soil', .4], sky: '#0c2630', x: ['fossils', 'lava'], h: ['soul_soil', 11] });
  N('Basalt Deltas', { g: 'basalt_top', p: ['blackstone', .35, 'gravel', .05], sky: '#4a4450', x: ['lava', 'pillars'], h: ['basalt_side', 11] });
  add('End', 'End', 'The End', { g: 'end_stone', sky: '#0b0710', x: ['end'] });
  var DIMS = { Overworld: 'Plains', Nether: 'Nether Wastes', End: 'The End' };

  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647; return h || 1; }

  // first 16x16 frame of a texture, grayscale ones multiplied by a biome colour
  function canvas(name, tint) {
    var im = imgs[name], c = document.createElement('canvas'); c.width = c.height = 16;
    var g = c.getContext('2d');
    if (name === 'bamboo_stalk') g.drawImage(im, 0, 0, 3, 16, 6, 0, 3, 16);   // the texture is a strip sheet
    else g.drawImage(im, 0, 0, 16, 16, 0, 0, 16, 16);
    var force = /^(oak|jungle|acacia|dark_oak|mangrove|birch|spruce)_leaves$/.test(name);
    if (name === 'birch_leaves') tint = '#80a755';
    if (name === 'spruce_leaves') tint = '#619961';
    if (tint) {
      var d = g.getImageData(0, 0, 16, 16), a = d.data, r = parseInt(tint.slice(1, 3), 16), gg = parseInt(tint.slice(3, 5), 16), bl = parseInt(tint.slice(5, 7), 16), gray = true, i;
      for (i = 0; i < a.length; i += 4) if (a[i + 3] && (Math.abs(a[i] - a[i + 1]) > 4 || Math.abs(a[i + 1] - a[i + 2]) > 4)) { gray = false; break; }
      if (force) { for (i = 0; i < a.length; i += 4) a[i] = a[i + 1] = a[i + 2] = Math.round(.3 * a[i] + .59 * a[i + 1] + .11 * a[i + 2]); }
      if ((gray || force) && name !== 'pale_oak_leaves') { for (i = 0; i < a.length; i += 4) { a[i] = a[i] * r / 255; a[i + 1] = a[i + 1] * gg / 255; a[i + 2] = a[i + 2] * bl / 255; } g.putImageData(d, 0, 0); }
    }
    return c;
  }
  function texture(name, tint) {
    var k = name + (tint || '');
    if (!cache[k]) { var t = new THREE.CanvasTexture(canvas(name, tint)); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; cache[k] = t; }
    return cache[k];
  }

  function build(name) {
    var o = BIOMES[name], rand = rng(hash(name)), foliage = o.tint || '#77ab2f', water = o.water;
    var vox = {}, plants = {}, x, z;
    function put(tex, x, y, z, tint) { var k = tex + '|' + (tint || ''); (vox[k] = vox[k] || []).push([x, y, z]); }
    function leaf(tex, x, y, z) { put(tex, x, y, z, foliage); }
    function plant(tex, x, y, z, flat) { var k = tex + '|' + (flat ? 'flat' : ''); (plants[k] = plants[k] || []).push([x, y, z]); }
    function blob(tex, cx, cy, cz, r, flat) {
      for (var i = -r; i <= r; i++) for (var j = -flat; j <= flat; j++) for (var k = -r; k <= r; k++)
        if (i * i + k * k + j * j * 2 <= r * r + rand() * r) leaf(tex, cx + i, cy + j, cz + k);
    }
    function trunk(tex, x, z, h, w) { for (var y = 0; y < h; y++) for (var i = 0; i < (w || 1); i++) for (var k = 0; k < (w || 1); k++) put(tex, x + i, y, z + k); }
    function conifer(x, z, h, from, snow, w) {
      trunk('spruce_log', x, z, h, w);
      for (var y = from; y <= h; y++) { var r = y === h ? 0 : 1 + ((h - y) % 2) + (h - y > 7 ? 1 : 0); for (var i = -r; i <= r; i++) for (var k = -r; k <= r; k++) if (Math.abs(i) + Math.abs(k) <= r) leaf('spruce_leaves', x + i, y, z + k); }
      leaf('spruce_leaves', x, h + 1, z); if (snow) put('snow', x, h + 2, z);
    }
    function shroom(x, z, cap, h) { trunk('mushroom_stem', x, z, h); var r = cap === 'red_mushroom_block' ? 2 : 3; for (var i = -r; i <= r; i++) for (var k = -r; k <= r; k++) if (Math.abs(i) + Math.abs(k) < r * 2) { put(cap, x + i, h, z + k); if (r === 2 && Math.max(Math.abs(i), Math.abs(k)) === 2) put(cap, x + i, h - 1, z + k); } }
    function fungus(x, z, kind) { var h = 5 + (rand() * 6 | 0); trunk(kind + '_stem', x, z, h); var wart = kind === 'crimson' ? 'nether_wart_block' : 'warped_wart_block';
      for (var i = -2; i <= 2; i++) for (var k = -2; k <= 2; k++) { put(rand() < .08 ? 'shroomlight' : wart, x + i, h, z + k); if (Math.abs(i) < 2 && Math.abs(k) < 2) put(wart, x + i, h + 1, z + k); else if (rand() < .5) put(wart, x + i, h - 1, z + k); } }
    var TREE = {
      oak: function (x, z) { var h = 4 + (rand() * 2 | 0); trunk('oak_log', x, z, h); blob('oak_leaves', x, h, z, 2, 1); },
      swampoak: function (x, z) { trunk('oak_log', x, z, 5); blob('oak_leaves', x, 5, z, 3, 1); },
      birch: function (x, z) { var h = 5 + (rand() * 2 | 0); trunk('birch_log', x, z, h); blob('birch_leaves', x, h, z, 2, 1); },
      tallbirch: function (x, z) { var h = 8 + (rand() * 5 | 0); trunk('birch_log', x, z, h); blob('birch_leaves', x, h, z, 2, 2); },
      darkoak: function (x, z) { trunk('dark_oak_log', x, z, 6, 2); blob('dark_oak_leaves', x, 6, z, 4, 1); },
      paleoak: function (x, z) { trunk('pale_oak_log', x, z, 6, 2); blob('pale_oak_leaves', x, 6, z, 3, 1); for (var i = 0; i < 5; i++) plant('pale_hanging_moss', x + (rand() * 6 - 3 | 0), 4, z + (rand() * 6 - 3 | 0)); },
      spruce: function (x, z) { conifer(x, z, 7 + (rand() * 3 | 0), 2); },
      snowspruce: function (x, z) { conifer(x, z, 6 + (rand() * 3 | 0), 2, true); },
      pine: function (x, z) { var h = 11 + (rand() * 4 | 0); conifer(x, z, h, h - 4, false, 2); },
      bigspruce: function (x, z) { conifer(x, z, 13 + (rand() * 4 | 0), 4, false, 2); },
      jungle: function (x, z) { var h = 8 + (rand() * 7 | 0); trunk('jungle_log', x, z, h); blob('jungle_leaves', x, h, z, 3, 1); },
      bush: function (x, z) { put('jungle_log', x, 0, z); blob('jungle_leaves', x, 1, z, 1, 1); },
      bamboo: function (x, z) { var h = 4 + (rand() * 8 | 0); for (var y = 0; y < h; y++) plant('bamboo_stalk', x, y, z); plant('bamboo_large_leaves', x, h - 1, z); },
      acacia: function (x, z) { var lean = rand() < .5 ? 1 : -1, y; for (y = 0; y < 3; y++) put('acacia_log', x, y, z); for (y = 3; y < 6; y++) put('acacia_log', x + (y - 2) * lean, y, z); blob('acacia_leaves', x + 3 * lean, 6, z, 3, 0); },
      cherry: function (x, z) { trunk('cherry_log', x, z, 5); blob('cherry_leaves', x, 6, z, 4, 1); },
      mangrove: function (x, z) { [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { put('mangrove_log', x + d[0], 0, z + d[1]); }); for (var y = 1; y < 6; y++) put('mangrove_log', x, y, z); blob('mangrove_leaves', x, 6, z, 3, 1); },
      azalea: function (x, z) { trunk('oak_log', x, z, 3); blob('flowering_azalea_leaves', x, 3, z, 2, 1); },
      cactus: function (x, z) { var h = 2 + (rand() * 2 | 0); for (var y = 0; y < h; y++) put('cactus_side', x, y, z); },
      redshroom: function (x, z) { shroom(x, z, 'red_mushroom_block', 5); },
      brownshroom: function (x, z) { shroom(x, z, 'brown_mushroom_block', 6); },
      crimson: function (x, z) { fungus(x, z, 'crimson'); },
      warped: function (x, z) { fungus(x, z, 'warped'); }
    };
    var feats = o.x || [], has = function (f) { return feats.indexOf(f) >= 0; };

    // ground map: 'void' = no block, 'water', or a block name
    var cells = {}, noise = {};
    function n2(x, z, s) { function v(i, j) { var k = i + ',' + j + ',' + s; return k in noise ? noise[k] : (noise[k] = rand()); }
      var i = Math.floor(x / s), j = Math.floor(z / s), a = x / s - i, b = z / s - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      return (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b; }
    for (x = -R; x < R; x++) for (z = -R; z < R; z++) {
      var d = Math.sqrt(x * x + z * z), g = o.g || 'grass';
      if (o.p) for (var q = 0; q < o.p.length; q += 2) if (n2(x + q * 37, z, 4) > 1 - o.p[q + 1]) g = o.p[q];
      if (has('ocean') && d > 5.5 + n2(x, z, 3) * 2) g = 'water';
      if (has('river') && Math.abs(z + 11 - Math.sin(x / 6) * 3) < 4) g = has('iced') && n2(x, z, 3) > .35 ? 'ice' : 'water';
      if (has('coast') && z < -8 + Math.sin(x / 5) * 2) g = 'water';
      if (has('ponds') && d > CLEAR && n2(x + 99, z + 99, 5) > .62) g = 'water';
      if (has('lava') && d > CLEAR && n2(x + 55, z, 5) > .68) g = 'lava_still';
      if (has('floes') && g === 'water' && n2(x, z + 71, 3) > .72) g = 'ice';
      if (has('end') && d > 15 + n2(x, z, 4) * 6) g = 'void';
      cells[x + ',' + z] = g;
    }

    // terrain columns (hills, cave walls) from radius 12 outward
    if (o.h) {
      var kind = o.h[0], H = o.h[1], cave = kind === 'cave' || kind === 'deep';
      for (x = -R; x < R; x++) for (z = -R; z < R; z++) {
        var dd = Math.sqrt(x * x + z * z); if (dd < 12 || cells[x + ',' + z] === 'water') continue;
        var h = Math.floor(Math.min(1, (dd - 12) / 8) * H * (cave ? .55 + n2(x, z, 4) * .6 : Math.max(0, n2(x, z, 8) * 1.7 - .45)));
        if (kind === 'jagged' || kind === 'frozen') h = Math.floor(h * (.6 + n2(x + 9, z, 2) * .8));
        for (var y = Math.max(0, h - 5); y < h; y++) {
          var top = y === h - 1, b;
          if (kind === 'bands') b = ['orange_terracotta', 'terracotta', 'yellow_terracotta', 'red_terracotta', 'orange_terracotta', 'white_terracotta', 'brown_terracotta'][y % 7];
          else if (kind === 'grass') b = top ? 'grass' : 'dirt';
          else if (kind === 'jagged') b = y > H * .35 ? 'snow' : 'stone';
          else if (kind === 'frozen') b = top ? 'snow' : 'packed_ice';
          else if (kind === 'stony') b = n2(x, y * 3, 2) > .72 ? 'calcite' : 'stone';
          else if (kind === 'snow') b = top || y > 3 ? 'snow' : 'stone';
          else if (cave) b = kind === 'deep' ? (rand() < .15 ? 'sculk' : 'deepslate') : (rand() < .08 ? (name === 'Lush Caves' ? 'moss_block' : 'dripstone_block') : 'stone');
          else if (kind === 'stone' && top && (o.g || 'grass') === 'grass') b = h > H * .5 ? 'stone' : 'grass';
          else b = kind;
          put(b, x, y, z, b === 'grass' ? foliage : '');
        }
      }
    }

    // trees and plants, away from the stand
    var used = {};
    for (x = -R + 2; x < R - 2; x++) for (z = -R + 2; z < R - 2; z++) {
      var dist = Math.sqrt(x * x + z * z), cell = cells[x + ',' + z];
      if (dist < 3) continue;
      var tall = o.h && dist >= 12;
      if (o.t && !tall && dist > CLEAR && cell !== 'water' && cell !== 'lava_still') {
        for (var ti = 0; ti < o.t.length; ti += 2) {
          var gap = o.t[ti] === 'bamboo' ? 0 : 2;
          if (rand() < o.t[ti + 1] && !used[x + ',' + z]) { TREE[o.t[ti]](x, z); for (var i = -gap; i <= gap; i++) for (var k = -gap; k <= gap; k++) used[(x + i) + ',' + (z + k)] = 1; break; }
        }
      }
      if (o.f && !tall && !used[x + ',' + z] && rand() < o.f[1]) {
        var pl = o.f[0][rand() * o.f[0].length | 0];
        if (o.sea) { if (cell !== 'water' && dist > 3.5) plant(pl, x, 0, z); }
        else if (cell !== 'water' && cell !== 'lava_still') { plant(pl, x, 0, z, pl === 'pink_petals' || pl === 'wildflowers' || pl === 'glow_lichen'); }
      }
      if (has('lilies') && cell === 'water' && rand() < .12) plant('lily_pad', x, -.9, z, true);
      if (has('coral') && cell === 'water' && dist < 11 && rand() < .3) plant(['tube_coral', 'brain_coral', 'fire_coral'][rand() * 3 | 0], x, -.25, z);
      if (dist > CLEAR + 1) {
        if (has('boulder') && rand() < .004) { put('cobblestone', x, 0, z); put('mossy_cobblestone', x + 1, 0, z); put('cobblestone', x, 1, z); }
        if (has('melon') && rand() < .008) put('melon_side', x, 0, z);
        if (has('spikes') && rand() < .012) { var sh = 4 + (rand() * (rand() < .15 ? 22 : 9) | 0); for (var sy = 0; sy < sh; sy++) { var sr = sy < sh / 3 ? 1 : 0; for (var a = -sr; a <= sr; a++) for (var c = -sr; c <= sr; c++) if (Math.abs(a) + Math.abs(c) <= sr) put('packed_ice', x + a, sy, z + c); } }
        if (has('hoodoos') && rand() < .012) { var hh = 5 + (rand() * 10 | 0); for (var hy = 0; hy < hh; hy++) put(['terracotta', 'orange_terracotta', 'red_terracotta', 'white_terracotta', 'yellow_terracotta'][hy % 5], x, hy, z); }
        if (has('drips') && rand() < .03) { var ph = 1 + (rand() * 3 | 0); for (var py = 0; py < ph; py++) put('dripstone_block', x, py, z); plant('pointed_dripstone_up_tip', x, ph, z); }
        if (has('bergs') && cell === 'water' && rand() < .005) { for (var bx = 0; bx < 3; bx++) for (var bz = 0; bz < 3; bz++) { var bh = 1 + (rand() * 5 | 0); for (var by = -1; by < bh; by++) put(by === bh - 1 ? 'snow' : 'packed_ice', x + bx, by, z + bz); } }
        if (has('fossils') && rand() < .004) { for (var r = 0; r < 4; r++) [[-2, 0], [-2, 1], [-2, 2], [-1, 3], [0, 3], [1, 3], [2, 2], [2, 1], [2, 0]].forEach(function (q) { put('bone_block_side', x + q[0], q[1], z + r * 2); }); }
        if (has('pillars') && rand() < .05) { var bh2 = 1 + (rand() * 6 | 0); for (var y2 = 0; y2 < bh2; y2++) put('basalt_side', x, y2, z); }
      }
    }
    if (has('end')) {
      [[14, 4], [4, 14], [-13, 8], [-9, -13], [9, -12], [-15, -3]].forEach(function (p, i) { var h = 12 + i * 3; for (var y = 0; y < h; y++) for (var a = -1; a <= 1; a++) for (var c = -1; c <= 1; c++) put('obsidian', p[0] + a, y, p[1] + c); put('bedrock', p[0], h, p[1]); });
      for (var e = 0; e < 14; e++) { var ex = (rand() * 26 - 13) | 0, ez = (rand() * 26 - 13) | 0; if (ex * ex + ez * ez < 55) continue; var eh = 2 + (rand() * 4 | 0); for (var ey = 0; ey < eh; ey++) put('chorus_plant', ex, ey, ez); put('chorus_flower', ex, eh, ez); }
    }

    var out = new THREE.Group();
    // ground painted into one texture; water and lava sit a little lower
    var S = R * 2, cv = document.createElement('canvas'); cv.width = cv.height = S * 16;
    var ctx = cv.getContext('2d'), tiles = {};
    function tile(n) {
      if (!tiles[n]) tiles[n] = n === 'grass' ? canvas('grass_block_top', foliage) : n === 'grass_snow' ? canvas('snow') : n === 'water' ? canvas('water_still', water) : canvas(n);
      return tiles[n];
    }
    for (x = -R; x < R; x++) for (z = -R; z < R; z++) if (cells[x + ',' + z] !== 'void') ctx.drawImage(tile(cells[x + ',' + z]), (x + R) * 16, (z + R) * 16);
    var gt = new THREE.CanvasTexture(cv); gt.magFilter = THREE.NearestFilter; gt.anisotropy = 4;
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(S * B, S * B), new THREE.MeshBasicMaterial({ map: gt, transparent: false, alphaTest: .5 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.08; out.add(ground);

    // one InstancedMesh per texture; per-face brightness stands in for lighting
    var cube = new THREE.BoxGeometry(B, B, B), m4 = new THREE.Matrix4(), SHADE = [.62, .62, 1, .5, .8, .8];
    var TOP = { grass: 'grass_block_top', cactus_side: 'cactus_top', melon_side: 'melon_side', bone_block_side: 'bone_block_top', basalt_side: 'basalt_top' };
    Object.keys(vox).forEach(function (key) {
      var parts = key.split('|'), n = parts[0], tint = parts[1], list = vox[key];
      var side = n === 'grass' ? 'grass_block_side' : n;
      var topName = TOP[n] || (/_(log|stem)$/.test(n) && imgs[n + '_top'] ? n + '_top' : n);
      var leaves = /leaves|chorus/.test(n);
      var mats = SHADE.map(function (s, i) {
        var tn = i === 2 || i === 3 ? topName : side;
        return new THREE.MeshBasicMaterial({ map: texture(tn, tn === 'grass_block_side' ? '' : tint), color: new THREE.Color(s, s, s), alphaTest: leaves ? .4 : 0, side: leaves ? THREE.DoubleSide : THREE.FrontSide });
      });
      var im = new THREE.InstancedMesh(cube, mats, list.length);
      list.forEach(function (p, i) { m4.makeTranslation(p[0] * B + B / 2, p[1] * B + B / 2, p[2] * B + B / 2); im.setMatrixAt(i, m4); });
      im.frustumCulled = false; out.add(im);
    });
    var quad = new THREE.PlaneGeometry(B, B), rot = new THREE.Matrix4();
    Object.keys(plants).forEach(function (key) {
      var parts = key.split('|'), n = parts[0], flat = parts[1] === 'flat', list = plants[key];
      var mat = new THREE.MeshBasicMaterial({ map: texture(n, foliage), alphaTest: .4, side: THREE.DoubleSide });
      (flat ? [0] : [Math.PI / 4, -Math.PI / 4]).forEach(function (angle) {
        var im = new THREE.InstancedMesh(quad, mat, list.length);
        list.forEach(function (p, i) {
          if (flat) rot.makeRotationX(-Math.PI / 2); else rot.makeRotationY(angle);
          m4.copy(rot).setPosition(p[0] * B + B / 2, p[1] * B + (flat ? .15 : B / 2), p[2] * B + B / 2); im.setMatrixAt(i, m4);
        });
        im.frustumCulled = false; out.add(im);
      });
    });
    return out;
  }

  var current = null, ready = false, pending;
  function show(name) {
    if (!BIOMES[name]) name = 'Plains';
    if (!ready) { pending = name; return; }
    if (group) {
      scene.remove(group);
      group.traverse(function (m) { if (m.isMesh) { m.geometry.dispose(); [].concat(m.material).forEach(function (mt) { if (mt.map && mt.map.image.width > 16) mt.map.dispose(); mt.dispose(); }); } });
    }
    var o = BIOMES[name], sky = new THREE.Color(o.sky || '#78a7ff');
    group = build(name); scene.add(group);
    scene.background = sky; scene.fog = new THREE.Fog(sky, o.h && /cave|deep/.test(o.h[0]) ? 260 : 320, 640);
    if (o.dim === 'End') {
      var t = new THREE.CanvasTexture(canvasFull('end_sky')); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); t.magFilter = THREE.NearestFilter;
      var dome = new THREE.Mesh(new THREE.BoxGeometry(1400, 1400, 1400), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, color: 0x777777 }));
      group.add(dome);
    }
    current = name;
  }
  function canvasFull(n) { var c = document.createElement('canvas'); c.width = imgs[n].width; c.height = imgs[n].height; c.getContext('2d').drawImage(imgs[n], 0, 0); return c; }

  window.Biomes = {
    all: BIOMES, order: ORDER, defaults: DIMS, show: show,
    get current() { return current || pending; },
    init: function (s) {
      scene = s;
      var names = Object.keys(TX), left = names.length;
      names.forEach(function (n) { var i = new Image(); i.onload = i.onerror = function () { if (!--left) { ready = true; show(pending || 'Plains'); } }; i.src = TX[n]; imgs[n] = i; });
    }
  };
})();
