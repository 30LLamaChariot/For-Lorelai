"use strict";
// ============================================================
//  SO BUG EVEN — content. Names/jokes live here so they're easy to swap.
// ============================================================

// ---------- Generators (bought with Isopods, each makes Isopods/sec) ----------
const GEN_NAMES = [
  ["Rotten Log", "One log. Cozy. Damp. Perfect."],
  ["Compost Heap", "Banana peels as far as the eye can see."],
  ["Damp Basement", "Nobody has been down there in years. Except them."],
  ["Garden Bed", "Suburban mulch, premium grade."],
  ["Isopod Condo Complex", "Studio units. No pets (they ARE the pets)."],
  ["Terrarium Megaplex", "Eleven screens of pure humidity."],
  ["Isopod Embassy", "Technically a sovereign nation."],
  ["Planet-Sized Log", "It has weather. The weather is damp."],
  ["Hollowed-Out Moon", "Rolling in low gravity is extremely fun."],
  ["Dyson Log", "A log. Around a star. Why not."],
  ["Basement Dimension", "The basement has a basement. It has a basement."],
  ["Multiversal Compost", "Every timeline's banana peels. All of them."],
  ["Heat-Death Terrarium", "The last damp spot in the universe."],
  ["Primordial Soup Kitchen", "Where isopods came from. They're hungry."],
  ["Cosmic Damp Spot", "The universe leaks. Isopods approve."],
  ["The First Isopod", "Ancient. Wise. Rolls into a perfect ball."],
];
const GENS = GEN_NAMES.map(([name, desc], i) => {
  // Tiers 9+ are filled in below.
  const base = [0.3, 3, 24, 141, 260, 1400, 7800, 44000][i] || 0;
  const cost = [15, 100, 1100, 12000, 130000, 1.4e6, 2e7, 3.3e8][i] || 0;
  return { name, desc, base, cost };
});
// Extend the curve past tier 8: each tier ~5.7x output, 14x cost.
for (let i = 8; i < GENS.length; i++) {
  GENS[i].base = GENS[i - 1].base * 5.7;
  GENS[i].cost = GENS[i - 1].cost * 14;
}

// ---------- Missions ----------
const BOUNTIES = [
  { id: "e", name: "Easy Bounty", dur: 12, reward: 6, chance: 0.95, flavor: "Easy. Mostly mud." },
  { id: "m", name: "Normal Bounty", dur: 54, reward: 40, chance: 0.8, flavor: "Reasonable risk. Reasonable pay." },
  { id: "h", name: "Hard Bounty", dur: 180, reward: 250, chance: 0.6, flavor: "Small, green, big ears. Nothing else is known." },
];
const PARTS = ["Head", "Body", "Arms", "Legs", "Core", "Blueprint"];
const RELIC_COST = 100;
const RELIC_COST_RADIANT = 300;
const RELIC_ODDS = { n: [0.7, 0.25, 0.05], r: [0.25, 0.45, 0.3] };
const RELIC_DUCATS = [10, 30, 400]; // common, uncommon, duplicate rare
const VOID_BASE_RATE = 2;           // Void Dust per second before upgrades

// ---------- Upgrades ----------
// fx: [stat, op, value]. op: "x" multiply, "+" add, "b" set true.
// kind: shop (isopods, resets), gum, musk, mando, void (reset on Black Parade), eye (resets on Danger Days), kj (never resets).
const UPGRADES = [];
function U(id, kind, name, desc, cur, cost, fx, req) {
  UPGRADES.push({ id, kind, name, desc, cur, cost, fx, req: req || (() => true) });
}

// -- Shop: clicking --
U("click1", "shop", "Tiny Tweezers", "Scooping power x2", "iso", 150, [["click", "x", 2]], g => g.gens[0] >= 1);
U("click2", "shop", "Gloves For Hands You Don't Have", "Scooping power x3", "iso", 4e3, [["click", "x", 3]], g => g.gens[0] >= 5);
U("click3", "shop", "The Isopod Whisperer", "Each scoop also gives +5% of your Isopods/sec", "iso", 1e5, [["clickProd", "+", 0.05]], g => g.gens[1] >= 5);

