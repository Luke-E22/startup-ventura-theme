/* The donor calculator: "See what your gift does." One question (how much), and an answer in
   the program's own units: weeks of one founder team's place in the 12-week accelerator.
   Used on /impact, /give#measure and /thank-you. The words come from describeGift(), which
   preview/gen.mjs also runs at build time, so the page reads the same before this file loads.
   Rules for editing it:
   - The cost of one place (data-cost) is set in preview/gen.mjs (GIFT_CALC), never here.
   - Nothing here promises a result. It says what a gift pays for, and that is all.
   - Donation links stay in the page as written (main.js counts their clicks and adds campaign
     tags at load). This file only shows the one that fits the amount. */
(function (root) {
	'use strict';

	function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
	function half(n) { return Math.round(n * 2) / 2; }
	// 1 -> "a week", 1.5 -> "a week and a half", 3 -> "3 weeks", 3.5 -> "3 and a half weeks"
	function weeksText(w) {
		if (w === 1) { return 'a week'; }
		if (w === 1.5) { return 'a week and a half'; }
		return w % 1 ? Math.floor(w) + ' and a half weeks' : w + ' weeks';
	}

	/* amount: dollars. cfg: { cost, weeks, levels }. levels is [[least amount, name], ...], lowest
	   first, from preview/gen.mjs. Returns the sentence, a short form of it for a level card, the
	   share of each week to fill on the bar, the giving level reached and the way to pay that fits. */
	function describeGift(amount, cfg) {
		var weeksIn = cfg.weeks, week = cfg.cost / weeksIn;
		var covered = amount / week; // weeks of one place
		var places = amount / cfg.cost;
		var lead, short;
		if (covered < 0.75) {
			var n = Math.max(2, Math.round(week / amount));
			short = '1 of about ' + n.toLocaleString('en-US') + ' gifts that carry one founder team through a week';
			lead = 'It takes about <b>' + n.toLocaleString('en-US') + ' gifts of ' + money(amount) + '</b> to carry one founder team through a week of the accelerator. Yours is one of them.';
		} else if (covered < weeksIn - 0.25) {
			short = weeksText(Math.max(1, half(covered))) + ' of one founder team&rsquo;s ' + weeksIn + ' weeks';
			short = short.charAt(0).toUpperCase() + short.slice(1);
			lead = '<b>' + money(amount) + '</b> carries one founder team through <b>' + weeksText(Math.max(1, half(covered))) + '</b> of the ' + weeksIn + '-week accelerator.';
		} else {
			var whole = Math.max(1, Math.floor(places + 0.02));
			var extra = half((places - whole) * weeksIn);
			short = (whole === 1 ? 'One founder team&rsquo;s' : whole.toLocaleString('en-US') + ' founder teams&rsquo;') + ' full ' + weeksIn + ' weeks' +
				(extra >= 1 ? ', and ' + weeksText(extra) + ' for another' : '');
			lead = '<b>' + money(amount) + '</b> pays for <b>' + (whole === 1 ? 'one founder team&rsquo;s' : whole.toLocaleString('en-US') + ' founder teams&rsquo;') + ' full ' + weeksIn + ' weeks</b>' +
				(extra >= 1 ? ', and ' + weeksText(extra) + ' for another' : '') + '.';
		}
		var fill = [];
		for (var i = 0; i < weeksIn; i++) { fill.push(Math.max(0, Math.min(1, covered - i))); }
		var level = '';
		(cfg.levels || []).forEach(function (l) { if (amount >= l[0]) { level = l[1]; } });
		var route = amount >= 25000 ? 'talk' : amount > 10000 ? 'ways' : amount >= 1000 ? 'card' : 'zeffy';
		return { amount: amount, text: money(amount), lead: lead, short: short, fill: fill, level: level, route: route, cents: Math.round(amount * 100) };
	}

	if (typeof module !== 'undefined' && module.exports) { module.exports = { describeGift: describeGift, money: money }; return; }
	if (!root.document) { return; }

	[].slice.call(document.querySelectorAll('[data-gift-calc]')).forEach(function (box) {
		var cfg = { cost: +box.dataset.cost, weeks: +box.dataset.weeks, levels: [] };
		try { cfg.levels = JSON.parse(box.dataset.levels || '[]'); } catch (e) {}
		var chips = [].slice.call(box.querySelectorAll('[data-amt]'));
		var other = box.querySelector('[data-other]');
		var lead = box.querySelector('[data-o="lead"]');
		var segs = [].slice.call(box.querySelectorAll('[data-seg]'));
		function show(amount, fromChip) {
			var d = describeGift(amount, cfg);
			lead.innerHTML = d.lead; // built above from numbers alone
			segs.forEach(function (s, i) { s.style.setProperty('--f', d.fill[i]); });
			chips.forEach(function (c) { c.setAttribute('aria-pressed', String(fromChip && +c.dataset.amt === amount)); });
			[].slice.call(box.querySelectorAll('[data-level]')).forEach(function (el) { el.hidden = el.dataset.level !== d.level; });
			[].slice.call(box.querySelectorAll('[data-route]')).forEach(function (el) { el.hidden = el.dataset.route !== d.route; });
			[].slice.call(box.querySelectorAll('[data-o="amount"]')).forEach(function (el) { el.textContent = d.text; });
			var card = box.querySelector('[data-stripe]');
			if (card && d.route === 'card') {
				try { var u = new URL(card.href); u.searchParams.set('prefilled_amount', d.cents); card.href = u.href; } catch (e) {}
			}
			box.dataset.amount = amount;
		}
		chips.forEach(function (c) {
			c.addEventListener('click', function () { if (other) { other.value = ''; } show(+c.dataset.amt, true); });
		});
		if (other) {
			other.addEventListener('input', function () {
				var n = Math.floor(+other.value.replace(/[^0-9.]/g, ''));
				if (n >= 1) { show(Math.min(n, 1000000), false); }
			});
		}
		show(+box.dataset.start, true);
		box.classList.add('is-live');
	});
})(typeof window !== 'undefined' ? window : this);
