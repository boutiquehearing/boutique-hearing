import { gsap } from "gsap";
import prefersReducedMotion from "./reducedMotion";

function pageTransitionIn({ container }) {
    gsap.from(".site-main", {
        autoAlpha: 0,
        duration: prefersReducedMotion() ? 0 : .3,
        ease: "Expo.easeInOut",
    });
}

export default pageTransitionIn;