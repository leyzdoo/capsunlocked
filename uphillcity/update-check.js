// When a newer Uphill City is published, save the player, sign them out and load it, so they know it's there.
(function () {
  var mine = document.querySelector('meta[name="game-version"]').content;
  var store = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
                set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  if (store.get('uphill.updated') === mine) {
    document.getElementById('loginMsg').textContent = 'Uphill City has a new update! Sign in to play it.';
    store.set('uphill.updated', '');
  }
  function check() {
    fetch('/uphillcity/version.txt?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (v) {
        v = v.trim();
        // The second test stops a reload loop if an old copy of the page is served again.
        if (!/^[0-9a-f]{12}$/.test(v) || v === mine || store.get('uphill.tried') === v) return;
        store.set('uphill.tried', v);
        store.set('uphill.updated', v);
        if (document.getElementById('hud').classList.contains('on')) document.getElementById('bOut').click();
        location.reload();
      }).catch(function () {});
  }
  setInterval(check, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
})();
