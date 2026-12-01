"use strict";
// ============================================================
//  ISOPOD EMPIRE — content. Names/jokes live here so they're easy to swap.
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
  const base = [0.1, 1, 8, 47, 260, 1400, 7800, 44000][i] || 0;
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
  { id: "e", name: "Mudhorn Wrangling", dur: 20, reward: 6, chance: 0.95, flavor: "Easy. Mostly mud." },
  { id: "m", name: "Guild Hit Job", dur: 90, reward: 40, chance: 0.8, flavor: "Reasonable risk. Reasonable pay." },
  { id: "h", name: "Rescue The Asset", dur: 300, reward: 250, chance: 0.6, flavor: "Small, green, big ears. Nothing else is known." },
];
const PARTS = ["Chassis", "Neuroptics", "Systems", "Blueprint", "Carapace", "Pleopods"];
const RELIC_COST = 100;
const RELIC_COST_RADIANT = 300;
const RELIC_ODDS = { n: [0.7, 0.25, 0.05], r: [0.25, 0.45, 0.3] };
const RELIC_DUCATS = [10, 30, 400]; // common, uncommon, duplicate rare
const VOID_BASE_RATE = 2;           // Void Traces per second before upgrades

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
U("click3", "shop", "The Pillbug Whisperer", "Each scoop also gives +5% of your Isopods/sec", "iso", 1e5, [["clickProd", "+", 0.05]], g => g.gens[1] >= 5);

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
U("gum1", "gum", "Cinnamon Flavor", "Gum production x2", "gum", 100, [["gumRate", "x", 2]], gumUnlocked);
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
U("man_s1", "mando", "A Second Squad", "+1 bounty slot", "beskar", 100, [["bSlots", "+", 1]], mandoOn);
U("man_a", "mando", "Auto-Repeat Contracts", "Squads automatically repeat their last bounty", "beskar", 150, [["bAuto", "b", 1]], mandoOn);
U("man_r1", "mando", "Beskar Forge", "Bounty rewards x1.5", "beskar", 250, [["bReward", "x", 1.5]], mandoOn);
U("man_c1", "mando", "Better Armor", "+5% bounty success chance", "beskar", 200, [["bSuccess", "+", 0.05]], mandoOn);
U("man_s2", "mando", "A Third Squad", "+1 bounty slot", "beskar", 800, [["bSlots", "+", 1]], mandoOn);
U("man_g1", "mando", "Beskar Plating", "ALL production x2", "beskar", 1000, [["global", "x", 2]], mandoOn);
U("man_r2", "mando", "Guild Reputation", "Bounty rewards x2", "beskar", 1500, [["bReward", "x", 2]], mandoOn);
U("man_c2", "mando", "Jetpack Insurance", "+10% bounty success chance", "beskar", 2000, [["bSuccess", "+", 0.1]], mandoOn);
U("man_s3", "mando", "A Fourth Squad", "+1 bounty slot", "beskar", 3500, [["bSlots", "+", 1]], mandoOn);
U("man_g2", "mando", "This Is The Way", "ALL production x3", "beskar", 5000, [["global", "x", 3]], mandoOn);

// -- Void: Warframe relics (Ducats) --
const voidOn = g => g.mission.choice === "void" || g.mission.choice === "both";
U("void_rad", "void", "Radiant Refinement", "Relics are refined: far better odds (costs 3x Traces)", "ducats", 100, [["vRadiant", "b", 1]], voidOn);
U("void_r1", "void", "Fissure Scanner", "Void Trace income x2", "ducats", 60, [["vRate", "x", 2]], voidOn);
U("void_auto", "void", "Auto-Crack Relics", "Relics crack themselves when you have the Traces", "ducats", 400, [["vAuto", "b", 1]], voidOn);
U("void_r2", "void", "Resource Booster", "Void Trace income x2", "ducats", 300, [["vRate", "x", 2]], voidOn);
U("void_d1", "void", "Syndicate Standing", "Ducat drops x2", "ducats", 500, [["vDucat", "x", 2]], voidOn);
U("void_g1", "void", "Void Aura", "ALL production x2", "ducats", 800, [["global", "x", 2]], voidOn);
U("void_r3", "void", "Nekros Loot Run", "Void Trace income x3", "ducats", 2500, [["vRate", "x", 3]], voidOn);
U("void_d2", "void", "Baro Ki'Teer's Discount", "Ducat drops x2", "ducats", 5000, [["vDucat", "x", 2]], voidOn);
U("void_r4", "void", "Hydroid's Pirate Plunder", "Void Trace income x3", "ducats", 12000, [["vRate", "x", 3]], voidOn);
U("void_g2", "void", "Operator Amp", "ALL production x3", "ducats", 20000, [["global", "x", 3]], voidOn);