// -- Shop: global --
const GLOBALS = [
  ["glob1", "Mood Lighting (Damp)", 2e4, 1.5, 1],
  ["glob2", "Isopod Union Card", 5e6, 2, 3],
  ["glob3", "Spreadsheet Of Isopods", 5e8, 2, 4],
  ["glob4", "Unreasonable Optimism", 5e10, 3, 5],
  ["glob5", "Rolly-Polly Pep Talk", 5e12, 3, 6],
  ["glob6", "Isopod Cinematic Universe", 5e15, 5, 8],
  ["glob7", "Quantum Damp Entanglement", 5e19, 5, 10],
  ["glob8", "They Are Everywhere Now", 5e23, 10, 12],
];
GLOBALS.forEach(([id, name, cost, m, tier]) =>
  U(id, "shop", name, `ALL production x${m}`, "iso", cost, [["global", "x", m]], g => g.gens[Math.min(tier, 15)] >= 1 || g.runIso >= cost / 20));

// -- Shop: per-generator boosts --
const GEN_BOOSTS = [
  ["Moss Wallpaper", "Premium Bark"], ["Banana Peel Buffet", "Compost Tea Spa"],
  ["Sabotaged Dehumidifier", "Strategic Pipe Leak"], ["Sentient Mulch", "Unionized Earthworms"],
  ["Isopod HOA", "Rooftop Puddle Pool"], ["Moisture Tax Break", "Wet Jazz Lounge"],
  ["Diplomatic Immunity", "Treaty Of Tiny Legs"], ["Tectonic Rot", "Gravity Is A Suggestion"],
  ["Lunar Mulch Tax", "Moon Cheese (Damp)"], ["Dyson Dampening", "Solar Compost Flare"],
  ["Interdimensional Pipe Leak", "Basement Of Many Basements"], ["Multiversal Banana Peel", "Alternate Timeline Mulch"],
  ["Entropy Humidifier", "Heat Death Day Spa"], ["Primordial Mulch", "Soup Seasoning Packets"],
  ["Damp Spot Zoning Laws", "Cosmic Leaky Faucet"], ["Offerings Of Fresh Carrot", "Ancestral Rolling Technique"],
];
GEN_BOOSTS.forEach(([a, b], i) => {
  const c = GENS[i].cost;
  U(`gen${i}a`, "shop", a, `${GENS[i].name} output x2`, "iso", c * 60, [[`gen${i}`, "x", 2]], g => g.gens[i] >= 1);
  U(`gen${i}b`, "shop", b, `${GENS[i].name} output x3`, "iso", c * 4000, [[`gen${i}`, "x", 3]], g => g.gens[i] >= 10);
});

// -- Tiny Room (kind "room": never resets) --
U("auto1", "room", "Desk-Lamp Scooper 3000", "Scoops for you 10 times a second. Survives every reset.", "iso", 1500, [["autoClick", "+", 10]], g => g.gens[0] >= 1);
U("auto2", "room", "Caffeinated Scooper", "Auto-scooping +10/s (20/s total)", "iso", 5e5, [["autoClick", "+", 10]], g => !!g.up.auto1);

// -- Gum --
const gumUnlocked = g => g.factories >= 1;
U("gum1", "gum", "Cotton Candy Flavor", "Gum production x2", "gum", 100, [["gumRate", "x", 2]], gumUnlocked);
U("gum2", "gum", "Spearmint Flavor", "Gum production x2", "gum", 1500, [["gumRate", "x", 2]], gumUnlocked);
U("gum3", "gum", "Bubblegum Flavor", "Gum production x2", "gum", 2e4, [["gumRate", "x", 2]], gumUnlocked);
U("gum4", "gum", "Sour Patch Gum (Illegal)", "Gum production x3", "gum", 3e5, [["gumRate", "x", 3]], gumUnlocked);
U("gum5", "gum", "The Seattle Gum Wall", "Gum production x3", "gum", 5e6, [["gumRate", "x", 3]], gumUnlocked);
U("gum6", "gum", "Gum Cartel", "Gum production x5", "gum", 1e8, [["gumRate", "x", 5]], gumUnlocked);
U("sug1", "gum", "Sugar Free (Lies)", "Sugar Rush lasts +15s", "gum", 300, [["sugarDur", "+", 15]], gumUnlocked);
U("sug2", "gum", "Extra Sticky", "Sugar Rush power +2x (3x -> 5x)", "gum", 4000, [["sugarMult", "+", 2]], gumUnlocked);
U("sug3", "gum", "Mentos In Cola", "Sugar Rush power +3x", "gum", 6e4, [["sugarMult", "+", 3]], gumUnlocked);
U("sug4", "gum", "Gum Dependency", "Sugar Rush lasts +20s", "gum", 1e6, [["sugarDur", "+", 20]], gumUnlocked);
U("gglo1", "gum", "Minty Fresh Isopods", "ALL production x2", "gum", 2e4, [["global", "x", 2]], gumUnlocked);
U("gglo2", "gum", "Candy Crush Mode", "ALL production x2", "gum", 5e5, [["global", "x", 2]], gumUnlocked);
U("gglo3", "gum", "Sugar Daddy Log", "ALL production x3", "gum", 1e7, [["global", "x", 3]], gumUnlocked);

