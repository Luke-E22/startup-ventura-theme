/* The guided Give page (branch give-stage). Each screen is a section with data-screen, and its
   own address: /give is the welcome, /give#ways the ways to give. The browser's Back button and
   a direct link both work. Without this file every screen shows in order on one page. */
(function () {
	var root = document.querySelector('.gs');
	if (!root) { return; }
	var screens = [].slice.call(root.querySelectorAll('.gs-screen'));
	var back = root.querySelector('[data-back]'), close = root.querySelector('[data-close]');
	var at = null, depth = 0, goingBack = false;
	function wanted() {
		var h = location.hash.slice(1);
		return screens.some(function (s) { return s.dataset.screen === h; }) ? h : 'welcome';
	}
	function show() {
		var next = wanted();
		if (next === at) { return; }
		var first = at === null;
		if (!first) { depth = goingBack ? Math.max(0, depth - 1) : depth + 1; }
		var order = screens.map(function (s) { return s.dataset.screen; });
		var backward = goingBack || (!first && order.indexOf(next) < order.indexOf(at));
		root.dataset.dir = first ? 'first' : backward ? 'back' : 'fwd';
		root.dataset.at = next; at = next; goingBack = false;
		screens.forEach(function (s) { s.classList.toggle('is-on', s.dataset.screen === next); });
		back.hidden = next === 'welcome';
		window.scrollTo(0, 0);
		if (!first) { root.querySelector('.gs-screen.is-on .gs-h').focus({ preventScroll: true }); }
	}
	function goBack() {
		if (at === 'welcome') { return; }
		goingBack = true;
		if (depth > 0) { history.back(); } else { location.hash = 'welcome'; }
	}
	back.addEventListener('click', function (e) { e.preventDefault(); goBack(); });
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { goBack(); } });
	// Close returns to the page on this site that the person came from, or goes home.
	try { var r = new URL(document.referrer); if (r.origin === location.origin && r.pathname !== location.pathname) { close.href = r.href; } } catch (err) {}
	window.addEventListener('hashchange', show);
	// Phase 1 only: answers whose screens are not built yet say so.
	[].slice.call(root.querySelectorAll('[data-later]')).forEach(function (a) {
		a.addEventListener('click', function (e) { e.preventDefault(); a.closest('.gs-screen').querySelector('.gs-say').textContent = 'That screen comes in phase 2.'; });
	});
	show();
})();
