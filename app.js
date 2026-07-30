(function () {
  "use strict";

  const DATA = window.QUOTE_DATA || { meta: {}, users: {}, quotes: [] };
  const USERS = DATA.users || {};
  const QUOTES = (DATA.quotes || []).slice();

  // Chronological index — each quote is the Nth morning of the thread (#001..#577).
  const INDEX = {};
  QUOTES.slice().sort((a, b) => a.ts - b.ts).forEach((q, i) => { INDEX[q.id] = i + 1; });
  const PAD = String(QUOTES.length).length;
  const dayNo = (q) => "#" + String(INDEX[q.id] || 0).padStart(PAD, "0");

  // ---- Slack reaction name -> emoji. Unknown names fall back to :name:. ----
  const EMOJI = {
    heart: "❤️", heart_eyes: "😍", hearts: "💕", yellow_heart: "💛", blue_heart: "💙",
    green_heart: "💚", purple_heart: "💜", orange_heart: "🧡", black_heart: "🖤", sparkling_heart: "💖",
    broken_heart: "💔", brown_heart: "🤎", white_heart: "🤍", mending_heart: "❤️‍🩹", heart_on_fire: "❤️‍🔥",
    heartbeat: "💓", heartpulse: "💗", revolving_hearts: "💞", cupid: "💘", love_letter: "💌",
    fire: "🔥", "100": "💯", clap: "👏", raised_hands: "🙌", pray: "🙏", muscle: "💪",
    "+1": "👍", thumbsup: "👍", "-1": "👎", thumbsdown: "👎", ok_hand: "👌", wave: "👋",
    tada: "🎉", confetti_ball: "🎊", sparkles: "✨", star: "⭐", star2: "🌟", dizzy: "💫",
    joy: "😂", rofl: "🤣", laughing: "😆", smile: "😄", smiley: "😃", grin: "😁", sweat_smile: "😅",
    slightly_smiling_face: "🙂", blush: "😊", wink: "😉", relaxed: "☺️", innocent: "😇",
    thinking_face: "🤔", face_with_raised_eyebrow: "🤨", neutral_face: "😐", expressionless: "😑",
    smirk: "😏", sunglasses: "😎", nerd_face: "🤓", star_struck: "🤩", partying_face: "🥳",
    cry: "😢", sob: "😭", disappointed: "😞", pensive: "😔", weary: "😩", tired_face: "😫",
    scream: "😱", flushed: "😳", exploding_head: "🤯", hushed: "😯", open_mouth: "😮",
    heavy_check_mark: "✔️", white_check_mark: "✅", ballot_box_with_check: "☑️", x: "❌",
    eyes: "👀", rocket: "🚀", boom: "💥", zap: "⚡", coffee: "☕", tea: "🍵", beer: "🍺",
    beers: "🍻", clinking_glasses: "🥂", champagne: "🍾", cake: "🍰", birthday: "🎂",
    trophy: "🏆", medal: "🏅", first_place_medal: "🥇", crown: "👑", gem: "💎", moneybag: "💰",
    bulb: "💡", books: "📚", book: "📖", pencil: "✏️", memo: "📝", dart: "🎯", chart_with_upwards_trend: "📈",
    sun_with_face: "🌞", sunny: "☀️", rainbow: "🌈", seedling: "🌱", herb: "🌿", four_leaf_clover: "🍀",
    rose: "🌹", sunflower: "🌻", bouquet: "💐", cherry_blossom: "🌸", tulip: "🌷",
    v: "✌️", crossed_fingers: "🤞", handshake: "🤝", point_up: "☝️", point_right: "👉",
    heavy_heart_exclamation: "❣️", cupid: "💘", gift_heart: "💝", two_hearts: "💕",
    salute: "🫡", saluting_face: "🫡", face_holding_back_tears: "🥹", melting_face: "🫠",
    grimacing: "😬", upside_down_face: "🙃", relieved: "😌", smiling_face_with_tear: "🥲",
    raised_hand: "✋", ok: "🆗", new: "🆕", cool: "🆒", up: "🆙",
    grinning: "😀", hugging_face: "🤗", kissing_heart: "😘", heart_hands: "🫶",
    facepunch: "👊", fist: "✊", ok_woman: "🙆", raising_hand: "🙋", bow: "🙇",
    checkered_flag: "🏁", flag: "🚩", bell: "🔔", loudspeaker: "📢",
    mega: "📣", speech_balloon: "💬", thought_balloon: "💭", zzz: "💤",
    ocean: "🌊", jack_o_lantern: "🎃", dog: "🐶", dog2: "🐕", cat: "🐱",
    mountain: "⛰️", mountain_snow: "🏔️", earth_americas: "🌎", palm_tree: "🌴",
  };

  // Generated map (data/emoji-map.js) covers every reaction in the thread;
  // fall back to the built-in EMOJI list if it isn't loaded.
  const EMOJI_MAP = window.EMOJI_MAP || {};

  function emojiFor(name) {
    if (!name) return "";
    // strip skin-tone modifiers like :thumbsup::skin-tone-3:
    const base = name.split("::")[0];
    return EMOJI_MAP[base] || EMOJI[base] || null;
  }

  const $ = (sel) => document.querySelector(sel);
  const listEl = $("#list");
  const searchEl = $("#search");
  const userEl = $("#user-filter");
  const yearEl = $("#year-filter");
  const sortEl = $("#sort");
  const countEl = $("#result-count");

  function userName(id) {
    const u = USERS[id];
    return (u && u.name) || id || "Unknown";
  }
  function fullName(id) {
    const u = USERS[id];
    return (u && (u.real_name || u.name)) || id || "Unknown";
  }
  // Resolve a reactor entry (a display name, a user key, or a Slack ID) to a name.
  const NAMES = (window.QUOTE_DATA && window.QUOTE_DATA.names) || {};
  function resolveName(x) {
    if (!x) return "";
    if (USERS[x]) return USERS[x].name;   // slug/key
    if (NAMES[x]) return NAMES[x];         // Slack id -> name lookup
    return x;                              // already a display name
  }
  function initials(id) {
    const n = userName(id).replace(/[^A-Za-z0-9 ]/g, "").trim();
    if (!n) return "?";
    const parts = n.split(/\s+/);
    return (parts[0][0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }
  function reactionTotal(q) {
    return (q.reactions || []).reduce((a, r) => a + (r.count || 0), 0);
  }
  function fmtDate(iso) {
    const d = new Date(iso + "T12:00:00");
    if (isNaN(d)) return iso;
    return d.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  }
  function yearOf(iso) { return (iso || "").slice(0, 4); }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  function highlight(text, term) {
    const safe = escapeHtml(text);
    if (!term) return safe;
    const re = new RegExp("(" + term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
    return safe.replace(re, "<mark>$1</mark>");
  }

  // ---------- Meta line — a warm one-line summary of the ritual ----------
  function monthYear(iso) {
    const d = new Date(iso + "T12:00:00");
    if (isNaN(d)) return iso;
    return d.toLocaleDateString(undefined, { month: "short", year: "numeric" });
  }
  function renderMeta() {
    const total = QUOTES.length;
    const crew = Object.keys(USERS).length; // the whole team (12, incl. Andres)
    const dates = QUOTES.map((q) => q.date).filter(Boolean).sort();
    const first = dates[0], last = dates[dates.length - 1];
    const sep = `<span class="sep">·</span>`;
    $("#meta-line").innerHTML =
      `<b>${total.toLocaleString()}</b> mornings ${sep} ` +
      `<b>${crew}</b> of us ${sep} ` +
      `<b>${monthYear(first)}</b> – <b>${monthYear(last)}</b>`;
  }

  // ---------- Crew: the faces, in the order they first showed up ----------
  function renderCrew() {
    const facesEl = $("#faces");
    if (!facesEl) return;
    const firstTs = {};
    QUOTES.forEach((q) => {
      if (firstTs[q.user] === undefined || q.ts < firstTs[q.user]) firstTs[q.user] = q.ts;
    });
    // the whole crew (posters + teammates who never posted, e.g. Andres),
    // ordered alphabetically by name.
    const ids = Object.keys(USERS).sort((a, b) => userName(a).localeCompare(userName(b)));
    facesEl.innerHTML = ids
      .map((id) => {
        const u = USERS[id] || {};
        const inner = u.avatar
          ? `<img src="${escapeHtml(u.avatar)}" alt="${escapeHtml(userName(id))}" loading="lazy" />`
          : `<span class="fi">${escapeHtml(initials(id))}</span>`;
        return `<span class="face">${inner}<span class="tip">${escapeHtml(fullName(id))}</span></span>`;
      })
      .join("");
  }

  // ---------- Filters ----------
  function populateFilters() {
    const names = [...new Set(QUOTES.map((q) => q.user))]
      .map((id) => ({ id, name: userName(id) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    userEl.innerHTML =
      `<option value="">Everyone</option>` +
      names.map((u) => `<option value="${escapeHtml(u.id)}">${escapeHtml(u.name)}</option>`).join("");

    const years = [...new Set(QUOTES.map((q) => yearOf(q.date)).filter(Boolean))].sort();
    yearEl.innerHTML =
      `<option value="">All years</option>` +
      years.map((y) => `<option value="${y}">${y}</option>`).join("");
  }

  function currentFilters() {
    return {
      term: searchEl.value.trim().toLowerCase(),
      user: userEl.value,
      year: yearEl.value,
      sort: sortEl.value,
    };
  }

  function apply() {
    const f = currentFilters();
    let rows = QUOTES.filter((q) => {
      if (f.user && q.user !== f.user) return false;
      if (f.year && yearOf(q.date) !== f.year) return false;
      if (f.term) {
        const hay = (q.text + " " + (q.author || "") + " " + userName(q.user)).toLowerCase();
        if (!hay.includes(f.term)) return false;
      }
      return true;
    });

    rows.sort((a, b) => {
      if (f.sort === "reactions") return reactionTotal(b) - reactionTotal(a) || b.ts - a.ts;
      if (f.sort === "oldest") return a.ts - b.ts;
      return b.ts - a.ts; // newest
    });

    render(rows, f.term);
    countEl.textContent =
      rows.length === QUOTES.length
        ? `${rows.length.toLocaleString()} entries`
        : `${rows.length.toLocaleString()} / ${QUOTES.length.toLocaleString()} entries`;
  }

  function render(rows, term) {
    if (!rows.length) {
      listEl.innerHTML = `<p class="empty">No quotes match — try clearing a filter.</p>`;
      return;
    }
    const html = rows.map((q) => {
      const u = USERS[q.user] || {};
      const node = u.avatar
        ? `<img src="${escapeHtml(u.avatar)}" alt="" loading="lazy" />`
        : `<span class="initials">${escapeHtml(initials(q.user))}</span>`;
      const reactions = (q.reactions || [])
        .slice()
        .sort((a, b) => b.count - a.count)
        .map((r) => {
          const e = emojiFor(r.name);
          const glyph = e ? `<span class="emoji">${e}</span>` : `<span class="emoji">:${escapeHtml(r.name)}:</span>`;
          // names of who reacted, if the data has them; else fall back to the emoji name
          const who = (r.users || []).map(resolveName).filter(Boolean);
          const tip = who.length ? who.join(", ") : `:${r.name}:`;
          const tipHtml = `<span class="tip">${escapeHtml(tip)}</span>`;
          return `<span class="reaction">${glyph}<span class="count">${r.count}</span>${tipHtml}</span>`;
        })
        .join("");
      return `
        <article class="entry">
          <div class="node">${node}<span class="tip">${escapeHtml(fullName(q.user))}</span></div>
          <div class="entry-body">
            <div class="entry-meta">
              <span class="idx">${dayNo(q)}</span>
              <span class="date">${escapeHtml(q.date)}</span>
              <span class="poster">${escapeHtml(userName(q.user))}</span>
            </div>
            <blockquote class="quote">${"“"}${highlight(q.text, term)}${"”"}</blockquote>
            ${q.author ? `<cite class="attr">${highlight(q.author, term)}</cite>` : ""}
            ${reactions ? `<div class="reactions">${reactions}</div>` : ""}
          </div>
        </article>`;
    }).join("");
    listEl.innerHTML = html;
    revealOnScroll();
  }

  // gentle scroll-reveal for entries (respects reduced-motion via CSS)
  let io;
  function revealOnScroll() {
    if (!("IntersectionObserver" in window)) {
      listEl.querySelectorAll(".entry").forEach((el) => el.classList.add("in"));
      return;
    }
    if (io) io.disconnect();
    io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    listEl.querySelectorAll(".entry").forEach((el) => io.observe(el));
  }

  // debounce search
  let t;
  function debounced() { clearTimeout(t); t = setTimeout(apply, 120); }

  searchEl.addEventListener("input", debounced);
  userEl.addEventListener("change", apply);
  yearEl.addEventListener("change", apply);
  sortEl.addEventListener("change", apply);

  renderMeta();
  renderCrew();
  populateFilters();
  apply();
})();
