/* The mentor sign-up, /mentor-signup. give-stage.js shows one screen at a time; this file checks a
   screen's answer before the next one opens, keeps the Enter key from sending the form early, and
   takes the person back to a screen whose answer is missing when they press Send. The form itself is
   sent by the site's own form script, in the page. Loads after give-stage.js. */
(function () {
	var form = document.querySelector('.ms-form');
	if (!form) { return; }
	function fields(el) { return [].slice.call(el.querySelectorAll('input:not([type=hidden]),select,textarea')); }
	function firstBad(el) { return fields(el).filter(function (f) { return f.name !== 'website' && !f.checkValidity(); })[0]; }
	function screenOf(el) { return el.closest('.gs-screen'); }
	function complain(f) { f.focus({ preventScroll: false }); if (f.reportValidity) { f.reportValidity(); } }

	// Next: the answer on this screen first
	form.addEventListener('click', function (e) {
		var a = e.target.closest && e.target.closest('[data-next]');
		if (!a) { return; }
		var bad = firstBad(screenOf(a));
		if (bad) { e.preventDefault(); complain(bad); }
	});
	// Enter in a text box goes to the next screen. On the last screen it sends.
	form.addEventListener('keydown', function (e) {
		if (e.key !== 'Enter' || !e.target.matches('input')) { return; }
		var next = screenOf(e.target).querySelector('[data-next]');
		if (next) { e.preventDefault(); next.click(); }
	});
	// The ways to help are tick boxes. They go to us as one line.
	var help = form.querySelector('input[name="help"]');
	var ticks = [].slice.call(form.querySelectorAll('[data-help]'));
	function gather() { if (help) { help.value = ticks.filter(function (t) { return t.checked; }).map(function (t) { return t.value; }).join('; '); } }
	ticks.forEach(function (t) { t.addEventListener('change', gather); });
	gather();
	// Send: every answer is checked here, because the form does not use the browser's own check
	// (it cannot point at a box on a screen that is not showing).
	form.addEventListener('submit', function (e) {
		gather();
		var bad = firstBad(form);
		if (!bad) { return; }
		e.preventDefault();
		e.stopPropagation();
		var id = screenOf(bad).dataset.screen;
		if (location.hash.slice(1) !== id && !(id === 'welcome' && !location.hash)) {
			location.hash = id;
			setTimeout(function () { complain(bad); }, 80);
		} else { complain(bad); }
	});
	// One count when the video first plays, as for the site's other videos.
	var video = document.querySelector('.ms-video'), counted = false;
	if (video) {
		video.addEventListener('play', function () {
			if (counted) { return; }
			counted = true;
			var d = { cta_type: 'explainer-video', cta_location: 'mentor-signup-video' };
			try {
				window.dataLayer = window.dataLayer || [];
				window.dataLayer.push({ event: 'cta_click', cta_type: d.cta_type, cta_location: d.cta_location });
				if (window.gtag) { window.gtag('event', 'cta_click', d); }
			} catch (err) {}
		});
		// leaving the first screen stops the video
		window.addEventListener('hashchange', function () { if (location.hash && location.hash !== '#welcome') { video.pause(); } });
	}
})();
