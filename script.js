(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const STORAGE_KEY = "blockbound-save-v1";
  const INITIAL_GEMS = 1000;
  const RELIC_COUNT = 124;
  const rarities = [
    { name: "Legendary", chance: 1, color: "#e4b553", count: 1 },
    { name: "Epic", chance: 4, color: "#aa73ff", count: 5 },
    { name: "Rare", chance: 12, color: "#5caeff", count: 15 },
    { name: "Uncommon", chance: 25, color: "#55c994", count: 31 },
    { name: "Common", chance: 58, color: "#9a94a5", count: 72 }
  ];
  const relicNames = [
    "Starforged Pick", "Moonlit Compass", "Mossy Golem Idol", "Cinderwing Feather",
    "Amethyst Lantern", "Echoing Shell", "Frostbite Key", "Sunstone Totem",
    "Wanderer's Map", "Cloudstep Boots", "Whispering Bell", "Deepstone Crown",
    "Glowcap Charm", "Stormglass Orb", "Ancient Sapling", "Emberstone Ring",
    "Crystalwing Brooch", "Tidecaller Shell", "Nightfall Mask", "Wildroot Staff",
    "Prism Shard", "Skybound Pendant", "Runestone Dice", "Lunar Moth Jar",
    "Copperwood Flute", "Frostfern Crown", "Dawnkeeper's Shield", "Twilight Hourglass",
    "Sunken Bell", "Mossheart Locket", "Firefly Prism", "Silverleaf Quill",
    "Obsidian Token", "Riverstone Charm", "Hollow Oak Idol", "Glimmering Thimble",
    "Stargazer's Lens", "Mushroom Crown", "Woolly Wanderer's Scarf", "Quartz Beetle",
    "Cavewhistle", "Amber Acorn", "Cloudberry Basket", "Little Redstone Bug",
    "Pebble of Luck", "Moonmilk Vial", "Old Miner Badge", "Singing Teacup",
    "Dandelion Clock", "Bramblebound Journal", "Skylark Pin", "Magma Moth Wing",
    "Pocket Portal", "Tiny Totem", "Dreamer's Button", "Sapphire Sprout",
    "Lanternfly Jar", "Clover Compass", "Sugarstone Heart", "Bumblebee Brooch",
    "Glimmergrass Wand", "Raincloud Marble", "Puddle Jumper Boots", "Forgotten Acorn",
    "Snowdrop Bell", "Hearthstone Mug", "Wisp in a Bottle", "Mossy Mittens",
    "Pebble Painter's Kit", "Breezeblock Kite", "Candlecap Mushroom", "Sunbeam Ribbon",
    "Tadpole Tank", "Dewdrop Necklace", "Sleepy Slime Plush", "Berry Picker's Hat",
    "Tiny Treasure Chest", "Duskberry Jam", "Fern Frond Fan", "Pocketful of Stars",
    "Cattail Flute", "Warmstone Worry", "Firefly Friendship Pin", "Pinecone Parcel",
    "Moonmoss Bookmark", "Puffball Puff", "Woodland Whistle", "Button of Bravery",
    "Mothwing Mittens", "Crumbling Cookie", "Daisy Chain Crown", "Teeny Tiny Torch",
    "Little Lucky Leaf", "Pebble Pal", "Cloud Puff Pillow", "Sleepy Bat Plush",
    "Honeycomb Locket", "Giggling Geode", "Wiggly Worm Jar", "Pocket Pine Tree",
    "Raindrop Rattle", "Squeaky Minecart", "Tiny Turnip", "Friendly Cave Spider",
    "Starry Sock", "Tumbleweed Talisman", "Warm Cocoa Charm", "Doodlebug Sketchbook",
    "Puddle Pirate Flag", "Woolly Sheep Bell", "Buttercup Basket", "Snail Mail Stamp",
    "Bouncy Slime Spring", "Little Lantern Lighter", "Wishing Well Coin", "Soft Moss Pillow",
    "Crumpled Treasure Map", "Cave Cricket Castanets", "Poppyseed Pouch", "Drowsy Dragon Egg",
    "Button-Eyed Golem", "Soggy Boot Trophy", "Mischief Maker's Mask", "Enchanted Bread Crumb"
  ];

  const relics = relicNames.map((name, index) => {
    let remaining = index;
    let rarity = rarities[rarities.length - 1];
    for (const tier of rarities) {
      if (remaining < tier.count) {
        rarity = tier;
        break;
      }
      remaining -= tier.count;
    }
    return { id: index + 1, name, rarity: rarity.name, color: rarity.color };
  });

  const defaults = { gems: INITIAL_GEMS, shards: 0, owned: {}, lastRewardAt: Date.now() };
  let state = loadState();
  let toastTimeout;
  let gameCleanup = () => {};
  let isPulling = false;

  const toast = $("#toast");
  const gameDialog = $("#game-dialog");
  const resultsDialog = $("#results-dialog");

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return { ...defaults, owned: {} };
      const parsed = JSON.parse(saved);
      const owned = parsed && parsed.owned && typeof parsed.owned === "object" ? parsed.owned : {};
      return {
        gems: Number.isFinite(parsed.gems) && parsed.gems >= 0 ? Math.floor(parsed.gems) : INITIAL_GEMS,
        shards: Number.isFinite(parsed.shards) && parsed.shards >= 0 ? Math.floor(parsed.shards) : 0,
        owned,
        lastRewardAt: Number.isFinite(parsed.lastRewardAt) ? parsed.lastRewardAt : Date.now()
      };
    } catch (error) {
      console.error("Could not read Blockbound progress from this browser.", error);
      return { ...defaults, owned: {} };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error("Could not save Blockbound progress.", error);
      showToast("Progress could not be saved in this browser.");
    }
  }

  function ownedCount() {
    return Object.values(state.owned).reduce((sum, count) => sum + count, 0);
  }

  function updateHud() {
    $("#gem-balance").textContent = state.gems.toLocaleString();
    const shardCount = $("#shard-balance");
    if (shardCount) shardCount.textContent = state.shards.toLocaleString();
    $(".collection-nav-count").textContent = String(Object.keys(state.owned).length);
    $("#collection-count").textContent = `${String(Object.keys(state.owned).length).padStart(2, "0")} / ${RELIC_COUNT}`;
    $("#owned-summary").textContent = `${ownedCount()} discovered`;
    const progress = Math.min(Object.keys(state.owned).length, RELIC_COUNT);
    const progressBar = $(".progress-track");
    progressBar.setAttribute("aria-valuenow", String(progress));
    $("#collection-progress-fill").style.width = `${(progress / RELIC_COUNT) * 100}%`;
    $("#collection-progress-value").textContent = `${Math.round((progress / RELIC_COUNT) * 100)}%`;
    renderCollection();
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.remove("visible"), 2800);
  }

  function rarityForPull() {
    const roll = Math.random() * 100;
    let cumulative = 0;
    for (const tier of rarities) {
      cumulative += tier.chance;
      if (roll < cumulative) return tier.name;
    }
    return "Common";
  }

  function relicMotif(name, id) {
    const motifs = [
      [/shield/i, "shield"],
      [/totem/i, "totem"],
      [/pick|staff|flute|quill|whistle|wand|brush|kit|castanet/i, "tool"],
      [/cup|teacup|mug|shell|vial|jar|bottle|bowl/i, "vessel"],
      [/crystal|gem|prism|shard|quartz|geode|obsidian|stone/i, "crystal"],
      [/compass|orb|lens|hourglass|clock|dice|marble|portal/i, "orb"],
      [/ring|crown|boots|mask|pendant|pin|necklace|scarf|mittens|sock|hat|brooch|badge|locket|button|ribbon/i, "charm"],
      [/leaf|fern|sapling|acorn|sprout|mushroom|clover|pine|daisy|poppy|berry|root|flower|dandelion|cattail/i, "flora"],
      [/golem|moth|bug|beetle|bee|frog|fox|turtle|bat|spider|slime|worm|sheep|snail|tadpole|dragon|cricket|butterfly/i, "creature"],
      [/map|journal|book|stamp|sketch|parcel|pouch|basket|bookmark/i, "book"],
      [/lantern|torch|candle|firefly|flame|ember|glow|wisp/i, "lantern"]
    ];
    const match = motifs.find(([pattern]) => pattern.test(name));
    if (match) return match[1];
    return ["charm", "crystal", "lantern", "flora", "orb", "tool", "creature", "book"][id % 8];
  }

  function relicArtworkSource(relic) {
    const id = relic.id;
    const accent = relic.color;
    const highlight = ["#ffe29a", "#a9f0d2", "#a9d8ff", "#f7b7dc"][id % 4];
    const motif = relicMotif(relic.name, id);
    const artwork = {
      shield: `
        <path d="M160 28 213 49v44q0 38-53 65-53-27-53-65V49z" fill="${accent}" stroke="#271941" stroke-width="9" stroke-linejoin="round"/>
        <path d="m160 45 34 14v33q0 24-34 45-34-21-34-45V59z" fill="${highlight}" opacity=".72"/>
        <path d="m160 63 8 15 17 2-13 11 4 17-16-9-16 9 4-17-13-11 17-2z" fill="#fff3cd"/>`,
      totem: `
        <path d="M126 43h68v103h-68z" fill="${accent}" stroke="#271941" stroke-width="9"/>
        <path d="M115 42h90v17h-90zM115 126h90v18h-90z" fill="${highlight}" stroke="#271941" stroke-width="7"/>
        <rect x="141" y="77" width="10" height="13" fill="#271941"/><rect x="169" y="77" width="10" height="13" fill="#271941"/>
        <path d="M148 106h24" stroke="#271941" stroke-width="8" stroke-linecap="square"/>`,
      crystal: `
        <path d="M160 30 215 78 185 145h-50l-30-67z" fill="${accent}" stroke="#271941" stroke-width="9" stroke-linejoin="round"/>
        <path d="m160 30 2 115h-27l-30-67z" fill="#fff" opacity=".38"/>
        <path d="m160 30 55 48h-35z" fill="${highlight}" opacity=".9"/>`,
      lantern: `
        <path d="M145 39q0-19 15-19t15 19" fill="none" stroke="#2b1944" stroke-width="8"/>
        <path d="M132 45h56l-8 15h-40z" fill="${highlight}" stroke="#2b1944" stroke-width="7" stroke-linejoin="round"/>
        <path d="M137 60h46v66h-46z" rx="8" fill="${accent}" stroke="#2b1944" stroke-width="8"/>
        <path d="M147 69h26v47h-26z" fill="#fff0b5" opacity=".8"/>
        <path d="M128 132h64v12h-64z" fill="#51366e" stroke="#2b1944" stroke-width="6"/>`,
      vessel: `
        <path d="M122 59h72l-8 73h-56z" fill="${accent}" stroke="#2b1944" stroke-width="9" stroke-linejoin="round"/>
        <path d="M193 75h14q24 0 21 24t-28 20" fill="none" stroke="#2b1944" stroke-width="9"/>
        <path d="M130 68h56v17h-56z" fill="${highlight}" opacity=".92"/>
        <path d="M145 145h34" stroke="#e9ddff" stroke-width="8" stroke-linecap="square"/>`,
      flora: `
        <path d="M160 87v49" stroke="#402451" stroke-width="10" stroke-linecap="square"/>
        <path d="M157 92q-44 3-44-35 33-4 50 25M165 78q4-41 42-46 5 35-33 57M156 116q-38-2-45 26 34 8 49-10M166 107q35-25 55-2-19 29-53 20" fill="${accent}" stroke="#402451" stroke-width="7" stroke-linejoin="round"/>
        <rect x="134" y="133" width="52" height="14" fill="${highlight}" stroke="#402451" stroke-width="7"/>`,
      creature: `
        <path d="M126 71 131 43l25 16q13-5 27 0l25-16 5 28q8 11 8 28 0 43-52 43t-52-43q0-17 9-28z" fill="${accent}" stroke="#2b1944" stroke-width="8" stroke-linejoin="round"/>
        <rect x="145" y="88" width="9" height="12" fill="#271941"/><rect x="168" y="88" width="9" height="12" fill="#271941"/>
        <path d="M151 111h19" stroke="${highlight}" stroke-width="8" stroke-linecap="square"/>
        <path d="M137 129v14m47-14v14" stroke="#2b1944" stroke-width="9" stroke-linecap="square"/>`,
      tool: `
        <path d="m128 133 13 13 56-57-14-14z" fill="#b87953" stroke="#2b1944" stroke-width="8" stroke-linejoin="round"/>
        <path d="m115 76 24-29 31 4 22 22-14 16-21-19-20 23z" fill="${accent}" stroke="#2b1944" stroke-width="8" stroke-linejoin="round"/>
        <path d="m121 73 19-21 17 2-17 20z" fill="${highlight}"/>`,
      book: `
        <path d="M103 54h57q16 0 16 15v76q-7-13-20-13h-53z" fill="${accent}" stroke="#2b1944" stroke-width="8" stroke-linejoin="round"/>
        <path d="M217 54h-57q-16 0-16 15v76q7-13 20-13h53z" fill="#decfff" stroke="#2b1944" stroke-width="8" stroke-linejoin="round"/>
        <path d="M114 72h35m-35 15h27m45-15h25m-25 15h31" stroke="${highlight}" stroke-width="6" stroke-linecap="square"/>`,
      orb: `
        <circle cx="160" cy="88" r="48" fill="${accent}" stroke="#2b1944" stroke-width="9"/>
        <ellipse cx="160" cy="88" rx="71" ry="25" fill="none" stroke="${highlight}" stroke-width="8" transform="rotate(-27 160 88)"/>
        <path d="m160 59 10 20 22 9-22 8-10 22-9-22-22-8 22-9z" fill="#fff4cf" stroke="#493060" stroke-width="4"/>`,
      charm: `
        <path d="M143 43q0-20 17-20t17 20" fill="none" stroke="#2b1944" stroke-width="8"/>
        <path d="M160 45 205 91l-45 52-45-52z" fill="${accent}" stroke="#2b1944" stroke-width="9" stroke-linejoin="round"/>
        <path d="m160 60 27 31h-27z" fill="${highlight}"/>
        <path d="m160 60-27 31h27z" fill="#fff" opacity=".5"/>`
    }[motif];
    const hue = 250 + (id * 17) % 46;
    const starX = 28 + (id * 37) % 264;
    const starY = 22 + (id * 19) % 46;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
      <defs>
        <linearGradient id="bg${id}" x2="1" y2="1"><stop stop-color="hsl(${hue} 48% 24%)"/><stop offset="1" stop-color="#7953aa"/></linearGradient>
        <radialGradient id="halo${id}"><stop stop-color="${accent}" stop-opacity=".65"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
        <pattern id="grid${id}" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0v24" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="1"/></pattern>
      </defs>
      <rect width="320" height="180" fill="url(#bg${id})"/>
      <rect width="320" height="180" fill="url(#grid${id})"/>
      <circle cx="160" cy="82" r="76" fill="url(#halo${id})"/>
      <path d="M0 142 47 126l34 13 46-23 42 21 43-18 40 14 43-21 25 10v58H0z" fill="#241638" opacity=".72"/>
      <path d="M0 160h320v20H0z" fill="#1d1230" opacity=".7"/>
      <path d="m${starX} ${starY} 4 9 9 4-9 4-4 9-4-9-9-4 9-4z" fill="#fff1bd"/>
      <circle cx="${292 - (id * 11) % 60}" cy="${30 + (id * 13) % 34}" r="2" fill="#fff" opacity=".8"/>
      <ellipse cx="160" cy="151" rx="61" ry="9" fill="#140d22" opacity=".35"/>
      <g>${artwork}</g>
      <rect x="1.5" y="1.5" width="317" height="177" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="3"/>
    </svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }

  function renderRelicCard(relic, count = 1, result = false) {
    const card = document.createElement("article");
    card.className = `relic-card${result ? " result-card" : ""}`;
    card.style.setProperty("--relic-color", relic.color);
    const art = document.createElement("img");
    art.className = "relic-card-art";
    art.src = relicArtworkSource(relic);
    art.alt = "";
    art.setAttribute("aria-hidden", "true");
    const name = document.createElement("b");
    name.textContent = relic.name;
    const details = document.createElement("span");
    details.className = "relic-rarity";
    details.textContent = `${relic.rarity}${count > 1 ? ` · ×${count}` : ""}`;
    card.append(art, name, details);
    return card;
  }

  function renderCollection() {
    const grid = $("#collection-grid");
    const empty = $("#empty-collection");
    const filter = $("#rarity-filter").value;
    const search = $("#relic-search").value.trim().toLocaleLowerCase();
    const entries = relics
      .filter(relic => state.owned[relic.id] && (filter === "all" || relic.rarity === filter) && relic.name.toLocaleLowerCase().includes(search))
      .sort((a, b) => rarities.findIndex(tier => tier.name === a.rarity) - rarities.findIndex(tier => tier.name === b.rarity) || a.name.localeCompare(b.name));
    grid.replaceChildren(...entries.map(relic => renderRelicCard(relic, state.owned[relic.id])));
    empty.hidden = entries.length > 0;
    if (search && entries.length === 0) {
      empty.querySelector("b").textContent = "No relics match that search.";
      empty.querySelector("span").textContent = "Try another name or rarity.";
    } else if (Object.keys(state.owned).length > 0 && entries.length === 0) {
      empty.querySelector("b").textContent = "No relics in this rarity yet.";
      empty.querySelector("span").textContent = "Try another rarity filter.";
    } else {
      empty.querySelector("b").textContent = "A few empty slots. For now.";
      empty.querySelector("span").textContent = "Your relics will find a home here.";
    }
  }

  function openResults(found, duplicates) {
    const grid = $("#results-grid");
    grid.replaceChildren(...found.map(({ relic, duplicate }) => renderRelicCard(relic, 1, true)));
    const summary = $("#results-summary");
    const duplicateCount = duplicates;
    summary.textContent = duplicateCount
      ? `${found.length} ${found.length === 1 ? "relic" : "relics"} found · ${duplicateCount} duplicate${duplicateCount === 1 ? "" : "s"} converted to shards`
      : `${found.length} ${found.length === 1 ? "relic" : "relics"} found. Your collection is growing!`;
    if (!resultsDialog.open) resultsDialog.showModal();
  }

  function pullRelics(amount) {
    if (isPulling) return;
    const cost = amount === 10 ? 900 : 100;
    if (state.gems < cost) {
      showToast(`You need ${cost.toLocaleString()} gems for this pull.`);
      return;
    }
    isPulling = true;
    state.gems -= cost;
    const found = [];
    let duplicates = 0;
    for (let index = 0; index < amount; index += 1) {
      const rarity = rarityForPull();
      const pool = relics.filter(relic => relic.rarity === rarity);
      const relic = pool[Math.floor(Math.random() * pool.length)];
      const duplicate = Boolean(state.owned[relic.id]);
      if (duplicate) {
        state.shards += 20;
        duplicates += 1;
      }
      state.owned[relic.id] = (state.owned[relic.id] || 0) + 1;
      found.push({ relic, duplicate });
    }
    saveState();
    updateHud();
    const recent = $("#recent-pull");
    const latest = found[found.length - 1].relic;
    recent.querySelector(".recent-icon").textContent = "✦";
    recent.querySelector("b").textContent = latest.name;
    recent.querySelector("small").textContent = `${latest.rarity} · latest discovery`;
    const button = $("#pull-one");
    button.classList.add("pulling");
    setTimeout(() => {
      button.classList.remove("pulling");
      openResults(found, duplicates);
      isPulling = false;
    }, 350);
  }

  $("#pull-one").addEventListener("click", () => pullRelics(1));
  $("#pull-ten").addEventListener("click", () => pullRelics(10));
  $("#rarity-filter").addEventListener("change", renderCollection);
  $("#relic-search").addEventListener("input", renderCollection);
  $("#close-results").addEventListener("click", () => resultsDialog.close());
  $("#done-results").addEventListener("click", () => resultsDialog.close());
  $("#close-game").addEventListener("click", () => gameDialog.close());

  for (const dialog of [gameDialog, resultsDialog]) {
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
  }
  gameDialog.addEventListener("close", () => {
    gameCleanup();
    gameCleanup = () => {};
  });

  $("#games-track").addEventListener("click", event => {
    const button = event.target.closest("[data-game]");
    if (button) launchGame(button.dataset.game);
  });

  $("#games-prev").addEventListener("click", () => moveCarousel(-1));
  $("#games-next").addEventListener("click", () => moveCarousel(1));
  let carouselIndex = 0;

  function moveCarousel(direction) {
    const track = $("#games-track");
    const cards = $$(".game-card", track);
    const visible = window.matchMedia("(max-width: 560px)").matches ? 1 : window.matchMedia("(max-width: 1100px)").matches ? 2 : 3;
    carouselIndex = Math.max(0, Math.min(cards.length - visible, carouselIndex + direction));
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const cardWidth = cards[0].getBoundingClientRect().width + gap;
    track.style.transform = `translateX(${-carouselIndex * cardWidth}px)`;
    $("#games-count").textContent = `${String(carouselIndex + 1).padStart(2, "0")} / ${String(cards.length).padStart(2, "0")}`;
    $("#games-prev").disabled = carouselIndex === 0;
    $("#games-next").disabled = carouselIndex >= cards.length - visible;
  }

  window.addEventListener("resize", () => {
    carouselIndex = 0;
    moveCarousel(0);
  });

  function gameTemplate(title, content) {
    $("#game-dialog-title").textContent = title;
    const stage = $("#game-stage");
    stage.innerHTML = content;
    gameDialog.showModal();
    return stage;
  }

  function launchGame(game) {
    gameCleanup();
    gameCleanup = () => {};
    if (game === "gem-rush") launchGemRush();
    else if (game === "mob-match") launchMobMatch();
    else if (game === "overworld-quiz") launchQuiz();
    else if (game === "creeper-snake") launchSnake();
  }

  function launchGemRush() {
    const stage = gameTemplate("GEM RUSH", `
      <div class="mini-game gem-rush-game">
        <p>Click the glowing gem as fast as you can. Every click earns 1 gem.</p>
        <div class="mini-game-stats"><span>TIME <b data-time>15</b></span><span>MINED <b data-score>0</b></span></div>
        <button class="mine-button" type="button" aria-label="Mine a gem">💎<small>MINE!</small></button>
        <div class="mini-game-message" aria-live="polite">Ready? Go!</div>
      </div>`);
    let seconds = 15;
    let score = 0;
    const timerLabel = $("[data-time]", stage);
    const scoreLabel = $("[data-score]", stage);
    const mineButton = $(".mine-button", stage);
    const timer = setInterval(() => {
      seconds -= 1;
      timerLabel.textContent = String(seconds);
      if (seconds <= 0) {
        clearInterval(timer);
        mineButton.disabled = true;
        $(".mini-game-message", stage).textContent = `Time! You mined ${score} gems.`;
      }
    }, 1000);
    mineButton.addEventListener("click", () => {
      if (seconds <= 0) return;
      score += 1;
      state.gems += 1;
      scoreLabel.textContent = String(score);
      updateHud();
      saveState();
      mineButton.classList.remove("mine-pop");
      void mineButton.offsetWidth;
      mineButton.classList.add("mine-pop");
    });
    gameCleanup = () => clearInterval(timer);
  }

  function launchMobMatch() {
    const stage = gameTemplate("MOB MATCH", `
      <div class="mini-game">
        <p>Find all six pairs. Each matched pair earns 1 gem.</p>
        <div class="mini-game-stats"><span>PAIRS <b data-pairs>0 / 6</b></span><span>MOVES <b data-moves>0</b></span></div>
        <div class="memory-grid"></div>
        <div class="mini-game-message" aria-live="polite">Flip two cards to find a match.</div>
      </div>`);
    const critters = ["🐸", "🐝", "🦊", "🐢", "🐙", "🦋"];
    const cards = [...critters, ...critters].sort(() => Math.random() - 0.5);
    const grid = $(".memory-grid", stage);
    let open = [];
    let matched = 0;
    let moves = 0;
    let locked = false;
    cards.forEach((critter, index) => {
      const card = document.createElement("button");
      card.className = "memory-card";
      card.type = "button";
      card.textContent = "?";
      card.setAttribute("aria-label", `Hidden critter ${index + 1}`);
      card.dataset.critter = critter;
      card.addEventListener("click", () => {
        if (locked || card.classList.contains("matched") || open.includes(card)) return;
        card.textContent = critter;
        card.classList.add("revealed");
        card.setAttribute("aria-label", critter);
        open.push(card);
        if (open.length !== 2) return;
        moves += 1;
        $("[data-moves]", stage).textContent = String(moves);
        if (open[0].dataset.critter === open[1].dataset.critter) {
          open.forEach(item => item.classList.add("matched"));
          open = [];
          matched += 1;
          state.gems += 1;
          saveState();
          updateHud();
          $("[data-pairs]", stage).textContent = `${matched} / 6`;
          if (matched === 6) $(".mini-game-message", stage).textContent = `All pairs found in ${moves} moves!`;
        } else {
          locked = true;
          const pair = open;
          setTimeout(() => {
            pair.forEach(item => {
              item.textContent = "?";
              item.classList.remove("revealed");
              item.setAttribute("aria-label", "Hidden critter");
            });
            open = [];
            locked = false;
          }, 700);
        }
      });
      grid.append(card);
    });
  }

  const quizQuestions = [
    { question: "Which block gives off light without a torch?", options: ["Glowstone", "Dirt", "Clay"], answer: 0 },
    { question: "What do bees help flowers make?", options: ["Honey", "Snow", "Stone"], answer: 0 },
    { question: "Which creature loves to carry a shell?", options: ["Turtle", "Fox", "Frog"], answer: 0 },
    { question: "What grows from a sapling?", options: ["A tree", "A river", "A minecart"], answer: 0 },
    { question: "Which gem shines a brilliant blue?", options: ["Sapphire", "Ruby", "Amber"], answer: 0 }
  ];

  function launchQuiz() {
    const questions = quizQuestions.sort(() => Math.random() - 0.5).slice(0, 3);
    let current = 0;
    let nextQuestionTimer;
    const stage = gameTemplate("OVERWORLD QUIZ", `
      <div class="mini-game quiz-game">
        <div class="mini-game-stats"><span>QUESTION <b data-question>1 / 3</b></span><span>SCORE <b data-score>0</b></span></div>
        <h3 class="quiz-question"></h3>
        <div class="quiz-options"></div>
        <div class="mini-game-message" aria-live="polite">Choose wisely!</div>
      </div>`);
    let score = 0;
    function renderQuestion() {
      if (current >= questions.length) {
        $(".quiz-question", stage).textContent = `Adventure complete! You earned ${score} gems.`;
        $(".quiz-options", stage).replaceChildren();
        $(".mini-game-message", stage).textContent = "Nice exploring!";
        return;
      }
      const item = questions[current];
      $("[data-question]", stage).textContent = `${current + 1} / 3`;
      $(".quiz-question", stage).textContent = item.question;
      $(".mini-game-message", stage).textContent = "Choose wisely!";
      const options = $(".quiz-options", stage);
      options.replaceChildren();
      item.options
        .map((answer, index) => ({ answer, correct: index === item.answer }))
        .sort(() => Math.random() - 0.5)
        .forEach(option => {
        const button = document.createElement("button");
        button.className = "quiz-option";
        button.type = "button";
        button.textContent = option.answer;
        button.addEventListener("click", () => {
          const reward = option.correct ? 3 : -1;
          state.gems = Math.max(0, state.gems + reward);
          score += reward;
          if (score < 0) score = 0;
          saveState();
          updateHud();
          $("[data-score]", stage).textContent = String(score);
          $(".mini-game-message", stage).textContent = reward > 0 ? "Correct! +3 gems" : "Not quite. 1 gem spent.";
          options.querySelectorAll("button").forEach(option => { option.disabled = true; });
          current += 1;
          clearTimeout(nextQuestionTimer);
          nextQuestionTimer = setTimeout(renderQuestion, 900);
        });
        options.append(button);
        });
    }
    renderQuestion();
    gameCleanup = () => clearTimeout(nextQuestionTimer);
  }

  function launchSnake() {
    const stage = gameTemplate("CREEPER SNAKE", `
      <div class="mini-game snake-game">
        <p>Use arrow keys, WASD, or the buttons to collect fruit. Don't hit yourself.</p>
        <div class="mini-game-stats"><span>SCORE <b data-score>0</b></span><span>BEST <b data-best>0</b></span></div>
        <div class="snake-board" role="img" aria-label="Snake game board"></div>
        <div class="snake-controls"><button type="button" data-dir="up">↑</button><div><button type="button" data-dir="left">←</button><button type="button" data-dir="down">↓</button><button type="button" data-dir="right">→</button></div></div>
        <div class="mini-game-message" aria-live="polite">Collect the glowing fruit!</div>
      </div>`);
    const size = 14;
    const board = $(".snake-board", stage);
    let snake = [{ x: 6, y: 7 }, { x: 5, y: 7 }, { x: 4, y: 7 }];
    let direction = { x: 1, y: 0 };
    let nextDirection = direction;
    let food = randomFood();
    let score = 0;
    let stopped = false;
    const bestKey = "blockbound-snake-best";
    $("[data-best]", stage).textContent = localStorage.getItem(bestKey) || "0";
    function randomFood() {
      let point;
      do {
        point = { x: Math.floor(Math.random() * size), y: Math.floor(Math.random() * size) };
      } while (snake && snake.some(part => part.x === point.x && part.y === point.y));
      return point;
    }
    function draw() {
      board.replaceChildren();
      for (let index = 0; index < size * size; index += 1) {
        const x = index % size;
        const y = Math.floor(index / size);
        const cell = document.createElement("i");
        if (snake.some(part => part.x === x && part.y === y)) cell.className = "snake-cell";
        if (snake[0].x === x && snake[0].y === y) cell.className = "snake-cell snake-head";
        if (food.x === x && food.y === y) cell.className = "snake-fruit";
        board.append(cell);
      }
    }
    function turn(name) {
      const directions = {
        up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
        left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
      };
      const candidate = directions[name];
      if (candidate && candidate.x !== -direction.x && candidate.y !== -direction.y) nextDirection = candidate;
    }
    function onKey(event) {
      const keys = { ArrowUp: "up", w: "up", ArrowDown: "down", s: "down", ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right" };
      const move = keys[event.key] || keys[event.key.toLowerCase()];
      if (move) {
        event.preventDefault();
        turn(move);
      }
    }
    function step() {
      if (stopped) return;
      direction = nextDirection;
      const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
      const eating = head.x === food.x && head.y === food.y;
      const body = eating ? snake : snake.slice(0, -1);
      if (head.x < 0 || head.y < 0 || head.x >= size || head.y >= size || body.some(part => part.x === head.x && part.y === head.y)) {
        stopped = true;
        $(".mini-game-message", stage).textContent = `Game over! You collected ${score} fruit.`;
        return;
      }
      snake.unshift(head);
      if (eating) {
        score += 1;
        state.gems += 1;
        saveState();
        updateHud();
        $("[data-score]", stage).textContent = String(score);
        const best = Math.max(score, Number(localStorage.getItem(bestKey)) || 0);
        localStorage.setItem(bestKey, String(best));
        $("[data-best]", stage).textContent = String(best);
        food = randomFood();
      } else {
        snake.pop();
      }
      draw();
    }
    stage.addEventListener("click", event => {
      const button = event.target.closest("[data-dir]");
      if (button) turn(button.dataset.dir);
    });
    document.addEventListener("keydown", onKey);
    const timer = setInterval(step, 180);
    draw();
    gameCleanup = () => {
      clearInterval(timer);
      document.removeEventListener("keydown", onKey);
    };
  }

  function updatePassiveGems() {
    const interval = 10 * 60 * 1000;
    const now = Date.now();
    const elapsed = Math.max(0, now - state.lastRewardAt);
    const rewards = Math.floor(elapsed / interval);
    if (rewards > 0) {
      state.gems += rewards * 10;
      state.lastRewardAt += rewards * interval;
      saveState();
      updateHud();
    }
    const remaining = Math.max(0, interval - (Date.now() - state.lastRewardAt));
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    $("#gem-countdown").textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  const navLinks = $$(".nav-link");
  const sections = navLinks.map(link => $(link.getAttribute("href"))).filter(Boolean);
  const observer = new IntersectionObserver(entries => {
    const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    navLinks.forEach(link => link.classList.toggle("active", link.hash === `#${visible.target.id}`));
  }, { rootMargin: "-25% 0px -60% 0px" });
  sections.forEach(section => observer.observe(section));
  $$(".brand").forEach(brand => brand.addEventListener("click", event => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }));

  updateHud();
  updatePassiveGems();
  setInterval(updatePassiveGems, 1000);
  moveCarousel(0);
})();