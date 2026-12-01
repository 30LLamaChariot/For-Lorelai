# Star Collector

Star Collector is a small Christmas-themed incremental (clicker) game built with plain HTML, CSS, and JavaScript — no dependencies and no build step; just open `index.html` in a browser. The player clicks a big star button to earn Stars, the single currency, and can spend 10 Stars on the "Better Click" upgrade to add +1 Star per click. All mutable state lives in a single `game` object in `game.js`, and the UI is redrawn from that object by `render()`; styling in `style.css` uses a dark, Christmasy palette of deep green, red, and gold with a light snowfall effect.
