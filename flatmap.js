/* 청주 밖에 있는 사람을 보여 주는 평면 지도 (회장님 2026-12-28: "디오라마 맵은 아니지만 위치나 뭐가 있는지 정도는 보여줘야"). 3D 지도는 청주만 있어서 밖은 브이월드 배경지도를 쓴다.
   브이월드 약관: 타일을 저장하지 않는다(화면에 바로 띄우기만 함), 오픈플랫폼을 썼다고 표시한다. 키(CJ_VKEY)가 없으면 ok()가 거짓이라 쓰지 않는다. 내 컴퓨터에서는 tool/serve.py 가 /vkey.js 로 개발키를 준다.
   운영키를 받기 전에는 웹·앱에 키를 넣지 않는다 */
(function () {
  if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') { var s = document.createElement('script'); s.src = 'vkey.js'; document.head.appendChild(s); }
  var box, pane, info, z = 10, cx = 0, cy = 0, get = null, pick = null, timer = 0, tiles = {}, marks = [], pts = {}, moved = 0;
  var W = function (lon, z) { return (lon + 180) / 360 * 256 * Math.pow(2, z); };
  var H = function (lat, z) { var r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 256 * Math.pow(2, z); };
  function draw() {
    if (!box || box.style.display === 'none') return;
    var w = pane.clientWidth, h = pane.clientHeight, x0 = cx - w / 2, y0 = cy - h / 2, seen = {};
    for (var tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + w) / 256); tx++) for (var ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + h) / 256); ty++) {
      var k = z + '/' + ty + '/' + tx, im = tiles[k]; seen[k] = 1;
      if (!im) { im = tiles[k] = document.createElement('img'); im.alt = ''; im.draggable = false; im.style.cssText = 'position:absolute;width:256px;height:256px;max-width:none'; im.onerror = function () { this.style.visibility = 'hidden'; };
        im.src = 'https://api.vworld.kr/req/wmts/1.0.0/' + window.CJ_VKEY + '/Base/' + k + '.png'; pane.insertBefore(im, pane.firstChild); }
      im.style.left = Math.round(tx * 256 - x0) + 'px'; im.style.top = Math.round(ty * 256 - y0) + 'px'; }
    for (var o in tiles) if (!seen[o]) { tiles[o].remove(); delete tiles[o]; }
    marks.forEach(function (m, i) { var p = pts[i]; if (!p) return; m.style.left = Math.round(W(p.lon, z) - x0) + 'px'; m.style.top = Math.round(H(p.lat, z) - y0) + 'px'; });
  }
  function refresh() {   // 1초마다 사람들 자리를 새로 읽는다
    var list = get ? get() : [];
    while (marks.length > list.length) marks.pop().remove();
    list.forEach(function (p, i) {
      var m = marks[i];
      if (!m) { m = marks[i] = document.createElement('button'); m.type = 'button'; m.style.cssText = 'position:absolute;transform:translate(-50%,-50%);min-height:0;padding:5px 11px;border:3px solid #fff;border-radius:999px;color:#fff;font:900 13px system-ui,"Malgun Gothic",sans-serif;white-space:nowrap;box-shadow:0 3px 10px rgba(20,30,30,.4);z-index:2';
        m.addEventListener('click', function () { var q = pts[i]; if (moved > 6 || !q) return; if (q.inside && pick) { close(); pick(q); } }); pane.appendChild(m); }
      pts[i] = p; m.style.background = p.color; m.textContent = p.name + (p.inside ? ' · 3D로 보기' : p.km != null ? ' · 청주에서 ' + p.km + 'km' : ''); });
    info.textContent = list.length ? '' : '아직 위치를 보낸 사람이 없어요';
    draw();
  }
  function fit(list) {
    var w = pane.clientWidth, h = pane.clientHeight; if (!list.length) return;
    var la = list.map(function (p) { return p.lat; }), lo = list.map(function (p) { return p.lon; }), a = Math.min.apply(0, la), b = Math.max.apply(0, la), c = Math.min.apply(0, lo), d = Math.max.apply(0, lo);
    for (z = 15; z > 6; z--) if (W(d, z) - W(c, z) < w - 220 && H(a, z) - H(b, z) < h - 180) break;
    cx = (W(c, z) + W(d, z)) / 2; cy = (H(a, z) + H(b, z)) / 2;
  }
  function zoom(n, px, py) {   // (px,py): 화면에서 가만히 둘 자리
    n = Math.max(6, Math.min(18, n)); if (n === z) return;
    var w = pane.clientWidth, h = pane.clientHeight; if (px == null) { px = w / 2; py = h / 2; }
    var f = Math.pow(2, n - z); cx = (cx - w / 2 + px) * f - px + w / 2; cy = (cy - h / 2 + py) * f - py + h / 2; z = n; draw();
  }
  function build() {
    box = document.createElement('div'); box.id = 'flatmap'; box.style.cssText = 'position:fixed;inset:0;z-index:60;background:#e9e6dc;font-family:system-ui,"Malgun Gothic",sans-serif';
    var b = 'min-width:46px;min-height:46px;border:0;border-radius:999px;background:#fff;color:#1f2a2e;font:800 16px system-ui,"Malgun Gothic",sans-serif;box-shadow:0 4px 12px rgba(0,0,0,.25);';
    box.innerHTML = '<div class="fp" style="position:absolute;inset:0;overflow:hidden;touch-action:none;cursor:grab"></div>' +
      '<button type="button" class="fx" style="position:absolute;left:10px;top:calc(10px + env(safe-area-inset-top,0px));padding:0 18px;z-index:3;' + b + '">&#8592; 3D 지도로</button>' +
      '<div style="position:absolute;right:10px;bottom:34px;display:flex;flex-direction:column;gap:8px;z-index:3"><button type="button" class="fi" style="' + b + '">+</button><button type="button" class="fo" style="' + b + '">&#8722;</button></div>' +
      '<div class="fn" style="position:absolute;left:10px;right:10px;top:70px;text-align:center;pointer-events:none;font-weight:800;color:#1f2a2e"></div>' +
      '<div style="position:absolute;left:0;bottom:0;padding:3px 8px;font-size:11px;background:rgba(255,255,255,.85);color:#333;z-index:3">지도: 국토교통부 브이월드 오픈플랫폼</div>';
    document.body.appendChild(box); pane = box.querySelector('.fp'); info = box.querySelector('.fn');
    box.querySelector('.fx').onclick = close; box.querySelector('.fi').onclick = function () { zoom(z + 1); }; box.querySelector('.fo').onclick = function () { zoom(z - 1); };
    var P = new Map(), pinch = 0;
    pane.addEventListener('pointerdown', function (e) { P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) moved = 0; pinch = 0; });
    var up = function (e) { P.delete(e.pointerId); pinch = 0; };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    pane.addEventListener('pointermove', function (e) {
      var o = P.get(e.pointerId); if (!o) return; var dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 1) { moved += Math.abs(dx) + Math.abs(dy); cx -= dx; cy -= dy; draw(); return; }
      var a = Array.from(P.values()), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); moved = 99;
      if (!pinch) pinch = d; else if (d > pinch * 1.5 || d < pinch / 1.5) { zoom(z + (d > pinch ? 1 : -1), (a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2); pinch = d; } });
    var wt = 0; pane.addEventListener('wheel', function (e) { e.preventDefault(); if (Date.now() - wt < 180) return; wt = Date.now(); zoom(z + (e.deltaY < 0 ? 1 : -1), e.clientX, e.clientY); }, { passive: false });
    addEventListener('resize', draw);
  }
  function close() { if (!box) return; box.style.display = 'none'; clearInterval(timer); }
  window.CJFlat = {
    ok: function () { return !!window.CJ_VKEY; },
    /* getList(): [{name,color,lat,lon,inside,km}], onPick(p): 청주 안 사람을 누르면 3D로, focus: 처음에 가운데 둘 자리(없으면 모두 보이게) */
    open: function (getList, onPick, focus) { if (!box) build(); get = getList; pick = onPick; box.style.display = 'block'; var list = get();
      if (focus) { z = 11; cx = W(focus.lon, z); cy = H(focus.lat, z); } else fit(list);
      refresh(); clearInterval(timer); timer = setInterval(refresh, 1000); },
    close: close
  };
})();