// -- Binturong sanctuary (Popcorn Musk) --
const sancUnlocked = g => g.binturongs >= 1;
U("mus1", "musk", "Fancier Fur", "Popcorn Musk production x2", "musk", 50, [["muskRate", "x", 2]], sancUnlocked);
U("mus2", "musk", "Butter-Flavored Treats", "Popcorn Musk production x2", "musk", 600, [["muskRate", "x", 2]], sancUnlocked);
U("mus3", "musk", "Industrial Popcorn Machine", "Popcorn Musk production x3", "musk", 8000, [["muskRate", "x", 3]], sancUnlocked);
U("mus4", "musk", "Prehensile Tail Massage", "Musk bonus is 50% stronger", "musk", 300, [["muskPower", "x", 1.5]], sancUnlocked);
U("mus5", "musk", "Scent Marking Seminar", "Musk bonus is 2x stronger", "musk", 5000, [["muskPower", "x", 2]], sancUnlocked);
U("mus6", "musk", "Neither Bear Nor Cat", "ALL production x2", "musk", 1000, [["global", "x", 2]], sancUnlocked);

// -- Mando: Bounty Hunt (Beskar) --
const mandoOn = g => g.mission.choice === "mando" || g.mission.choice === "both";
U("man_s1", "mando", "A Second Squad", "+1 bounty slot", "beskar", 50, [["bSlots", "+", 1]], mandoOn);
U("man_a", "mando", "Auto-Repeat Contracts", "Squads automatically repeat their last bounty", "beskar", 75, [["bAuto", "b", 1]], mandoOn);
U("man_r1", "mando", "Beskar Forge", "Bounty rewards x1.5", "beskar", 125, [["bReward", "x", 1.5]], mandoOn);
U("man_c1", "mando", "Better Armor", "+5% bounty success chance", "beskar", 100, [["bSuccess", "+", 0.05]], mandoOn);
U("man_s2", "mando", "A Third Squad", "+1 bounty slot", "beskar", 400, [["bSlots", "+", 1]], mandoOn);
U("man_g1", "mando", "Beskar Plating", "ALL production x2", "beskar", 500, [["global", "x", 2]], mandoOn);
U("man_r2", "mando", "Guild Reputation", "Bounty rewards x2", "beskar", 750, [["bReward", "x", 2]], mandoOn);
U("man_c2", "mando", "Jetpack Insurance", "+10% bounty success chance", "beskar", 1000, [["bSuccess", "+", 0.1]], mandoOn);
U("man_s3", "mando", "A Fourth Squad", "+1 bounty slot", "beskar", 1750, [["bSlots", "+", 1]], mandoOn);
U("man_g2", "mando", "This Is The Way", "ALL production x3", "beskar", 2500, [["global", "x", 3]], mandoOn);
U("man_speed", "mando", "Faster Ships", "Bounties finish 25% sooner", "beskar", 300, [["bSpeed", "x", 0.75]], mandoOn);
U("man_fail", "mando", "Insurance Policy", "Failed bounties still pay 25% of the reward", "beskar", 900, [["bFail", "+", 0.25]], mandoOn);

