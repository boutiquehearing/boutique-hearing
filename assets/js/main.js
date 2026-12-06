import barba from '@barba/core';
import barbaPrefetch from '@barba/prefetch';
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import '@justinribeiro/lite-youtube';
import { pageTransitionOut, pageTransitionIn, contentAnimation, updateMenu, prefersReducedMotion } from './partials';

barba.use(barbaPrefetch);
gsap.registerPlugin(ScrollTrigger);

const menu = document.querySelector(".nav-list");
const hamburger = document.querySelector(".hamburger");
const navClasses = document.querySelector('.site-header');
let scrollState = 0;

var scrollTop = function() {
  return window.scrollY;
};

var scrollDetect = function(collapse, expand) {
  var currentScroll = scrollTop();
  if (currentScroll > scrollState) {
    collapse();
  } else {
    expand();
  }
  scrollState = scrollTop();
};

function collapseNav() {
  navClasses.classList.remove('expand');
  navClasses.classList.add('collapse');
}

function expandNav() {
  navClasses.classList.remove('collapse');
  navClasses.classList.add('expand');
}

window.addEventListener("scroll", function() {
  scrollDetect(collapseNav, expandNav);
});

hamburger.addEventListener("click", toggleMobileMenu);

function toggleMobileMenu() {
    if(menu.classList.contains("nav-open")) {
        this.setAttribute("aria-expanded", "false");
        this.setAttribute("aria-label", "open mobile menu");
        menu.classList.remove("nav-open");
        hamburger.classList.remove("is-active");
    } else {
        menu.classList.add("nav-open");
        hamburger.classList.add("is-active");
        this.setAttribute("aria-expanded","true");
        this.setAttribute("aria-label","close mobile menu");
    }
}

function updateAria() {
    hamburger.setAttribute("aria-expanded", "false");
    hamburger.setAttribute("aria-label", "open mobile menu");
}

const selectAll = (e) => document.querySelectorAll(e);

function fadeInContent() {
    // Create no tweens at all when reduced motion is requested. .fade-up
    // resolves to opacity: 1 in CSS, so skipping the animation leaves the
    // content visible rather than hidden.
    if (prefersReducedMotion()) {
        return;
    }

    gsap.utils.toArray(".fade-up").forEach((fade) => {
        // Leave anything already at or above the fold alone. Animating it
        // flashes on load, and it is the case most likely to be stranded at
        // opacity 0 by a stale ScrollTrigger position.
        if (fade.getBoundingClientRect().top < window.innerHeight * 0.9) {
            return;
        }

        // fromTo, not from: the end state is stated explicitly so a killed or
        // interrupted tween cannot leave the element at opacity 0.
        gsap.fromTo(fade,
            { opacity: 0, y: 20 },
            {
                opacity: 1,
                y: 0,
                duration: .5,
                ease: 'Power2.in',
                scrollTrigger: {
                    trigger: fade,
                    start: "top 90%",
                    // Was "play none none reset", whose 4th slot (onLeaveBack)
                    // re-hid the element on scroll-up. Because outer section
                    // wrappers also carry .fade-up, that re-hid whole pages of
                    // content at once.
                    toggleActions: "play none none none",
                    once: true,
                }
            }
        );
    });
}

// ScrollTrigger caches element positions when a trigger is created and never
// re-measures on its own. Images on this site declare dimensions that differ
// from the files they load, so the page grows after layout and every cached
// position below an image goes stale. That is the root cause of the
// intermittent "logos don't appear" report on /products/.
function refreshScrollTriggersAfterMedia(scope) {
    const root = scope || document;
    const pending = gsap.utils
        .toArray(root.querySelectorAll("img"))
        .filter((img) => !img.complete);

    if (!pending.length) {
        ScrollTrigger.refresh();
        return;
    }

    let remaining = pending.length;
    const settle = () => {
        if (--remaining === 0) {
            ScrollTrigger.refresh();
        }
    };

    pending.forEach((img) => {
        img.addEventListener("load", settle, { once: true });
        img.addEventListener("error", settle, { once: true });
    });
}

function homepageAnimations() {
    fadeInContent();
    refreshScrollTriggersAfterMedia();
    setUpPlaylists();
}

// Fonts and late layout shifts land after images, so recompute once more.
window.addEventListener("load", () => ScrollTrigger.refresh());

// ---------------------------------------------------------------------------
// Video page
//
// All three handlers below are delegated on `document` deliberately. Barba
// removes and replaces the <main> container on every in-site navigation, so
// anything bound to these elements directly would stop working after the
// first page. <body> is never swapped, so a document-level listener survives.
//
// Nothing here runs on page load: a YouTube player costs roughly half a
// megabyte and its own copy of the player code, and this page shows five
// playlists at once.
// ---------------------------------------------------------------------------

function buildYouTubeFrame(src, title) {
    const iframe = document.createElement("iframe");
    iframe.src = src;
    iframe.title = title;
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.allowFullscreen = true;

    // head.html carries <meta name="referrer" content="no-referrer">, which
    // makes this request arrive at YouTube with no Referer at all. YouTube
    // rejects an embed it cannot attribute to a host and the player renders
    // "Video player configuration error - Error 153" instead of the video.
    // Per-iframe referrerPolicy overrides the document policy for this one
    // request, so the rest of the site keeps sending no referrer. This value
    // is the one YouTube's own oEmbed markup specifies, and it sends only the
    // origin, never the path.
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    return iframe;
}

