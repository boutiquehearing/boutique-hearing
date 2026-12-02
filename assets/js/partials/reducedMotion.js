// The CSS in _reset.scss already neuters CSS animations and transitions for
// people who ask for reduced motion. GSAP does not go through CSS - it writes
// inline styles frame by frame - so none of that applies to the scroll
// reveals or the page transitions, and the site was animating for people who
// had explicitly asked it not to.
//
// Checked at call time rather than cached, so changing the system setting
// takes effect without a reload.
function prefersReducedMotion() {
    return typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default prefersReducedMotion;