// -- Void Run: crates (Ducats) --
const voidOn = g => g.mission.choice === "void" || g.mission.choice === "both";
U("void_rad", "void", "Better Crates", "Crates have far better odds (cost 3x Dust)", "ducats", 100, [["vRadiant", "b", 1]], voidOn);
U("void_r1", "void", "Dust Scanner", "Void Dust income x2", "ducats", 60, [["vRate", "x", 2]], voidOn);
U("void_auto", "void", "Auto-Open Crates", "Crates open themselves when you have the Dust", "ducats", 400, [["vAuto", "b", 1]], voidOn);
U("void_r2", "void", "Dust Booster", "Void Dust income x2", "ducats", 300, [["vRate", "x", 2]], voidOn);
U("void_d1", "void", "Better Prices", "Ducat drops x2", "ducats", 500, [["vDucat", "x", 2]], voidOn);
U("void_g1", "void", "Void Glow", "ALL production x2", "ducats", 800, [["global", "x", 2]], voidOn);
U("void_r3", "void", "Big Dust Haul", "Void Dust income x3", "ducats", 2500, [["vRate", "x", 3]], voidOn);
U("void_d2", "void", "Trader's Discount", "Ducat drops x2", "ducats", 5000, [["vDucat", "x", 2]], voidOn);
U("void_r4", "void", "Pirate Plunder", "Void Dust income x3", "ducats", 12000, [["vRate", "x", 3]], voidOn);
U("void_g2", "void", "Void Amp", "ALL production x3", "ducats", 20000, [["global", "x", 3]], voidOn);
U("void_luck", "void", "Lucky Charm", "Crates drop frame parts 10% more often", "ducats", 200, [["vLuck", "+", 0.1]], voidOn);
U("void_cheap", "void", "Bulk Crates", "Crates cost half as much Dust", "ducats", 450, [["vCost", "x", 0.5]], voidOn);
U("void_nodupe", "void", "No Repeats", "Frame part drops are always one you don't have yet", "ducats", 700, [["vNoDupe", "b", 1]], voidOn);
U("void_pity", "void", "Guaranteed Find", "Every 10th crate is guaranteed to hold a frame part", "ducats", 1500, [["vPity", "+", 10]], voidOn);

// -- Autobuyers (kind "auto": bought with Eyeliner, never reset). Each rebuys its tab after every reset. --
const afterParade = g => g.stats.totalParades >= 1;
U("aut_gens", "auto", "Autobuyer: Isopod Farm", "Automatically buys generators (toggle on the Farm tab)", "eye", 15, [["aGens", "b", 1]], afterParade);
U("aut_shop", "auto", "Autobuyer: Upgrades", "Automatically buys Isopod upgrades (toggle on the Upgrades tab)", "eye", 40, [["aShop", "b", 1]], afterParade);
U("aut_gum", "auto", "Autobuyer: Gum Factory", "Automatically buys factories and gum upgrades", "eye", 90, [["aGum", "b", 1]], afterParade);
U("aut_sanc", "auto", "Autobuyer: Sanctuary", "Automatically buys binturongs and musk upgrades", "eye", 160, [["aSanc", "b", 1]], afterParade);

// -- Eyeliner tree (Black Parade). req = prerequisite id. --
function E(id, name, desc, cost, fx, reqId, branch) {
  U(id, "eye", name, desc, "eye", cost * EYE_COST_MULT, fx, g => !reqId || !!g.up[reqId]);
  UPGRADES[UPGRADES.length - 1].branch = branch;
  UPGRADES[UPGRADES.length - 1].reqId = reqId || null;
}
E("e0", "I Brought You My Bullets", "Start every run with 10,000 Isopods", 1, [["startIso", "+", 1e4]], null, "root");
E("eh1", "Helena", "ALL production x2", 3, [["global", "x", 2]], "e0", "Helena");
E("eh2", "So Long & Goodnight", "The first 8 generators x3", 15, [["lowgens", "x", 3]], "eh1", "Helena");
E("eh3", "Cancer", "Generators 9-16 x3", 80, [["highgens", "x", 3]], "eh2", "Helena");
E("eh4", "Disenchanted", "ALL production x5", 400, [["global", "x", 5]], "eh3", "Helena");
E("et1", "Teenagers", "Sugar Rush lasts +30s", 3, [["sugarDur", "+", 30]], "e0", "Teenagers");
E("et2", "Thank You For The Venom", "Sugar Rush power +3x", 20, [["sugarMult", "+", 3]], "et1", "Teenagers");
E("et3", "Mama", "Mini-events: twice as often, twice as strong", 100, [["eventRate", "x", 2], ["eventPower", "x", 2]], "et2", "Teenagers");
E("et4", "Welcome To The Black Parade", "Sugar Rush triggers automatically", 500, [["autoSugar", "b", 1]], "et3", "Teenagers");
E("ef1", "Famous Last Words", "Offline progress +25% efficiency", 3, [["offEff", "+", 0.25]], "e0", "Last Words");
E("ef2", "I Don't Love You", "Autobuyers spend 50% of your currency per pass instead of 25%", 25, [["autoBig", "b", 1]], "ef1", "Last Words");
E("ef3", "The Ghost Of You", "Offline progress counts +4 more hours", 120, [["offCap", "+", 4]], "ef2", "Last Words");
E("ef4", "Cemetery Drive", "Offline progress +25% efficiency (full speed)", 600, [["offEff", "+", 0.25]], "ef3", "Last Words");
E("em1", "Na Na Na", "Mission income x2 (Beskar and Void Dust)", 10, [["bReward", "x", 2], ["vRate", "x", 2]], "e0", "Missions");

