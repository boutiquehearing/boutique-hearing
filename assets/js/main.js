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
}

// Fonts and late layout shifts land after images, so recompute once more.
window.addEventListener("load", () => ScrollTrigger.refresh());

// Click-to-load YouTube playlist facade for the video page.
//
// Delegated on `document` deliberately. Barba removes and replaces the
// <main> container on every in-site navigation, so a handler bound to the
// buttons themselves would stop working after the first page. <body> is
// never swapped, so a document-level listener survives.
//
// Loading the real players only on click matters here: each YouTube embed
// pulls roughly half a megabyte and its own copy of the player, so a page
// of eight playlists would otherwise cost several megabytes and seconds of
// blocked main thread before anyone presses play.
document.addEventListener("click", function (event) {
    const facade = event.target.closest(".video-facade");
    if (!facade) {
        return;
    }

    const playlist = facade.getAttribute("data-playlist");
    if (!playlist) {
        return;
    }

    const title = facade.getAttribute("data-title") || "Hearing aid";
    const section = facade.closest(".video-section");

    const iframe = document.createElement("iframe");
    iframe.src = "https://www.youtube.com/embed/videoseries?list=" +
        encodeURIComponent(playlist) + "&autoplay=1&rel=0";
    iframe.title = title + " videos";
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

    const wrap = document.createElement("div");
    wrap.className = "video-embed";
    wrap.appendChild(iframe);

    // Give the open player the full row so the video and its playlist panel
    // have as much room as possible.
    if (section) {
        section.classList.add("video-section--playing");
    }

    facade.replaceWith(wrap);

    // The button that had focus has just been removed, which would strand a
    // keyboard user, so move focus into the player.
    iframe.focus();

    // Positions below this point have just changed by a lot.
    ScrollTrigger.refresh();
});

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