// Play one video, in its playlist's stage, above the strip it came from.
document.addEventListener("click", function (event) {
    const card = event.target.closest(".video-card");
    if (!card) {
        return;
    }

    const playlist = card.closest(".playlist");
    const stage = playlist && playlist.querySelector(".playlist__stage");
    const videoId = card.getAttribute("data-video");
    const listId = card.getAttribute("data-playlist");

    // Without a stage to play into, the href is a real YouTube link and
    // letting it through is the correct outcome, not a failure.
    if (!stage || !videoId) {
        return;
    }
    event.preventDefault();

    const title = (card.querySelector(".video-card__title") || {}).textContent || "Video";

    // `list` keeps the playlist loaded behind the single video, so the
    // player's own next/previous controls still walk through it.
    const src = "https://www.youtube.com/embed/" + encodeURIComponent(videoId) +
        "?list=" + encodeURIComponent(listId || "") + "&autoplay=1&rel=0";

    stage.textContent = "";
    stage.appendChild(buildYouTubeFrame(src, title.trim()));
    stage.hidden = false;

    playlist.querySelectorAll(".video-card--current").forEach((el) => {
        el.classList.remove("video-card--current");
    });
    card.classList.add("video-card--current");

    stage.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "nearest"
    });

    // Positions below this point have just changed by a lot.
    ScrollTrigger.refresh();
});

// The sideways scroll buttons.
document.addEventListener("click", function (event) {
    const nav = event.target.closest(".playlist__nav");
    if (!nav) {
        return;
    }

    const strip = nav.closest(".playlist__scroller").querySelector(".playlist__strip");
    if (!strip) {
        return;
    }

    // Just under a full view, so the card at the edge stays on screen and
    // nobody loses their place.
    const step = strip.clientWidth * 0.8;
    strip.scrollBy({
        left: nav.classList.contains("playlist__nav--prev") ? -step : step,
        behavior: prefersReducedMotion() ? "auto" : "smooth"
    });
});

// "Show all N videos" - turns the strip into a plain wrapped grid.
//
// Sideways scrolling is the part of this page most likely to defeat someone
// who is older or less confident with a computer. This is the way out of it:
// one press and every video is visible at once, no scrolling sideways.
document.addEventListener("click", function (event) {
    const toggle = event.target.closest(".playlist__expand");
    if (!toggle) {
        return;
    }

    const playlist = toggle.closest(".playlist");
    const expanded = playlist.classList.toggle("playlist--expanded");
    const count = playlist.querySelectorAll(".video-card").length;

    toggle.textContent = expanded
        ? "Show fewer videos"
        : "Show all " + count + " video" + (count === 1 ? "" : "s");
    updatePlaylistNav(playlist);

    // Rows below just moved by the height of a grid.
    ScrollTrigger.refresh();
});

// Show the scroll buttons only on a strip that actually overflows, and grey
// out whichever end has been reached. A one-video playlist shows neither.
function updatePlaylistNav(playlist) {
    const strip = playlist.querySelector(".playlist__strip");
    const prev = playlist.querySelector(".playlist__nav--prev");
    const next = playlist.querySelector(".playlist__nav--next");
    const expand = playlist.querySelector(".playlist__expand");
    if (!strip || !prev || !next) {
        return;
    }

    const overflows = strip.scrollWidth > strip.clientWidth + 1;
    const expanded = playlist.classList.contains("playlist--expanded");

    prev.hidden = !overflows || expanded;
    next.hidden = !overflows || expanded;

    // Only worth offering the grid when there is something hidden to reveal.
    if (expand) {
        expand.hidden = !overflows && !expanded;
    }

    if (overflows && !expanded) {
        prev.disabled = strip.scrollLeft <= 1;
        next.disabled = strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 1;
    }
}

function setUpPlaylists() {
    const playlists = document.querySelectorAll(".playlist");
    playlists.forEach((playlist) => {
        updatePlaylistNav(playlist);
        const strip = playlist.querySelector(".playlist__strip");
        if (strip && !strip.dataset.bound) {
            strip.dataset.bound = "1";
            strip.addEventListener("scroll", () => updatePlaylistNav(playlist), { passive: true });
        }
    });
}

// homepageAnimations() calls setUpPlaylists on first load and again after
// every Barba navigation. Resize is the remaining case: how many cards fit
// decides whether the strip overflows at all, so the buttons have to be
// recomputed rather than set once.
window.addEventListener("resize", setUpPlaylists);

function trackPageview() {
    // The gtag('config') call in head.html only fires on a hard load, so
    // client-side Barba navigations need an explicit GA4 page_view event.
    // Guarded: gtag.js loads async and is commonly blocked, and an
    // unguarded global here used to throw on every in-site navigation.
    if (typeof window.gtag !== 'function') return;
    window.gtag('event', 'page_view', {
        page_path: window.location.pathname + window.location.search,
        page_location: window.location.href,
        page_title: document.title,
    });
}

function initPageTransitions() {
    // do something before the transition starts
    barba.hooks.before(() => {
        updateMenu();
    });

    // do something after the transition finishes
    barba.hooks.after(() => {
        homepageAnimations();
        updateAria();
        trackPageview();
    });

    // scroll to the top of the page
    barba.hooks.enter(() => {
        window.scrollTo(0, 0);
    });

    barba.init({
        timeout: 7000,
        transitions: [{
            name: 'fade-transition',
            once(data) {
                contentAnimation();
                // do something once on the initial page load
                homepageAnimations();
            },
            async leave(data) {
                // animate loading screen in
                await pageTransitionOut(data.current);
                data.current.container.remove();
            },
            async enter(data) {
                // animate loading screen away
                pageTransitionIn(data.next);
            },
            async beforeEnter(data) {
                contentAnimation();
                ScrollTrigger.getAll().forEach(t => t.kill());
            }

        }]
    });
}

initPageTransitions();