// -- Killjoy tree (Danger Days). Never resets. --
function K(id, name, desc, cost, fx, reqId) {
  U(id, "kj", name, desc, "kj", cost, fx, g => !reqId || !!g.up[reqId]);
  UPGRADES[UPGRADES.length - 1].reqId = reqId || null;
}
K("k0", "Fabulous Killjoys", "Run BOTH missions at the same time", 1, [["both", "b", 1]]);
K("k1", "Na Na Na (Danger Days)", "ALL production x10", 1, [["global", "x", 10]]);
K("k2", "Bulletproof Heart", "Mission income x3", 1, [["bReward", "x", 3], ["vDucat", "x", 3]], "k0");
K("k3", "Look Alive, Sunshine", "Eyeliner gain x3", 2, [["eyeGain", "x", 3]], "k1");
K("k4", "Destroya", "Generators 9-16 x10", 2, [["highgens", "x", 10]], "k1");
K("k5", "Sing", "Offline progress counts +16 more hours", 2, [["offCap", "+", 16]], "k0");
K("k6", "Vampire Money", "Killjoy gain x2", 3, [["kjGain", "x", 2]], "k3");

// -- Fanfic Archive (Kudos). Persist through Black Parade, reset on Danger Days. --
const ficOnData = g => g.lifeIso >= FIC_UNLOCK || g.fic.total > 0;
U("fic_w1", "fic", "Coffee, Black", "Words written x2", "kudos", 50, [["wordRate", "x", 2]], ficOnData);
U("fic_k1", "fic", "A Nice Comment (All Caps)", "Kudos from fics x2", "kudos", 100, [["kudosRate", "x", 2]], ficOnData);
U("fic_r1", "fic", "Comfort Reread", "Reading sessions +20% efficient", "kudos", 300, [["readEff", "+", 0.2]], ficOnData);
U("fic_w2", "fic", "AO3 Dark Mode", "Words written x2", "kudos", 400, [["wordRate", "x", 2]], ficOnData);
U("fic_k2", "fic", "Tumblr Rec Post", "Kudos from fics x2", "kudos", 800, [["kudosRate", "x", 2]], ficOnData);
U("fic_g1", "fic", "Crossover Event", "ALL production x2", "kudos", 1500, [["global", "x", 2]], ficOnData);
U("fic_r2", "fic", "Speedreading (Isopod Method)", "Reading sessions +30% efficient", "kudos", 2500, [["readEff", "+", 0.3]], ficOnData);
U("fic_w3", "fic", "Writing Sprints", "Words written x3", "kudos", 3000, [["wordRate", "x", 3]], ficOnData);
U("fic_k3", "fic", "Fandom Wiki Entry", "Kudos from fics x3", "kudos", 6000, [["kudosRate", "x", 3]], ficOnData);
U("fic_b1", "fic", "RSS Feed", "New Chapter Alerts arrive 40% more often", "kudos", 4000, [["bmRate", "x", 1.4]], ficOnData);
U("fic_g2", "fic", "Going Viral (Briefly)", "ALL production x3", "kudos", 20000, [["global", "x", 3]], ficOnData);

const UP_BY_ID = {};
UPGRADES.forEach(u => (UP_BY_ID[u.id] = u));

