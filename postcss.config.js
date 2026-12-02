const autoprefixer = require('autoprefixer')
const purgecss = require('@fullhuman/postcss-purgecss')

module.exports = {
  plugins: [
    autoprefixer(),
    purgecss({
      content: [
        './layouts/**/*.html',
        './layouts/**/*.svg',
        './content/**/*.md',
        // Hand-written JS too: classes toggled from script (is-active,
        // nav-open, video-section--playing) exist nowhere in the templates
        // and were being purged. Vendored plugins are excluded on purpose -
        // scanning swiper-bundle.js would retain hundreds of unused classes.
        './assets/js/main.js',
        './assets/js/partials/**/*.js',
      ],
      safelist: [
        'is-active',
        'nav-open',
        'collapse',
        'expand',
      ],
    }),
  ],
}