// -- Eyeliner tree (Black Parade). req = prerequisite id. --
function E(id, name, desc, cost, fx, reqId, branch) {
  U(id, "eye", name, desc, "eye", cost, fx, g => !reqId || !!g.up[reqId]);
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
E("ef2", "I Don't Love You", "Generators buy themselves", 25, [["autoBuy", "b", 1]], "ef1", "Last Words");
E("ef3", "The Ghost Of You", "Offline progress counts +4 more hours", 120, [["offCap", "+", 4]], "ef2", "Last Words");
E("ef4", "Cemetery Drive", "Offline progress +25% efficiency (full speed)", 600, [["offEff", "+", 0.25]], "ef3", "Last Words");
E("em1", "Na Na Na", "Mission income x2 (Beskar and Void Traces)", 10, [["bReward", "x", 2], ["vRate", "x", 2]], "e0", "Missions");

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
  { id: "mcr", name: "MCR AU", emoji: "🖤", desc: "+5% Eyeliner gain per fic", titles: [
    "Teenagers (But They're Roommates)", "Helena, Slow Burn, 400k Words", "Coffee Shop AU: The Black Parade",
    "Mikey Gets A Cat (Fluff)", "Canon Divergence: Everyone Goes To Therapy", "I'm Not Okay (Hurt/Comfort)"] },
  { id: "mando", name: "Mandalorian Fic", emoji: "🪖", desc: "+5% Beskar from bounties per fic", titles: [
    "Din Djarin Has Feelings (Eventually)", "This Is The Way (To The Kitchen)", "Grogu Gets Into The Pantry",
    "Beskar Armor Care Instructions", "Found Family, No Notes", "Mudhorn Hurt/Comfort"] },
  { id: "warframe", name: "Warframe Fic", emoji: "🌀", desc: "+5% Void Trace income per fic", titles: [
    "Tenno Are Tired (Hurt/Comfort)", "The Operator Needs A Nap", "Ordis Is Lonely: A Study",
    "Orbiter Cozy Fic", "Kubrow Whispers, Part 47", "Void Trace Poetry"] },
  { id: "bint", name: "Binturong Romance", emoji: "🍿", desc: "+5% Popcorn Musk production per fic", titles: [
    "Binturong Dating Sim: Popcorn Edition", "Bearcat's Big Day", "Soulmates: Smells Like Buttered Popcorn",
    "The Binturong Who Loved Isopods", "A Tail Of Two Binturongs", "Popcorn Musk Is A Love Language"] },
  { id: "iso", name: "Isopod Original Fiction", emoji: "🐛", desc: "+5% ALL production per fic", titles: [
    "Rolly Polly Olly: A Novel", "The Pillbug Chronicles Vol. 1", "Damp Basement: A Memoir",
    "Dairy Cow Isopod Slice Of Life", "Thirteen Legs, One Heart", "Isopod AU Where They're Just Guys"] },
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

// ---------- Achievements (just for fun) ----------
const ACHIEVEMENTS = [
  { id: "a_click1", name: "Hello, Little Guy", desc: "Scoop an isopod.", test: g => g.stats.clicks >= 1 },
  { id: "a_click100", name: "Carpal Tunnel Of Love", desc: "Scoop 100 times.", test: g => g.stats.clicks >= 100 },
  { id: "a_click1k", name: "Professional Scooper", desc: "Scoop 1,000 times.", test: g => g.stats.clicks >= 1000 },
  { id: "a_gen10", name: "Log Cabin", desc: "Own 10 Rotten Logs.", test: g => g.gens[0] >= 10 },
  { id: "a_gen4", name: "Real Estate Mogul", desc: "Own an Isopod Condo Complex.", test: g => g.gens[4] >= 1 },
  { id: "a_gen7", name: "Planetary Rot", desc: "Own a Planet-Sized Log.", test: g => g.gens[7] >= 1 },
  { id: "a_gum", name: "Gum, Gum, Gum", desc: "Build a Gum Factory.", test: g => g.factories >= 1 },
  { id: "a_rush", name: "Sugar Rush!", desc: "Feed the isopods gum.", test: g => g.stats.rushes >= 1 },
  { id: "a_rush50", name: "Dentist's Nightmare", desc: "Trigger 50 Sugar Rushes.", test: g => g.stats.rushes >= 50 },
  { id: "a_bint", name: "Smells Like Popcorn", desc: "Adopt a binturong.", test: g => g.binturongs >= 1 },
  { id: "a_bint10", name: "Bearcat Cafe", desc: "Own 10 binturongs.", test: g => g.binturongs >= 10 },
  { id: "a_ev1", name: "Wild Isopod Appeared!", desc: "Catch a mini-event.", test: g => g.stats.events >= 1 },
  { id: "a_ev25", name: "Isopod Hunter", desc: "Catch 25 mini-events.", test: g => g.stats.events >= 25 },
  { id: "a_fic1", name: "Hit Publish", desc: "Publish your first fic.", test: g => g.fic.total >= 1 },
  { id: "a_fic10", name: "Prolific Author", desc: "Publish 10 fics.", test: g => g.fic.total >= 10 },
  { id: "a_fic25", name: "Fandom Legend", desc: "Publish 25 fics.", test: g => g.fic.total >= 25 },
  { id: "a_read1", name: "Just One More Chapter", desc: "Read fanfic to skip time.", test: g => g.fic.reads >= 1 },
  { id: "a_read10", name: "Slept At 5AM Again", desc: "Do 10 reading sessions.", test: g => g.fic.reads >= 10 },
  { id: "a_bp1", name: "I'm Not Okay (I Promise)", desc: "Perform a Black Parade.", test: g => g.parades >= 1 },
  { id: "a_bp5", name: "The Black Parade Is Dead", desc: "Perform 5 Black Parades.", test: g => g.stats.totalParades >= 5 },
  { id: "a_man", name: "I Have Spoken", desc: "Complete a bounty.", test: g => g.stats.bounties >= 1 },
  { id: "a_man50", name: "Bounty Hunter Guild Member", desc: "Complete 50 bounties.", test: g => g.stats.bounties >= 50 },
  { id: "a_void", name: "Void Dweller", desc: "Crack a relic.", test: g => g.stats.relics >= 1 },
  { id: "a_void100", name: "Orokin Cryptographer", desc: "Crack 100 relics.", test: g => g.stats.relics >= 100 },
  { id: "a_mast1", name: "Mastery Rank 1", desc: "Master a mission.", test: g => g.mastered.mando || g.mastered.void },
  { id: "a_mast2", name: "Mastery Rank 2", desc: "Master both missions.", test: g => g.mastered.mando && g.mastered.void },
  { id: "a_dd", name: "Killjoy", desc: "Survive Danger Days.", test: g => g.dd >= 1 },
  { id: "a_1e12", name: "Trillions Of Tiny Legs", desc: "Earn a trillion Isopods in one run.", test: g => g.runIso >= 1e12 },
  { id: "a_1e30", name: "More Isopods Than Atoms", desc: "Earn 1e30 Isopods in one run.", test: g => g.runIso >= 1e30 },
];

// ---------- Story log (shown once, in order of triggers) ----------
const STORY = {
  start: "Lorelai finds a log in the backyard. There's something moving under it. Several somethings.",
  gum: "Somebody left gum on the log. The isopods are weirdly into it. Is this healthy? (It's fine. Probably.)",
  binturong: "A binturong wanders in. It smells like buttered popcorn. Nobody questions this.",
  bp1: "Mascara runs. The parade begins. Everything is reset, but something remains: Eyeliner, and a feeling.",
  fic: "Lorelai opens a blank document. The cursor blinks. The isopods lean in to read over her shoulder.",
  mission: "Two paths open: a bounty board, and a rift in the Void. The isopods look up at you expectantly.",
  mastery1: "One mission mastered. The isopods have learned something. Probably.",
  mastery2: "Both missions mastered. Something in the dark has noticed.",
  dd: "Danger Days. Everything bright and dangerous. The Killjoys welcome you into the desert.",
  final50: "The Final Upgrade glows in the distance. It's shaped like a very small, very proud pillbug.",
  win: "It's done.",
};

// ---------- Rotating ticker: cute phrases in MCR ----------
const TICKER = [
  "I'm okay. (The isopods are thriving. The isopods were never not thriving.)",
  "Welcome to the Black Parade. Please wipe your tiny legs.",
  "Na na na, na na na na na. (Rolls into a ball.)",
  "Helena would have loved the log. Helena would have loved Mars, too.",
  "Teenagers scare the living daylights out of me. Isopods do not. Isopods are small.",
  "Sing it for the pillbugs, sing it for the gecko, sing it for the empty fish tank.",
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
];

// ---------- Mini-events ----------
const EVENT_TYPES = [
  { id: "wild", emoji: "🐛", label: "Wild Isopod", weight: 6, test: () => true },
  { id: "popcorn", emoji: "🍿", label: "Popcorn Cloud", weight: 3, test: g => g.binturongs >= 1 },
  { id: "bubble", emoji: "🫧", label: "Chaos Gum Bubble", weight: 3, test: g => g.factories >= 1 },
  { id: "void", emoji: "🌀", label: "Void Fissure", weight: 3, test: g => g.mission.choice === "void" || g.mission.choice === "both" },
  { id: "bookmark", emoji: "🔖", label: "New Chapter Alert", weight: 0, test: g => g.lifeIso >= FIC_UNLOCK && g.fic.total >= 1 },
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
  { id: "frenzy", emoji: "👆", name: "Scoop Frenzy", cd: 90, desc: "Scooping x10 for 15s. Autoclicker included.", test: g => g.lifeIso >= 200 },
  { id: "stampede", emoji: "🌊", name: "Isopod Stampede", cd: 240, desc: "Instantly gain 5 minutes of Isopod production.", test: g => g.lifeIso >= 1000 },
  { id: "pep", emoji: "📣", name: "Black Parade Pep Rally", cd: 150, desc: "ALL production x5 for 20s.", test: g => g.lifeIso >= 10000 },
  { id: "gum", emoji: "🫧", name: "Gum Frenzy", cd: 180, desc: "Instantly gain 2 minutes of Gum.", test: g => g.factories >= 1 },
  { id: "serenade", emoji: "🎶", name: "Binturong Serenade", cd: 180, desc: "Instantly gain 2 minutes of Popcorn Musk.", test: g => g.binturongs >= 1 },
];