// ---------- Fanfic fandoms: each one boosts a different mechanic ----------
const FANDOMS = [
  { id: "mcr", name: "MCR (The Band)", emoji: "🖤", desc: "+5% Eyeliner gain per fic", titles: [
    "Teenagers (But They're Roommates)", "Helena, Slow Burn, 400k Words", "Coffee Shop AU: The Black Parade",
    "Canon Divergence: Everyone Goes To Therapy", "Tour Bus, Five People, One Bunk", "I'm Not Okay (Hurt/Comfort)"] },
  { id: "gerard", name: "Gerard Way", emoji: "🎤", desc: "+5% ALL production per fic", titles: [
    "Gerard Finds A Stray Cat (Fluff)", "Gerard And The Very Large Sketchbook", "Gerard Gets Lost In A Hardware Store",
    "Gerard Learns To Cook (Disaster)", "Gerard Writes A Comic At 3AM", "Gerard Adopts An Isopod"] },
  { id: "mikey", name: "Mikey Way", emoji: "🎸", desc: "+5% Gum production per fic", titles: [
    "Mikey Gets A Cat (Fluff)", "Mikey And The Quiet Bus Ride", "Mikey Forgets His Bass (Again)",
    "Mikey Reads Comics On The Floor", "Mikey's Very Long Nap", "Mikey Chews Gum In Silence"] },
  { id: "frank", name: "Frank Iero", emoji: "🔥", desc: "+5% scoop power per fic", titles: [
    "Frank Falls Off The Stage (Fluff)", "Frank And The Dog Who Loved Him", "Frank Wants To Fix The Van",
    "Frank Learns A New Chord", "Frank Has Too Much Energy: A Study", "Frank's Jacket Collection"] },
  { id: "ray", name: "Ray Toro", emoji: "🎶", desc: "+5% Popcorn Musk production per fic", titles: [
    "Ray Plays A Solo For A Binturong", "Ray's Hair Gets Its Own Chapter", "Ray And The Quiet Evening",
    "Ray Fixes The Amp (Gently)", "Ray Teaches Guitar To Someone Small", "Ray Brings Snacks For Everyone"] },
  { id: "bob", name: "Bob Bryar", emoji: "🥁", desc: "+5% Void Dust income per fic", titles: [
    "Bob Keeps The Beat Together", "Bob And The Missing Drumstick", "Bob Naps In The Back Of The Van",
    "Bob Builds A Drum Kit Out Of Buckets", "Bob's Very Calm Day", "Bob Counts Everyone In"] },
  { id: "mando", name: "Mandalorian Fic", emoji: "🪖", desc: "+5% Beskar from bounties per fic", titles: [
    "Din Djarin Has Feelings (Eventually)", "This Is The Way (To The Kitchen)", "Grogu Gets Into The Pantry",
    "Beskar Armor Care Instructions", "Found Family, No Notes", "Mudhorn Hurt/Comfort"] },
  { id: "spidey", name: "Spider-Man Fic", emoji: "🕷️", desc: "+5% mini-event rewards per fic", titles: [
    "Peter Parker Needs A Nap", "Friendly Neighborhood Fluff", "Spider-Man Gets Stuck To The Ceiling",
    "Aunt May Packs A Lunch", "Web Fluid Shortage (Slice Of Life)", "Spidey Meets An Isopod"] },
];

// ---------- Teaser milestones: each reveals one more letter of the key ----------
const TEASER_MILESTONES = [
  { id: "m1", name: "Adopt your first binturong", test: g => g.binturongs >= 1 },
  { id: "m2", name: "Perform your first Black Parade", test: g => g.parades >= 1 },
  { id: "m3", name: "Master a mission", test: g => g.mastered.mando || g.mastered.void },
  { id: "m4", name: "Master both missions", test: g => g.mastered.mando && g.mastered.void },
  { id: "m5", name: "Survive Danger Days", test: g => g.dd >= 1 },
  { id: "m6", name: "Buy a Killjoy upgrade", test: g => g.dd >= 1 && Object.keys(g.up).some(k => UP_BY_ID[k] && UP_BY_ID[k].kind === "kj") },
  { id: "m7", name: "Reach half of the Final Upgrade", test: g => g.dd >= 1 && g.runIso >= FINAL_COST * 0.001 },
  { id: "m8", name: "Nearly there", test: g => g.dd >= 1 && g.runIso >= FINAL_COST * 0.1 },
];

// ---------- Achievements: removed. The only goals are the Key milestones above. ----------
const ACHIEVEMENTS = [];

// ---------- Story log (shown once, in order of triggers) ----------
const STORY = {
  start: "You find a log in the backyard. There's something moving under it. Several somethings. Nobody else is going to look after them, so it's you.",
  gum: "Somebody left gum on the log. The isopods are weirdly into it. Is this healthy? (It's fine. Probably.)",
  binturong: "A binturong wanders in. It smells like buttered popcorn. Nobody questions this.",
  bp1: "Mascara runs. You raise your arm and count off the beat, and the whole empire falls in step behind you. You have marched before. Everything resets, but something remains: Eyeliner, and the muscle memory.",
  fic: "You open a blank document. The cursor blinks. The isopods lean in to read over your shoulder.",
  mission: "Two paths open: a bounty board, and a crack in the Void. The isopods look up at you expectantly. They only march where you lead.",
  mastery1: "One mission mastered. The isopods have learned something. Probably.",
  mastery2: "Both missions mastered. Something in the dark has noticed.",
  dd: "Danger Days. Everything bright and dangerous. The Killjoys welcome you into the desert.",
  final50: "The Final Upgrade glows in the distance. It's shaped like a very small, very proud isopod.",
  win: "It's done.",
};

