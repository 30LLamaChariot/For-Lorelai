// All mutable game state lives here.
const game = {
  stars: 0,
  starsPerClick: 1,
  betterClickCost: 10,
};

const els = {
  stars: document.getElementById("stars"),
  perClick: document.getElementById("per-click"),
  starButton: document.getElementById("star-button"),
  betterClick: document.getElementById("better-click"),
  betterClickCost: document.getElementById("better-click-cost"),
};

function render() {
  els.stars.textContent = game.stars.toLocaleString();
  els.perClick.textContent = game.starsPerClick.toLocaleString();
  els.betterClickCost.textContent = game.betterClickCost.toLocaleString();
  els.betterClick.disabled = game.stars < game.betterClickCost;
}

function showFloat(x, y, text) {
  const el = document.createElement("span");
  el.className = "float";
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.appendChild(el);
  el.addEventListener("animationend", () => el.remove());
}

function collectStar(event) {
  game.stars += game.starsPerClick;

  // Keyboard activation reports 0,0 — fall back to the button's center.
  const rect = els.starButton.getBoundingClientRect();
  const x = event.clientX || rect.left + rect.width / 2;
  const y = event.clientY || rect.top;
  showFloat(x, y, `+${game.starsPerClick}`);

  render();
}

function buyBetterClick() {
  if (game.stars < game.betterClickCost) return;
  game.stars -= game.betterClickCost;
  game.starsPerClick += 1;
  render();
}

els.starButton.addEventListener("click", collectStar);
els.betterClick.addEventListener("click", buyBetterClick);

render();
