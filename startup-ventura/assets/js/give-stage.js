/* The guided Give page. Each screen is a section with data-screen, and its own address: /give is
   the welcome, /give#ways the ways to give. The browser's Back button and a direct link both work.
   Without this file every screen shows in order on one page. Loads before main.js, which adds the
   click tracking and the campaign tags. */
(function () {
	var root = document.querySelector('.gs');
	if (!root) { return; }
	var screens = [].slice.call(root.querySelectorAll('.gs-screen'));
	var names = screens.map(function (s) { return s.dataset.screen; });
	var back = root.querySelector('[data-back]'), close = root.querySelector('[data-close]');
	var trail = []; // the screens behind this one, in this visit
	var photos = {}; // each screen's photo, by the screen's name
	[].slice.call(root.querySelectorAll('.gs-photo')).forEach(function (f) { photos[f.dataset.for] = f; });
	// A photo loads when its screen opens, or a moment sooner, when a pointer or focus lands on the
	// link to it. It fades in once it is ready, and the photo before it fades out.
	function warm(name) { var f = photos[name]; if (f) { f.querySelector('img').loading = 'eager'; } }
	function showPhoto(name) {
		Object.keys(photos).forEach(function (n) {
			var f = photos[n], img = f.querySelector('img');
			if (n !== name) {
				if (f.hidden) { return; }
				f.classList.remove('is-on');
				setTimeout(function () { if (!f.classList.contains('is-on')) { f.hidden = root.dataset.at !== n; } }, 450);
				return;
			}
			f.hidden = false;
			warm(n);
			var on = function () { if (root.dataset.at === n) { f.classList.add('is-on'); } };
			if (img.complete && img.naturalWidth) { void f.offsetWidth; on(); } else { img.addEventListener('load', on, { once: true }); }
		});
	}
	function wanted() { var h = location.hash.slice(1); return names.indexOf(h) > -1 ? h : 'welcome'; }
	function show() {
		var next = wanted(), at = trail[trail.length - 1], first = !trail.length;
		if (next === at) { return; }
		var backward = trail.length > 1 && trail[trail.length - 2] === next;
		if (backward) { trail.pop(); } else if (next === 'welcome') { backward = !first; trail = [next]; } else { trail.push(next); }
		root.dataset.dir = first ? 'first' : backward ? 'back' : 'fwd';
		root.dataset.at = next;
		screens.forEach(function (s) { s.classList.toggle('is-on', s.dataset.screen === next); });
		showPhoto(next);
		back.hidden = next === 'welcome';
		window.scrollTo(0, 0);
		if (!first) { root.querySelector('.is-on .gs-h').focus({ preventScroll: true }); }
	}
	// Back goes to the screen before this one. On a direct link there is none, so it goes up a level.
	function goBack() {
		var on = root.querySelector('.gs-screen.is-on');
		if (on.dataset.screen === 'welcome') { return; }
		if (trail.length > 1) { history.back(); } else { trail = [on.dataset.up, on.dataset.screen]; location.hash = on.dataset.up; }
	}
	back.addEventListener('click', function (e) { e.preventDefault(); goBack(); });
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { goBack(); } });
	// Close returns to the page on this site that the person came from, or goes home.
	try { var r = new URL(document.referrer); if (r.origin === location.origin && r.pathname !== location.pathname) { close.href = r.href; } } catch (err) {}
	// A line with an end date goes when the date passes, even if the site has not been rebuilt.
	[].slice.call(root.querySelectorAll('[data-until]')).forEach(function (el) { if (Date.now() >= +el.dataset.until) { el.parentNode.removeChild(el); } });
	['pointerover', 'touchstart', 'focusin'].forEach(function (type) {
		root.addEventListener(type, function (e) { var a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) { warm(a.getAttribute('href').slice(1)); } }, { passive: true });
	});
	function bar() { root.classList.toggle('is-scrolled', window.scrollY > 8); }
	window.addEventListener('scroll', bar, { passive: true });
	bar();
	window.addEventListener('hashchange', show);
	show();
})();