// ---------- Rotating ticker: cute phrases in MCR ----------
const TICKER = [
  "I'm okay. (The isopods are thriving. The isopods were never not thriving.)",
  "Welcome to the Black Parade. Please wipe your tiny legs.",
  "Na na na, na na na na na. (Rolls into a ball.)",
  "Helena would have loved the log. Helena would have loved Mars, too.",
  "Teenagers scare the living daylights out of me. Isopods do not. Isopods are small.",
  "Sing it for the isopods, sing it for the gecko, sing it for the empty fish tank.",
  "Famous last words: \"one more upgrade and then I'll sleep.\"",
  "Gerard would approve of the eyeliner. The isopods have none, but it's the thought.",
  "Mama, we're all gonna be damp. Pass the banana peels.",
  "Cemetery drive, but it's a very small cemetery for very small leaves.",
  "Thank you for the venom, said no isopod ever, because they are sweet.",
  "I don't love you like I loved you yesterday, I love you more. (This is about gum.)",
  "The Ghost of You is just a molted exoskeleton. Isopods are very dramatic like that.",
  "Disenchanted? Never. We have a gecko.",
  "Killjoys, make some noise. Quietly. Mars is basking.",
  "Dead! Is not how the isopods feel. They feel well-moisturized.",
  "Welcome back, Lorelai. The empire kept the lights damp for you.",
  "Vampires will never hurt you. Neither will binturongs. Probably.",
  "Not the end, not even close. Plenty of log left.",
  "You're not alone. There are literally millions of isopods.",
  "Black parade, red heart, tiny legs.",
  "Skeleton in the closet? It's an isopod. It's fine. It likes the closet.",
  "Mars looked at the empty fish tank and sighed in gecko.",
  "May your eyeliner be sharp and your terrariums humid.",
  "Left, right, left, tiny leg, tiny leg, tiny leg, tiny leg. You taught them that.",
  "Band kid energy: you count in the whole empire and they actually listen.",
  "Eyes up, toes pointed, isopods in a straight line. Somebody remembers marching band.",
  "Every parade needs someone at the front. It's you. It was always you.",
];

// ---------- Mini-events ----------
const EVENT_TYPES = [
  { id: "wild", emoji: "🐛", label: "Wild Isopod", weight: 6, test: () => true },
  { id: "popcorn", emoji: "🍿", label: "Popcorn Cloud", weight: 3, test: g => g.binturongs >= 1 },
  { id: "bubble", emoji: "🫧", label: "Chaos Gum Bubble", weight: 3, test: g => g.factories >= 1 },
  { id: "void", emoji: "🌀", label: "Void Rift", weight: 3, test: g => g.mission.choice === "void" || g.mission.choice === "both" },
  { id: "bookmark", emoji: "🔖", label: "New Chapter Alert (click for a Bookmark)", weight: 0, test: g => g.lifeIso >= FIC_UNLOCK && g.fic.total >= 1 },
  { id: "gecko", emoji: "🦎", label: "Mars Is Hunting", weight: 2, test: g => g.lifeIso >= 2000 },
  { id: "zoomies", emoji: "💨", label: "Binturong Zoomies", weight: 1, test: g => g.binturongs >= 1 },
];

// ---------- The fish tank (it has never had a fish in it) ----------
// Bought in order with Isopods. Each step is permanent and multiplies ALL production.
const TANK_STEPS = [
  { name: "Fill It With Water", cost: 2e4, mult: 1.1, joke: "It's wet. It's a tank. It's still empty." },
  { name: "Aquarium Gravel", cost: 2e6, mult: 1.1, joke: "Lovely gravel. Nothing is sitting on it." },
  { name: "Tiny Plastic Castle", cost: 5e8, mult: 1.2, joke: "Prime real estate. Zero tenants." },
  { name: "Bubbler", cost: 1e12, mult: 1.3, joke: "Bubbles for nobody. Very peaceful." },
  { name: "Sign: \"FISH WANTED\"", cost: 1e17, mult: 1.5, joke: "Applications are open. Nobody has applied." },
  { name: "Gerald The Fish (Imaginary)", cost: 1e22, mult: 2, joke: "You can't see Gerald. Gerald is thriving." },
];

