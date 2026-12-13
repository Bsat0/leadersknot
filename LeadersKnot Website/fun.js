/* Fun layer: trail passport (stamps for exploring), card tilt, drifting page-head icons,
   a spin-the-wheel game picker and a quick leader quiz on the home page. */
(function () {
  "use strict";
  const ic = (n) => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ar = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const main = document.getElementById("main") || document.querySelector("main");

  function burst(x, y, colors) {
    if (calm) return;
    const cs = colors || ["#f28c38", "#26a44f", "#7c5cff", "#fef84d", "#da6bff", "#0e9aa7"];
    for (let i = 0; i < 26; i++) {
      const p = document.createElement("i"); p.className = "fun-bit";
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 110;
      p.style.cssText = `left:${x}px;top:${y}px;background:${pick(cs)};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 40}px;--r:${Math.random() * 540}deg`;
      document.body.appendChild(p); setTimeout(() => p.remove(), 900);
    }
  }

  // ---------- trail passport ----------
  const STAMPS = [
    ["guide", "shield", "#e47534", "Guide reader", "Opened a Leader's Guide page"],
    ["age", "users", "#da6bff", "Know your scouts", "Opened an age group"],
    ["book", "book", "#26a44f", "Bookworm", "Opened a programme book"],
    ["tick", "check", "#26a44f", "Sign-off", "Ticked a requirement"],
    ["game", "dice", "#7c5cff", "Game master", "Opened a game"],
    ["timer", "clock", "#3b4a8f", "On the whistle", "Started a game timer"],
    ["song", "music", "#0e9aa7", "Song leader", "Opened a song"],
    ["res", "scroll", "#0e9aa7", "Librarian", "Browsed the portal resources"],
    ["lab", "spark", "#f28c38", "Idea maker", "Generated an Idea Lab plan"],
    ["wheel", "target", "#e5484d", "Lucky spin", "Spun the game wheel"],
    ["quiz", "brain", "#c28a00", "Quiz champ", "Answered a quiz question right"],
    ["save", "bookmark", "#14342a", "Collector", "Saved something to My kit"],
  ];
  const RANKS = [[0, "Tenderfoot"], [3, "Trail finder"], [6, "Pathmaker"], [9, "Campfire keeper"], [12, "Eagle leader"]];
  const KEY = "lg-stamps-v1";
  let got = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } })();
  const rank = (n) => RANKS.filter((r) => n >= r[0]).pop()[1];
  const pill = document.createElement("button");
  pill.className = "trail-pill"; pill.type = "button"; pill.setAttribute("aria-label", "Open your trail passport");
  document.body.appendChild(pill);
  function drawPill(pop) {
    pill.innerHTML = `${ic("compass")}<span><b>${got.length}/${STAMPS.length}</b><small>${rank(got.length)}</small></span>`;
    if (pop) { pill.classList.remove("pop"); void pill.offsetWidth; pill.classList.add("pop"); }
  }
  drawPill();
  function stamp(id) {
    if (got.includes(id)) return;
    const s = STAMPS.find((x) => x[0] === id); if (!s) return;
    const before = rank(got.length);
    got.push(id); try { localStorage.setItem(KEY, JSON.stringify(got)); } catch (e) {}
    drawPill(true);
    const r = pill.getBoundingClientRect(); burst(r.left + r.width / 2, r.top, [s[2], "#fef84d", "#fff"]);
    const t = document.createElement("div"); t.className = "stamp-toast"; t.style.setProperty("--k", s[2]);
    const up = rank(got.length) !== before;
    t.innerHTML = `<span class="stamp-seal">${ic(s[1])}</span><div><small>${up ? "New rank: " + rank(got.length) + "!" : "Stamp earned"}</small><b>${s[3]}</b></div>`;
    document.body.appendChild(t); setTimeout(() => t.classList.add("out"), 2600); setTimeout(() => t.remove(), 3100);
  }
  const modal = document.createElement("div");
  modal.className = "passport"; modal.hidden = true; modal.setAttribute("role", "dialog"); modal.setAttribute("aria-label", "Trail passport");
  document.body.appendChild(modal);
  function openPassport() {
    const n = got.length, next = RANKS.find((r) => r[0] > n);
    modal.innerHTML = `<div class="passport-card"><button class="passport-x" type="button" aria-label="Close">${ic("x")}</button>
      <span class="eyebrow">${ic("compass")}Trail passport</span><h2>${rank(n)}</h2>
      <p class="muted">${next ? `${next[0] - n} more stamp${next[0] - n > 1 ? "s" : ""} to become <b>${next[1]}</b>.` : "Every stamp collected. Well done, leader!"}</p>
      <div class="passport-bar"><i style="width:${n / STAMPS.length * 100}%"></i></div>
      <div class="stamps">${STAMPS.map(([id, i, c, t, d]) => `<div class="stamp ${got.includes(id) ? "on" : ""}" style="--k:${c}"><span class="stamp-seal">${ic(i)}</span><b>${t}</b><small>${d}</small></div>`).join("")}</div>
      <p class="muted" style="font-size:.8rem;margin-top:1rem">Stamps are saved on this device only.</p></div>`;
    modal.hidden = false; modal.querySelector(".passport-x").focus({ preventScroll: true }); modal.querySelector(".passport-card").scrollTop = 0;
  }
  pill.addEventListener("click", openPassport);
  modal.addEventListener("click", (e) => { if (e.target === modal || e.target.closest(".passport-x")) modal.hidden = true; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") modal.hidden = true; });

  // stamps from where the leader goes
  function onRoute() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (/^guide\/./.test(h)) stamp("guide");
    if (/^age\//.test(h)) stamp("age");
    if (/^(greenbook|redbook|yellowbook|beaverbook|badgebook|session\/)/.test(h)) stamp("book");
    if (/^game\//.test(h)) stamp("game");
    if (/^song\//.test(h)) stamp("song");
    if (/^resource/.test(h)) stamp("res");
    setTimeout(enhance, 60);
  }
  window.addEventListener("hashchange", onRoute);
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.id === "t-go") stamp("timer");
    if (t.hasAttribute("data-gen") || t.id === "home-spark") stamp("lab");
    if (t.dataset.save || t.hasAttribute("data-save-idea")) setTimeout(() => stamp("save"), 50);
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.type === "checkbox" && t.checked && (t.dataset.yb || t.dataset.bb || t.dataset.rb || t.dataset.check || t.dataset.bdg)) stamp("tick");
  });

  // ---------- card tilt (mouse only) ----------
  if (!calm && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.addEventListener("pointermove", (e) => {
      const c = e.target.closest && e.target.closest(".card, .tile, .book, .yb-badge, .bdg");
      document.querySelectorAll(".tilting").forEach((x) => { if (x !== c) { x.classList.remove("tilting"); x.style.removeProperty("--rx"); x.style.removeProperty("--ry"); } });
      if (!c) return;
      const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      c.classList.add("tilting");
      c.style.setProperty("--rx", ((0.5 - py) * 7).toFixed(2) + "deg");
      c.style.setProperty("--ry", ((px - 0.5) * 9).toFixed(2) + "deg");
      c.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
      c.style.setProperty("--my", (py * 100).toFixed(1) + "%");
    });
  }

  // ---------- drifting icons in page heads ----------
  const DRIFT = ["star", "tent", "compass", "flame", "tree", "knot", "map", "sun", "flag", "paw"];
  function drift(head) {
    if (calm || head.querySelector(".drift")) return;
    const box = document.createElement("div"); box.className = "drift"; box.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 7; i++) {
      const s = document.createElement("span");
      s.style.cssText = `left:${8 + i * 13 + Math.random() * 6}%;animation-delay:${-Math.random() * 14}s;animation-duration:${12 + Math.random() * 8}s;--sz:${16 + Math.random() * 18}px`;
      s.innerHTML = ic(DRIFT[(i * 3 + head.textContent.length) % DRIFT.length]); box.appendChild(s);
    }
    head.prepend(box);
  }

  // ---------- home: game wheel + quiz ----------
  const CAT_AR = { "Icebreaker": ["كسر الجليد", "#f28c38"], "Active": ["حركية", "#e5484d"], "Team challenge": ["تحديات", "#7c5cff"], "Wide game": ["كبرى", "#26a44f"], "Night game": ["ليلية", "#3b4a8f"], "Skills": ["مهارات", "#c28a00"], "Quiet": ["هادئة", "#0e9aa7"] };
  function wheelHTML() {
    const cats = Object.keys(CAT_AR), n = cats.length, seg = 360 / n;
    const grad = cats.map((c, i) => `${CAT_AR[c][1]} ${i * seg}deg ${(i + 1) * seg}deg`).join(",");
    return `<div class="fun-row rv">
      <div class="wheel-box"><div class="wheel-pin"></div><div class="wheel" id="wheel" style="background:conic-gradient(${grad})">
        ${cats.map((c, i) => `<span style="--a:${i * seg + seg / 2}deg" lang="ar">${CAT_AR[c][0]}</span>`).join("")}<b class="wheel-hub">${ic("dice")}</b></div></div>
      <div class="wheel-side"><span class="eyebrow">${ic("target")}Game wheel</span><h2>Spin for tonight's game</h2><p>Let the wheel choose a category, then we pick a game from it for you.</p>
        <button class="btn" id="wheel-go">${ic("dice")}Spin the wheel</button><div id="wheel-out" aria-live="polite"></div></div></div>`;
  }
  let wheelTurn = 0;
  function spin(btn) {
    const w = document.getElementById("wheel"), out = document.getElementById("wheel-out"); if (!w) return;
    const cats = Object.keys(CAT_AR), n = cats.length, seg = 360 / n, k = Math.floor(Math.random() * n);
    wheelTurn += 360 * (calm ? 1 : 5) + (360 - (wheelTurn % 360)) + (360 - (k * seg + seg / 2));
    w.style.transform = `rotate(${wheelTurn}deg)`; btn.disabled = true; out.innerHTML = "";
    setTimeout(() => {
      btn.disabled = false;
      const list = (window.GAMES || []).filter((g) => g.type === cats[k]); const g = pick(list); if (!g) return;
      out.innerHTML = `<a class="wheel-result" href="#game/${g.id}" dir="rtl" lang="ar" style="--k:${CAT_AR[cats[k]][1]}"><small>${CAT_AR[cats[k]][0]}</small><b>${esc(g.title)}</b><span>${esc(g.how[0])}</span></a>`;
      const r = w.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, [CAT_AR[cats[k]][1], "#fff", "#fef84d"]);
      stamp("wheel");
    }, calm ? 300 : 3200);
  }

  function quizQ() {
    const ages = (window.AGES || []).filter((a) => a.id !== "leaders");
    const known = ages.filter((a) => ["beavers", "cubs", "scouts"].includes(a.id));
    const games = window.GAMES || [];
    const kinds = [
      () => { const a = pick(known); return { q: `أيّ فرع شعاره «${a.motto}»؟`, ok: a.name, opts: shuffle(ages.map((x) => x.name)).filter((x, i, s) => s.indexOf(x) === i) }; },
      () => { const a = pick(ages); return { q: `ما عمر أفراد فرع ${a.name} في صيدا ١؟`, ok: a.range, opts: [...new Set(ages.map((x) => x.range))] }; },
      () => { const g = pick(games); const c = CAT_AR[g.type]; return { q: `لعبة «${g.title}» من أي فئة؟`, ok: c[0], opts: Object.values(CAT_AR).map((x) => x[0]) }; },
    ];
    const Q = pick(kinds)();
    let opts = shuffle(Q.opts.filter((o) => o !== Q.ok)).slice(0, 3); opts = shuffle([Q.ok, ...opts]);
    return { q: Q.q, ok: Q.ok, opts };
  }
  let quizScore = 0, quizN = 0;
  function drawQuiz() {
    const box = document.getElementById("quiz"); if (!box) return;
    const Q = quizQ(); box.dataset.ok = Q.ok;
    box.innerHTML = `<div class="quiz-top"><span class="eyebrow">${ic("brain")}Leader quiz</span><span class="quiz-score">${quizN ? `${quizScore} / ${quizN}` : "Test yourself"}</span></div>
      <h3 dir="rtl" lang="ar">${esc(Q.q)}</h3><div class="quiz-opts" dir="rtl" lang="ar">${Q.opts.map((o) => `<button type="button" data-quiz="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
  }
  document.addEventListener("click", (e) => {
    const w = e.target.closest("#wheel-go"); if (w) return spin(w);
    const b = e.target.closest("[data-quiz]"); if (!b) return;
    const box = document.getElementById("quiz"), ok = b.dataset.quiz === box.dataset.ok;
    if (box.classList.contains("answered")) return;
    box.classList.add("answered"); quizN++;
    box.querySelectorAll("[data-quiz]").forEach((x) => { if (x.dataset.quiz === box.dataset.ok) x.classList.add("right"); });
    if (ok) { quizScore++; const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top, ["#26a44f", "#fef84d", "#fff"]); stamp("quiz"); } else b.classList.add("wrong");
    setTimeout(() => { box.classList.remove("answered"); drawQuiz(); }, ok ? 1300 : 2200);
  });

  // ---------- enhance the page after each render ----------
  function enhance() {
    document.querySelectorAll(".page-head").forEach(drift);
    const h = location.hash.slice(1) || "home";
    if (/^home/.test(h) && !document.getElementById("wheel")) {
      const tiles = document.querySelector(".tiles"); if (!tiles) return;
      const sec = document.createElement("section"); sec.className = "section tight";
      sec.innerHTML = `<div class="wrap fun-grid">${wheelHTML()}<div class="quiz rv" id="quiz"></div></div>`;
      tiles.closest(".wrap").after(sec); drawQuiz();
      sec.querySelectorAll(".rv").forEach((x) => x.classList.add("in"));
    }
  }
  onRoute();
  window.lgStamp = stamp;
})();
