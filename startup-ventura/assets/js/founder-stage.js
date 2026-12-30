/* The founder application, /founder-application. give-stage.js shows one screen at a time; this file
   keeps the answers in this browser, checks them, lists what is missing on the last screen, uploads
   the deck and sends the application. Next stops only for an answer that is wrong, never for one
   that is empty, so a founder can look at every question first. Loads after give-stage.js.
   The checks repeat the member portal's (lib/applications/schemas.ts there). The portal decides. */
(function () {
	var root = document.querySelector('.fa'), form = document.querySelector('.fa-form');
	if (!root || !form) { return; }
	var API = '/.netlify/functions/founder-application';
	var KEY = 'sv.founder-application.' + root.dataset.cohort + '.v1';
	var MAIL = 'info@startupventura.com';
	var TRY_AGAIN = 'We could not send your application. Your answers are safe in this browser. Please try again in a few minutes, or write to ' + MAIL + '.';
	var WEB = /^https?:\/\/\S+$/, EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/, INT = /^[1-9][0-9]{0,2}$/;
	var hosts = form.dataset.videoHosts.split(' ');
	var urlMax = +form.dataset.urlMax;
	var founderRequired = form.dataset.founderRequired.split(' ');
	function all(sel, el) { return [].slice.call((el || root).querySelectorAll(sel)); }
	function one(sel, el) { return (el || root).querySelector(sel); }
	function show(el, on) { if (el) { el.hidden = !on; } }
	function len(s) { return Array.from(s).length; }

	/* ---------- reading and writing an answer ---------- */
	var fields = all('[data-field]', form), byName = {};
	fields.forEach(function (f) { byName[f.dataset.field] = f; });
	function controls(name) { return all('[name="' + name + '"]', form); }
	function get(name) {
		var c = controls(name);
		if (!c.length) { return ''; }
		if (c[0].type === 'radio' || c[0].type === 'checkbox') { var on = c.filter(function (x) { return x.checked; })[0]; return on ? on.value : ''; }
		return c[0].value.replace(/\r\n/g, '\n').trim();
	}
	function set(name, value) {
		controls(name).forEach(function (c) {
			if (c.type === 'radio' || c.type === 'checkbox') { c.checked = !!value && c.value === value; } else { c.value = value || ''; }
		});
	}
	var names = fields.map(function (f) { return f.dataset.field; }).filter(function (n) { return n !== 'deck_path'; });
	function founderOf(name) { var m = /^founder_(\d)_/.exec(name); return m ? +m[1] : 0; }
	function founderNames(n) { return names.filter(function (x) { return founderOf(x) === n; }); }
	function founderBlock(n) { return one('[data-founder="' + n + '"]', form); }
	function founderOn(n) { return n === 1 || !founderBlock(n).hidden; }
	function founderEmpty(n) { return founderNames(n).every(function (x) { return !get(x); }); }

	/* ---------- the draft ---------- */
	var draft = { v: 1, values: {}, founders: 1, deck: null, at: '', savedAt: 0, sentAt: 0 }, canSave = true;
	try { localStorage.setItem(KEY + '.test', '1'); localStorage.removeItem(KEY + '.test'); } catch (err) { canSave = false; }
	function load() {
		try {
			var d = JSON.parse(localStorage.getItem(KEY) || 'null');
			if (d && d.v === 1 && d.values && typeof d.values === 'object') { draft = d; }
		} catch (err) {}
		if (draft.deck && Date.now() - draft.deck.at > +form.dataset.deckHours * 36e5) { draft.deck = null; draft.deckGone = true; }
	}
	function savedLine() {
		var text = '';
		if (!canSave) { text = 'This browser cannot keep your answers. Finish in one visit, or copy long answers somewhere safe first.'; }
		else if (draft.savedAt) {
			var d = new Date(draft.savedAt), time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
			text = 'Saved in this browser ' + (d.toDateString() === new Date().toDateString() ? 'at ' + time : 'on ' + d.toLocaleDateString([], { month: 'long', day: 'numeric' }) + ' at ' + time) + '.';
		}
		all('[data-saved]').forEach(function (p) { p.textContent = text; });
	}
	function store() {
		if (!canSave) { savedLine(); return; }
		try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch (err) { canSave = false; }
		savedLine();
	}
	var timer = 0;
	// The two boxes on the last screen are never kept: each send confirms them again.
	function save() {
		clearTimeout(timer); timer = 0;
		draft.values = {};
		names.forEach(function (n) { if (n !== 'age_attested' && n !== 'confirm_true') { var v = get(n); if (v) { draft.values[n] = v; } } });
		draft.founders = [1, 2, 3, 4].filter(founderOn).length;
		draft.savedAt = Date.now();
		store();
	}
	function saveSoon() { clearTimeout(timer); timer = setTimeout(save, 400); }
	window.addEventListener('pagehide', function () { if (timer) { save(); } });

	/* ---------- checking an answer ---------- */
	function wrong(name) {
		var f = byName[name], v = get(name), kind = f.dataset.kind, max = +f.dataset.max;
		if (!v) { return ''; }
		if (kind === 'text' && max && len(v) > max) { return 'Shorten this answer to ' + max + ' characters or fewer.'; }
		if (kind === 'email' && (len(v) > max || !EMAIL.test(v))) { return 'Enter an email address such as name@example.com.'; }
		if (kind === 'url' && (len(v) > (max || urlMax) || !WEB.test(v))) { return 'Enter a web address that starts with http:// or https://, up to ' + (max || urlMax) + ' characters.'; }
		if (kind === 'int' && !INT.test(v)) { return 'Enter a whole number from 1 to 999.'; }
		if (kind === 'video') {
			var host = (/^https:\/\/(?:www\.|m\.)?([^/\s]+)\/\S+$/.exec(v) || [])[1];
			if (len(v) > (max || urlMax) || hosts.indexOf(host) < 0) { return 'Paste a link that starts with https:// on YouTube, Loom or Vimeo.'; }
		}
		return '';
	}
	function needed(name) {
		var f = byName[name], n = founderOf(name);
		if (n) { return founderOn(n) && (n === 1 || !founderEmpty(n)) && founderRequired.indexOf(name.replace(/^founder_\d_/, '')) > -1; }
		if (f.dataset.when) { var w = f.dataset.when.split('='); return get(w[0]) === w[1]; }
		return f.hasAttribute('data-req');
	}
	function say(name, text) {
		var f = byName[name], p = f && one('#fa-' + name + '-err', f);
		if (!p) { return; }
		p.textContent = text; show(p, !!text);
		controls(name).forEach(function (c) { if (text) { c.setAttribute('aria-invalid', 'true'); } else { c.removeAttribute('aria-invalid'); } });
	}
	function label(name) {
		var f = byName[name], n = founderOf(name), el = f && (one('legend', f) || one('label', f) || one('.fa-label', f));
		if (el && el.closest('.fa-opt')) { el = one('span', el); }
		var text = el ? el.textContent.replace('(optional)', '').trim() : name;
		return n > 1 ? 'Founder ' + n + ': ' + text : text;
	}
	function screenOf(name) { return byName[name] ? byName[name].closest('.gs-screen').dataset.screen : 'review'; }

	/* ---------- what shows ---------- */
	function counters() {
		all('[data-len]', form).forEach(function (p) {
			var f = p.closest('[data-field]'), max = +f.dataset.max, n = len(get(f.dataset.field));
			p.textContent = n > max * 0.6 ? n.toLocaleString('en-US') + ' of ' + max.toLocaleString('en-US') : '';
			p.classList.toggle('is-over', n > max);
		});
	}
	function conditions() {
		all('[data-when]', form).forEach(function (f) { var w = f.dataset.when.split('='); show(f, get(w[0]) === w[1]); });
	}
	function rowEmpty(row) { return all('input', row).every(function (i) { return !i.value.trim(); }); }
	function rows() {
		all('[data-rows]', form).forEach(function (box) {
			var list = all('[data-row]', box), last = 0;
			list.forEach(function (r, i) { if (!rowEmpty(r)) { last = i; } });
			list.forEach(function (r, i) { if (i <= last) { show(r, true); } });
			show(one('[data-add-row]', box), list.some(function (r) { return r.hidden; }));
		});
	}
	function founders(count) {
		[2, 3, 4].forEach(function (n) { show(founderBlock(n), n <= count); });
		show(one('[data-add-founder]', form), count < +form.dataset.maxFounders);
	}
	function refresh() { conditions(); rows(); counters(); }

	/* ---------- the last screen: what is left ---------- */
	var server = {}; // what the portal refused, by name, until that answer changes
	function left() {
		return names.concat('deck_path').map(function (n) {
			var text = n === 'deck_path' ? '' : wrong(n), hiddenNow = byName[n].dataset.when && byName[n].hidden;
			if (hiddenNow) { return null; }
			if (!text && server[n]) { text = server[n]; }
			if (text) { return { name: n, wrong: true, text: text }; }
			return n !== 'deck_path' && needed(n) && !get(n) ? { name: n, wrong: false, text: '' } : null;
		}).filter(Boolean);
	}
	function review() {
		var items = left(), todo = 0;
		all('[data-section]').forEach(function (li) {
			var mine = items.filter(function (i) { return screenOf(i.name) === li.dataset.section; });
			todo += mine.length;
			li.classList.toggle('is-done', !mine.length);
			li.classList.toggle('is-left', !!mine.length);
			one('[data-state]', li).textContent = mine.length ? mine.length + ' left' : 'Ready';
			var ul = one('[data-left]', li);
			ul.textContent = '';
			mine.forEach(function (i) {
				var a = document.createElement('a'), row = document.createElement('li');
				a.href = '#' + li.dataset.section; a.dataset.goto = i.name;
				a.textContent = label(i.name) + (i.wrong ? (/[?.]$/.test(label(i.name)) ? ' ' : '. ') + i.text : '');
				a.className = i.wrong ? 'is-wrong' : '';
				row.appendChild(a); ul.appendChild(row);
			});
		});
		one('[data-review-title]').textContent = todo ? 'Almost there.' : 'Ready to send.';
		one('[data-review-lead]').textContent = todo ? (todo === 1 ? 'One answer is left.' : todo + ' answers are left.') + ' Choose one to go to it.' : 'Every question has its answer. Open any section to read it once more.';
		return items;
	}
	function goTo(name) {
		var id = screenOf(name);
		var put = function () {
			var c = controls(name).filter(function (x) { return x.offsetParent !== null; })[0] || one('#fa-' + name);
			if (c) { c.focus({ preventScroll: true }); byName[name].scrollIntoView({ block: 'center' }); }
		};
		if (root.dataset.at !== id) { location.hash = id; setTimeout(put, 90); } else { put(); }
	}

	/* ---------- the deck ---------- */
	var deckBox = one('[data-deck]'), file = one('input[type=file]', deckBox), deckText = one('[data-deck-state]'), upload = null;
	function deckShow(text) {
		deckText.textContent = text !== undefined ? text : draft.deck ? 'Uploaded: ' + draft.deck.name : '';
		one('[data-deck-label]').textContent = draft.deck ? 'Choose another PDF' : 'Choose a PDF';
		show(one('[data-deck-remove]'), !!draft.deck || !!upload);
	}
	function post(body) {
		return fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
			.then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d.http = r.status; return d; }); });
	}
	function put(url, f, ticket) {
		return new Promise(function (ok, no) {
			var x = new XMLHttpRequest();
			ticket.xhr = x;
			x.open('PUT', url); x.setRequestHeader('content-type', 'application/pdf');
			x.upload.onprogress = function (e) { if (e.lengthComputable && upload === ticket) { deckText.textContent = 'Uploading ' + f.name + ': ' + Math.round(e.loaded / e.total * 100) + '%'; } };
			x.onload = function () { if (x.status >= 200 && x.status < 300) { ok(); } else { no(new Error()); } };
			x.onerror = x.onabort = function () { no(new Error()); };
			x.send(f);
		});
	}
	file.addEventListener('change', function () {
		var f = file.files[0];
		file.value = '';
		if (!f) { return; }
		delete server.deck_path;
		var mb = +form.dataset.deckMax;
		if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { say('deck_path', 'Choose a PDF file.'); return; }
		if (f.size > mb) { say('deck_path', 'This file is over ' + mb / 1048576 + ' MB. Choose a smaller PDF.'); return; }
		if (!f.size) { say('deck_path', 'This file is empty. Choose another PDF.'); return; }
		say('deck_path', '');
		if (upload && upload.xhr) { upload.xhr.abort(); }
		var ticket = upload = {}, path = '';
		var stop = function (text) { var e = new Error(text); e.told = true; return e; };
		deckShow('Uploading ' + f.name);
		post({ action: 'deck-sign' }).then(function (d) {
			if (d.status !== 'ready') { throw stop(d.message || d.error); }
			if (upload !== ticket) { throw stop(''); }
			path = d.path;
			return put(d.uploadUrl, f, ticket);
		}).then(function () { return post({ action: 'deck-confirm', path: path }); }).then(function (d) {
			if (d.status !== 'ok') { throw stop(d.message || d.error); }
			if (upload !== ticket) { return; }
			upload = null;
			draft.deck = { path: path, name: f.name.slice(0, 120), at: Date.now() };
			delete draft.deckGone;
			save(); deckShow();
		}).catch(function (err) {
			if (upload !== ticket) { return; }
			upload = null; deckShow();
			say('deck_path', (err.told && err.message) || 'The deck did not upload. Check your connection, then choose the file again.');
		});
	});
	one('[data-deck-remove]').addEventListener('click', function () {
		if (upload && upload.xhr) { upload.xhr.abort(); }
		upload = null; draft.deck = null; delete server.deck_path;
		say('deck_path', ''); save(); deckShow(); file.focus();
	});

	/* ---------- buttons ---------- */
	// A button that removes answers asks once more, in its own words, before it does.
	function sure(btn) {
		if (btn.classList.contains('is-sure')) { btn.classList.remove('is-sure'); btn.textContent = btn.dataset.was; return true; }
		btn.dataset.was = btn.textContent; btn.textContent = btn.dataset.sure + ' Press again to confirm.'; btn.classList.add('is-sure');
		btn.addEventListener('blur', function off() { btn.removeEventListener('blur', off); if (btn.classList.contains('is-sure')) { btn.classList.remove('is-sure'); btn.textContent = btn.dataset.was; } });
		return false;
	}
	function shownFounders() { return [1, 2, 3, 4].filter(founderOn).length; }
	function removeFounder(n) {
		var count = shownFounders();
		for (var i = n; i <= 4; i++) {
			founderNames(i).forEach(function (x) { set(x, i < 4 ? get(x.replace('founder_' + i, 'founder_' + (i + 1))) : ''); say(x, ''); });
			all('[data-row]', founderBlock(i)).forEach(function (r) { show(r, r.dataset.row === '0'); });
		}
		Object.keys(server).forEach(function (x) { if (founderOf(x) >= n) { delete server[x]; } });
		founders(count - 1); refresh(); save();
		one('[data-add-founder]').focus();
	}
	function clearAll() {
		names.forEach(function (n) { set(n, ''); say(n, ''); });
		draft = { v: 1, values: {}, founders: 1, deck: null, at: '', savedAt: 0, sentAt: 0 };
		server = {};
		try { localStorage.removeItem(KEY); } catch (err) {}
		all('[data-row]', form).forEach(function (r) { show(r, r.dataset.row === '0'); });
		founders(1); refresh(); deckShow(); savedLine(); welcome();
	}
	root.addEventListener('click', function (e) {
		var t = e.target.closest && e.target.closest('a,button');
		if (!t) { return; }
		if (t.hasAttribute('data-next')) {
			var bad = all('[data-field]', t.closest('.gs-screen')).map(function (f) { return f.dataset.field; }).filter(function (n) {
				if (n === 'deck_path') { return false; }
				var off = byName[n].closest('[hidden]'), text = off ? '' : wrong(n);
				say(n, text); return !!text;
			})[0];
			if (bad) { e.preventDefault(); goTo(bad); }
		} else if (t.dataset.goto) { e.preventDefault(); goTo(t.dataset.goto); }
		else if (t.hasAttribute('data-add-founder')) {
			var next = shownFounders() + 1;
			founders(next); save(); one('input', founderBlock(next)).focus();
		} else if (t.dataset.removeFounder) { if (sure(t)) { removeFounder(+t.dataset.removeFounder); } }
		else if (t.hasAttribute('data-add-row')) {
			var row = all('[data-row]', t.closest('[data-rows]')).filter(function (r) { return r.hidden; })[0];
			show(row, true); one('input', row).focus();
			show(t, all('[data-row]', t.closest('[data-rows]')).some(function (r) { return r.hidden; }));
		} else if (t.hasAttribute('data-clear')) { if (sure(t)) { clearAll(); one('[data-start]').focus(); } }
	});
	form.addEventListener('input', function (e) {
		var f = e.target.closest('[data-field]');
		if (!f || e.target === file) { return; }
		var n = f.dataset.field;
		delete server[n];
		// a message goes as soon as the answer is right; a new one waits until the person leaves the box
		if (!one('.fa-err', f).hidden) { say(n, wrong(n)); }
		conditions(); counters(); saveSoon();
		if (root.dataset.at === 'review') { review(); }
	});
	form.addEventListener('focusout', function (e) {
		var f = e.target.closest('[data-field]');
		if (!f || e.target === file || !('value' in e.target)) { return; }
		// "example.com" becomes "https://example.com"
		if ((f.dataset.kind === 'url' || f.dataset.kind === 'video') && /^[^\s/:@]+\.[^\s/:@]+(\/\S*)?$/.test(e.target.value.trim())) { e.target.value = 'https://' + e.target.value.trim(); saveSoon(); }
		var text = wrong(f.dataset.field);
		if (text) { say(f.dataset.field, text); }
	});
	// Enter in a one line box goes to the next screen. It never sends.
	form.addEventListener('keydown', function (e) {
		if (e.key !== 'Enter' || !e.target.matches('input:not([type=file])')) { return; }
		e.preventDefault();
		var next = one('[data-next]', e.target.closest('.gs-screen'));
		if (next) { next.click(); }
	});

	/* ---------- when it takes applications ---------- */
	function when() {
		var from = +root.dataset.open, to = +root.dataset.closeAt, now = Date.now();
		if (now < from) { return 'before'; }
		if (!to || now < to) { return 'open'; }
		return now < to + +root.dataset.graceHours * 36e5 && draft.savedAt ? 'open' : 'closed';
	}
	function welcome() {
		var state = when(), started = Object.keys(draft.values).length > 0, start = one('[data-start]');
		show(one('[data-when-open]'), state === 'open'); show(one('[data-when-before]'), state === 'before'); show(one('[data-when-closed]'), state === 'closed');
		show(one('[data-clear]'), started);
		show(one('[data-resume-hide]'), !started);
		var line = one('[data-resume]');
		show(line, started);
		if (started) {
			start.textContent = draft.sentAt ? 'Open my answers' : 'Continue my application';
			start.setAttribute('href', '#' + (draft.sentAt ? 'review' : draft.at || 'commitment'));
			line.textContent = draft.sentAt ? 'You sent an application from this browser on ' + new Date(draft.sentAt).toLocaleDateString([], { month: 'long', day: 'numeric' }) + '. Your answers are still here. On a shared computer, clear them with Start over.' : 'Your answers from last time are still here.';
		} else { start.textContent = 'Start the application'; start.setAttribute('href', '#commitment'); }
	}
	function arrive() {
		var at = root.dataset.at, s = one('.gs-screen.is-on'), total = +root.dataset.steps;
		if (at !== 'welcome' && when() !== 'open') { location.replace('#welcome'); return; }
		root.style.setProperty('--done', at === 'review' ? 1 : (+(s.dataset.step || 0)) / (total + 1));
		if (at === 'welcome') { welcome(); return; }
		if (at === 'review') { if (timer) { save(); } review(); check(); }
		if (draft.savedAt && draft.at !== at) { draft.at = at; store(); } else { draft.at = at; }
		if (video) { video.pause(); }
	}

	/* ---------- the check that this is a person, on the last screen only ---------- */
	var widget = one('[data-turnstile]');
	function check() {
		if (!widget || widget.classList.contains('cf-turnstile')) { return; }
		widget.classList.add('cf-turnstile');
		if (window.svTurnstile) { window.svTurnstile(); } else { window.addEventListener('load', function () { if (window.svTurnstile) { window.svTurnstile(); } }); }
	}
	function token() { var i = form.querySelector('[name="cf-turnstile-response"]'); return i ? i.value : ''; }
	function person() {
		if (!widget || token()) { return Promise.resolve(token()); }
		return new Promise(function (ok, no) {
			var t0 = Date.now(), iv = setInterval(function () {
				if (token()) { clearInterval(iv); ok(token()); }
				else if (Date.now() - t0 > 30000) { clearInterval(iv); var e = new Error('The security check did not finish. Your answers are saved. Reload the page and send again.'); e.told = true; no(e); }
			}, 150);
		});
	}
	function again() { try { if (widget && window.turnstile) { window.turnstile.reset(widget); } } catch (err) {} }

	/* ---------- send ---------- */
	var button = one('button[type=submit]', form), status = one('[data-status]');
	function busy(on) {
		button.disabled = on;
		all('.swap>span', button).forEach(function (s) { s.setAttribute('aria-hidden', s.dataset.for === (on ? 'busy' : 'idle') ? 'false' : 'true'); });
	}
	function tell(text, bad) { status.textContent = text; status.className = 'fa-status' + (bad ? ' is-err' : ''); if (bad) { status.focus({ preventScroll: true }); status.scrollIntoView({ block: 'center' }); } }
	var sending = false;
	form.addEventListener('submit', function (e) {
		e.preventDefault();
		if (sending) { return; }
		save();
		delete server.deck_path; // the refused file is gone, and the application can go without one
		var items = review(), here = items.filter(function (i) { return screenOf(i.name) === 'review'; }), away = items.length - here.length;
		['age_attested', 'confirm_true'].forEach(function (n) { say(n, get(n) ? '' : n === 'age_attested' ? 'Confirm that you are 18 or older to apply.' : 'Tick the box to confirm that the answers are true, then send.'); });
		if (upload) { tell('The deck is still uploading. Wait until it finishes, then send again.', true); return; }
		if (away) { tell('Your application is not sent yet. ' + (away === 1 ? 'One answer is' : away + ' answers are') + ' left in the sections above.', true); return; }
		if (here.length) { goTo(here[0].name); return; }
		sending = true; busy(true); tell(widget && !token() ? 'One moment, checking that you are a person.' : '', false);
		var values = {};
		names.forEach(function (n) {
			var v = get(n), f = byName[n], k = founderOf(n);
			if (v && !(f.dataset.when && f.hidden) && !(k > 1 && !founderOn(k))) { values[n] = v; }
		});
		if (draft.deck) { values.deck_path = draft.deck.path; }
		person().then(function (t) {
			tell('', false);
			return post({ action: 'submit', token: t, website: form.elements.website.value, fields: values });
		}).then(function (d) {
			if (d.status === 'received') {
				draft.sentAt = Date.now(); store();
				try {
					window.dataLayer = window.dataLayer || [];
					window.dataLayer.push({ event: 'form_submit', form_name: 'founder-application' });
					if (window.gtag) { window.gtag('event', 'form_submit', { form_name: 'founder-application' }); }
				} catch (err) {}
				location.href = '/thanks-founder';
				return;
			}
			var e = new Error(d.message || d.error || TRY_AGAIN); e.told = true;
			if (d.status === 'refused') {
				server = {};
				(d.missing || []).forEach(function (m) { server[m.field] = 'This answer is needed before you can send.'; });
				Object.keys(d.fieldErrors || {}).forEach(function (n) { server[n] = d.fieldErrors[n]; });
				Object.keys(server).forEach(function (n) { if (byName[n]) { say(n, server[n]); } else { delete server[n]; } });
				if (server.deck_path) { draft.deck = null; store(); deckShow(); }
				review();
			}
			throw e;
		}).catch(function (err) {
			again(); sending = false; busy(false);
			tell((err && err.told && err.message) || TRY_AGAIN, true);
		});
	});
	window.addEventListener('pageshow', function (e) { if (e.persisted) { sending = false; busy(false); load(); welcome(); } });

	/* ---------- the film ---------- */
	var video = one('.fa-video'), counted = false;
	if (video) {
		video.addEventListener('play', function () {
			if (counted) { return; }
			counted = true;
			try {
				window.dataLayer = window.dataLayer || [];
				window.dataLayer.push({ event: 'cta_click', cta_type: 'explainer-video', cta_location: 'founder-application-video' });
				if (window.gtag) { window.gtag('event', 'cta_click', { cta_type: 'explainer-video', cta_location: 'founder-application-video' }); }
			} catch (err) {}
		});
	}

	/* ---------- start ---------- */
	load();
	Object.keys(draft.values).forEach(function (n) { if (byName[n]) { set(n, draft.values[n]); } });
	founders(Math.min(Math.max(draft.founders || 1, 1), +form.dataset.maxFounders));
	refresh(); deckShow(); savedLine();
	if (draft.deckGone) { say('deck_path', 'The deck you uploaded earlier is no longer kept, because the application was not sent within two days. Choose the file again.'); }
	window.addEventListener('hashchange', arrive);
	arrive();
})();
