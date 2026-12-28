/* 구글 애널리틱스(GA4, 파이어베이스 프로젝트 dioramamap). 웹(지도 바깥 틀, 소개 페이지, 청주 소식)에서만 돈다. 앱은 map.html 을 바로 열어서 이 파일을 안 읽는다.
   중요: 주소의 ?room=(친구 모임 번호)와 ?x=&z=(내 위치)가 구글로 가면 안 된다. 그래서 태그를 주소에 꼬리가 없는 숨은 틀(ga.html) 안에서만 돌린다.
   콘솔의 "향상된 측정"은 꺼 둔다. 시험: 내 컴퓨터에서 ?gatest=1 */
(function () {
  var q = new URLSearchParams(location.search), local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (local ? q.get('gatest') !== '1' : location.protocol !== 'https:') return;
  if (window.ReactNativeWebView) return;
  // 태그는 이 화면이 아니라 보이지 않는 틀(ga.html) 안에서 돈다. 태그는 "보내지 말라"고 해도 실제 주소를 보내기 때문이다(2026-12-28 시험으로 확인)
  var ref = '';
  try { var r = new URL(document.referrer); ref = r.origin === location.origin ? r.origin + r.pathname : r.origin + '/'; } catch (e) {}
  var frame = null;
  function start() {
    if (frame) return;
    window.cjGaData = { id: 'G-LRL2D604D5', ref: ref, title: document.title };
    frame = document.createElement('iframe'); frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1; frame.title = '방문 통계'; frame.referrerPolicy = 'no-referrer';
    frame.style.cssText = 'display:none';
    var self = document.querySelector('script[src$="ga.js"]');
    frame.src = new URL('ga.html', self.src).href; document.body.appendChild(frame);
  }
  // 앱 설치 단추를 누른 수만 센다(어느 스토어인지만, 주소는 안 보냄)
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="play.google.com"],a[href*="galaxystore.samsung.com"]');
    try { if (a) frame.contentWindow.cjEvent('store_click', { store: a.href.indexOf('samsung') > 0 ? 'galaxy' : 'play' }); } catch (x) {}
  }, true);
  var waited = 0;
  // 지도 화면에서는 첫 지도가 세워진 뒤에 태그를 받는다(지도가 늦어지지 않게). 30초가 지나면 그냥 시작한다
  (function wait() {
    var isMap = false, built = false;
    try { isMap = '__map' in window; built = isMap && !!window.__map.__tBuilt; } catch (e) {}
    if ((isMap ? built : document.readyState === 'complete') || ++waited > 30) start(); else setTimeout(wait, 1000);
  })();
})();
