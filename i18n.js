(function () {
    'use strict';

    var TITLES = {
        es: 'Iván González · Director Creativo y Productor',
        en: 'Iván González · Creative Director & Producer'
    };
    var $ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

    /* ---------- Diploma carousel: seamless loop + drag + arrows ---------- */
    var track = document.querySelector('.cert-track');
    if (track) initCarousel(track);

    function initCarousel(track) {
        var car = track.parentNode;

        // 1) Duplicate the cards so the loop has no gap
        $('.cert-track > *').forEach(function (card) {
            var copy = card.cloneNode(true);
            copy.setAttribute('aria-hidden', 'true');
            $('a', copy).forEach(function (a) { a.tabIndex = -1; });
            track.appendChild(copy);
        });

        // 2) Credly badges: a transparent link on top so dragging works over the iframe and a click opens the badge
        $('.cert-embed', track).forEach(function (card) {
            var badge = card.querySelector('[data-share-badge-id]');
            if (!badge) return;
            var link = document.createElement('a');
            link.className = 'cert-overlay';
            link.href = 'https://www.credly.com/badges/' + badge.getAttribute('data-share-badge-id') + '/public_url';
            link.target = '_blank';
            link.rel = 'noopener';
            link.setAttribute('aria-label', 'Credly badge');
            if (card.getAttribute('aria-hidden') === 'true') link.tabIndex = -1;
            card.appendChild(link);
        });

        // 3) Wrapper (holds the arrows, which must not be clipped or faded by the carousel)
        var wrap = document.createElement('div');
        wrap.className = 'carousel-wrap';
        car.parentNode.insertBefore(wrap, car);
        wrap.appendChild(car);

        // Motion settings
        var AUTO = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 45;  // px/s, 0 = no auto-slide
        var FAST = 900;      // px/s while an arrow is held
        var GLIDE = 9;       // how quickly an arrow click glides one card
        var RESUME = 2500;   // ms of calm before auto-slide resumes

        var pos = 0, vel = 0, half = 0, step = 300, glide = 0, held = 0, pauseUntil = 0;
        var hovering = false, focused = false, dragging = false, moved = false, suppress = false;

        function measure() {
            half = track.scrollWidth / 2;
            var first = track.firstElementChild;
            if (first) step = first.offsetWidth + (parseFloat(getComputedStyle(first).marginRight) || 0);
        }
        measure();
        window.addEventListener('load', measure);
        window.addEventListener('resize', measure);

        function pause() { pauseUntil = performance.now() + RESUME; }

        // Animation loop
        var last = performance.now();
        function frame(now) {
            var dt = Math.min((now - last) / 1000, 0.05);
            last = now;
            if (!dragging) {
                var still = hovering || focused || now < pauseUntil;
                var target = held ? held * FAST : (still ? 0 : AUTO);
                vel += (target - vel) * Math.min(1, dt * 6);
                pos += vel * dt;
                if (Math.abs(glide) > 0.5) {
                    var d = glide * Math.min(1, dt * GLIDE);
                    pos += d;
                    glide -= d;
                } else { glide = 0; }
            }
            if (half > 0) pos = ((pos % half) + half) % half;
            track.style.transform = 'translate3d(' + (-pos) + 'px,0,0)';
            requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);

        // Pause while the mouse is over the carousel or a keyboard user is focused inside it
        wrap.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hovering = true; });
        wrap.addEventListener('pointerleave', function () { hovering = false; });
        wrap.addEventListener('focusin', function (e) { try { focused = e.target.matches(':focus-visible'); } catch (err) {} });
        wrap.addEventListener('focusout', function () { focused = false; });

        // Drag with mouse or finger
        var sx = 0, spos = 0, lastX = 0, lastT = 0, dragV = 0;
        car.addEventListener('pointerdown', function (e) {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            dragging = true; moved = false;
            sx = lastX = e.clientX; spos = pos; lastT = performance.now();
            dragV = 0; vel = 0; glide = 0;
        });
        car.addEventListener('pointermove', function (e) {
            if (!dragging) return;
            var dx = e.clientX - sx;
            if (!moved && Math.abs(dx) > 5) {          // only a real drag, so plain clicks still open the diploma
                moved = true;
                car.classList.add('dragging');
                try { car.setPointerCapture(e.pointerId); } catch (err) {}
            }
            if (!moved) return;
            pos = spos - dx;
            var now = performance.now();
            dragV = 0.8 * dragV + 0.2 * ((lastX - e.clientX) / Math.max(1, now - lastT) * 1000);
            lastX = e.clientX; lastT = now;
        });
        function endDrag() {
            if (!dragging) return;
            dragging = false;
            car.classList.remove('dragging');
            if (moved) {
                vel = Math.max(-2500, Math.min(2500, dragV));   // a little momentum on release
                pause();
                suppress = true;                                  // swallow the click that follows a drag
                setTimeout(function () { suppress = false; }, 0);
            }
        }
        window.addEventListener('pointerup', endDrag);
        window.addEventListener('pointercancel', endDrag);
        car.addEventListener('click', function (e) { if (suppress) { e.preventDefault(); e.stopPropagation(); } }, true);
        car.addEventListener('dragstart', function (e) { e.preventDefault(); });

        // Arrows: tap = glide one card, hold = fast-forward
        function makeArrow(dir) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'cert-arrow cert-arrow--' + (dir < 0 ? 'prev' : 'next');
            b.setAttribute('aria-label', dir < 0 ? 'Anterior / Previous' : 'Siguiente / Next');
            b.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
                (dir < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7') + '"/></svg>';
            var timer, wasHold = false;
            function stop() {
                clearTimeout(timer);
                if (held) { held = 0; pause(); }
                setTimeout(function () { wasHold = false; }, 0);
            }
            b.addEventListener('pointerdown', function () {
                wasHold = false;
                timer = setTimeout(function () { wasHold = true; held = dir; }, 250);
            });
            ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) { b.addEventListener(t, stop); });
            b.addEventListener('click', function () {
                if (wasHold) return;
                glide += dir * step;
                pause();
            });
            b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
            return b;
        }
        wrap.appendChild(makeArrow(-1));
        wrap.appendChild(makeArrow(1));

        // 4) Credly script last, after both copies of every badge exist, so each one gets rendered
        var credly = document.createElement('script');
        credly.async = true;
        credly.src = 'https://cdn.credly.com/assets/utilities/embed.js';
        document.body.appendChild(credly);
    }

    /* ---------- Top bar: reveal its language switch once the header card is out of view ---------- */
    var header = document.querySelector('header');
    var bar = document.querySelector('.topbar');
    if (header && bar && 'IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
            bar.classList.toggle('show-switch', !entries[0].isIntersecting);
        }, { rootMargin: '-48px 0px 0px 0px' }).observe(header);   // 48px = height of the top bar
    }

    /* ---------- Language switch ---------- */
    function setLang(lang) {
        $('[data-en]').forEach(function (el) {
            if (el.dataset.es === undefined) el.dataset.es = el.textContent;   // remember the Spanish original
            el.textContent = lang === 'en' ? el.dataset.en : el.dataset.es;
        });
        $('[data-href-en]').forEach(function (a) {                              // e.g. CV file
            if (a.dataset.hrefEs === undefined) a.dataset.hrefEs = a.getAttribute('href');
            a.setAttribute('href', lang === 'en' ? a.dataset.hrefEn : a.dataset.hrefEs);
        });
        document.documentElement.lang = lang;
        document.title = TITLES[lang];
        $('.lang-switch button').forEach(function (b) {
            b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
        });
        try { localStorage.setItem('lang', lang); } catch (e) {}
        try {
            var url = new URL(window.location.href);
            url.searchParams.set('lang', lang);
            history.replaceState(null, '', url);
        } catch (e) {}
    }

    var fromUrl = new URLSearchParams(window.location.search).get('lang');
    var saved = null;
    try { saved = localStorage.getItem('lang'); } catch (e) {}
    var initial = [fromUrl, saved].filter(function (l) { return l === 'es' || l === 'en'; })[0] || 'es';

    $('.lang-switch button').forEach(function (b) {
        b.addEventListener('click', function () { setLang(b.dataset.lang); });
    });
    setLang(initial);
})();