// ---------- Abilities (on cooldown) ----------
// effect logic lives in engine.js useAbility(); cd is in seconds of game time.
const ABILITIES = [
  { id: "frenzy", emoji: "👆", name: "Scoop Frenzy", cd: 90, desc: "Scooping goes wild: +20 auto-scoops per second for 15s, even without the autoclicker.", test: g => g.lifeIso >= 200 },
  { id: "stampede", emoji: "🌊", name: "Isopod Stampede", cd: 240, desc: "Instantly gain 5 minutes of Isopod production.", test: g => g.lifeIso >= 1000 },
  { id: "pep", emoji: "📣", name: "Marching Cadence", cd: 150, desc: "You count the beat and the whole empire steps in time. ALL production x5 for 20s.", test: g => g.lifeIso >= 10000 },
  { id: "gum", emoji: "🫧", name: "Gum Frenzy", cd: 180, desc: "Instantly gain 2 minutes of Gum.", test: g => g.factories >= 1 },
  { id: "serenade", emoji: "🎶", name: "Binturong Serenade", cd: 180, desc: "Instantly gain 2 minutes of Popcorn Musk.", test: g => g.binturongs >= 1 },
];

// ---------- Blind Box series (r: c = common, r = rare, s = secret/chase) ----------
const GACHA_SERIES = [
  { id: "s1", name: "Damp Dwellers", emoji: "🪵", color: "#6f8f5c", figs: [
    { id: "s1a", name: "Log Lounger", emoji: "🪵", r: "c" },
    { id: "s1b", name: "Banana Peel Bandit", emoji: "🍌", r: "c" },
    { id: "s1c", name: "Basement Gremlin", emoji: "🕳️", r: "c" },
    { id: "s1d", name: "Mulch Mascot", emoji: "🍂", r: "c" },
    { id: "s1e", name: "Puddle Pal", emoji: "💧", r: "c" },
    { id: "s1f", name: "Eyeliner Roly-Poly", emoji: "🖤", r: "r" },
    { id: "s1g", name: "Band Kid Roly-Poly", emoji: "🎺", r: "r" },
    { id: "s1h", name: "The Golden Roly-Poly", emoji: "🌟", r: "s" },
  ] },
  { id: "s2", name: "Pets & Pals", emoji: "🦎", color: "#e3b341", figs: [
    { id: "s2a", name: "Popcorn Binturong", emoji: "🍿", r: "c" },
    { id: "s2b", name: "Sleepy Binturong", emoji: "😴", r: "c" },
    { id: "s2c", name: "Cotton Candy Bubble", emoji: "🫧", r: "c" },
    { id: "s2d", name: "Heat Lamp Snoozer", emoji: "💡", r: "c" },
    { id: "s2e", name: "Treat Time Gecko", emoji: "🐛", r: "c" },
    { id: "s2f", name: "Mars, Basking", emoji: "🦎", r: "r" },
    { id: "s2g", name: "Gerald (Imaginary)", emoji: "🐟", r: "r" },
    { id: "s2h", name: "Mars, Crowned", emoji: "👑", r: "s" },
  ] },
  { id: "s3", name: "Midnight Parade", emoji: "🖤", color: "#c4122f", figs: [
    { id: "s3a", name: "Tiny Drum Major", emoji: "🥁", r: "c" },
    { id: "s3b", name: "Parade Banner", emoji: "🚩", r: "c" },
    { id: "s3c", name: "Sugar Rush Sprinter", emoji: "🍬", r: "c" },
    { id: "s3d", name: "Beskar Roly", emoji: "🛡️", r: "c" },
    { id: "s3e", name: "Fanfic Goblin", emoji: "✍️", r: "c" },
    { id: "s3f", name: "Void Dust Dreamer", emoji: "🌀", r: "r" },
    { id: "s3g", name: "Killjoy Isopod", emoji: "🔥", r: "r" },
    { id: "s3h", name: "The Whole Marching Band", emoji: "🎶", r: "s" },
  ] },
];
const GACHA_FIGS = {};
GACHA_SERIES.forEach(se => se.figs.forEach(f => { f.series = se.id; GACHA_FIGS[f.id] = f; }));
const GACHA_RARITY = { c: { name: "Common", color: "#9a97a3" }, r: { name: "Rare", color: "#4aa3ff" }, s: { name: "SECRET", color: "#e3b341" } };
