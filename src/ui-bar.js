/* Top bar: theme button, dimension button, biome picker. Choices are remembered. */
(function () {
  var THEMES = [['classic', 'Classic'], ['modern', 'Modern Minecraft'], ['contrast', 'High Contrast']];
  function load(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var share = document.getElementById('shareBtn'), bar = share.parentNode;
  bar.className = 'absolute top-3 right-3 flex flex-wrap justify-end items-center gap-2';
  bar.style.maxWidth = '75%';
  function button(id) { var b = document.createElement('button'); b.id = id; b.type = 'button'; b.className = 'rounded-md border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800'; bar.insertBefore(b, share); return b; }
  var themeBtn = button('themeBtn'), dimBtn = button('dimBtn');
  var pick = document.createElement('select'); pick.id = 'biomePick'; pick.setAttribute('aria-label', 'Biome');
  pick.className = 'rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100';
  bar.insertBefore(pick, share);

  var theme = load('standcraft.theme', 'classic');
  function applyTheme() {
    if (!THEMES.some(function (t) { return t[0] === theme; })) theme = 'classic';
    document.documentElement.setAttribute('data-theme', theme);
    var sheet = document.getElementById('mcTheme'); if (sheet) sheet.disabled = theme !== 'classic';
    themeBtn.textContent = 'Theme: ' + THEMES.filter(function (t) { return t[0] === theme; })[0][1];
  }
  themeBtn.onclick = function () {
    var i = THEMES.map(function (t) { return t[0]; }).indexOf(theme);
    theme = THEMES[(i + 1) % THEMES.length][0]; save('standcraft.theme', theme); applyTheme();
  };
  applyTheme();

  var B = window.Biomes, dims = ['Overworld', 'Nether', 'End'], biome = load('standcraft.biome', 'Plains');
  if (!B.all[biome]) biome = 'Plains';
  function fill() {
    var dim = B.all[biome].dim, cat = null, grp;
    pick.innerHTML = '';
    B.order.forEach(function (n) {
      if (B.all[n].dim !== dim) return;
      if (B.all[n].cat !== cat) { cat = B.all[n].cat; grp = document.createElement('optgroup'); grp.label = cat; pick.appendChild(grp); }
      grp.appendChild(new Option(n, n));
    });
    pick.value = biome; dimBtn.textContent = 'Dimension: ' + dim;
  }
  function go(n) { biome = n; save('standcraft.biome', n); fill(); B.show(n); }
  dimBtn.onclick = function () { go(B.defaults[dims[(dims.indexOf(B.all[biome].dim) + 1) % 3]]); };
  pick.onchange = function () { go(pick.value); };
  fill(); B.show(biome);
})();
