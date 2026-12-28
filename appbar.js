/* 안드로이드에서 웹으로 본 사람에게 앱 설치 띠를 띄운다. 닫거나 스토어를 누르면 30일 동안 안 띄운다. 아이폰에는 앱이 없어서 아무것도 안 띄우고 스토어 단추도 숨긴다.
   지도 바깥 틀(index.html), 소개 페이지, 청주 소식 글이 함께 쓴다. 앱은 map.html 을 바로 열어서 이 파일을 안 읽는다. 시험: ?appbar=1 (기기·30일 기억 무시) */
(function () {
  var ua = navigator.userAgent, q = new URLSearchParams(location.search), test = q.get('appbar') === '1';
  var PLAY = 'https://play.google.com/store/apps/details?id=com.dioramamap.app', GAL = 'https://galaxystore.samsung.com/detail/com.dioramamap.app';
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    var st = document.createElement('style'); st.textContent = 'a[href*="play.google.com"],a[href*="galaxystore.samsung.com"]{display:none!important}'; document.head.appendChild(st); if (!test) return;
  }
  if (!test && !/Android/i.test(ua)) return;
  if (location.protocol === 'file:' || window.ReactNativeWebView || matchMedia('(display-mode: standalone)').matches) return;
  if ((q.get('room') || '').replace(/[^A-Za-z0-9]/g, '').length >= 8) return;   // 초대 주소로 온 사람은 초대 카드만 본다
  try { if (!test && Date.now() - (+localStorage.getItem('cjAppBar') || 0) < 30 * 864e5) return; } catch (e) {}
  function remember() { try { localStorage.setItem('cjAppBar', String(Date.now())); } catch (e) {} }
  var bar = null, waited = 0, done = false;
  function busy() {   // 지도가 아직 불러오는 중이거나 정보 창이 열려 있으면 띠를 안 띄운다(가린다)
    var pill = document.querySelector('[role=status]'); if (pill && pill.style.display !== 'none' && pill.style.opacity !== '0') return true;
    try { var f = window.__map && window.__map.document.getElementById('sheet'); if (f && !f.hidden) return true; } catch (e) {}
    return false; }
  function make() {
    bar = document.createElement('div'); bar.id = 'appBar';
    bar.style.cssText = 'position:fixed;z-index:38;left:50%;top:' + (document.querySelector('header') ? 8 : 92) + 'px;transform:translateX(-50%);width:min(360px,calc(100vw - 16px));box-sizing:border-box;padding:10px 12px 12px;border-radius:16px;background:#fffdf7;border:1px solid #e3dccb;box-shadow:0 6px 18px rgba(31,42,46,.25);color:#1f2a2e;font:14px/1.4 system-ui,"Malgun Gothic",sans-serif;word-break:keep-all';
    var btn = 'flex:1;text-align:center;padding:10px 4px;border-radius:10px;text-decoration:none;font-weight:800;';
    bar.innerHTML = '<div style="display:flex;gap:8px;align-items:flex-start"><div style="flex:1"><b>안드로이드는 앱으로 설치할 수 있어요</b><br><span style="color:#55625c;font-size:13px">화면을 꺼도 친구에게 내 위치가 가고, 지도가 빨리 열려요</span></div>' +
      '<button type="button" aria-label="닫기" style="border:0;background:none;font:20px/1 system-ui;color:#6b7a72;padding:4px 6px;min-height:32px">&#10005;</button></div>' +
      '<div style="display:flex;gap:8px;margin-top:8px"><a href="' + PLAY + '" style="' + btn + 'background:#1f7a5a;color:#fff">구글 플레이</a><a href="' + GAL + '" style="' + btn + 'background:#eef3ef;color:#1f2a2e">갤럭시 스토어</a></div>';
    bar.querySelector('button').onclick = function () { done = true; remember(); bar.remove(); };
    [].forEach.call(bar.querySelectorAll('a'), function (a) { a.addEventListener('click', function () { done = true; remember(); setTimeout(function () { bar.remove(); }, 300); }); });
    document.body.appendChild(bar); }
  function tick() { if (done) return; waited++; var b = busy(); if (!bar) { if (waited >= 8 && !b) make(); } else bar.style.display = b ? 'none' : ''; setTimeout(tick, 1000); }
  setTimeout(tick, 1000);
})();
