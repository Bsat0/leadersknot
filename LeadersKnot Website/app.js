(() => {
  "use strict";
  const AGES = window.AGES || [], GAMES = window.GAMES || [];
  // Songs come only from كتاب الصرخات (the English songs were removed at the user's request, 2026-12-13).
  const YELL_BOOK = window.YELLS || { items: [] };
  const SONGS = [...YELL_BOOK.items.map((y) => ({ id: "y" + y.num, num: y.num, book: true, title: y.title, type: "صرخة", ages: ["beavers", "cubs", "scouts", "pioneers", "rovers", "leaders"], origin: "كتاب الصرخات", lyrics: y.lines.join("\n"), note: y.note || "" }))];
  const TOOLS = window.TOOLKIT || [], IDEAS = window.IDEAS || {}, LEVELS = window.GB_LEVELS || [];
  const RB = window.REDBOOK || null;
  const keyNum = (s) => (String(s.num)[0] === "L" ? 100 + +String(s.num).slice(1) : +s.num);
  const SESSIONS = (window.GREENBOOK || []).slice().sort((a, b) => keyNum(a) - keyNum(b));
  const main = document.getElementById("main");
  const AGE = Object.fromEntries(AGES.map((a) => [a.id, a]));
  // Pioneers and Rovers are one red unit (like Guides & Scouts in green). "rovers" stays as an alias for old links and data.
  if (AGE.pioneers) AGE.rovers = AGE.pioneers;
  const oneRed = (ids) => [...new Set((ids || []).map((x) => (x === "rovers" ? "pioneers" : x)))];
  GAMES.forEach((g) => { g.ages = oneRed(g.ages); }); SONGS.forEach((x) => { x.ages = oneRed(x.ages); });

  // ---------- game categories ----------
  const CATS = [
    { id: "Icebreaker", name: "كسر الجليد", icon: "hand", c: "#f28c38", text: "تعارف على الأسماء، تحمية لمجموعة جديدة، وضحك للجميع في الدقائق العشر الأولى." },
    { id: "Active", name: "ألعاب حركية", icon: "zap", c: "#e5484d", text: "ركض ومطاردة وطاقة عالية. مثالية بعد المدرسة أو قبل فقرة المهارة." },
    { id: "Team challenge", name: "تحديات الفريق", icon: "puzzle", c: "#7c5cff", text: "مسائل لا تحلّها الطليعة إلا معاً: تخطيط وثقة وتواصل." },
    { id: "Wide game", name: "ألعاب كبرى", icon: "map", c: "#26a44f", text: "ألعاب واسعة على مساحة كبيرة، فيها أدوار وخطة وقصة." },
    { id: "Night game", name: "ألعاب ليلية", icon: "moon", c: "#3b4a8f", text: "للمخيم بعد حلول الظلام: تسلّل وصبر وقليل من التشويق." },
    { id: "Skills", name: "ألعاب المهارات", icon: "knot", c: "#c28a00", text: "العقد والبوصلة والإسعاف وتتبّع الأثر، نتعلّمها باللعب." },
    { id: "Quiet", name: "ألعاب هادئة", icon: "chat", c: "#0e9aa7", text: "ألعاب هادئة لتهدئة المجموعة أو ختام الاجتماع أو لسهرة ماطرة." }
  ];
  const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));

  // ---------- helpers ----------
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ic = (name, cls) => `<svg${cls ? ` class="${cls}"` : ""} aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => arr.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const arNum = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  const fmtDur = (m) => !m ? "" : m >= 1440 ? `${Math.round(m / 1440 * 10) / 10} days` : m >= 180 ? `${Math.round(m / 60 * 10) / 10} hours` : `${m} min`;
  const fmtDurAr = (m) => !m ? "" : m >= 1440 ? `${arNum(Math.round(m / 60))} ساعة` : m >= 180 ? `${arNum(Math.round(m / 60 * 10) / 10)} ساعات` : `${arNum(m)} دقيقة`;
  const unitStyle = (a) => `--c:${a.color};--ink-on:${a.ink || "#fff"}`;
  const ageDots = (ids) => (ids || []).map((id) => AGE[id] ? `<span class="dot" title="${esc(AGE[id].name)}" style="background:${AGE[id].color};box-shadow:0 0 0 1px rgba(0,0,0,.12)"></span>` : "").join("");
  const toast = (msg, icon) => { const t = document.getElementById("toast"); t.innerHTML = ic(icon || "check") + esc(msg); t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200); };
  const gamesFor = (age, f) => GAMES.filter((g) => (!age || g.ages.includes(age)) && (!f || f(g)));
  const songsFor = (age, f) => SONGS.filter((s) => (!age || s.ages.includes(age)) && (!f || f(s)));
  const LV = (id) => LEVELS.find((l) => l.id === id);
  const lvName = (id) => (LV(id) && LV(id).ar) || id;

  // ---------- saved kit ----------
  const STORE = "lg-saved-v1";
  let saved = (() => { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { return []; } })();
  const isSaved = (k) => saved.some((s) => s.k === k);
  function persist() { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch (e) {} updateCount(true); }
  function toggleSave(item) {
    if (isSaved(item.k)) { saved = saved.filter((s) => s.k !== item.k); toast("Removed from My kit", "bookmark"); }
    else { saved.unshift(Object.assign({ at: Date.now() }, item)); toast("Saved to My kit", "bookmark"); }
    persist();
  }
  function updateCount(bump) { const c = document.getElementById("saved-count"); c.textContent = saved.length; c.hidden = !saved.length; if (bump) { c.classList.remove("bump"); void c.offsetWidth; c.classList.add("bump"); } }
  const saveBtn = (k, title, href, label) => `<button class="btn ghost sm" data-save="${esc(k)}" data-title="${esc(title)}" data-href="${esc(href)}" aria-pressed="${isSaved(k)}">${ic("bookmark")}<span>${isSaved(k) ? (label ? label[1] : "Saved") : (label ? label[0] : "Save")}</span></button>`;
  const printBtn = (label) => `<button class="btn ghost sm" data-print>${ic("print")}${label || "Print"}</button>`;
  const store = { get: (k) => localStorage.getItem(k), set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };

  // ---------- cards ----------
  const gameCard = (g) => { const c = CAT[g.type] || CATS[0]; return `<a class="card" style="--c:${c.c}" href="#game/${g.id}" dir="rtl" lang="ar">${ic("arrow", "go")}
    <div class="card-top"><span class="ico-badge">${ic(c.icon)}</span><div><span class="tag gray">${esc(c.name)}</span></div></div>
    <h3>${esc(g.title)}</h3><p>${esc(g.how[0])}</p>
    <div class="meta"><span class="tag gray">${ic("clock")}${esc(g.timeAr || arNum(g.time) + " د")}</span><span class="tag gray">${ic(g.space === "outdoor" ? "tent" : g.space === "indoor" ? "home" : "compass")}${esc(g.spaceAr || "")}</span><span style="display:inline-flex;gap:3px;align-items:center;margin-inline-start:auto">${ageDots(g.ages)}</span></div></a>`; };
  const songCard = (s) => s.book ? `<a class="card yell-card" style="--c:${FUN[s.num % FUN.length]}" href="#song/${s.id}" dir="rtl" lang="ar">${ic("arrow", "go")}
    <div class="card-top"><span class="yell-num">${arNum(s.num)}</span><span class="tag gray">${ic("mic")}صرخة</span></div>
    <h3>${esc(s.title)}</h3><p>${esc(s.lyrics.split("\n").find((l) => l.trim()) || "")}…</p></a>` : `<a class="card" style="--c:#0e9aa7" href="#song/${s.id}">${ic("arrow", "go")}
    <div class="card-top"><span class="ico-badge">${ic(s.type === "Yell" ? "mic" : s.type === "Campfire" ? "flame" : "music")}</span><span class="tag gray">${esc(s.type)}</span></div>
    <h3>${esc(s.title)}</h3><p>${esc(s.lyrics.split("\n")[0])}…</p>
    <div class="meta"><span class="tag ${s.origin === "Original" ? "ember" : ""}">${esc(s.origin)}</span><span style="display:inline-flex;gap:3px;align-items:center;margin-left:auto">${ageDots(s.ages)}</span></div></a>`;
  const sessionCard = (s) => `<a class="card" style="--c:#26a44f" href="#session/${s.id}" dir="rtl" lang="ar">
    <span class="num">الجلسة ${arNum(s.num)}</span>
    <h3>${esc(s.title)}</h3><p>${esc(s.goal).slice(0, 150)}${(s.goal || "").length > 150 ? "…" : ""}</p>
    <div class="meta"><span class="tag">${esc(lvName(s.level))}</span>${s.group ? `<span class="tag gray">${esc(s.group)}</span>` : ""}${s.time || s.duration ? `<span class="tag gray">${ic("clock")}${esc(s.time || fmtDurAr(s.duration))}</span>` : ""}</div></a>`;
  const toolCard = (t) => `<a class="card" style="--c:#f28c38" href="#tool/${t.id}" dir="rtl" lang="ar">${ic("arrow", "go")}<div class="card-top"><span class="ico-badge" style="font-size:1.3rem">${t.icon}</span><span class="tag gray">${esc(t.tag)}</span></div><h3>${esc(t.title)}</h3><p>${esc(t.intro)}</p></a>`;
  const ageCard = (a) => `<a class="card unit-card" style="${unitStyle(a)}" href="#age/${a.id}" dir="rtl" lang="ar">
    <div class="swatch">${ic(a.icon, "bg")}<div class="range"><small>العمر</small>${esc(a.range)}</div>${ic("arrow")}</div>
    <div class="body"><h3>${esc(a.name)}</h3><p>${esc(a.profile)}</p></div></a>`;
  const pageHead = (o) => `<section class="page-head ${o.unit ? "unit" : ""}" style="${o.unit ? unitStyle(o.unit) + ";--accent:" + o.unit.color : o.accent ? "--accent:" + o.accent : ""}" ${o.rtl ? 'dir="rtl" lang="ar"' : ""}>
    ${o.icon ? ic(o.icon, "big-ico") : ""}<div class="wrap">${o.crumb ? `<a class="crumb" href="${o.crumb[0]}">${ic(o.rtl ? "arrow" : "back")}${esc(o.crumb[1])}</a><br>` : ""}
    <span class="eyebrow">${esc(o.eyebrow)}</span><h1>${esc(o.title)}</h1>${o.text ? `<p>${esc(o.text)}</p>` : ""}</div></section>`;

  // ---------- home ----------
  const sparkCards = () => `<div dir="rtl" lang="ar"><small>المهمة</small><b>${esc(pick(IDEAS.missions))}</b></div><div dir="rtl" lang="ar"><small>المكان</small><b>${esc(pick(IDEAS.settings))}</b></div><div dir="rtl" lang="ar"><small>المفاجأة</small><b>${esc(pick(IDEAS.twists))}</b></div><div dir="rtl" lang="ar"><small>الجائزة</small><b>${esc(pick(IDEAS.rewards))}</b></div>`;
  function home() {
    const day = Math.floor(Date.now() / 864e5);
    const orbit = [["#books", "book", "#26a44f", "Green Book", `${SESSIONS.length} sessions`, "8%", "4%", "0s"], ["#redbook", "book", "#b91111", "Red Book", "Pioneers 16–18", "30%", "48%", "1.2s"], ["#games", "dice", "#7c5cff", "Games", `${GAMES.length} with twists`, "58%", "8%", "2.1s"], ["chat.html", "spark", "#f28c38", "Knot AI", "AI idea lab", "80%", "44%", ".6s"], ["#guide", "shield", "#e47534", "Leader's Guide", "ceremonies & rules", "2%", "56%", "1.6s"]];
    return `<section class="hero hero3"><div class="hero-photo" aria-hidden="true"><img src="img/group-camp-1280.webp" alt="" fetchpriority="high"></div>
      <div class="wrap hero-in"><div class="hero-copy">
      <span class="eyebrow">${ic("compass")}Saida 1 · The Leaders Knot</span>
      <h1>Ready for the next meeting? <em>Now you are.</em></h1>
      <p class="lead">Games, songs, every LSA book from Beavers to Rovers, badges, age-group guides and Knot AI to plan your meeting with you.</p>
      <form class="hero-search" data-search>${ic("search")}<input type="search" name="q" id="hero-q" placeholder="Search games, songs, sessions…" aria-label="Search the guidebook"><button class="btn">Search</button></form>
      <div class="chips">${["rainy day", "campfire", "first aid", "knots", "Beavers", "night game", "compass", "patrol leader"].map((c) => `<a class="chip" href="#search/${encodeURIComponent(c)}">${c}</a>`).join("")}</div></div></div>
      <div class="stripes">${AGES.map((a, i) => `<span style="background:${a.color};animation-delay:${i * 0.08}s"></span>`).join("")}</div></section>
    <div class="wrap"><div class="tiles">
      ${[["#guide", "shield", "#e47534", LG_PAGES.length, "Leader's Guide", "from the LSA portal, in Arabic"], ["#books", "book", "#26a44f", SESSIONS.length, "Programme", "Yellow, Green & Red Book"], ["#resources", "scroll", "#0e9aa7", RES_ITEMS.length, "Resources", "games & activities from the portal"], ["#games", "dice", "#7c5cff", GAMES.length, "Games", `in ${CATS.length} categories`], ["#songs", "music", "#da6bff", SONGS.length, "Songs & yells", "for circle and campfire"], ["#ages", "users", "#e47534", AGES.length, "Age groups", "Beavers to Rovers"], ["chat.html", "spark", "#f28c38", 8, "Knot AI", "AI idea generators"]]
        .map(([h, i, c, n, t, s]) => `<a class="tile rv" style="--c:${c}" href="${h}"><span class="ico-badge">${ic(i)}</span><span class="big" data-count="${n}">0</span><b>${t}</b><span>${s}</span></a>`).join("")}
    </div></div>
    <section class="section"><div class="wrap"><div class="section-head"><div><span class="eyebrow">${ic("users")}Know your scouts</span><h2>Pick a unit</h2></div><a class="btn ghost sm" href="#ages">All age groups ${ic("arrow")}</a></div>
      <div class="grid">${AGES.map((a) => ageCard(a).replace('class="card', 'class="rv card')).join("")}</div></div></section>
    <section class="section tight"><div class="wrap"><div class="spark rv">
      <div><span class="eyebrow">${ic("spark")}Stuck for an idea?</span><h2>Spark a challenge in one click</h2><p>A mission, a setting, a twist and a prize. Hand it to a patrol and watch what they invent.</p>
      <div class="actions"><button class="btn" id="home-spark">${ic("dice")}Spark me</button><a class="btn ghost" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.3)" href="#lab/meeting">Build a whole meeting ${ic("arrow")}</a></div></div>
      <div class="spark-cards reveal-anim" id="home-spark-out" aria-live="polite">${sparkCards()}</div></div></div></section>
    <section class="section tight"><div class="wrap"><div class="section-head"><div><span class="eyebrow">${ic("target")}Today's picks</span><h2>Try this at your next meeting</h2></div></div>
      <div class="grid wide">${[gameCard(GAMES[day % GAMES.length]), songCard(SONGS[(day * 7) % SONGS.length]), SESSIONS.length ? sessionCard(SESSIONS[day % SESSIONS.length]) : ""].map((h) => h.replace('class="card', 'class="rv card')).join("")}</div></div></section>
    <section class="section tight"><div class="wrap"><div class="section-head"><div><span class="eyebrow">${ic("heart")}Why we do it</span><h2>Saida 1, out there</h2></div></div>
      <div class="strip">${[["campfire-1280", "Campfire night"], ["group-camp-1280", "Group camp"], ["friendships-1280", "Lifelong friendships"], ["heart-for-saida-1280", "Heart for Saida"], ["jiba-w-siba-1280", "Jiba w Siba 2024"]].map(([f, c]) => `<figure class="rv"><img src="img/${f}.webp" alt="${c}" loading="lazy"><figcaption>${c}</figcaption></figure>`).join("")}</div></div></section>`;
  }

  // ---------- ages ----------
  const ages = () => pageHead({ eyebrow: "اعرف أفرادك", title: "الفروع والأعمار", text: "اختر وحدتك: شعارها ووعدها، طريق أفرادها، ودفترها وألعابها وأناشيدها ومراسمها في مكان واحد.", icon: "users", accent: "#e47534", rtl: true }) +
    `<section class="section"><div class="wrap"><div class="grid">${AGES.map((a) => ageCard(a).replace('class="card', 'class="rv card')).join("")}</div></div></section>`;

  // Unit identity, quoted from the LSA books: Beavers curriculum (protocols chapter), Yellow Book intro,
  // and the Leader's Guide promise ceremonies (lg37 scouts, lg41 rovers). Nothing here is invented.
  const SCOUT_PROMISE = ["أعاهد واعداً بشرفي أن:", "١. أقوم بواجبي نحو الله والوطن", "٢. أساعد الناس في كل حين", "٣. أطيع قانون الكشاف وأحياه."];
  const UNIT_ID = {
    beavers: () => [["الصرخة", ["قندس دومًا ... نشيط"], "#e5484d", "mic"], ["الشعار", ["نمرح معًا."], "#e47534", "smile"], ["الوعد", ["أعد بأن أكون لطيفًا ومساعدًا لأصدقائي."], "#7c5cff", "hand"], ["بنود الحواس الخمس", ["القندس ينظر من حوله جيداً", "القندس يشم الهواء النظيف", "القندس يسمع القصص الجميلة", "القندس يقول أفكاره بلطف", "القندس يتعرَّف على الأشياء الجديدة"], "#26a44f", "eye"]],
    cubs: () => { const g = (h) => ((YB && YB.intro || []).find((x) => x.heading === h) || {}).lines || [];
      return [["الشعار", g("الشعار"), "#e47534", "smile"], ["الشريعة", g("الشريعة"), "#26a44f", "scroll"], ["حكم الغاب", g("حكم الغاب"), "#7c5cff", "paw"], ["الوعد", g("الوعد"), "#e5484d", "hand"]]; },
    scouts: () => [["الشعار", ["مرشدة دوماً.... مستعدة", "كشاف دوماً.... مستعد"], "#e47534", "smile"], ["الوعد", SCOUT_PROMISE, "#e5484d", "hand"], ["فضائل الكشاف الثلاث", ["الصدق", "الطهارة", "الإخلاص"], "#26a44f", "heart"], ["واجب الكشاف اليومي", ["عمل الخير."], "#7c5cff", "star"]],
    pioneers: () => [["الشعار", ["رائدة.... خدومة", "جوال.... خدوم"], "#e47534", "smile"], ["الوعد", SCOUT_PROMISE, "#e5484d", "hand"]],
    rovers: () => [["الشعار", ["جوال.... خدوم"], "#e47534", "smile"], ["الوعد", SCOUT_PROMISE, "#e5484d", "hand"]],
  };
  // القانون الكشفي, as sent by the user (Saida 1), 2026-12-13. [key word, rest of the article]
  const SCOUT_LAW = [["يعمل", "ليثق الناس بشرفه"], ["مخلص", "لوطنه، لقادته، لذويه، و لمرؤوسيه"], ["يخدم", "و يخلص لقريبه"], ["صديق", "للجميع و أخ لكل كشاف"], ["شهم", "و رفيع الأخلاق"], ["يرى", "جمال الطبيعة و يحب نباتها و حيوانها"], ["مطيع", "بدون تردد و لا يأتي عملاً غير كامل"], ["سيّد اعصابه", "يشدو و يبتسم في المصاعب"], ["مقتصد", "و يعتني بمتاع غيره"], ["طاهر", "في أفكاره و أقواله و أعماله"]];
  const lawCard = () => `<div class="law-card rv"><h3><span class="fun-badge" style="--k:#b91111">${ic("scroll")}</span>القانون الكشفي</h3><ol class="law">${SCOUT_LAW.map(([k, r], i) => `<li style="--d:${i * 0.05}s"><span class="law-n">${arNum(i + 1)}</span><span>الكشاف <b>${esc(k)}</b> ${esc(r)}</span></li>`).join("")}</ol></div>`;
  // The scout's path through the unit's book.
  const RB_ICONS = ["flag", "run", "tent", "star"];
  function unitPath(id) {
    if (id === "beavers") return { title: "طريق القندس", href: "#beaverbook", cls: "bb", steps: BB.stages.map((s, i) => [s.name.replace(/^مرحلة\s*/, ""), ["leaf", "paw", "drop", "sun", "star"][i] || "star"]) };
    if (id === "cubs") return { title: "طريق الجرموز", href: "#yellowbook", cls: "", steps: YB.stages.map((s, i) => [s.name.replace(/^مرحلة\s*/, ""), YB_STAGE_ICON[i] || "star"]) };
    if (id === "scouts") return { title: "طريق الكشاف", href: "#greenbook", cls: "gb", steps: LEVELS.map((l, i) => [l.ar, ["flag", "check", "tent", "compass", "award", "star"][i] || "star"]) };
    if (id === "pioneers" || id === "rovers") return { title: "طريق الرائدة والجوال", href: "#redbook", cls: "rb", steps: RB.stages.map((s, i) => [(s.name || s.title).replace(/^مرحلة\s*/, "").replace(/"/g, ""), RB_ICONS[i] || "star"]) };
    return null;
  }
  // What a leader can open for each unit, in order.
  function unitMenu(id, a) {
    const g = gamesFor(id), s = songsFor(id);
    const sec = LG.sections.find((x) => x.age === (id === "pioneers" ? "rovers" : id));
    const t = (href, icon, title, sub, c, tab) => ({ href, icon, title, sub, c, tab });
    const book = { beavers: t("#beaverbook", "paw", "منهاج القنادس", "المراحل، القصة، الشارات", BB_C), cubs: t("#yellowbook", "book", "الدفتر الأصفر", `${arNum(YB.stages.length)} مراحل وأوسمة الهواية`, YB_C), scouts: t("#greenbook", "book", "الدفتر الأخضر", `${arNum(SESSIONS.length)} جلسة جاهزة`, "#26a44f"), pioneers: t("#redbook", "book", "الدفتر الأحمر", "المراحل والملاحق", "#b91111"), rovers: t("#redbook", "book", "الدفتر الأحمر", "المراحل والملاحق", "#b91111"), leaders: t("#guide", "flag", "دليل القائد", "الأنظمة والمراسم والتقنيات", "#161616") }[id];
    const items = [book];
    if (id === "scouts") items.push(t("#badgebook", "award", "دفتر الأوسمة", `${arNum((window.BADGEBOOK || { groups: [] }).groups.reduce((n, x) => n + x.badges.length, 0))} وساماً للزي`, "#1f7a3d"));
    if (id === "beavers") items.push(t("#beaverbook", "award", "شارات وأوسمة القنادس", `${arNum(BB.badges.length)} وساماً`, "#7c5cff"));
    if (id === "cubs") items.push(t("#yellowbook", "award", "أوسمة الهواية", "في آخر الدفتر الأصفر", "#7c5cff"));
    if (id === "leaders") items.push(t("#toolkit", "tool", "عدّة القائد", "أدوات وقوائم جاهزة", "#e47534"));
    items.push(t(null, "dice", "الألعاب", `${arNum(g.length)} لعبة`, "#e47534", "games"));
    items.push(t(null, "music", "الأناشيد والصيحات", `${arNum(s.length)}`, "#2f6fd6", "songs"));
    if (sec) items.push(t(null, "whistle", esc(sec.ar), `${arNum(sec.pages.length)} مراسم`, "#e5484d", "cer"));
    items.push(t(`#lab/meeting?age=${a.id}`, "spark", "خطّط اجتماعاً", "مختبر الأفكار يبنيه لك", a.color));
    const panels = {
      games: `<div class="grid">${g.map((x) => gameCard(x)).join("")}</div>`,
      songs: `<div class="grid">${s.slice(0, 12).map((x) => songCard(x)).join("")}</div>${s.length > 12 ? `<p style="margin-top:1rem"><a class="btn" href="#songs">${ic("music")}كل الصرخات (${arNum(s.length)})</a></p>` : ""}`,
      cer: sec ? `<div class="unit-cer">${sec.pages.map((p, i) => `<a class="unit-cer-item" href="#guide/${p.id}"><span class="fun-badge" style="--k:${FUN[i % FUN.length]}">${ic(iconFor(p.title) || "flag")}</span><b>${esc(p.title)}</b>${ic("arrow", "go")}</a>`).join("")}</div>` : "",
    };
    return { items, panels };
  }

  function ageDetail(id) {
    if (id === "rovers") id = "pioneers";
    const a = AGE[id]; if (!a) return notFound();
    const idCards = UNIT_ID[id] ? UNIT_ID[id]() : [];
    const path = unitPath(id), m = unitMenu(id, a);
    return pageHead({ eyebrow: `${a.range} · ${a.motto}`, title: a.name, text: a.profile, unit: a, icon: a.icon, crumb: ["#ages", "الفروع والأعمار"], rtl: true }) +
      `<section class="section" dir="rtl" lang="ar" style="--u:${a.color}"><div class="wrap">
        ${idCards.length ? `<div class="yb-intro unit-id">${idCards.map(([h, lines, k, i]) => `<div class="yb-card rv" style="--k:${k}"><h3><span class="fun-badge" style="--k:${k}">${ic(i)}</span>${esc(h)}</h3>${h === "الوعد" ? `<div class="oath">${lines.map((x) => `<p>${esc(x)}</p>`).join("")}</div>` : `<ul class="clean">${lines.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`}</div>`).join("")}</div>` : ""}
        ${["scouts", "pioneers", "rovers"].includes(id) ? lawCard() : ""}
        ${path ? `<h2 class="yb-h">${ic("map")}${esc(path.title)}</h2>
        <div class="yb-path ${path.cls}" style="grid-template-columns:repeat(${path.steps.length},1fr)">${path.steps.map(([n, i], k) => `<a class="yb-step rv" href="${path.href}" style="--d:${k * 0.08}s"><span class="yb-dot">${ic(i)}</span><b>${esc(n)}</b><small>${arNum(k + 1)}</small></a>`).join("")}</div>` : ""}
        <h2 class="yb-h">${ic("compass")}إلى أين تريد أن تذهب؟</h2>
        <div class="unit-menu">${m.items.map((x) => x.tab
          ? `<button type="button" class="unit-tile rv" style="--c:${x.c}" data-utab="${x.tab}" aria-expanded="false"><span class="unit-tile-ico">${ic(x.icon)}</span><b>${x.title}</b><small>${x.sub}</small></button>`
          : `<a class="unit-tile rv" style="--c:${x.c}" href="${x.href}"><span class="unit-tile-ico">${ic(x.icon)}</span><b>${x.title}</b><small>${x.sub}</small></a>`).join("")}</div>
        ${Object.entries(m.panels).filter(([, h]) => h).map(([k, h]) => `<div class="unit-panel" id="up-${k}" hidden>${h}</div>`).join("")}
      </div></section>`;
  }

  // ---------- programme books ----------
  const books = () => pageHead({ eyebrow: "Programme", title: "The scout books", text: "The Lebanese Scouts Association's progression books, in Arabic, ready to run and track.", icon: "book", accent: "#26a44f" }) +
    `<section class="section"><div class="wrap"><div class="book-pick">
      <a class="book rv" style="--c:${BB_C}" href="#beaverbook">${ic("paw", "bg")}<span class="ar" lang="ar">منهاج القنادس</span><h2>Beavers curriculum</h2><p>Beavers, the youngest unit. Stages and requirements, the forest-friends story, ceremonies and badges.</p><span class="btn sm">Open ${ic("arrow")}</span></a>
      <a class="book rv" style="--c:#c9a400" href="#yellowbook">${ic("paw", "bg")}<span class="ar" lang="ar">الدفتر الأصفر</span><h2>Yellow Book</h2><p>Cubs, 7–11. Five stages from Candidate to Second Star, plus hobby badges.</p><span class="btn sm">Open ${ic("arrow")}</span></a>
      <a class="book rv" style="--c:#1f7a3d" href="#badgebook">${ic("award", "bg")}<span class="ar" lang="ar">دفتر الأوسمة</span><h2>Badges book</h2><p>Guides & Scouts, 11–15. Every badge a scout can earn and sew on the uniform, with a tracker.</p><span class="btn sm">Open ${ic("arrow")}</span></a>
      <a class="book rv" style="--c:#26a44f" href="#greenbook">${ic("book", "bg")}<span class="ar" lang="ar">الدفتر الأخضر</span><h2>Green Book</h2><p>Guides & Scouts, 11–15. ${SESSIONS.length} sessions from Candidate to Eagle.</p><span class="btn sm">Open ${ic("arrow")}</span></a>
      <a class="book rv" style="--c:#b91111" href="#redbook">${ic("book", "bg")}<span class="ar" lang="ar">الدفتر الأحمر</span><h2>Red Book</h2><p>Pioneers & Rovers, 16–18. Four stages, seven appendices of requirements, each with its points.</p><span class="btn sm">Open ${ic("arrow")}</span></a>
    </div><p class="muted">More books can be added here as you share them.</p></div></section>`;


  // ---------- Beavers curriculum (منهاج فرع القنادس, Arabic as printed) ----------
  const BB = window.BEAVERBOOK, BB_C = "#da6bff";
  const bbKey = (st, n) => `lg-bb-${st}-${n}`;
  const bbItems = (s) => s.areas.flatMap((ar) => ar.items);
  const bbDone = (s) => bbItems(s).filter((it) => store.get(bbKey(s.id, it.n)) === "1").length;
  function beaverbook() {
    if (!BB) return pageHead({ eyebrow: "فرع القنادس", title: "منهاج القنادس", text: "جاري التحضير…", rtl: true, accent: BB_C, crumb: ["#books", "البرامج"] });
    const block = (b) => b.k === "h" ? `<h3>${esc(b.t)}</h3>` : b.k === "li" ? `<li>${esc(b.t)}</li>` : b.k === "say" ? `<p class="say">${b.who ? `<b>${esc(b.who)}:</b> ` : ""}${esc(b.t)}</p>` : `<p>${esc(b.t)}</p>`;
    const prose = (bs) => { let h = "", ul = false; bs.forEach((b) => { if (b.k === "li" && !ul) { h += `<ul class="clean">`; ul = true; } if (b.k !== "li" && ul) { h += "</ul>"; ul = false; } h += block(b); }); return h + (ul ? "</ul>" : ""); };
    const series = {}; (BB.badges || []).forEach((b) => (series[b.series || "الشارات"] = series[b.series || "الشارات"] || []).push(b));
    return pageHead({ eyebrow: `${BB.publisher} · ${BB.date || ""}`, title: BB.title, text: `فرع القنادس: ${arNum(BB.chapters.length)} فصول، ${arNum(BB.stages.length)} مراحل بمطالبها، و${arNum((BB.badges || []).length)} شارة ووسام. أشّر على كل مطلب يُنجزه القندس.`, icon: "paw", accent: BB_C, rtl: true, crumb: ["#books", "البرامج"] }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap">
        <div class="lg-jump">${BB.chapters.map((c, i) => `<a class="rv" href="#bb-${c.id}" style="--c:${FUN[i % FUN.length]}"><span class="ico-badge">${ic(c.icon || "book")}</span><b>${esc(c.title)}</b></a>`).join("")}</div>
        ${BB.stages.length ? `<h2 class="yb-h" style="--yb:${BB_C}">${ic("map")}طريق القندس</h2>
        <div class="yb-path bb">${BB.stages.map((s, i) => `<a class="yb-step rv" href="#bbs-${s.id}"><span class="yb-dot">${ic(["paw", "tree", "drop", "sun", "star", "award"][i] || "star")}</span><b>${esc(s.name)}</b><small><span data-bb-count="${s.id}">${arNum(bbDone(s))}</span> / ${arNum(bbItems(s).length)}</small></a>`).join("")}</div>
        ${BB.stages.map((s, i) => { const tot = bbItems(s).length, done = bbDone(s);
          return `<div class="yb-stage bb rv" id="bbs-${s.id}"><div class="yb-stage-head"><span class="yb-letter">${s.letter && s.letter.length <= 2 ? esc(s.letter) : arNum(i + 1)}</span><div><h2>${esc(s.name)}</h2><div class="yb-bar"><i id="bb-bar-${s.id}" style="width:${tot ? done / tot * 100 : 0}%"></i></div></div></div>
            <div class="yb-areas">${s.areas.map((ar) => `<div class="yb-area">${s.areas.length > 1 || ar.name !== s.name ? `<h3><span class="fun-badge" style="--k:${hue(ar.name)}">${ic(iconFor(ar.name) || "spark")}</span>${esc(ar.name)}</h3>` : ""}
              <div class="checklist">${ar.items.map((it) => `<label><input type="checkbox" data-bb="${esc(s.id)}" data-n="${it.n}"><span><b class="yb-n">${arNum(it.n)}</b> ${esc(it.text)}</span></label>`).join("")}</div></div>`).join("")}</div></div>`; }).join("")}` : ""}
        ${BB.chapters.map((c, i) => `<div class="yb-stage bb rv" id="bb-${c.id}"><div class="yb-stage-head"><span class="yb-letter" style="background:${FUN[i % FUN.length]};color:#fff">${ic(c.icon || "book")}</span><div><h2>${esc(c.title)}</h2></div></div><div class="prose">${prose(c.blocks || [])}</div></div>`).join("")}
        ${Object.keys(series).length ? `<h2 class="yb-h" style="margin-top:3rem">${ic("award")}الشارات والأوسمة</h2>` : ""}
        ${Object.entries(series).map(([name, list]) => `<h3 class="yb-series"><span class="fun-badge" style="--k:${hue(name)}">${ic("award")}</span>${esc(name)} <small>${arNum(list.length)}</small></h3>
          <div class="yb-badges">${list.map((b) => `<details class="yb-badge rv" style="--k:${hue(b.name)}"><summary><span class="yb-medal">${ic(iconFor(b.name) || "award")}</span><b>${esc(b.name)}</b></summary><ul class="clean">${(b.items || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>`).join("")}</div>`).join("")}
      </div></section>`;
  }

  // ---------- Badges book (دفتر الأوسمة, Green section, Arabic as printed) ----------
  const BDG = window.BADGEBOOK, BDG_C = "#26a44f";
  const BDG_ALL = BDG ? BDG.groups.flatMap((g) => g.badges.map((b) => Object.assign({ group: g }, b))) : [];
  const BDG_COL = [[/الأخضر الغامق/, "#1f6b35"], [/الأحمر الغامق/, "#8f1d1d"], [/الأزرق الغامق/, "#1d3f8f"], [/الأصفر الغامق/, "#b8860b"], [/الأصفر/, "#d9b300"], [/الأحمر/, "#e5484d"], [/الأزرق الفاتح/, "#3a9fd8"]];
  const bdgColor = (b) => { const l = b.level || ""; for (const [r, c] of BDG_COL) if (r.test(l)) return c; return /الرائد/.test(b.group.name) ? "#c28a00" : "#161616"; };
  const bdgKey = (id, n) => `lg-bdg-${id}-${n}`;
  const bdgDone = (b) => b.items.filter((_, n) => store.get(bdgKey(b.id, n)) === "1").length;
  const bdgEarned = (b) => b.items.length > 0 && bdgDone(b) === b.items.length;
  const bdgIcon = (b) => iconFor(b.name + " " + b.items.join(" ")) || b.group.icon || "award";
  const medal = (b) => { const d = bdgDone(b), t = b.items.length || 1, k = bdgColor(b);
    return `<button type="button" class="bdg ${bdgEarned(b) ? "earned" : ""}" data-bdg-open="${esc(b.id)}" style="--k:${k};--p:${d / t * 360}deg" aria-label="${esc(b.name)}">
      <span class="bdg-ring"><span class="bdg-face">${ic(bdgIcon(b))}</span></span><b>${esc(b.name)}</b>
      <span class="bdg-count" data-bdg-count="${esc(b.id)}">${arNum(d)} من ${arNum(b.items.length)}</span></button>`; };
  const sash = () => { const e = BDG_ALL.filter(bdgEarned);
    return `<div class="sash" id="sash"><div class="sash-band">${e.length ? e.map((b) => `<span class="sash-patch" style="--k:${bdgColor(b)}" title="${esc(b.name)}">${ic(bdgIcon(b))}</span>`).join("") : `<span class="sash-empty">أكمِل مطالب وسام ليظهر هنا على الوشاح</span>`}</div>
      <div class="sash-txt"><b>${arNum(e.length)}</b><span>من ${arNum(BDG_ALL.length)} وساماً</span></div></div>`; };
  function badgebook() {
    if (!BDG) return pageHead({ eyebrow: "فرع المرشدات والكشافة", title: "دفتر الأوسمة", text: "جاري التحضير…", rtl: true, accent: BDG_C, crumb: ["#books", "البرامج"] });
    const intro = (BDG.intro || []);
    return pageHead({ eyebrow: `${BDG.publisher} · ${BDG.branch || "فرع المرشدات والكشافة"}`, title: BDG.title || "دفتر الأوسمة", text: `${arNum(BDG_ALL.length)} وساماً في ${arNum(BDG.groups.length)} مجموعات. اضغط على أي وسام لترى مطالبه وأشّر على ما يُنجزه الكشاف: الحلقة تمتلئ، والوسام المكتمل يُخاط على الوشاح.`, icon: "award", accent: BDG_C, rtl: true, crumb: ["#books", "البرامج"] }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap">
        ${sash()}
        ${intro.length ? `<details class="annex rv"><summary><span class="ico-badge" style="--c:${BDG_C}">${ic("scroll")}</span><div><h3>عن الأوسمة وطريقة نيلها</h3></div>${ic("back", "chev")}</summary><div class="annex-body prose">${intro.map((x) => x.k === "h" ? `<h3>${esc(x.t)}</h3>` : x.k === "li" ? `<p>• ${esc(x.t)}</p>` : `<p>${esc(x.t)}</p>`).join("")}</div></details>` : ""}
        <div class="filters"><input id="bdg-q" class="grow" type="search" placeholder="ابحث عن وسام…" aria-label="Find a badge"><div class="seg" id="bdg-show"><button data-bdg-filter="" aria-pressed="true">الكل</button><button data-bdg-filter="go" aria-pressed="false">قيد الإنجاز</button><button data-bdg-filter="done" aria-pressed="false">مكتملة</button></div></div>
        <div id="bdg-groups">${BDG.groups.map((g) => `<section class="bdg-group" data-group><h2 class="yb-h"><span class="fun-badge" style="--k:${bdgColor(Object.assign({ group: g }, g.badges[0]))}">${ic(g.icon || "award")}</span>${esc(g.name)} <small class="muted">${arNum(g.badges.length)}</small></h2>
          <div class="bdg-grid">${g.badges.map((b) => medal(Object.assign({ group: g }, b))).join("")}</div></section>`).join("")}</div>
        <div class="passport" id="bdg-sheet" hidden role="dialog" aria-label="Badge requirements"></div>
      </div></section>`;
  }
  function bdgOpen(id) {
    const b = BDG_ALL.find((x) => x.id === id), sh = document.getElementById("bdg-sheet"); if (!b || !sh) return;
    const d = bdgDone(b), t = b.items.length || 1;
    sh.innerHTML = `<div class="passport-card bdg-card" dir="rtl" lang="ar" style="--k:${bdgColor(b)}"><button class="passport-x" type="button" aria-label="Close" data-bdg-close>${ic("x")}</button>
      <div class="bdg-hero"><span class="bdg ${bdgEarned(b) ? "earned" : ""} big" style="--k:${bdgColor(b)};--p:${d / t * 360}deg" id="bdg-big"><span class="bdg-ring"><span class="bdg-face">${ic(bdgIcon(b))}</span></span></span>
      <div><span class="eyebrow" style="color:var(--k)">${esc(b.group.name)}</span><h2>${esc(b.name)}</h2>${b.level ? `<p class="muted bdg-level"><i style="background:var(--k)"></i>${esc(b.level)}</p>` : ""}<div class="yb-bar"><i id="bdg-bar" style="width:${d / t * 100}%;background:var(--k)"></i></div></div></div>
      <div class="checklist">${b.items.map((x, n) => `<label><input type="checkbox" data-bdg="${esc(b.id)}" data-n="${n}" ${store.get(bdgKey(b.id, n)) === "1" ? "checked" : ""}><span><b class="yb-n">${arNum(n + 1)}</b> ${esc(x)}</span></label>`).join("") || `<p class="muted">لا مطالب مكتوبة لهذا الوسام في الدفتر.</p>`}</div>
      ${b.note ? `<div class="callout" style="margin-top:1rem">${ic("flag")}<div>${esc(b.note)}</div></div>` : ""}</div>`;
    sh.hidden = false; sh.querySelector(".passport-card").scrollTop = 0;
  }
  function bdgFilter() {
    const q = (val("bdg-q") || "").trim(), f = (document.querySelector("[data-bdg-filter][aria-pressed=true]") || {}).dataset;
    const mode = f ? f.bdgFilter : "";
    document.querySelectorAll("[data-bdg-open]").forEach((el) => { const b = BDG_ALL.find((x) => x.id === el.dataset.bdgOpen), d = bdgDone(b);
      el.hidden = !((!q || (b.name + " " + b.items.join(" ")).includes(q)) && (!mode || (mode === "done" ? bdgEarned(b) : d > 0 && !bdgEarned(b)))); });
    document.querySelectorAll("[data-group]").forEach((g) => { g.hidden = !g.querySelector("[data-bdg-open]:not([hidden])"); });
  }

  // ---------- Resources (LSA portal library, catalogued in Arabic) ----------
  const RES = window.RESOURCES || [];
  const RES_LOOK = { gamesv1: ["dice", "#7c5cff"], gamesv2: ["dice", "#e5484d"], pioneering: ["knot", "#c28a00"], "cubs-physical": ["run", "#26a44f"], "cubs-creativity": ["pen", "#f28c38"], "cubs-character": ["star", "#3b4a8f"], "cubs-affective": ["heart", "#e5484d"], "cubs-social": ["users", "#0e9aa7"], "cubs-spiritual": ["sun", "#c9a400"] };
  const resLook = (r) => RES_LOOK[r.key] || ["book", "#161616"];
  const RES_ITEMS = RES.flatMap((r) => r.sections.flatMap((s) => s.items.map((it) => ({ it, r, s }))));
  RES_ITEMS.forEach((x) => { if (x.it.ages) x.it.ages = oneRed(x.it.ages); });
  const pdfAt = (r, p) => `${r.url}${p ? "#page=" + p : ""}`;
  const resItemCard = ({ it, r, s }) => { const [i, c] = resLook(r), ico = iconFor(it.name + " " + (it.gist || "")) || i;
    return `<article class="card res-item" style="--c:${c}" dir="rtl" lang="ar"><div class="card-top"><span class="ico-badge">${ic(ico)}</span><span class="tag gray">${esc(s.title)}</span></div>
      <h3>${esc(it.name)}</h3>${it.en ? `<small class="muted" dir="ltr" lang="en">${esc(it.en)}</small>` : ""}${it.gist ? `<p>${esc(it.gist)}</p>` : ""}
      ${it.needs ? `<p class="res-needs">${ic("tool")}<span>${esc(it.needs)}</span></p>` : ""}
      <div class="meta">${it.players ? `<span class="tag gray">${ic("users")}${esc(it.players)}</span>` : ""}${it.place ? `<span class="tag gray">${ic(/خارج/.test(it.place) ? "tent" : /داخل/.test(it.place) ? "home" : "compass")}${esc(it.place)}</span>` : ""}${it.time ? `<span class="tag gray">${ic("clock")}${esc(it.time)}</span>` : ""}
      <span style="display:inline-flex;gap:3px;align-items:center;margin-inline-start:auto">${ageDots(it.ages)}</span></div>
      ${it.page ? `<a class="res-page" href="${esc(pdfAt(r, it.page))}" target="_blank" rel="noopener">${ic("book")}الصفحة ${arNum(it.page)} في الكتاب</a>` : ""}</article>`; };
  // Resources hub: step 1 pick what to check out, step 2 pick the book or list, then the content.
  const resCount = (keys) => RES.filter((x) => keys.includes(x.key)).reduce((a, r) => a + r.sections.reduce((b, s) => b + s.items.length, 0), 0);
  const RES_CATS = [
    { id: "games", icon: "dice", c: "#7c5cff", en: "Games", ar: "الألعاب", sub: "ألعاب الموقع مع تغييرات، والكتاب الكبير للألعاب بجزأيه", keys: ["gamesv1", "gamesv2"], site: [["#games", "dice", "#7c5cff", "ألعاب الموقع", "Games with twists", () => `${arNum(GAMES.length)} لعبة في ${arNum(CATS.length)} فئات، لكل منها تغيير يجعلها جديدة`]] },
    { id: "songs", icon: "music", c: "#da6bff", en: "Songs & yells", ar: "الأناشيد والصرخات", sub: "كتاب الصرخات كاملاً: للحلقة والمخيم والسمر", href: "#songs", count: () => SONGS.length },
    { id: "cubs", icon: "paw", c: "#c9a400", en: "Cubs activities", ar: "أنشطة الزهرات والجراميز", sub: "أنشطة لمجالات النمو الستة: الجسدي، الإبداع، الشخصية، العاطفي، الاجتماعي والروحي", keys: ["cubs-physical", "cubs-creativity", "cubs-character", "cubs-affective", "cubs-social", "cubs-spiritual"] },
    { id: "toolkit", icon: "tool", c: "#f28c38", en: "Leader's toolkit", ar: "عدّة القائد", sub: "أدلة قصيرة وعملية لإدارة الاجتماعات وقيادة الطلائع", href: "#toolkit", count: () => TOOLS.length },
    { id: "pioneering", icon: "knot", c: "#c28a00", en: "Pioneering projects", ar: "مشاريع الريادة", sub: "مشاريع الحبال والعُقد والأخشاب للمخيم", href: "#resource/pioneering", count: () => resCount(["pioneering"]) },
  ];
  const catCount = (c) => (c.count ? c.count() : resCount(c.keys || []) + (c.site ? GAMES.length : 0));
  const RES_BACK = (r) => { const c = RES_CATS.find((x) => (x.keys || []).includes(r.key)); return c ? "#resources/" + c.id : "#resources"; };
  const bookCard = (r) => { const [i, c] = resLook(r), n = r.sections.reduce((a, s) => a + s.items.length, 0);
    return `<a class="card rv res-book" style="--c:${c}" href="#resource/${r.key}"><div class="card-top"><span class="ico-badge">${ic(i)}</span><span class="tag gray">${arNum(n)} بنداً</span></div><h3>${esc(r.title)}</h3><small class="muted" dir="ltr" lang="en">${esc(r.en || "")}</small><p>${esc(r.about || "")}</p><div class="meta"><span class="tag gray">${ic("pen")}${esc(r.by || "")}</span></div></a>`; };
  function resources(cat) {
    const C = RES_CATS.find((x) => x.id === cat);
    if (C) {
      const site = (C.site || []).map(([h, i, c, ar, en, txt]) => `<a class="card rv res-book" style="--c:${c}" href="${h}"><div class="card-top"><span class="ico-badge">${ic(i)}</span><span class="tag gray">على الموقع</span></div><h3>${ar}</h3><small class="muted" dir="ltr" lang="en">${en}</small><p>${txt()}</p></a>`).join("");
      return pageHead({ eyebrow: C.en, title: C.ar, text: C.sub, icon: C.icon, accent: C.c, crumb: ["#resources", "الموارد"], rtl: true }) +
        `<section class="section" dir="rtl" lang="ar"><div class="wrap"><h2 class="res-step"><span>٢</span>اختر ما تريد تصفّحه</h2>
          <div class="grid">${site}${RES.filter((r) => (C.keys || []).includes(r.key)).map(bookCard).join("")}</div></div></section>`;
    }
    const total = RES_ITEMS.length;
    return pageHead({ eyebrow: "Resources", title: "الموارد", text: "كل ما تحتاجه للاجتماع في مكان واحد: الألعاب، الأناشيد والصرخات، وكتب الموارد من بوابة القادة. اختر ما تريد تصفّحه.", icon: "scroll", accent: "#0e9aa7", rtl: true }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap">
        <h2 class="res-step"><span>١</span>ماذا تريد أن تتصفّح؟</h2>
        <div class="res-cats">${RES_CATS.map((c) => `<a class="res-cat rv" style="--c:${c.c}" href="${c.href || "#resources/" + c.id}"><span class="ico-badge">${ic(c.icon)}</span><span class="res-cat-t"><small dir="ltr" lang="en">${c.en}</small><b>${c.ar}</b><span>${c.sub}</span></span><span class="res-cat-n"><b>${arNum(catCount(c))}</b><small>بنداً</small></span>${ic("arrow")}</a>`).join("")}</div>
        <h2 class="res-step" style="margin-top:2.6rem"><span>${ic("search")}</span>أو ابحث في كتب الموارد</h2>
        <div class="filters"><input id="res-q" class="grow" type="search" placeholder="ابحث في ${arNum(total)} لعبة ونشاط ومشروع: اسم، مهارة، مكان…" aria-label="Search resources"><select id="res-age" aria-label="Age group"><option value="">كل الأعمار</option>${AGES.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join("")}</select><button class="btn sm" id="res-random">${ic("dice")}Surprise me</button><span class="result-count" id="res-count"></span></div>
        <div id="res-hits"></div><div id="res-shelf"></div>
        <div class="callout" style="margin-top:2rem">${ic("shield")}<div>كتب الموارد الأصلية بالإنكليزية ومحفوظة الحقوق لمؤلفيها، لذلك لا ننقل نصّها هنا: الملخّصات من كتابتنا، والتفاصيل الكاملة في الكتاب عبر رابط الصفحة.</div></div>
      </div></section>`;
  }
  let resSec = "";
  function resourceDetail(key) {
    const r = RES.find((x) => x.key === key); if (!r) return notFound();
    const [i, c] = resLook(r); resSec = "";
    return pageHead({ eyebrow: r.by || "LSA Leaders Portal", title: r.title, text: r.about, icon: i, accent: c, crumb: [RES_BACK(r), "الموارد"], rtl: true }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap">
        <div class="actions" style="margin-bottom:1.2rem"><a class="btn sm" href="${esc(r.url)}" target="_blank" rel="noopener">${ic("book")}Open the PDF</a>${saveBtn("res:" + r.key, r.title, "#resource/" + r.key)}</div>
        <div class="seg res-secs" style="--c:${c}"><button data-ressec="" aria-pressed="true">الكل <small>${arNum(r.sections.reduce((a, s) => a + s.items.length, 0))}</small></button>${r.sections.map((s, n) => `<button data-ressec="${n + 1}" aria-pressed="false">${esc(s.title)} <small>${arNum(s.items.length)}</small></button>`).join("")}</div>
        <div class="filters"><input id="res-q" class="grow" type="search" placeholder="ابحث في هذا الكتاب…" aria-label="Filter" data-key="${esc(r.key)}"><span class="result-count" id="res-count"></span></div>
        <div class="grid" id="res-grid"></div></div></section>`;
  }
  function drawRes() {
    const q = (val("res-q") || "").trim().toLowerCase(), age = val("res-age"), grid = document.getElementById("res-grid");
    const match = (x) => (!age || (x.it.ages || []).includes(age)) && (!q || q.split(/\s+/).every((t) => [x.it.name, x.it.en, x.it.gist, x.it.needs, x.s.title, x.it.place].join(" ").toLowerCase().includes(t)));
    if (grid) {
      const key = document.getElementById("res-q").dataset.key, r = RES.find((x) => x.key === key);
      const list = RES_ITEMS.filter((x) => x.r === r && (!resSec || x.s === r.sections[resSec - 1]) && match(x));
      grid.innerHTML = list.slice(0, drawRes.n || 60).map(resItemCard).join("") + (list.length > (drawRes.n || 60) ? `<button class="btn ghost" id="res-more" style="grid-column:1/-1;justify-self:center">${ic("plus")}Show more</button>` : "") || `<div class="empty-state">${ic("search")}لا نتائج.</div>`;
      document.getElementById("res-count").textContent = `${arNum(list.length)} بنداً`;
      document.querySelectorAll("[data-ressec]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ressec) === String(resSec)));
      return;
    }
    const hits = document.getElementById("res-hits"), shelf = document.getElementById("res-shelf"); if (!hits) return;
    if (!q && !age) { hits.innerHTML = ""; shelf.hidden = false; document.getElementById("res-count").textContent = ""; return; }
    const list = RES_ITEMS.filter(match); shelf.hidden = true;
    hits.innerHTML = `<div class="grid reveal-anim">${list.slice(0, drawRes.n || 60).map(resItemCard).join("")}</div>${list.length > (drawRes.n || 60) ? `<p style="text-align:center"><button class="btn ghost" id="res-more">${ic("plus")}Show more</button></p>` : ""}` || "";
    if (!list.length) hits.innerHTML = `<div class="empty-state">${ic("search")}لا نتائج.</div>`;
    document.getElementById("res-count").textContent = `${arNum(list.length)} بنداً`;
  }

  // ---------- Leader's Guide (LSA Leaders Portal, Arabic) ----------
  const LG = window.LEADERS_GUIDE || { sections: [] };
  const LG_PAGES = LG.sections.flatMap((s) => s.pages.map((p) => Object.assign(p, { sec: s })));
  const LG_ICON = { foundations: "compass", rules: "shield", ceremonies: "flag", group: "team", beavers: "leaf", cubs: "moon", scouts: "compass", rovers: "flame", technical: "knot" };
  const lgColor = (s) => (s.age && AGE[s.age] ? AGE[s.age].color : { foundations: "#161616", rules: "#3b4a8f", ceremonies: "#e47534", group: "#c28a00", technical: "#0e9aa7" }[s.key] || "#161616");
  const AR_COL = { "أخضر": "#2e8b3d", "أخضر قاتم": "#1d5a2a", "أسود": "#1b1b1b", "أزرق سماوي": "#7cc6f2", "عنابي": "#7b1e3a", "برتقالي": "#f28c38", "رمادي": "#9a9a9a", "أحمر": "#d42a2a", "أزرق قاتم": "#1f3a7a", "أبيض": "#ffffff", "أزرق": "#2f6fd6", "أصفر": "#f7d417", "بني": "#7a4a22", "زهر": "#f49ac1", "بني قاتم": "#4a2a12", "أسمر": "#9c6b3c", "كاكي": "#b5a46a", "كحلي": "#14234d" };
  const MORSE = { A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.", 0: "-----" };
  const toMorse = (s) => s.toUpperCase().split("").map((c) => (c === " " ? "/" : MORSE[c] || "")).filter(Boolean).join(" ");
  const lgCard = (p) => `<a class="card" style="--c:${lgColor(p.sec)}" href="#guide/${p.id}" dir="rtl" lang="ar">${ic("arrow", "go")}<span class="num">${esc(p.sec.ar)}</span><h3>${esc(p.title)}</h3><p>${esc((p.blocks.find((b) => b.k !== "h") || { t: p.patrols ? "جدول أسماء الطلائع وألوان شارات الكتف" : p.morse ? "جدول المورس مع مترجم تفاعلي" : "" }).t.slice(0, 140))}</p></a>`;
  function guide() {
    return pageHead({ eyebrow: "بوابة القادة · جمعية الكشاف اللبناني", title: "دليل القائد", text: `${arNum(LG_PAGES.length)} صفحة من دليل القائد على بوابة القادة: تاريخ الحركة، الأنظمة، المراسم لكل فرع، والتعليمات التقنية.`, icon: "shield", accent: "#e47534", rtl: true }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap">
        <div class="lg-jump rv">${LG.sections.map((s) => `<a href="#guide/s-${s.key}" style="--c:${lgColor(s)}">${ic(LG_ICON[s.key] || "book")}<span>${esc(s.ar)}<small>${arNum(s.pages.length)} صفحات</small></span></a>`).join("")}</div>
        ${LG.sections.map((s) => `<div class="lg-sec" id="lgs-${s.key}"><div class="section-head"><div><span class="eyebrow" style="color:${lgColor(s)}">${ic(LG_ICON[s.key] || "book")}${esc(s.en)}</span><h2>${esc(s.ar)}</h2></div>${s.age ? `<a class="btn ghost sm" href="#age/${s.age}">${esc(AGE[s.age].name)} ${ic("arrow")}</a>` : ""}</div>
          <div class="grid">${s.pages.map((p) => lgCard(p).replace('class="card', 'class="rv card')).join("")}</div></div>`).join("")}
        <p class="muted">المصدر: دليل القائد على <a href="${esc(LG.source)}" target="_blank" rel="noopener">بوابة قادة جمعية الكشاف اللبناني</a> (يتطلب تسجيل الدخول).</p>
      </div></section>`;
  }
  function guideDetail(id) {
    if (id && id.startsWith("s-")) { setTimeout(() => { const el = document.getElementById("lgs-" + id.slice(2)); if (el) el.scrollIntoView({ behavior: "smooth" }); }, 60); return guide(); }
    const p = LG_PAGES.find((x) => x.id === id); if (!p) return notFound();
    const i = LG_PAGES.indexOf(p), prev = LG_PAGES[i - 1], next = LG_PAGES[i + 1], c = lgColor(p.sec);
    let body = "", list = [];
    const flush = () => { if (list.length) { body += `<ul class="steps">${list.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`; list = []; } };
    p.blocks.forEach((b) => {
      if (b.k === "li") { list.push(b.t.replace(/^(\d+|[١-٩]+)\s*[-.)]\s*/, "")); return; }
      flush();
      if (b.k === "h") body += `<h3>${esc(b.t)}</h3>`;
      else if (b.k === "say") body += `<p class="say"><b style="color:${c}">${esc(b.who)}</b>${esc(b.t)}</p>`;
      else body += `<p>${esc(b.t)}</p>`;
    });
    flush();
    if (p.portalOnly) body += `<div class="callout">${ic("book")}<div>هذه الصفحة منشورة على البوابة كملف (PDF) مع صور. افتحها من <a href="${esc(LG.source)}" target="_blank" rel="noopener">دليل القائد على بوابة القادة</a>.</div></div>`;
    if (p.morse) body += `<p>إشارات المورس الدولية للحروف اللاتينية والأرقام. النقطة (.) إشارة قصيرة، والشرطة (-) إشارة طويلة بثلاثة أضعافها.</p>
      <div class="morse-try"><label for="morse-in">جرّب: اكتب كلمة بالحروف اللاتينية</label><input id="morse-in" dir="ltr" maxlength="40" placeholder="SAIDA" autocomplete="off"><output id="morse-out" dir="ltr">${toMorse("SAIDA")}</output></div>
      <div class="morse-grid" dir="ltr">${Object.entries(MORSE).map(([k, v]) => `<div><b>${k}</b><span>${v.replace(/\./g, "•").replace(/-/g, "—")}</span></div>`).join("")}</div>`;
    if (p.patrols) body += `<div class="table-wrap"><table class="plan-table patrols"><thead><tr><th>الاسم</th><th>اللون الأول</th><th>اللون الثاني</th><th>الشارة</th></tr></thead><tbody>${p.patrols.map(([n, a, b]) => `<tr><td><b>${esc(n)}</b></td><td>${esc(a)}</td><td>${esc(b)}</td><td><span class="ribbon" style="--a:${AR_COL[a] || "#ccc"};--b:${AR_COL[b] || "#ccc"}"></span></td></tr>`).join("")}</tbody></table></div>`;
    return pageHead({ eyebrow: p.sec.ar, title: p.title, text: p.motto || "", icon: LG_ICON[p.sec.key] || "book", accent: c, rtl: true, crumb: ["#guide", "دليل القائد"] }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap"><div class="detail">
        <article class="prose lg-body">${body}</article>
        <aside><div class="panel"><div class="actions" style="margin:0 0 1rem"><button class="btn sm" data-save="lg:${p.id}" data-title="${esc(p.title)}" data-href="#guide/${p.id}" aria-pressed="${isSaved("lg:" + p.id)}">${ic("bookmark")}<span>${isSaved("lg:" + p.id) ? "محفوظة" : "حفظ"}</span></button><button class="btn ghost sm" data-print>${ic("print")}طباعة</button></div>
          <h4>${esc(p.sec.ar)}</h4><ul class="lg-toc">${p.sec.pages.map((x) => `<li><a href="#guide/${x.id}"${x === p ? ' aria-current="page"' : ""}>${esc(x.title)}</a></li>`).join("")}</ul>
          ${p.sec.age ? `<a class="btn ghost sm" style="margin-top:.8rem" href="#age/${p.sec.age}">${esc(AGE[p.sec.age].name)} ${ic("arrow")}</a>` : ""}</div></aside>
      </div>
      <div class="pager">${prev ? `<a href="#guide/${prev.id}">${ic("arrow")}<span><small>السابق</small>${esc(prev.title)}</span></a>` : "<span></span>"}${next ? `<a href="#guide/${next.id}"><span><small>التالي</small>${esc(next.title)}</span>${ic("back")}</a>` : ""}</div>
      </div></section>`;
  }


  // ---------- Yellow Book (Cubs) ----------
  const YB = window.YELLOWBOOK || null;
  const YB_C = "#c9a400", YB_STAGE_ICON = ["paw", "paw", "spark", "star", "star"];
  const AREA_ICON = { "الغابة": "tree", "الكشفية": "compass", "الصحة": "plus", "وطنيات": "globe", "الوطنيات": "globe", "الفنون": "pen" };
  const SERIES_ICON = { "سلسلة الخلق": "leaf", "سلسلة الفنون": "pen", "سلسلة الخدمة": "heart", "سلسلة الرياضة": "run" };
  const ybKey = (st, n) => `lg-yb-${st}-${n}`;
  const ybDone = (s) => s.areas.reduce((a, ar) => a + ar.items.filter((it) => store.get(ybKey(s.id, it.n)) === "1").length, 0);
  const ybTotal = (s) => s.areas.reduce((a, ar) => a + ar.items.length, 0);
  function yellowbook() {
    if (!YB) return notFound();
    const lines = (l) => l.map((x) => `<li>${esc(x)}</li>`).join("");
    const intro = (YB.intro || []).filter((x) => x.lines && x.lines.length && !/السجل|أسماء القادة|المدرسة/.test(x.heading));
    const series = {}; (YB.annexes || []).forEach((a) => { if (a.series) (series[a.series] = series[a.series] || []).push(a); });
    const rules = (YB.annexes || []).find((a) => !a.series && /أوسمة/.test(a.heading));
    return pageHead({ eyebrow: YB.branch, title: "الدفتر الأصفر", text: `${YB.title}. ${arNum(YB.stages.length)} مراحل من المرشح إلى النجمة الثانية، و${arNum((YB.annexes || []).filter((a) => a.series).length)} وسام هواية. أشّر على كل مطلب يُنجزه الجرموز.`, icon: "paw", accent: YB_C, rtl: true, crumb: ["#books", "البرامج"] }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap">
        <div class="yb-intro">${intro.map((x, i) => `<div class="yb-card rv" style="--k:${FUN[i % FUN.length]}"><h3>${esc(x.heading)}</h3><ul class="clean">${lines(x.lines)}</ul></div>`).join("")}</div>
        <h2 class="yb-h">${ic("map")}طريق الجرموز</h2>
        <div class="yb-path">${YB.stages.map((s, i) => `<a class="yb-step rv" href="#yb-${s.id}" style="--d:${i * 0.08}s"><span class="yb-dot">${ic(YB_STAGE_ICON[i] || "star")}</span><b>${esc(s.name)}</b><small><span data-yb-count="${s.id}">${arNum(ybDone(s))}</span> / ${arNum(ybTotal(s))}</small></a>`).join("")}</div>
        ${YB.stages.map((s, i) => { const tot = ybTotal(s), done = ybDone(s);
          return `<div class="yb-stage rv" id="yb-${s.id}"><div class="yb-stage-head"><span class="yb-letter">${esc(s.letter || arNum(i + 1))}</span><div><h2>${esc(s.name)}</h2><div class="yb-bar"><i id="yb-bar-${s.id}" style="width:${tot ? done / tot * 100 : 0}%"></i></div></div></div>
            <div class="yb-areas">${s.areas.map((ar) => `<div class="yb-area"><h3><span class="fun-badge" style="--k:${hue(ar.name)}">${ic(AREA_ICON[ar.name] || "spark")}</span>${esc(ar.name)}</h3>
              <div class="checklist">${ar.items.map((it) => `<label><input type="checkbox" data-yb="${s.id}" data-n="${it.n}"><span><b class="yb-n">${arNum(it.n)}</b> ${esc(it.text)}</span></label>`).join("")}</div></div>`).join("")}</div>
            ${(s.extras || []).map((x) => `<details class="annex"><summary><span class="ico-badge" style="--c:${YB_C}">${ic(iconFor(x.heading) || "book")}</span><div><h3>${esc(x.heading)}</h3></div>${ic("back", "chev")}</summary><div class="annex-body"><ul class="clean">${lines(x.lines || [])}</ul></div></details>`).join("")}
            ${s.message ? `<div class="callout green">${ic("smile")}<div>${esc(s.message)}</div></div>` : ""}
            ${s.signoff ? `<p class="muted yb-sign">${ic("pen")}${esc(s.signoff)} ............ &nbsp; التاريخ ............</p>` : ""}</div>`; }).join("")}
        <h2 class="yb-h" style="margin-top:3rem">${ic("award")}أوسمة الهواية</h2>
        ${rules ? `<div class="callout">${ic("award")}<div>${rules.lines.map(esc).join("<br>")}</div></div>` : ""}
        ${Object.entries(series).map(([name, list]) => `<h3 class="yb-series"><span class="fun-badge" style="--k:${hue(name)}">${ic(SERIES_ICON[name] || "award")}</span>${esc(name)} <small>${arNum(list.length)} أوسمة</small></h3>
          <div class="yb-badges">${list.map((a) => `<details class="yb-badge rv" style="--k:${hue(a.heading)}"><summary><span class="yb-medal">${ic(iconFor(a.heading) || SERIES_ICON[name] || "award")}</span><b>${esc(a.heading)}</b></summary><ul class="clean">${lines(a.lines)}</ul></details>`).join("")}</div>`).join("")}
        <p class="muted" style="margin-top:2rem">${esc(YB.publisher || "")} · ${esc(YB.note || "")}</p>
      </div></section>`;
  }

  let gbLevel = "All";
  function greenbook() {
    const lv = LV(gbLevel);
    const list = SESSIONS.filter((s) => gbLevel === "All" || s.level === gbLevel);
    return pageHead({ eyebrow: "فرع المرشدات والكشافة", title: "الدفتر الأخضر", text: `${arNum(SESSIONS.length)} جلسة تغطي مطالب الدفتر الأخضر من المرشح إلى النسر. كل جلسة تنتهي ببنود يوقّعها القائد.`, icon: "book", accent: "#26a44f", rtl: true, crumb: ["#books", "البرامج"] }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap">
        <a class="bdg-promo rv" href="#badgebook"><span class="bdg-promo-medals">${["award","star","knot","compass"].map((i, n) => `<i style="--n:${n}">${ic(i)}</i>`).join("")}</span><div><b>دفتر الأوسمة</b><span>كل الأوسمة التي يمكن للكشاف أن ينالها ويخيطها على لباسه، مع متتبّع للإنجاز.</span></div>${ic("arrow")}</a>
        <div class="levels" role="group" aria-label="المرحلة">
          <button class="level" data-level="All" aria-pressed="${gbLevel === "All"}"><b>كل المراحل</b><small>${arNum(SESSIONS.length)} جلسة</small></button>
          ${LEVELS.map((l) => `<button class="level" data-level="${esc(l.id)}" aria-pressed="${gbLevel === l.id}"><b>${esc(l.ar)}</b><small>${esc(l.sessions)}</small></button>`).join("")}
        </div>
        ${lv ? `<div class="callout green">${ic("flag")}<div><b>${esc(lv.ar)}</b> · ${esc(lv.about)}<br><b>${esc(lv.lead)}:</b> ${esc(lv.leadText)}</div></div>`
          : `<div class="principles">${(window.GB_PRINCIPLES || []).map(([t, d]) => `<div class="panel rv"><h3>${esc(t)}</h3><p class="muted" style="margin:0">${esc(d)}</p></div>`).join("")}</div>`}
        <div class="grid">${list.map((s) => sessionCard(s).replace('class="card', 'class="rv card')).join("") || `<div class="empty-state">${ic("book")}<p>جاري التحضير…</p></div>`}</div>
      </div></section>`;
  }

  function sessionDetail(id) {
    const s = SESSIONS.find((x) => x.id === id); if (!s) return notFound();
    const i = SESSIONS.indexOf(s), prev = SESSIONS[i - 1], next = SESSIONS[i + 1], lv = LV(s.level);
    const total = s.flow.reduce((n, f) => n + (f.min || 0), 0);
    const done = s.signoff.filter((x, n) => store.get(`lg-check-${s.id}-${n}`) === "1").length;
    return pageHead({ eyebrow: `الجلسة ${arNum(s.num)} · ${lvName(s.level)}${s.group ? " · " + s.group : ""}`, title: s.title, text: s.goal, icon: "book", accent: "#26a44f", rtl: true, crumb: ["#greenbook", "الدفتر الأخضر"] }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap detail"><div>
        <div class="actions" style="margin-bottom:1.2rem">${saveBtn("session:" + s.id, `الجلسة ${arNum(s.num)}: ${s.title}`, "#session/" + s.id, ["حفظ", "محفوظة"])}${printBtn("طباعة")}</div>
        ${s.outline ? `<div class="callout">${ic("spark")}<div>${esc(window.GB_OUTLINE_NOTE || "")}</div></div>` : ""}
        <div class="panel rv"><h3>${ic("clock")}سير الجلسة${total ? ` <span class="muted" style="font-size:.9rem">(${arNum(total)} دقيقة)</span>` : ""}</h3>
          <ol class="flow">${s.flow.map((f) => `<li>${f.min ? `<span class="min">${arNum(f.min)} دقيقة</span>` : ""}<b>${esc(f.title)}</b><p>${esc(f.text)}</p></li>`).join("")}</ol></div>
        ${s.signoff.length ? `<div class="panel rv"><h3>${ic("check")}التحقق والتوقيع</h3><div class="progress" aria-hidden="true"><span id="so-bar" style="width:${done / s.signoff.length * 100}%"></span></div>
          <div class="checklist" data-total="${s.signoff.length}">${s.signoff.map((x, n) => `<label><input type="checkbox" data-check="${s.id}-${n}"><span>${esc(x)}</span></label>`).join("")}</div><p class="muted" style="margin:.8rem 0 0;font-size:.88rem">تُحفظ العلامات على هذا الجهاز فقط.</p></div>` : ""}
        ${s.youth ? `<div class="callout green">${ic("users")}<div><b>القيادة الشبابية:</b> ${esc(s.youth)}</div></div>` : ""}
        ${s.safety ? `<div class="callout red">${ic("shield")}<div><b>السلامة:</b> ${esc(s.safety)}</div></div>` : ""}
        <div class="actions" style="justify-content:space-between;margin-top:1.5rem">${prev ? `<a class="btn ghost sm" href="#session/${prev.id}">${ic("arrow")}${arNum(prev.num)}. ${esc(prev.title)}</a>` : "<span></span>"}${next ? `<a class="btn ghost sm" href="#session/${next.id}">${arNum(next.num)}. ${esc(next.title)}${ic("back")}</a>` : ""}</div>
      </div><aside>
        <div class="panel"><dl class="facts"><dt>المرحلة</dt><dd>${esc(lvName(s.level))}</dd>${s.group ? `<dt>المجموعة</dt><dd>${esc(s.group)}</dd>` : ""}${s.refs ? `<dt>المرجع</dt><dd>${esc(s.refs)}</dd>` : ""}${s.time || s.duration ? `<dt>الوقت</dt><dd>${esc(s.time || fmtDurAr(s.duration))}</dd>` : ""}${lv ? `<dt>المهارة القيادية</dt><dd>${esc(lv.lead)}</dd>` : ""}</dl></div>
        ${s.prepare && s.prepare.length ? `<div class="panel"><h3>التحضير المسبق</h3><ul class="clean">${s.prepare.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
        ${s.materials && s.materials.length ? `<div class="panel"><h3>المواد</h3><ul class="clean">${s.materials.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
      </aside></div></section>`;
  }

  // Red Book: points tracker per requirement, saved on this device
  const rbKey = (a, g, n) => `lg-rb-${a}-${g}-${n}`;
  const annexItems = (a) => a.items ? a.items.map((it) => [0, it]) : (a.groups || []).flatMap((g, gi) => g.items.map((it) => [gi + 1, it]));
  function rbPoints() {
    let earned = 0;
    (RB.annexes || []).forEach((a) => annexItems(a).forEach(([g, it]) => { if (store.get(rbKey(a.n, g, it.n)) === "1") earned += +it.pts || 0; }));
    return earned;
  }
  function redbook() {
    if (!RB || !RB.stages) return pageHead({ eyebrow: "فرع الرائدات والجوالة", title: "الدفتر الأحمر", text: "جاري التحضير…", rtl: true, accent: "#b91111", crumb: ["#books", "البرامج"] });
    const total = (RB.stages || []).reduce((n, s) => n + (+s.units || 0), 0) || 264;
    const earned = rbPoints();
    const itemRow = (a, g, it) => `<label><input type="checkbox" data-rb="${rbKey(a.n, g, it.n)}" data-pts="${+it.pts || 0}"><span><b>${arNum(it.n)}.</b> ${esc(it.text).replace(/\n/g, "<br>")}</span>${it.must ? `<span class="must">إجباري</span>` : ""}${it.sea ? `<span class="tag">بحري</span>` : ""}<span class="pts">${arNum(it.pts)} وحدات</span></label>`;
    return pageHead({ eyebrow: `${RB.branch || "فرع الرائدات والجوالة"} · ${arNum(RB.ages || "16–18")}`, title: RB.title || "الدفتر الأحمر", text: (RB.aims && RB.aims.length) ? "منهاج الرائدات والجوالة: المراحل والملاحق وكل المطالب مع وحداتها." : "", icon: "book", accent: "#b91111", rtl: true, crumb: ["#books", "البرامج"] }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap">
        <div class="panel rv" style="margin-bottom:1.5rem"><div class="section-head" style="margin:0 0 .4rem"><h3 style="margin:0">${ic("target")}تقدّم الجوال</h3><b id="rb-earned" style="font-family:var(--display);font-size:1.4rem;color:#b91111">${arNum(earned)} / ${arNum(total)}</b></div>
          <div class="progress"><span id="rb-bar" style="width:${Math.min(100, earned / total * 100)}%;background:linear-gradient(90deg,#b91111,#e5484d)"></span></div><p class="muted" style="margin:0;font-size:.9rem">علّم المطالب المنجزة في الملاحق أدناه لتُجمع الوحدات. تُحفظ على هذا الجهاز فقط.</p></div>
        <div class="grid wide" style="margin-bottom:1.5rem">
          ${RB.aims && RB.aims.length ? `<div class="panel rv"><h3>${ic("flag")}أهداف المنهاج</h3><ul class="clean">${RB.aims.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
          ${RB.outcomes && RB.outcomes.length ? `<div class="panel rv"><h3>${ic("check")}يستطيع الجوال / الرائدة</h3><ul class="clean">${RB.outcomes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
        </div>
        ${RB.howItWorks && RB.howItWorks.length ? `<div class="callout">${ic("compass")}<div>${RB.howItWorks.map(esc).join("<br>")}</div></div>` : ""}
        <h2 style="margin-top:2rem">المراحل</h2>
        <div class="grid" style="margin-bottom:1rem">${RB.stages.map((s, i) => `<div class="panel rv" style="border-top:5px solid #b91111"><span class="num">${arNum(i + 1)}</span><h3>${esc(s.name)}</h3><p class="muted" style="margin:0 0 .6rem">${esc(s.duration)} · <b style="color:#b91111">${arNum(s.units)} وحدة</b></p>${s.breakdown && s.breakdown.length ? `<ul class="clean">${s.breakdown.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${s.notes && s.notes.length ? `<p class="muted" style="margin:.6rem 0 0;font-size:.9rem">${s.notes.map(esc).join("<br>")}</p>` : ""}</div>`).join("")}</div>
        ${RB.unitsTable && RB.unitsTable.rows ? `<div class="panel rv" style="overflow-x:auto;margin-bottom:2rem"><table class="plan-table"><thead><tr>${RB.unitsTable.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${RB.unitsTable.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}${RB.unitsTable.totalRow ? `<tr style="background:#fdeeee">${RB.unitsTable.totalRow.map((c) => `<td><b>${esc(c)}</b></td>`).join("")}</tr>` : ""}</tbody></table></div>` : ""}
        <h2>الملاحق والمطالب</h2>
        ${(RB.annexes || []).slice().sort((a, b) => a.n - b.n).map((a) => { const items = annexItems(a); const sum = items.reduce((n, [, it]) => n + (+it.pts || 0), 0);
          return `<details class="annex rv"><summary><span class="ico-badge" style="--c:#b91111">${arNum(a.n)}</span><div><h3>${esc(a.title)}</h3><span class="mini">${arNum(items.length)} مطلباً · ${arNum(sum)} وحدة</span></div>${ic("back", "chev")}</summary><div class="annex-body">
            ${a.intro ? `<p class="muted">${esc(a.intro)}</p>` : ""}
            ${a.items ? `<div class="checklist">${a.items.map((it) => itemRow(a, 0, it)).join("")}</div>` : (a.groups || []).map((g, gi) => `<h3 style="margin:1.2rem 0 .4rem">${esc(g.title)}</h3><div class="checklist">${g.items.map((it) => itemRow(a, gi + 1, it)).join("")}</div>`).join("")}
          </div></details>`; }).join("")}
      </div></section>`;
  }

  // ---------- games ----------
  const gf = { cat: "", age: "", space: "", q: "" };
  function games() {
    return pageHead({ eyebrow: "لعب بهدف", title: "الألعاب", crumb: ["#resources", "الموارد"], text: `${arNum(GAMES.length)} لعبة في ${arNum(CATS.length)} فئات، ولكل لعبة تغيير يجعلها جديدة.`, icon: "dice", accent: "#7c5cff", rtl: true }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap">
      <div class="cats" role="group" aria-label="Categories">
        <button class="cat" style="--c:#161616" data-cat="" aria-pressed="${!gf.cat}"><span class="ico-badge">${ic("dice")}</span><b>كل الألعاب</b><small>${arNum(GAMES.length)}</small></button>
        ${CATS.map((c) => `<button class="cat" style="--c:${c.c}" data-cat="${esc(c.id)}" aria-pressed="${gf.cat === c.id}"><span class="ico-badge">${ic(c.icon)}</span><b>${esc(c.name)}</b><small>${arNum(GAMES.filter((g) => g.type === c.id).length)} ألعاب</small></button>`).join("")}
      </div>
      <div id="cat-intro"></div>
      <div class="filters"><input id="gf-q" class="grow" type="search" placeholder="ابحث بالاسم أو المهارة…" value="${esc(gf.q)}" aria-label="Filter games">
        <select id="gf-age" aria-label="Age group"><option value="">كل الأعمار</option>${AGES.map((a) => `<option value="${a.id}" ${gf.age === a.id ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select>
        <select id="gf-space" aria-label="Where"><option value="">أي مكان</option><option value="indoor" ${gf.space === "indoor" ? "selected" : ""}>في الداخل</option><option value="outdoor" ${gf.space === "outdoor" ? "selected" : ""}>في الخارج</option></select>
        <button class="btn sm" id="gf-random">${ic("dice")}Surprise me</button><span class="result-count" id="gf-count"></span></div>
      <div class="grid" id="game-grid"></div></div></section>`;
  }
  const filteredGames = () => { const q = gf.q.toLowerCase(); return GAMES.filter((g) => (!gf.cat || g.type === gf.cat) && (!gf.age || g.ages.includes(gf.age)) && (!gf.space || (gf.space === "indoor" ? g.space !== "outdoor" : g.space !== "indoor")) && (!q || (g.title + " " + g.learn + " " + g.how.join(" ")).toLowerCase().includes(q))); };
  function drawGames() {
    const grid = document.getElementById("game-grid"); if (!grid) return;
    const list = filteredGames(), c = CAT[gf.cat];
    document.getElementById("cat-intro").innerHTML = c ? `<div class="cat-intro" style="--c:${c.c}"><span class="ico-badge">${ic(c.icon)}</span><p><b>${esc(c.name)}.</b> ${esc(c.text)}</p></div>` : "";
    grid.innerHTML = list.map(gameCard).join("") || `<div class="empty-state">${ic("search")}لا توجد ألعاب مطابقة. خفّف الفلاتر.</div>`;
    grid.classList.remove("reveal-anim"); void grid.offsetWidth; grid.classList.add("reveal-anim");
    document.getElementById("gf-count").textContent = `${arNum(list.length)} لعبة`;
    document.querySelectorAll(".cat").forEach((b) => b.setAttribute("aria-pressed", b.dataset.cat === gf.cat));
  }

  function gameDetail(id) {
    const g = GAMES.find((x) => x.id === id); if (!g) return notFound();
    const c = CAT[g.type] || CATS[0];
    const similar = GAMES.filter((x) => x.id !== g.id && x.type === g.type).slice(0, 3);
    return pageHead({ eyebrow: c.name, title: g.title, text: g.learn, icon: c.icon, accent: c.c, crumb: ["#games", "الألعاب"], rtl: true }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap detail"><div>
        <div class="actions" style="margin-bottom:1.2rem">${saveBtn("game:" + g.id, g.title, "#game/" + g.id)}${printBtn()}<a class="btn ghost sm" href="#lab/remix?game=${g.id}">${ic("shuffle")}Remix this game</a></div>
        <div class="panel rv"><h3>طريقة اللعب</h3><ol class="steps">${g.how.map((x) => `<li><span>${esc(x)}</span></li>`).join("")}</ol></div>
        <div class="callout rv">${ic("shuffle")}<div><b>تغيير ممتع:</b> ${esc(g.twist)}</div></div>
        <div class="callout green rv">${ic("target")}<div><b>ماذا يتعلّمون:</b> ${esc(g.learn)}</div></div>
        ${similar.length ? `<h3 style="margin-top:2rem">المزيد من ${esc(c.name)}</h3><div class="grid">${similar.map(gameCard).join("")}</div>` : ""}
      </div><aside>
        <div class="panel timer" style="--c:${c.c}"><h3 style="justify-content:center">${ic("clock")}مؤقّت اللعبة</h3><div class="timer-face" id="t-face">${g.time}:00</div><div class="timer-ring"><span id="t-bar" style="background:${c.c}"></span></div>
          <div class="actions" style="justify-content:center"><button class="btn sm" id="t-go" data-min="${g.time}">${ic("play")}Start</button><button class="btn ghost sm" id="t-reset">${ic("reset")}Reset</button></div></div>
        <div class="panel"><dl class="facts"><dt>الوقت</dt><dd>${esc(g.timeAr || arNum(g.time) + " د")}</dd><dt>اللاعبون</dt><dd>${esc(g.players)}</dd><dt>المكان</dt><dd>${esc(g.spaceAr || g.space)}</dd><dt>المواد</dt><dd>${esc(g.materials)}</dd></dl>
          <div style="margin-top:1rem;display:flex;flex-wrap:wrap;gap:.35rem">${g.ages.map((x) => AGE[x] ? `<a class="tag" style="background:${AGE[x].color};color:${AGE[x].ink};text-decoration:none" href="#age/${x}">${esc(AGE[x].name)}</a>` : "").join("")}</div></div>
      </aside></div></section>`;
  }

  // game timer
  const timer = { left: 0, total: 0, id: null };
  function tick() {
    timer.left = Math.max(0, timer.left - 1);
    const f = document.getElementById("t-face"), b = document.getElementById("t-bar");
    if (!f) { clearInterval(timer.id); timer.id = null; return; }
    f.textContent = `${Math.floor(timer.left / 60)}:${String(timer.left % 60).padStart(2, "0")}`;
    b.style.width = (timer.left / timer.total * 100) + "%";
    if (!timer.left) { clearInterval(timer.id); timer.id = null; f.classList.add("done"); whistle(); const go = document.getElementById("t-go"); go.innerHTML = ic("play") + "Start"; toast("انتهى الوقت!", "clock"); }
  }
  function whistle() { try { const A = new (window.AudioContext || window.webkitAudioContext)(); [0, .35].forEach((t) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = 2200; o.connect(g); g.connect(A.destination); g.gain.setValueAtTime(.15, A.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, A.currentTime + t + .3); o.start(A.currentTime + t); o.stop(A.currentTime + t + .3); }); } catch (e) {} }

  // ---------- songs ----------
  let songType = "book", songQ = "";
  const songNorm = (t) => (t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase();
  const songList = () => SONGS.filter((s) => (songType === "book" ? s.book : !s.book) && (!songQ || songNorm(s.title + " " + s.lyrics).includes(songNorm(songQ))));
  function drawSongs() { const l = songList(), g = document.getElementById("song-grid"); if (!g) return;
    document.getElementById("song-count").textContent = songType === "book" ? `${arNum(l.length)} صرخة` : `${l.length} songs`;
    g.innerHTML = l.length ? l.map(songCard).join("") : `<div class="empty">${ic("search")}<p>لا شيء بهذا الاسم. جرّب كلمة أخرى.</p></div>`; }
  function songs() {
    const nb = SONGS.filter((s) => s.book).length, ne = SONGS.length - nb;
    return pageHead({ eyebrow: "كتاب الصرخات", title: "الأناشيد والصرخات", crumb: ["#resources", "الموارد"], text: `${arNum(nb)} صرخة وأنشودة من كتاب الصرخات، للحلقة والمخيم والسمر. ابحث بكلمة تتذكرها، أو دع الموقع يختار لك.`, icon: "music", accent: "#0e9aa7", rtl: true }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap">
        <div class="song-tools">
          <label class="song-search">${ic("search")}<input id="song-q" type="search" placeholder="ابحث: الضفادع، يا قائد، النار…" value="${esc(songQ)}" aria-label="ابحث في الصرخات"></label>
          <button type="button" class="btn" id="song-random">${ic("shuffle")}صرخة عشوائية</button>
        </div>
        <div class="filters"><div class="seg"><button data-songtype="book" aria-pressed="${songType === "book"}">كتاب الصرخات (${arNum(nb)})</button>${ne ? `<button data-songtype="en" aria-pressed="${songType === "en"}">بالإنكليزية (${arNum(ne)})</button>` : ""}</div><span class="result-count" id="song-count"></span></div>
        <div class="grid reveal-anim" id="song-grid"></div>
        ${YELL_BOOK.credits ? `<p class="muted" style="margin-top:2rem">${ic("pen")}${esc(YELL_BOOK.credits)}</p>` : ""}
      </div></section>`;
  }
  function songDetail(id) {
    const s = SONGS.find((x) => x.id === id); if (!s) return notFound();
    if (s.book) {
      const book = SONGS.filter((x) => x.book), i = book.indexOf(s), prev = book[i - 1], next = book[i + 1];
      const body = s.lyrics.split(/\n\s*\n/).map((st) => `<div class="yell-stanza">${st.split("\n").map((l) => /^اللازمة/.test(l.trim()) ? `<p class="yell-chorus">${esc(l)}</p>` : `<p>${esc(l)}</p>`).join("")}</div>`).join("");
      return pageHead({ eyebrow: `صرخة رقم ${arNum(s.num)} · كتاب الصرخات`, title: s.title, icon: "mic", accent: FUN[s.num % FUN.length], crumb: ["#songs", "الأناشيد والصرخات"], rtl: true }) +
        `<section class="section" dir="rtl" lang="ar"><div class="wrap" style="max-width:860px">
          <div class="actions" style="margin-bottom:1.2rem">${saveBtn("song:" + s.id, s.title, "#song/" + s.id)}<button type="button" class="btn ghost" id="yell-big">${ic("flame")}وضع السمر</button>${printBtn()}</div>
          <div class="yell-sheet rv" id="yell-sheet" style="--c:${FUN[s.num % FUN.length]}"><span class="yell-num big">${arNum(s.num)}</span>${body}</div>
          ${s.note ? `<div class="callout rv">${ic("hand")}<div>${esc(s.note)}</div></div>` : ""}
          <div class="yell-nav">${next ? `<a class="btn" href="#song/${next.id}">${ic("arrow")}التالية: ${esc(next.title)}</a>` : "<span></span>"}${prev ? `<a class="btn ghost" href="#song/${prev.id}">السابقة: ${esc(prev.title)}${ic("back")}</a>` : ""}</div>
        </div></section>`;
    }
    return pageHead({ eyebrow: `${s.type} · ${s.origin}`, title: s.title, icon: s.type === "Yell" ? "mic" : "music", accent: "#0e9aa7", crumb: ["#songs", "Songs & yells"] }) +
      `<section class="section"><div class="wrap detail"><div>
        <div class="actions" style="margin-bottom:1.2rem">${saveBtn("song:" + s.id, s.title, "#song/" + s.id)}${printBtn()}</div>
        <div class="lyrics rv">${esc(s.lyrics)}</div>
        ${s.actions ? `<div class="callout rv">${ic("hand")}<div><b>How to lead it:</b> ${esc(s.actions)}</div></div>` : ""}
      </div><aside><div class="panel"><dl class="facts"><dt>Type</dt><dd>${esc(s.type)}</dd><dt>Origin</dt><dd>${esc(s.origin)}</dd></dl></div></aside></div></section>`;
  }

  // ---------- toolkit ----------
  const toolkit = () => pageHead({ eyebrow: "للقادة", title: "عدّة القائد", crumb: ["#resources", "الموارد"], text: "أدلة قصيرة وعملية لإدارة الاجتماعات وقيادة الطلائع والحفاظ على سلامة الجميع والاهتمام بنفسك.", icon: "tool", accent: "#f28c38", rtl: true }) +
    `<section class="section" dir="rtl" lang="ar"><div class="wrap"><div class="grid">${TOOLS.map((t) => toolCard(t).replace('class="card', 'class="rv card')).join("")}</div></div></section>`;
  function toolDetail(id) {
    const t = TOOLS.find((x) => x.id === id); if (!t) return notFound();
    return pageHead({ eyebrow: t.tag, title: t.title, text: t.intro, icon: "tool", accent: "#f28c38", crumb: ["#toolkit", "عدّة القائد"], rtl: true }) +
      `<section class="section" dir="rtl" lang="ar"><div class="wrap" style="max-width:800px">
        <div class="actions" style="margin-bottom:1.2rem">${saveBtn("tool:" + t.id, t.title, "#tool/" + t.id)}${printBtn()}</div>
        <div class="panel rv"><ol class="steps">${t.points.map((p) => `<li><span>${esc(p)}</span></li>`).join("")}</ol></div>
        <div class="callout green rv">${ic("spark")}<div><b>نصيحة:</b> ${esc(t.tip)}</div></div></div></section>`;
  }

  // ---------- Idea Lab ----------
  const LAB = [["meeting", "puzzle", "Meeting builder", "#f28c38", "بنّاء الاجتماع"], ["spark", "dice", "Spark machine", "#7c5cff", "آلة الأفكار"], ["theme", "flag", "Theme night", "#e5484d", "سهرة بموضوع"], ["remix", "shuffle", "Game remixer", "#26a44f", "تجديد لعبة"],
    ["term", "calendar", "Term planner", "#3b4a8f", "مخطط الفصل"], ["reflect", "chat", "Reflection deck", "#0e9aa7", "بطاقات التأمل"], ["rainy", "umbrella", "Rainy-day rescue", "#5b7fa3", "يوم ماطر"], ["service", "heart", "Service project", "#b91111", "مشروع خدمة"]];
  let labState = {};
  const ageOptions = (sel) => AGES.map((a) => `<option value="${a.id}" ${sel === a.id ? "selected" : ""}>${esc(a.name)} (${esc(a.range)})</option>`).join("");
  function lab(tab, params) {
    tab = LAB.some((l) => l[0] === tab) ? tab : "meeting";
    labState = { tab, params };
    const t = LAB.find((l) => l[0] === tab);
    const blurb = { meeting: "اختر الوحدة والمدة، واحصل على خطة اجتماع كاملة بالتوقيت: ألعاب، نشيد، فقرة مهارة وسؤال تأمل.", spark: "أدِر الآلة، ثم اضغط على أي بطاقة لتثبيتها وأدِر الباقي.", theme: "عالم قصصي لاجتماع أو مخيم كامل: الفكرة، اللوازم وأسماء الطلائع.", remix: "خذ لعبة يعرفها أفرادك واجعلها جديدة.", term: "حوّل مستوى من الدفتر الأخضر إلى خطة فصل أسبوعاً بأسبوع.", reflect: "اقلب البطاقة لسؤال جديد تختم به اجتماعك.", rainy: "تغيّر الطقس؟ إليك ما تفعله في الداخل الآن.", service: "فكرة مشروع خدمة مجتمعية مع خطوات تخطيطه مع الطليعة." }[tab];
    return pageHead({ eyebrow: "Idea Lab", title: "مختبر الأفكار", text: "مولّدات تمزج ألعاب الدليل وأناشيده وجلساته وأفكاره في خطط جاهزة لاجتماع الليلة.", icon: "spark", accent: "#f28c38" }) +
      `<section class="section"><div class="wrap">
        <a class="ai-banner" href="chat.html?lab=${tab}"><span class="ico-badge" style="--c:#f28c38">${ic("spark")}</span><span><b>New: the Idea Lab with AI</b><small>Knot AI builds these ideas for you from the site's games, yells and books.</small></span>${ic("arrow")}</a>
        <div class="lab-tabs" role="tablist">${LAB.map(([id, i, name, c]) => `<button role="tab" style="--c:${c}" data-lab="${id}" aria-selected="${tab === id}"><span class="ico-badge">${ic(i)}</span>${name}</button>`).join("")}</div>
        <div class="lab-grid" dir="rtl" lang="ar"><div class="panel"><h3><span class="ico-badge" style="--c:${t[3]};width:34px;height:34px">${ic(t[1])}</span>${t[4]}</h3><p class="muted">${blurb}</p>${labControls(tab, params)}</div>
        <div class="panel out" id="lab-out" aria-live="polite"><div class="empty">${ic(t[1])}<p>اضغط الزر لتوليد فكرة.</p></div></div></div>
      </div></section>`;
  }
  function labControls(tab, p) {
    const age = (p && p.get("age")) || "scouts";
    const go = (i, label) => `<button class="btn" data-gen style="width:100%">${ic(i)}${label}</button>`;
    const ageField = `<label class="field"><span>الوحدة</span><select id="l-age">${ageOptions(age)}</select></label>`;
    switch (tab) {
      case "meeting": return `${ageField}<label class="field"><span>المدة</span><select id="l-len"><option value="60">ساعة</option><option value="90">ساعة ونصف</option><option value="120" selected>ساعتان (السبت ٣–٥)</option></select></label>
        <label class="field"><span>الموضوع</span><select id="l-theme"><option value="random">مفاجأة</option><option value="none">بلا موضوع</option>${IDEAS.themes.map((t, i) => `<option value="${i}">${esc(t.name)}</option>`).join("")}</select></label>
        <label class="field"><span>المكان</span><select id="l-space"><option value="">داخلي وخارجي</option><option value="indoor">داخلي فقط</option></select></label>${go("spark", "Build my meeting")}`;
      case "spark": return go("dice", "Spin");
      case "theme": return ageField + go("flag", "New theme");
      case "remix": { const gid = p && p.get("game"); return `<label class="field"><span>اللعبة</span><select id="l-game"><option value="">لعبة عشوائية</option>${CATS.map((c) => `<optgroup label="${esc(c.name)}">${GAMES.filter((g) => g.type === c.id).map((g) => `<option value="${g.id}" ${gid === g.id ? "selected" : ""}>${esc(g.title)}</option>`).join("")}</optgroup>`).join("")}</select></label>${go("shuffle", "Remix it")}`; }
      case "term": return `<label class="field"><span>مستوى الدفتر الأخضر</span><select id="l-level">${LEVELS.map((l) => `<option value="${esc(l.id)}">${esc(l.ar)}</option>`).join("")}</select></label>
        <label class="field"><span>عدد أسابيع الفصل</span><select id="l-weeks"><option value="8">٨</option><option value="10" selected>١٠</option><option value="12">١٢</option><option value="14">١٤</option></select></label>${go("calendar", "Plan the term")}`;
      case "reflect": return ageField + go("chat", "Next question");
      case "rainy": return `${ageField}<label class="field"><span>الوقت المتاح</span><select id="l-len"><option value="30">٣٠ دقيقة</option><option value="60" selected>ساعة</option><option value="90">ساعة ونصف</option></select></label>${go("umbrella", "Rescue me")}`;
      case "service": return ageField + go("heart", "Give me a project");
    }
    return "";
  }
  const outActions = (title) => `<div class="actions no-print" style="margin-top:1.2rem"><button class="btn ghost sm" data-gen>${ic("reset")}Again</button><button class="btn ghost sm" data-save-idea="${esc(title)}">${ic("bookmark")}Save to My kit</button>${printBtn()}</div>`;
  const val = (id) => { const el = document.getElementById(id); return el ? el.value : ""; };
  const sparkLocks = {}, sparkCur = {};
  const sLink = (s) => `<a href="#session/${s.id}">${arNum(s.num)}. ${esc(s.title)}</a>`;
  const dq = (m) => `${arNum(m)} د`;

  function generate() {
    const out = document.getElementById("lab-out"); if (!out) return;
    const tab = labState.tab; let html = "";
    if (tab === "meeting") {
      const age = val("l-age"), len = +val("l-len"), indoor = val("l-space") === "indoor", a = AGE[age];
      const th = val("l-theme") === "none" ? null : val("l-theme") === "random" ? pick(IDEAS.themes) : IDEAS.themes[+val("l-theme")];
      const ok = (g) => !indoor || g.space !== "outdoor";
      const active = pick(gamesFor(age, (g) => ok(g) && ["Active", "Icebreaker", "Wide game"].includes(g.type))) || pick(GAMES.filter(ok));
      const challenge = pick(gamesFor(age, (g) => ok(g) && ["Team challenge", "Skills", "Wide game", "Night game"].includes(g.type) && g !== active)) || pick(GAMES.filter(ok));
      const quiet = pick(gamesFor(age, (g) => g.type === "Quiet")) || GAMES.find((g) => g.id === "pass-squeeze");
      const opener = pick(songsFor(age, (s) => (s.book || ["Yell", "Action", "Repeat after me"].includes(s.type)))) || SONGS[0];
      const closer = pick(songsFor(age, (s) => ["Campfire", "Quiet", "Round"].includes(s.type) && s.id !== "anthems-note")) || SONGS[0];
      const gb = age === "scouts" ? pick(SESSIONS.filter((s) => !s.outline && s.duration && s.duration <= 120)) : null;
      const ybItem = age === "cubs" && YB ? (() => { const st = pick(YB.stages), ar = pick(st.areas), it = pick(ar.items); return { st, ar, it }; })() : null;
      const rbItem = (age === "pioneers" || age === "rovers") && RB && RB.annexes ? (() => { const an = pick(RB.annexes); const it = pick(annexItems(an))[1]; return { an, it }; })() : null;
      const f = len / 120, t = (m) => Math.max(5, Math.round(m * f / 5) * 5);
      const skill = gb ? `الدفتر الأخضر ${sLink(gb)}: نفّذ الخطوات الأساسية للجلسة.`
        : ybItem ? `<a href="#yellowbook">الدفتر الأصفر</a>، ${esc(ybItem.st.name)} (${esc(ybItem.ar.name)}): اعمل على المطلب ${arNum(ybItem.it.n)} «${esc(ybItem.it.text)}».`
        : rbItem ? `<a href="#redbook">الدفتر الأحمر</a>، ${esc(rbItem.an.title)}: اعمل على المطلب ${arNum(rbItem.it.n)} «${esc(rbItem.it.text.slice(0, 90))}${rbItem.it.text.length > 90 ? "…" : ""}» (${arNum(rbItem.it.pts)} وحدات).`
        : `علّم <b>${esc(pick(IDEAS.skills))}</b> بطريقة: اشرح، أرِ، وجّه، دعهم يطبّقون. ${a.id === "beavers" ? "قسّمها إلى فقرات من ٥ دقائق." : "يساعد الأكبر سناً في التعليم."}`;
      const rows = [
        [t(10), "الافتتاح", `حدوة، العلم، تفقد الحضور. افتتح بـ <a href="#song/${opener.id}">${esc(opener.title)}</a>.${th ? ` مدخل القصة: <i>${esc(th.hook)}</i>` : ""}`],
        [t(15), "تنشيط", `<a href="#game/${active.id}">${esc(active.title)}</a>: ${esc(active.how[0])}`],
        [t(40), "فقرة المهارة", skill],
        [t(15), "وقت الطليعة", th ? `تأخذ الطلائع أسماء الموضوع: ${th.patrols.map(esc).join("، ")}. خطّطوا للتحدي وتمرّنوا على الصيحات.` : "زوايا الطلائع: عمل على الأوسمة، تخطيط الأسبوع القادم، صيحة الطليعة."],
        [t(25), "التحدي", `<a href="#game/${challenge.id}">${esc(challenge.title)}</a>، مع تغيير: ${esc(pick(IDEAS.twists))}`],
        [t(10), "تهدئة", `<a href="#game/${quiet.id}">${esc(quiet.title)}</a>، ثم أنشدوا <a href="#song/${closer.id}">${esc(closer.title)}</a>.`],
        [t(5), "تأمل وختام", `اسأل: «${esc(pick(IDEAS.reflections))}» ثم الإعلانات وصيحة الوحدة.`]];
      let clock = 0;
      html = `<span class="eyebrow"><span class="dot" style="background:${a.color}"></span>${esc(a.name)} · ${dq(len)}</span><h2>${th ? esc(th.name) : "خطة الاجتماع"}</h2>
        ${th ? `<p class="muted"><b>اللوازم:</b> ${esc(th.props)}</p>` : ""}
        <table class="plan-table"><thead><tr><th>الوقت</th><th>الفقرة</th><th>ماذا يحدث</th></tr></thead><tbody>
        ${rows.map(([m, b, w]) => { const s = clock; clock += m; return `<tr><td>${arNum(s)}–${arNum(clock)}′</td><td><b>${b}</b></td><td>${w}</td></tr>`; }).join("")}</tbody></table>
        <div class="callout green">${ic("flag")}<div><b>تذكّر مع ${esc(a.name)}:</b> ${esc(pick(a.leaderTips))}</div></div>${outActions(`خطة اجتماع: ${th ? th.name : a.name}`)}`;
    }
    if (tab === "spark") {
      ["missions", "settings", "twists", "rewards"].forEach((k) => { if (!sparkLocks[k]) sparkCur[k] = pick(IDEAS[k]); });
      const lab = { missions: "المهمة", settings: "المكان", twists: "المفاجأة", rewards: "الجائزة" };
      html = `<h2>تحدّيك</h2><div class="slot">${Object.keys(lab).map((k) => `<div data-lock="${k}" role="button" tabindex="0" class="${sparkLocks[k] ? "locked" : ""}" aria-pressed="${!!sparkLocks[k]}"><small>${lab[k]}<span>${sparkLocks[k] ? "مثبّتة" : "اضغط للتثبيت"}</span></small><b>${esc(sparkCur[k])}</b></div>`).join("")}</div>
        <p style="font-size:1.15rem">على الطلائع <b>${esc(sparkCur.missions)}</b> ${esc(sparkCur.settings)}. ${esc(sparkCur.twists)} الطليعة الفائزة تحصل على ${esc(sparkCur.rewards)}.</p>${outActions("فكرة: " + sparkCur.missions)}`;
    }
    if (tab === "theme") {
      const age = val("l-age"), th = pick(IDEAS.themes), gs = shuffle(gamesFor(age)).slice(0, 3), s = pick(songsFor(age)) || SONGS[0];
      html = `<span class="eyebrow">سهرة بموضوع · ${esc(AGE[age].name)}</span><h2>${esc(th.name)}</h2>
        <div class="callout">${ic("flag")}<div><b>المدخل:</b> ${esc(th.hook)}</div></div>
        <dl class="facts"><dt>اللوازم</dt><dd>${esc(th.props)}</dd><dt>أسماء الطلائع</dt><dd>${th.patrols.map(esc).join(" · ")}</dd><dt>النشيد</dt><dd><a href="#song/${s.id}">${esc(s.title)}</a></dd></dl>
        <h3 style="margin-top:1.2rem">ألعاب بثوب القصة</h3><ul class="clean">${gs.map((g) => `<li><a href="#game/${g.id}">${esc(g.title)}</a> تصبح «${esc(pick(IDEAS.missions))}» في عالم ${esc(th.name)}.</li>`).join("")}</ul>
        <h3 style="margin-top:1.2rem">الختام</h3><p>على الطلائع ${esc(pick(IDEAS.missions))} ${esc(pick(IDEAS.settings))}. الفائزون يحصلون على ${esc(pick(IDEAS.rewards))}.</p>${outActions("موضوع: " + th.name)}`;
    }
    if (tab === "remix") {
      const g = GAMES.find((x) => x.id === val("l-game")) || pick(GAMES), tw = shuffle(IDEAS.twists).slice(0, 2), th = pick(IDEAS.themes);
      html = `<span class="eyebrow">نسخة جديدة من</span><h2><a href="#game/${g.id}">${esc(g.title)}</a></h2>
        <div class="slot"><div><small>العبها</small><b>${esc(pick(IDEAS.settings))}</b></div><div><small>القصة</small><b>${esc(th.name)}</b></div><div><small>تغيير القاعدة</small><b>${esc(tw[0])}</b></div></div>
        <p><b>قاعدة إضافية:</b> ${esc(tw[1])}</p><p><b>التغيير الأصلي:</b> ${esc(g.twist)}</p><p class="muted">القواعد الأساسية: ${esc(g.how.join(" "))}</p>${outActions("نسخة: " + g.title)}`;
    }
    if (tab === "term") {
      const lvl = val("l-level"), weeks = +val("l-weeks"), ss = SESSIONS.filter((s) => s.level === lvl), service = pick(IDEAS.service), plan = []; let si = 0;
      for (let w = 1; w <= weeks; w++) {
        if (w === 1) plan.push([w, "ليلة الانطلاق", `مجلس العرفاء يضع أهداف المستوى. لعبة: ${esc(pick(GAMES).title)}.`]);
        else if (w === Math.ceil(weeks / 2) + 1) plan.push([w, "عمل خدمة", `${esc(service)}. الطليعة تخطط له.`]);
        else if (w === weeks - 1) plan.push([w, "مخيم أو رحلة", "طبّقوا مهارات الفصل في مخيم نهاية أسبوع أو رحلة نهارية."]);
        else if (w === weeks) plan.push([w, "مراجعة واحتفال", "مراجعة: ما نجح وما يجب تحسينه. التوقيعات، الشارات، سمر."]);
        else if (si < ss.length) plan.push([w, `الجلسة ${arNum(ss[si].num)}`, sLink(ss[si++])]);
        else { const g = pick(GAMES.filter((x) => x.type === "Skills" || x.type === "Team challenge")); plan.push([w, "استدراك المهارات", `أعيدوا اختبار البنود غير الموقّعة، ثم <a href="#game/${g.id}">${esc(g.title)}</a>.`]); }
      }
      const left = ss.length - si;
      html = `<span class="eyebrow">${esc(lvName(lvl))} · ${arNum(weeks)} أسابيع</span><h2>خطة الفصل</h2>
        <table class="plan-table"><thead><tr><th>الأسبوع</th><th>المحور</th><th>الخطة</th></tr></thead><tbody>${plan.map(([w, f, p]) => `<tr><td>${arNum(w)}</td><td><b>${esc(f)}</b></td><td>${p}</td></tr>`).join("")}</tbody></table>
        ${left > 0 ? `<div class="callout">${ic("calendar")}<div>${arNum(left)} جلسات لم تتّسع في هذا الفصل. انقلها إلى الفصل القادم أو اختر أسابيع أكثر.</div></div>` : ""}${outActions(`خطة فصل: ${lvName(lvl)}`)}`;
    }
    if (tab === "reflect") {
      const q = pick(IDEAS.reflections), a = AGE[val("l-age")];
      const adapt = a && (a.id === "beavers" || a.id === "cubs") ? "للأصغر سناً: إبهام للأعلى أو للأسفل أولاً، ثم ادعُ واحداً أو اثنين ليشرحوا." : "دوروا في الحلقة مع عصا الكلام؛ يحق لكل فرد أن يمرّر مرة واحدة.";
      out.innerHTML = `<div class="flip" id="flip" role="button" tabindex="0" aria-label="اقلب البطاقة"><div class="flip-in"><div class="flip-face flip-front">${ic("chat")} اضغط للكشف</div><div class="flip-face flip-back">${esc(q)}</div></div></div><p class="muted" style="text-align:center;margin-top:1rem">${esc(adapt)}</p>${outActions("سؤال تأمل: " + q)}`;
      setTimeout(() => { const f = document.getElementById("flip"); if (f) f.classList.add("on"); }, 80); return;
    }
    if (tab === "rainy") {
      const age = val("l-age"), len = +val("l-len"), chosen = []; let used = 0;
      for (const g of shuffle(gamesFor(age, (g) => g.space !== "outdoor"))) if (used + g.time <= len) { chosen.push(g); used += g.time; }
      html = `<span class="eyebrow">${esc(AGE[age].name)} · ${dq(len)} في الداخل</span><h2>خطة يوم ماطر</h2>
        <ol class="flow">${chosen.map((g) => `<li><span class="min">${dq(g.time)} · ${esc((CAT[g.type] || {}).name || g.type)}</span><b><a href="#game/${g.id}">${esc(g.title)}</a></b><p>${esc(g.how[0])}</p></li>`).join("")}</ol>
        ${used < len ? `<p><b>املأ آخر ${dq(len - used)} بـ:</b> ${esc(pick(IDEAS.rainy))}.</p>` : ""}${outActions("خطة يوم ماطر")}`;
    }
    if (tab === "service") {
      const a = AGE[val("l-age")], idea = pick(IDEAS.service), small = a.id === "beavers" || a.id === "cubs";
      html = `<span class="eyebrow">خدمة · ${esc(a.name)}</span><h2>${esc(idea)}</h2><ol class="flow">
          <li><b>اسأل</b><p>${small ? "يختار القادة المكان؛ اسأل الأطفال لماذا مساعدة الآخرين مهمة." : "تدرس الطليعة حاجات الحي (الدفتر الأخضر، الجلسة ٢٢) وتتفق على أن المشروع يستحق."}</p></li>
          <li><b>خطّط</b><p>${small ? "اصنعوا معاً ملصقات أو لائحة مهام بسيطة." : "من، ماذا، متى، الأذونات، المواد، تقييم المخاطر، الميزانية."}</p></li>
          <li><b>نفّذ</b><p>${small ? "فقرة قصيرة واحدة (٤٥ دقيقة) بنتيجة واضحة ومرئية." : "نفّذوا المشروع. لكل فرد دور؛ وأحدهم هو المراسل."}</p></li>
          <li><b>شارك</b><p>صور للأهل ولصفحة الفوج، وشكر للجهة الشريكة.</p></li>
          <li><b>تأمل</b><p>«${esc(pick(IDEAS.reflections))}»</p></li></ol>
        <div class="callout green">${ic("heart")}<div><b>المهارة القيادية:</b> ${small ? "الاهتمام بالآخرين: عمل خير كل يوم." : "الخدمة: الطليعة تخطط وتنفّذ عملها المجتمعي بنفسها."}</div></div>${outActions("خدمة: " + idea)}`;
    }
    out.innerHTML = `<div class="reveal-anim">${html}</div>`;
  }

  // ---------- saved & search ----------
  // ---------- My team: leader accounts and each unit's shared records (stored in the site's database, see api/account.js) ----------
  const LOCAL_TEAM_KEY = "lk-team-v1"; // where the first, device-only version saved members
  const TEAM_UNITS = [
    { id: "beavers", name: "القنادس", color: "#da6bff", book: "beavers" },
    { id: "cubs", name: "الزهرات والجراميز", color: "#e0c400", book: "cubs" },
    { id: "boyscouts", name: "الكشافة", color: "#26a44f", book: "scouts" },
    { id: "girlscouts", name: "المرشدات", color: "#1f8a5a", book: "scouts" },
    { id: "pioneers", name: "الرائدات", color: "#b91111", book: "pioneers" },
    { id: "rovers", name: "الجوالة", color: "#8f1d1d", book: "rovers" },
    { id: "leaders", name: "القادة", color: "#0d4a38", book: "" }, // admins only: the group's leaders, split by unit
  ];
  const unitOf = (id) => TEAM_UNITS.find((u) => u.id === id);
  const unitName = (id) => (id === "group" ? "قيادة الفوج" : (unitOf(id) || {}).name || "");
  let account; // undefined = not checked yet, null = signed out, object = signed-in leader
  let acctError = "", team = { units: [], members: [], meetings: [], patrols: {} }, teamLoaded = false;
  let teamTab = "dashboard", teamEdit = null, teamQ = "", teamUnit = "", teamScope = "all", attDate = "", authMode = "login", teamSort = ["name", 1], teamBusy = false;
  const api = async (action, method, data) => {
    const r = await fetch("/api/account?action=" + action, { method: method || "GET", credentials: "same-origin", headers: data ? { "Content-Type": "application/json" } : {}, body: data ? JSON.stringify(data) : undefined });
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { const err = new Error(j.message || j.error || "تعذّر الاتصال بالخادم. تحقق من الإنترنت."); err.code = j.error; err.status = r.status; throw err; }
    return j;
  };
  const localTeam = () => { try { const t = JSON.parse(localStorage.getItem(LOCAL_TEAM_KEY)); return t && Array.isArray(t.members) && t.members.length ? t : null; } catch (e) { return null; } };
  async function loadAccount() {
    try { account = (await api("me")).leader; acctError = ""; }
    catch (e) { account = null; acctError = e.code === "no_database" ? "setup" : e.message; }
    if (account && account.approved) await Promise.all([loadTeam(), loadAnn()]);
    teamRedraw();
  }
  async function loadTeam() {
    try {
      const t = await api("team&unit=" + encodeURIComponent(account && account.all ? teamScope : ""));
      team = { units: t.units || [], members: t.members || [], meetings: t.meetings || [], patrols: t.patrols || {} }; teamLoaded = true; acctError = "";
    } catch (e) { if (e.status === 401) account = null; else if (e.status === 403) { acctError = e.message; teamLoaded = true; } else toast(e.message, "x"); }
  }
  // Every change goes to the server; on failure the team is reloaded so the screen matches what's saved.
  async function sync(fn, okMsg) {
    teamBusy = true;
    try { await fn(); if (okMsg) toast(okMsg); }
    catch (e) { if (e.status === 401) { account = null; toast("تم تسجيل خروجك. ادخل من جديد.", "x"); } else { toast(e.message, "x"); await loadTeam(); } }
    teamBusy = false; teamRedraw();
  }

  const singleUnit = () => (team.units.length === 1 ? team.units[0] : "");
  const todayISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const ageOf = (dob) => { if (!dob) return null; const b = new Date(dob), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--; return a >= 0 && a < 120 ? a : null; };
  const LEADER_ROLES = ["قائد الفوج", "مساعد قائد الفوج", "قائد وحدة", "مساعد قائد وحدة", "قائد الإدارة", "مساعد قائد الإدارة"];
  const SCOUT_UNITS = TEAM_UNITS.filter((u) => u.id !== "leaders");
  const isLd = (unit) => unit === "leaders";
  const levelsFor = (unit) => { if (isLd(unit)) return LEADER_ROLES; const u = unitOf(unit), p = u ? unitPath(u.book) : null; return p ? p.steps.map((s) => s[0]) : []; };
  const patrolsOf = (unit) => (team.patrols && Array.isArray(team.patrols[unit]) ? team.patrols[unit] : []);
  const fmtDate = (iso, short) => iso ? new Date(iso + "T12:00:00").toLocaleDateString("ar-LB-u-nu-latn", short ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" }) : "";
  const daysToBirthday = (dob) => { if (!dob) return null; const n = new Date(); n.setHours(0, 0, 0, 0); const b = new Date(dob + "T00:00:00"); let next = new Date(n.getFullYear(), b.getMonth(), b.getDate()); if (next < n) next = new Date(n.getFullYear() + 1, b.getMonth(), b.getDate()); return Math.round((next - n) / 864e5); };
  const activeMembers = () => team.members.filter((m) => m.active !== false);
  const meetingsSorted = () => team.meetings.slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  const eligible = (m, x) => (!x.unit || x.unit === m.unit) && (!m.joined || x.date >= m.joined);
  function attOf(m) { const ms = team.meetings.filter((x) => eligible(m, x)); return ms.length ? Math.round(ms.filter((x) => x.present.includes(m.id)).length / ms.length * 100) : null; }
  const missedRecent = (m, n) => { const ms = meetingsSorted().filter((x) => eligible(m, x)).slice(0, n); return ms.length === n && ms.every((x) => !x.present.includes(m.id)); };
  const tbar = (label, n, max, c) => `<div class="tm-bar"><span title="${label}">${label}</span><i><b style="width:${max ? Math.max(4, n / max * 100) : 0}%;background:${c || "var(--pine-3)"}"></b></i><em>${n}</em></div>`;
  const pct = (v) => (v == null ? "–" : v + "%");
  const PATROL_COLORS = ["#e47534", "#c28a00", "#26a44f", "#3b4a8f", "#e5484d", "#0e9aa7", "#7c5cff", "#da6bff"];
  const newId = () => "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const unitOpts = (sel, list) => (list || TEAM_UNITS).map((u) => `<option value="${u.id}"${u.id === sel ? " selected" : ""}>${esc(u.name)}</option>`).join("");

  // ----- sign up / log in -----
  function authScreen() {
    if (acctError === "setup") return `<div class="tm-auth panel"><h2>${ic("shield")}يجري تجهيز الحسابات</h2><p class="muted">قاعدة بيانات القادة غير متصلة بعد. عُد قريباً.</p></div>`;
    const su = authMode === "signup";
    return `<div class="tm-auth-wrap">
      <div class="tm-auth-side"><span class="eyebrow">${ic("team")}لقادة فوج صيدا الأول</span><h2>فريقك في جيبك.</h2>
        <ul class="tm-perks"><li>${ic("users")}<span><b>أفراد وحدتك جاهزون</b>كل قادة الوحدة يرون الملفات نفسها ويعملون عليها معاً.</span></li>
        <li>${ic("check")}<span><b>الحضور بثوانٍ</b>علّم من حضر، واعرف من يتغيّب.</span></li>
        <li>${ic("target")}<span><b>لوحة متابعة لوحدتك</b>المراحل، الطلائع، أعياد الميلاد ونسب الحضور.</span></li>
        <li>${ic("shield")}<span><b>محمي</b>لا يرى أحد أفراد وحدتك إلا قادتها ومدير الموقع.</span></li></ul></div>
      <form class="tm-auth panel" id="tm-auth" novalidate>
        <div class="seg tm-auth-tabs"><button type="button" data-auth="login" aria-pressed="${!su}">تسجيل الدخول</button><button type="button" data-auth="signup" aria-pressed="${su}">إنشاء حساب</button></div>
        ${su ? `<label class="field"><span>اسمك</span><input id="au-name" autocomplete="name" required dir="auto"></label>
        <label class="field"><span>وحدتك</span><select id="au-unit" required><option value="">اختر…</option>${unitOpts("", SCOUT_UNITS)}</select></label>` : ""}
        <label class="field"><span>البريد الإلكتروني</span><input id="au-email" type="email" autocomplete="email" required dir="ltr"></label>
        <label class="field"><span>كلمة المرور${su ? " (٨ أحرف على الأقل)" : ""}</span><input id="au-pw" type="password" autocomplete="${su ? "new-password" : "current-password"}" required minlength="${su ? 8 : 1}" dir="ltr"></label>
        ${su ? `<label class="field"><span>رمز الفوج (من قائد الفوج)</span><input id="au-code" autocomplete="off" dir="ltr" placeholder="للدخول فوراً"></label>` : ""}
        <p class="tm-auth-err" id="au-err" role="alert" ${acctError && acctError !== "setup" ? "" : "hidden"}>${esc(acctError && acctError !== "setup" ? acctError : "")}</p>
        <button class="btn" type="submit" style="width:100%">${su ? ic("plus") + "أنشئ حسابي" : ic("arrow") + "دخول"}</button>
        <p class="muted tm-auth-note">${su ? "مع رمز الفوج ترى أفراد وحدتك فوراً. بدونه ينتظر حسابك موافقة المدير. تُحفظ كلمة المرور مشفّرة فلا يستطيع أحد قراءتها." : "نسيت كلمة المرور؟ اطلب من مدير الموقع مساعدتك في إعادة تعيينها."}</p>
      </form></div>`;
  }
  const waitScreen = (msg) => `<div class="tm-auth panel" style="max-width:560px;margin:auto"><h2>${ic("clock")}حسابك جاهز تقريباً</h2><p>${esc(msg || "حسابك بانتظار موافقة المدير. ستظهر لك أفراد وحدتك فور الموافقة.")}</p><div class="actions"><button class="btn sm" data-team="recheck">${ic("reset")}تحقّق مجدداً</button><button class="btn sm ghost" data-team="logout">${ic("back")}تسجيل الخروج</button></div></div>`;

  // ----- dashboard -----
  function chartAttendance() {
    const act = activeMembers(), byDate = {};
    team.meetings.forEach((x) => { (byDate[x.date] = byDate[x.date] || []).push(x); });
    const dates = Object.keys(byDate).sort().slice(-10);
    if (!dates.length) return `<p class="muted">سجّل الحضور في اجتماعاتك لترى المنحنى هنا.</p>`;
    return `<div class="tm-cols">${dates.map((d) => { let tot = 0, n = 0; byDate[d].forEach((x) => { tot += act.filter((m) => eligible(m, x)).length; n += x.present.filter((id) => act.some((m) => m.id === id)).length; }); const p = tot ? Math.round(n / tot * 100) : 0;
      return `<button class="tm-col" data-att-date="${d}" title="${fmtDate(d)}: ${n} من ${tot}"><em>${p}%</em><i><b style="height:${Math.max(3, p)}%"></b></i><small>${fmtDate(d, true)}</small></button>`; }).join("")}</div>`;
  }
  function chartAges(ms) {
    const ages = ms.map((m) => ageOf(m.dob)).filter((a) => a != null);
    if (!ages.length) return `<p class="muted">أضف تواريخ الميلاد لترى الأعمار.</p>`;
    const min = Math.min(...ages), max = Math.max(...ages), counts = {}; ages.forEach((a) => { counts[a] = (counts[a] || 0) + 1; });
    const top = Math.max(...Object.values(counts));
    return `<div class="tm-cols ages">${Array.from({ length: max - min + 1 }, (_, i) => min + i).map((a) => `<div class="tm-col"><em>${counts[a] || ""}</em><i><b style="height:${(counts[a] || 0) / top * 100}%"></b></i><small>${a}</small></div>`).join("")}</div>`;
  }
  const countBy = (ms, f, empty) => { const o = {}; ms.forEach((m) => { const k = f(m) || empty; o[k] = (o[k] || 0) + 1; }); return o; };
  const bars = (o, c) => { const max = Math.max(1, ...Object.values(o)); return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => tbar(esc(k), n, max, c)).join(""); };
  function teamDashboard() {
    const ms = activeMembers();
    if (!ms.length) return `${importBanner()}<div class="empty-state">${ic("users")}<p>لا أفراد بعد. أضف أول كشاف لتبدأ متابعة فريقك.</p><button class="btn" data-team="add">${ic("plus")}إضافة فرد</button></div>`;
    const ages = ms.map((m) => ageOf(m.dob)).filter((a) => a != null);
    const recent = meetingsSorted().slice(0, 8 * Math.max(1, team.units.length));
    const slots = recent.reduce((a, x) => a + ms.filter((m) => eligible(m, x)).length, 0);
    const rate = slots ? Math.round(recent.reduce((a, x) => a + x.present.filter((id) => ms.some((m) => m.id === id)).length, 0) / slots * 100) : null;
    const bdays = birthdaysThisMonth(ms);
    const multi = team.units.length > 1;
    const byUnit = TEAM_UNITS.map((u) => [u, ms.filter((m) => m.unit === u.id).length]).filter(([, n]) => n);
    const watch = ms.filter((m) => missedRecent(m, 3));
    const missing = ms.filter((m) => !m.dob || !(m.phone || m.parent_phone) || !m.level);
    const health = ms.filter((m) => m.health);
    return `${importBanner()}<div class="tm-stats">
        <div class="tm-stat"><span>${ic("users")}</span><b>${ms.length}</b><small>الأفراد الناشطون</small></div>
        <div class="tm-stat"><span>${ic("calendar")}</span><b>${ages.length ? (ages.reduce((a, b) => a + b, 0) / ages.length).toFixed(1) : "–"}</b><small>متوسط العمر</small></div>
        <div class="tm-stat"><span>${ic("check")}</span><b>${pct(rate)}</b><small>نسبة الحضور الأخيرة</small></div>
        <div class="tm-stat"><span>${ic("star")}</span><b>${bdays.length}</b><small>أعياد ميلاد هذا الشهر</small></div>
      </div>
      <div class="tm-grid">
        <div class="panel span2 tm-bday"><div class="tm-ph"><h3>${ic("star")}أعياد الميلاد في ${monthName()}</h3><span class="muted">${bdays.length ? bdays.length + " " + (bdays.length === 1 ? "عيد" : "أعياد") : ""}</span></div>${bdayList(bdays, multi)}</div>
        <div class="panel span2"><div class="tm-ph"><h3>منحنى الحضور</h3>${singleUnit() ? `<button class="btn sm ghost" data-team-tab="attendance">${ic("check")}تسجيل الحضور</button>` : ""}</div>${chartAttendance()}</div>
        <div class="panel"><h3>الأعمار</h3>${chartAges(ms)}</div>
        ${multi ? `<div class="panel"><h3>حسب الوحدة</h3>${byUnit.map(([u, n]) => tbar(esc(u.name), n, Math.max(...byUnit.map((x) => x[1])), u.color)).join("")}</div>` : ""}
        <div class="panel"><h3>${isLd(singleUnit()) ? "حسب المنصب" : "حسب المرحلة"}</h3>${bars(countBy(ms, (m) => m.level ? (multi ? unitName(m.unit) + " · " : "") + m.level : "", "بلا مرحلة"))}</div>
        <div class="panel"><h3>${isLd(singleUnit()) ? "حسب الوحدة" : "حسب الطليعة"}</h3>${bars(countBy(ms, (m) => m.patrol ? (multi ? unitName(m.unit) + " · " : "") + m.patrol : "", "بلا طليعة"), "var(--ember)")}</div>
        <div class="panel"><h3>حسب الجنس</h3>${bars(countBy(ms, (m) => m.gender, "غير محدد"), "#3b4a8f")}</div>
        <div class="panel"><h3>فصائل الدم</h3>${bars(countBy(ms, (m) => m.blood, "غير معروفة"), "#e5484d")}</div>
        <div class="panel"><h3>بحاجة لمتابعة</h3>${watch.length ? `<p class="muted">غاب عن آخر ٣ اجتماعات:</p><ul class="tm-list">${watch.map((m) => `<li><button data-team-open="${m.id}">${esc(m.name)}</button><span dir="ltr">${esc(m.parent_phone || m.phone || "لا رقم محفوظ")}</span></li>`).join("")}</ul>` : `<p class="muted">${recent.length >= 3 ? "الجميع حضر اجتماعاً واحداً على الأقل من آخر ٣ اجتماعات." : "بعد تسجيل حضور ٣ اجتماعات، يظهر هنا من يتكرر غيابه."}</p>`}
          ${missing.length ? `<p class="muted" style="margin-top:.8rem">معلومات ناقصة (${missing.length}):</p><ul class="tm-list">${missing.slice(0, 6).map((m) => `<li><button data-team-open="${m.id}">${esc(m.name)}</button><span>${[!m.dob && "تاريخ الميلاد", !m.level && "المرحلة", !(m.phone || m.parent_phone) && "الهاتف"].filter(Boolean).join("، ")}</span></li>`).join("")}</ul>` : ""}</div>
        <div class="panel"><h3>ملاحظات صحية</h3>${health.length ? `<ul class="tm-list">${health.map((m) => `<li><button data-team-open="${m.id}">${esc(m.name)}</button><span dir="auto">${esc(m.health)}</span></li>`).join("")}</ul>` : `<p class="muted">لا حساسية أو أدوية مسجّلة.</p>`}</div>
      </div>`;
  }
  // Birthdays in the current calendar month, by day. dob is "YYYY-MM-DD".
  const monthName = () => new Date().toLocaleDateString("ar-LB", { month: "long" });
  const birthdaysThisMonth = (ms) => { const n = new Date(), mo = n.getMonth() + 1;
    return ms.filter((m) => m.dob && +String(m.dob).slice(5, 7) === mo).map((m) => [m, +String(m.dob).slice(8, 10)]).sort((a, b) => a[1] - b[1]); };
  const bdayList = (bdays, multi) => { const today = new Date().getDate();
    return bdays.length ? `<ul class="tm-bdays">${bdays.map(([m, day]) => { const u = unitOf(m.unit), when = day === today ? "today" : day < today ? "past" : "soon", turns = (ageOf(m.dob) || 0) + (when === "soon" ? 1 : 0);
      return `<li class="${when}" style="--c:${u ? u.color : "var(--pine)"}"><span class="bd-day"><b>${day}</b><small>${esc(monthName())}</small></span><button data-team-open="${m.id}">${esc(m.name)}</button><span class="bd-meta">${when === "today" ? "🎉 اليوم" : when === "past" ? "مضى" : "بعد " + (day - today) + (day - today === 1 ? " يوم" : " أيام")} · ${turns ? "يتمّ " + turns : ""}${multi && u ? " · " + esc(u.name) : ""}</span></li>`; }).join("")}</ul>`
      : `<p class="muted">لا أعياد ميلاد في ${monthName()}. تأكد من إدخال تاريخ الميلاد لكل فرد.</p>`; };
  function importBanner() {
    const lt = localTeam(); if (!lt) return "";
    return `<div class="callout tm-import">${ic("up")}<div><b>${lt.members.length} أفراد محفوظون على هذا الجهاز</b> من قبل إنشاء الحسابات. أضفهم إلى وحدتك.</div><button class="btn sm" data-team="import-local">أضفهم</button><button class="btn sm ghost" data-team="dismiss-local">ليس الآن</button></div>`;
  }

  // ----- members -----
  function memberForm(m) {
    const fixed = !account.all;
    m = m || { unit: singleUnit() || account.unit || "boyscouts", active: true };
    const lv = levelsFor(m.unit), pts = patrolsOf(m.unit);
    const f = (label, input, wide) => `<label class="field${wide ? " wide" : ""}"><span>${label}</span>${input}</label>`;
    const txt = (id, v, ph, type, dir) => `<input id="tm-${id}" type="${type || "text"}" value="${esc(v || "")}" ${ph ? `placeholder="${esc(ph)}"` : ""} dir="${dir || "auto"}">`;
    const sel = (id, v, opts) => `<select id="tm-${id}"><option value="">غير محدد</option>${opts.concat(v && !opts.includes(v) ? [v] : []).map((o) => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
    return `<form class="panel tm-form" id="tm-form" data-id="${m.id || ""}">
      <h3>${m.id ? "تعديل الفرد" : "إضافة فرد"}</h3>
      <div class="tm-fields">
        ${f("الاسم الكامل *", `<input id="tm-name" required maxlength="160" value="${esc(m.name || "")}" dir="auto" placeholder="مثلاً: أحمد خالد">`)}
        ${f("تاريخ الميلاد", txt("dob", m.dob, "", "date"))}
        ${f("الوحدة", `<select id="tm-unit"${fixed ? " disabled" : ""}>${unitOpts(m.unit, fixed ? TEAM_UNITS.filter((u) => u.id === m.unit) : TEAM_UNITS)}</select>`)}
        ${f("الجنس", sel("gender", m.gender, ["ذكر", "أنثى"]))}
        ${f(isLd(m.unit) ? "المنصب" : "المرحلة الكشفية", sel("level", m.level, lv))}
        ${f(isLd(m.unit) ? "وحدة القائد" : "الطليعة", `<select id="tm-patrol"><option value="">${isLd(m.unit) ? "بلا وحدة" : "بلا طليعة"}</option>${pts.concat(m.patrol && !pts.includes(m.patrol) ? [m.patrol] : []).map((p) => `<option${p === m.patrol ? " selected" : ""}>${esc(p)}</option>`).join("")}</select>`)}
        ${f("هاتف الفرد", txt("phone", m.phone, "", "tel", "ltr"))}
        ${f("البريد الإلكتروني", txt("email", m.email, "", "email", "ltr"))}
        ${f("وليّ الأمر", sel("parent_type", m.parent_type, ["الأم", "الأب"]))}
        ${f("اسم وليّ الأمر", txt("parent", m.parent))}
        ${f("هاتف وليّ الأمر", txt("parent_phone", m.parent_phone, "", "tel", "ltr"))}
        ${f("فصيلة الدم", sel("blood", m.blood, ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]))}
        ${f("الجنسية", txt("nationality", m.nationality))}
        ${f("تاريخ الانتساب", txt("joined", m.joined, "", "date"))}
        ${f("الأوسمة المكتسبة", txt("badges", m.badges, "افصل بينها بفاصلة"), true)}
        ${f("ملاحظات صحية (حساسية، أدوية)", txt("health", m.health), true)}
        ${f("ملاحظات", `<textarea id="tm-notes" rows="2" dir="auto">${esc(m.notes || "")}</textarea>`, true)}
        <label class="tm-check"><input type="checkbox" id="tm-active"${m.active !== false ? " checked" : ""}> فرد ناشط</label>
      </div>
      ${m.id ? memberStats(m) : ""}
      <div class="actions"><button class="btn" type="submit">${ic("check")}${m.id ? "حفظ التعديلات" : "إضافة فرد"}</button><button class="btn ghost" type="button" data-team="cancel">إلغاء</button>${m.id ? `<button class="btn ghost tm-del" type="button" data-team-del="${m.id}">${ic("x")}حذف</button>` : ""}</div>
    </form>`;
  }
  function memberStats(m) {
    const ms = meetingsSorted().filter((x) => eligible(m, x)).slice(0, 12).reverse();
    if (!ms.length) return "";
    return `<div class="tm-mstats"><b>الحضور: ${pct(attOf(m))}</b><span class="tm-dots">${ms.map((x) => `<i class="${x.present.includes(m.id) ? "in" : ""}" title="${fmtDate(x.date)}"></i>`).join("")}</span><small class="muted">آخر ${ms.length} اجتماعات</small></div>`;
  }
  const SORTS = { name: (m) => String(m.name || "").toLowerCase(), age: (m) => ageOf(m.dob) ?? -1, unit: (m) => unitName(m.unit), level: (m) => m.level || "", patrol: (m) => m.patrol || "", att: (m) => attOf(m) ?? -1 };
  function teamMembers() {
    const q = teamQ.trim().toLowerCase(), [sk, sd] = teamSort, multi = team.units.length > 1;
    const list = team.members.filter((m) => (!teamUnit || m.unit === teamUnit) && (!q || [m.name, m.patrol, m.level, m.parent, m.badges, m.phone, m.parent_phone, m.nationality].join(" ").toLowerCase().includes(q)))
      .sort((a, b) => (a.active === false) - (b.active === false) || (SORTS[sk](a) > SORTS[sk](b) ? sd : SORTS[sk](a) < SORTS[sk](b) ? -sd : 0));
    const th = (k, t) => `<th><button data-sort="${k}" aria-sort="${sk === k ? (sd > 0 ? "ascending" : "descending") : "none"}">${t}${sk === k ? (sd > 0 ? " ▲" : " ▼") : ""}</button></th>`;
    const tel = (p) => p ? `<a href="tel:${esc(p.replace(/[^\d+]/g, ""))}" data-stop>${esc(p)}</a>` : "–";
    return `${teamEdit !== null ? memberForm(team.members.find((m) => m.id === teamEdit)) : ""}
      <div class="filters"><input id="tm-q" class="grow" type="search" placeholder="ابحث بالاسم، الطليعة، المرحلة، الوسام، الهاتف…" value="${esc(teamQ)}" aria-label="Search members">
        ${multi ? `<select id="tm-unit-f" aria-label="Unit"><option value="">كل الوحدات</option>${unitOpts(teamUnit, TEAM_UNITS.filter((u) => team.units.includes(u.id)))}</select>` : ""}
        <button class="btn sm" data-team="add">${ic("plus")}إضافة فرد</button><span class="result-count">${list.length} من ${team.members.length}</span></div>
      ${list.length ? `<div class="tm-table"><table><thead><tr>${th("name", "الاسم")}${th("age", "العمر")}${multi ? th("unit", "الوحدة") : ""}${th("level", isLd(singleUnit()) ? "المنصب" : "المرحلة")}${th("patrol", isLd(singleUnit()) ? "الوحدة" : "الطليعة")}${th("att", "الحضور")}<th>هاتف وليّ الأمر</th></tr></thead><tbody>
        ${list.map((m) => { const u = unitOf(m.unit), a = ageOf(m.dob), at = attOf(m); return `<tr data-team-open="${m.id}" class="${m.active === false ? "off" : ""}" style="--c:${u ? u.color : "var(--pine)"}" tabindex="0">
          <td><span class="tm-av">${esc((m.name || "?").trim().charAt(0))}</span><b dir="auto">${esc(m.name)}</b>${m.active === false ? ` <span class="tag gray">غير ناشط</span>` : ""}${m.health ? ` <span class="tm-flag" title="${esc(m.health)}">${ic("heart")}</span>` : ""}</td>
          <td>${a != null ? a : "–"}</td>${multi ? `<td>${u ? esc(u.name) : "–"}</td>` : ""}<td dir="auto">${esc(m.level || "–")}</td><td dir="auto">${esc(m.patrol || "–")}</td>
          <td>${at == null ? "–" : `<span class="tm-pct"><i style="width:${at}%"></i></span>${at}%`}</td><td dir="ltr">${tel(m.parent_phone || m.phone)}</td></tr>`; }).join("")}
      </tbody></table></div>` : `<div class="empty-state">${ic("users")}<p>${team.members.length ? "لا نتائج." : "لا أفراد بعد."}</p></div>`}`;
  }
  const pickUnitNote = () => `<div class="empty-state">${ic("flag")}<p>اختر وحدة من القائمة في الأعلى لتسجيل الحضور أو تعديل الطلائع.</p></div>`;

  // ----- patrols -----
  let patQ = ""; // Patrols page search
  const patItem = (m) => { const a = ageOf(m.dob), at = attOf(m), q = [m.name, m.level, m.patrol].join(" ").toLowerCase();
    return `<li data-drag-id="${m.id}" data-q="${esc(q)}"${patQ && !q.includes(patQ) ? " hidden" : ""}><button data-team-open="${m.id}"><span class="tm-av">${esc((m.name || "?").trim().charAt(0))}</span><span class="tm-pm"><b dir="auto">${esc(m.name)}</b><small dir="auto">${[a != null ? a + " سنة" : "", m.level].filter(Boolean).map(esc).join(" · ") || "&nbsp;"}</small></span>${at != null ? `<em>${at}%</em>` : ""}</button></li>`; };
  const byName = (a, b) => String(a.name).localeCompare(String(b.name));
  function teamPatrols() {
    const unit = singleUnit(); if (!unit) return pickUnitNote();
    const ms = activeMembers(), names = patrolsOf(unit);
    const groups = names.map((p, i) => [p, ms.filter((m) => m.patrol === p), PATROL_COLORS[i % PATROL_COLORS.length]]);
    [...new Set(ms.map((m) => m.patrol).filter((p) => p && !names.includes(p)))].forEach((p) => groups.push([p, ms.filter((m) => m.patrol === p), "#777777"]));
    const none = ms.filter((m) => !m.patrol).sort(byName);
    const avg = (list) => { const v = list.map(attOf).filter((x) => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
    const placed = ms.length - none.length;
    const html = `<details class="panel tm-patrol-edit"${names.length ? "" : " open"}><summary><b>${isLd(unit) ? "وحدات القادة" : "طلائع " + esc(unitName(unit))}:</b> ${names.map(esc).join("، ") || "لا طلائع بعد"} <span class="tm-link">تعديل</span></summary>
        <form id="tm-patrols-form"><label class="field"><span>اكتب كل طليعة في سطر</span><textarea id="tm-patrols" rows="4" dir="auto">${esc(names.join("\n"))}</textarea></label><button class="btn sm" type="submit">${ic("check")}حفظ الطلائع</button></form></details>
      <div class="tm-pat-bar">
        <label class="tm-psearch">${ic("search")}<input id="tm-psearch" type="search" placeholder="ابحث عن فرد بالاسم…" value="${esc(patQ)}" autocomplete="off" aria-label="ابحث عن فرد"></label>
        <div class="tm-pat-progress" title="${placed} من ${ms.length} في طلائع"><span><b>${placed}</b> / ${ms.length} في طلائع</span><i><b style="width:${ms.length ? placed / ms.length * 100 : 0}%"></b></i></div>
      </div>
      <p class="muted tm-dnd-hint">${ic("hand")}اسحب الاسم وأفلته في طليعته، أو على الشريط الذي يظهر أسفل الشاشة. على الهاتف: اضغط مطوّلاً على الاسم حتى يرتفع، ثم اسحب.</p>
      <p class="muted tm-pnone" id="tm-pnone" hidden>لا أحد بهذا الاسم.</p>
      <div class="tm-pat-layout">
        <aside class="tm-patrol tm-unassigned" style="--c:#9a9a9a" data-drop-patrol="">
          <div class="tm-patrol-top"><span class="tm-patrol-ic">${ic("users")}</span><div><b>بلا طليعة</b><small>${none.length ? none.length + " بانتظار طليعة" : "الجميع في طلائع 🎉"}</small></div></div>
          ${none.length ? `<ul class="tm-un-list">${none.map(patItem).join("")}</ul>` : `<p class="muted tm-empty">كل الأفراد في طلائع. اسحب أي فرد إلى هنا لإخراجه من طليعته.</p>`}
        </aside>
        <div class="tm-patrols">${groups.map(([p, list, c]) => `<div class="tm-patrol" style="--c:${c}" data-drop-patrol="${esc(p)}">
          <div class="tm-patrol-top"><span class="tm-patrol-ic">${ic("flag")}</span><div><b dir="auto">${esc(p)}</b><small>${list.length} أفراد${avg(list) != null ? " · حضور " + avg(list) + "%" : ""}</small></div></div>
          ${list.length ? `<ul>${list.sort(byName).map(patItem).join("")}</ul>` : `<p class="muted tm-empty">أفلت الأفراد هنا.</p>`}
        </div>`).join("")}</div>
      </div>`;
    return isLd(unit) ? ldWords(html) : html;
  }
  const LD_WORDS = [["كل الأفراد في طلائع. اسحب أي فرد إلى هنا لإخراجه من طليعته.", "كل القادة في وحدات. اسحب أي قائد إلى هنا لإخراجه من وحدته."], ["الجميع في طلائع", "الجميع في وحدات"], ["اكتب كل طليعة في سطر", "اكتب كل وحدة في سطر"], ["حفظ الطلائع", "حفظ الوحدات"], ["ابحث عن فرد بالاسم…", "ابحث عن قائد بالاسم…"], ["في طلائع", "في وحدات"], ["بانتظار طليعة", "بانتظار وحدة"], ["الجميع في طلائع", "الجميع في وحدات"], ["بلا طليعة", "بلا وحدة"], ["أفلت الأفراد هنا.", "أفلت القادة هنا."], ["وأفلته في طليعته", "وأفلته في وحدته"], ["لا أحد بهذا الاسم.", "لا قائد بهذا الاسم."]];
  const ldWords = (html) => LD_WORDS.reduce((h, [a, b]) => h.split(a).join(b), html);
  function patFilter() { // filter the names in place, so typing never loses focus
    let shown = 0;
    document.querySelectorAll("#team-root [data-drag-id]").forEach((li) => { const ok = !patQ || li.dataset.q.includes(patQ); li.hidden = !ok; if (ok) shown++; });
    document.querySelectorAll("#team-root .tm-patrol").forEach((c) => c.classList.toggle("tm-pmatch", !!patQ && !!c.querySelector("[data-drag-id]:not([hidden])")));
    const n = document.getElementById("tm-pnone"); if (n) n.hidden = !patQ || shown > 0;
  }

  // ----- attendance -----
  function teamAttendance() {
    const unit = singleUnit(); if (!unit) return pickUnitNote();
    attDate = attDate || todayISO();
    const meet = team.meetings.find((x) => x.date === attDate);
    const ms = activeMembers().sort((a, b) => String(a.patrol || "").localeCompare(String(b.patrol || "")) || String(a.name).localeCompare(String(b.name)));
    const present = new Set(meet ? meet.present : []);
    return `<div class="tm-att-grid"><div class="panel tm-att">
        <div class="filters"><label class="field" style="margin:0"><span>تاريخ الاجتماع</span><input type="date" id="tm-date" value="${attDate}"></label>
          <button class="btn sm ghost" data-team="all-in">${ic("check")}الجميع حاضر</button><span class="result-count" id="tm-att-n">${present.size} / ${ms.length} حاضر</span></div>
        ${ms.length ? `<div class="tm-roll">${ms.map((m) => `<label class="tm-roll-i"><input type="checkbox" data-att="${m.id}"${present.has(m.id) ? " checked" : ""}><span dir="auto">${esc(m.name)}</span><small dir="auto">${esc(m.patrol || "")}</small></label>`).join("")}</div>
          <div class="actions"><button class="btn" data-team="save-att">${ic("check")}${meet ? "تحديث الحضور" : "حفظ الحضور"}</button>${meet ? `<button class="btn ghost" data-team="del-att">${ic("x")}حذف هذا الاجتماع</button>` : ""}</div>` : `<p class="muted">أضف أفراداً أولاً.</p>`}
      </div>
      <div class="panel"><h3>سجل الاجتماعات</h3>${team.meetings.length ? `<ul class="tm-list">${meetingsSorted().map((x) => `<li><button data-att-date="${x.date}">${fmtDate(x.date)}</button><span>${x.present.length} حاضر</span></li>`).join("")}</ul>` : "<p class='muted'>لا اجتماعات محفوظة بعد.</p>"}</div></div>`;
  }

  // ----- account settings + admin -----
  function teamAccount() {
    return `<div class="tm-grid">
      <form class="panel" id="tm-profile"><h3>ملفك</h3>
        <label class="field"><span>الاسم</span><input id="pf-name" value="${esc(account.name)}" dir="auto" required></label>
        <label class="field"><span>وحدتك</span><input value="${esc(account.admin ? "مدير الموقع (كل الوحدات)" : unitName(account.unit) || "غير محددة")}" disabled></label>
        <label class="field"><span>البريد الإلكتروني</span><input value="${esc(account.email)}" disabled dir="ltr"></label>
        <button class="btn" type="submit">${ic("check")}حفظ الملف</button></form>
      <form class="panel" id="tm-pass"><h3>تغيير كلمة المرور</h3>
        <label class="field"><span>كلمة المرور الحالية</span><input id="pw-cur" type="password" autocomplete="current-password" required dir="ltr"></label>
        <label class="field"><span>كلمة المرور الجديدة (٨ أحرف على الأقل)</span><input id="pw-new" type="password" autocomplete="new-password" minlength="8" required dir="ltr"></label>
        <button class="btn" type="submit">${ic("shield")}تغيير كلمة المرور</button><p class="muted" style="font-size:.85rem">سيتم تسجيل خروجك من أجهزتك الأخرى.</p></form>
      <div class="panel"><h3>بيانات الوحدة</h3><p class="muted">نزّل نسخة من أفراد وحدتك، أو استرجعهم من ملف احتياطي.</p>
        <div class="actions" style="flex-direction:column;align-items:stretch"><button class="btn ghost" data-team="export">${ic("bookmark")}نسخة احتياطية (ملف)</button><label class="btn ghost">${ic("up")}استرجاع من نسخة احتياطية<input type="file" id="tm-import" accept=".json,application/json" hidden></label><button class="btn ghost" data-team="csv">${ic("print")}تصدير إلى Excel (CSV)</button></div>
        <hr style="border:0;border-top:1px solid var(--line);margin:1.2rem 0"><button class="btn ghost tm-del" data-team="delete-account" style="margin:0">${ic("x")}حذف حسابي</button></div>
      ${account.admin ? `<div class="panel span3" id="tm-admin"><h3>${ic("shield")}لوحة المدير</h3><p class="muted">جارٍ التحميل…</p></div>` : ""}
    </div>`;
  }
  const ROLE_UNITS = [["", "بلا وحدة"], ...SCOUT_UNITS.map((u) => [u.id, u.name]), ["group", "قيادة الفوج (كل الوحدات)"]];
  async function drawAdmin() {
    const box = document.getElementById("tm-admin"); if (!box) return;
    try {
      const a = await api("admin");
      const cnt = Object.fromEntries((a.counts || []).map((c) => [c.unit, c.n]));
      const pending = a.leaders.filter((l) => !l.approved);
      box.innerHTML = `<h3>${ic("shield")}لوحة المدير</h3>
        <div class="tm-admin-grid">
          <div><h4>أفراد كل وحدة</h4><div class="tm-unit-counts">${TEAM_UNITS.map((u) => `<span style="--c:${u.color}"><b>${cnt[u.id] || 0}</b>${esc(u.name)}</span>`).join("")}</div></div>
          <form id="tm-code-form"><h4>رمز الفوج</h4><p class="muted">من يُنشئ حساباً بهذا الرمز يدخل فوراً إلى وحدته. شاركه مع قادتك فقط. ${a.code ? "<b>الرمز مفعّل.</b>" : "<b>لا رمز بعد:</b> كل حساب جديد ينتظر موافقتك."}</p>
            <div class="filters"><input id="tm-code" class="grow" placeholder="رمز جديد (٦ أحرف على الأقل)" dir="ltr" autocomplete="off"><button class="btn sm" type="submit">${ic("check")}حفظ الرمز</button>${a.code ? `<button class="btn sm ghost" type="button" data-team="code-off">إيقاف الرمز</button>` : ""}</div></form>
          <form id="tm-sb-form"><h4>استيراد من Supabase</h4><p class="muted">ينسخ الأفراد والأوسمة وقائمة القادة (${a.roster} بريداً حالياً). الاستيراد مجدداً يحدّث البيانات ويحتفظ بالمرحلة والطليعة والملاحظات التي أضفتموها هنا. لا يُحفظ المفتاح.</p>
            <label class="field"><span>Project URL</span><input id="sb-url" dir="ltr" placeholder="https://xxxx.supabase.co" autocomplete="off"></label>
            <label class="field"><span>Key</span><input id="sb-key" dir="ltr" autocomplete="off" type="password"></label>
            <button class="btn sm" type="submit">${ic("up")}استيراد الآن</button><p class="muted" id="sb-out" aria-live="polite"></p></form>
        </div>
        <h4 style="margin-top:1.4rem">القادة على الموقع (${a.leaders.length})${pending.length ? ` · <span class="tm-pending">${pending.length} بانتظار الموافقة</span>` : ""}</h4>
        <div class="tm-table tm-leaders"><table><thead><tr><th>الاسم</th><th>البريد الإلكتروني</th><th>الوحدة</th><th>الحالة</th><th>مدير</th><th>آخر دخول</th><th></th></tr></thead><tbody>${a.leaders.map((l) => `<tr data-leader="${esc(l.email)}">
          <td dir="auto" data-l="الاسم"><b>${esc(l.name)}</b>${l.is_admin ? ` <span class="tag gray">مدير</span>` : ""}${l.role ? `<br><small class="muted" dir="ltr">${esc(l.role)}</small>` : ""}</td><td dir="ltr" data-l="البريد">${esc(l.email)}</td>
          <td data-l="الوحدة"><select class="lu">${ROLE_UNITS.map(([v, t]) => `<option value="${v}"${v === (l.unit || "") ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></td>
          <td data-l="الحالة"><label class="tm-check" style="margin:0"><input type="checkbox" class="la"${l.approved ? " checked" : ""}${l.is_admin ? " disabled" : ""}> ${l.approved ? "مفعّل" : "بانتظار الموافقة"}</label></td>
          <td data-l="الصلاحية"><label class="tm-check" style="margin:0" title="يرى كل الوحدات ولوحة المدير"><input type="checkbox" class="lad"${l.is_admin ? " checked" : ""}${l.email === account.email ? " disabled" : ""}> مدير (كل الوحدات)</label></td>
          <td data-l="آخر دخول">${l.last_login ? fmtDate(String(l.last_login).slice(0, 10)) : "–"}</td><td><button class="btn sm" data-team="save-leader">حفظ</button></td></tr>`).join("")}</tbody></table></div>`;
    } catch (e) { box.innerHTML = `<h3>المدير</h3><p class="muted">${esc(e.message)}</p>`; }
  }

  // ----- Meetings: announcements by the group leader / assistant (api/account.js "announcements"), phone notifications, WhatsApp, calendar -----
  let ann = { list: [], loaded: false, canPost: false, push: false, today: "" }, annEdit = null, pushState = "unknown";
  async function loadAnn() {
    try { localStorage.setItem("lk_in", "1"); } catch (e) {}
    try { const r = await api("announcements"); ann = { list: r.announcements || [], loaded: true, canPost: !!r.canPost, push: !!r.push, today: r.today || todayISO() }; }
    catch (e) { ann.loaded = true; }
    checkPush();
  }
  const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  async function checkPush() {
    let s = "off";
    if (!pushSupported()) s = isIOS() && !standalone() ? "ios" : "unsupported";
    else if (Notification.permission === "denied") s = "denied";
    else { try { const reg = await navigator.serviceWorker.getRegistration("/"); const sub = reg && (await reg.pushManager.getSubscription()); s = sub ? "on" : "off"; } catch (e) { s = "off"; } }
    if (s !== pushState) { pushState = s; if (teamTab === "meetings") teamRedraw(); }
  }
  const b64key = (k) => { const p = "=".repeat((4 - (k.length % 4)) % 4), raw = atob((k + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
  async function pushOn() {
    if (!pushSupported()) return checkPush();
    const perm = await Notification.requestPermission();
    if (perm !== "granted") { toast(perm === "denied" ? "رُفضت الإشعارات. فعّلها من إعدادات المتصفح." : "لم تُفعَّل الإشعارات.", "x"); return checkPush(); }
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" }); await navigator.serviceWorker.ready;
    const { key } = await api("push-key");
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64key(key) });
    await api("push-sub", "POST", { sub: sub.toJSON() });
    pushState = "on"; toast("فُعّلت الإشعارات على هذا الجهاز");
  }
  async function pushOff() {
    const reg = await navigator.serviceWorker.getRegistration("/"), sub = reg && (await reg.pushManager.getSubscription());
    if (sub) { await api("push-sub", "DELETE", { sub: sub.toJSON() }).catch(() => {}); await sub.unsubscribe(); }
    pushState = "off"; toast("أُوقفت الإشعارات على هذا الجهاز");
  }
  const AR_DAY = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const annDay = (a) => AR_DAY[new Date(a.date + "T12:00:00").getDay()];
  const annWhen = (a) => `${annDay(a)} ${fmtDate(a.date)}${a.time ? " · " + a.time : ""}`;
  const annLeft = (a) => { const d = Math.round((new Date(a.date + "T12:00:00") - new Date((ann.today || todayISO()) + "T12:00:00")) / 864e5); return d === 0 ? "اليوم" : d === 1 ? "غداً" : d < 0 ? "انتهى" : `بعد ${d} ${d <= 10 ? "أيام" : "يوماً"}`; };
  const upcomingAnn = () => ann.list.filter((a) => a.date >= (ann.today || todayISO()));
  const SITE = "https://knot.saidaone.space";
  const waText = (a) => [`📣 *اجتماع مهم: ${a.title}*`, `📅 ${annDay(a)} ${fmtDate(a.date)}`, a.time && `🕒 ${a.time}`, a.place && `📍 ${a.place}`, a.details && "\n" + a.details, `\n${SITE}/#team/meetings`].filter(Boolean).join("\n");
  function annICS(a) {
    const d = a.date.replace(/-/g, ""), esc2 = (x) => String(x || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
    let start, end;
    if (a.time) { const [h, m] = a.time.split(":").map(Number), e = new Date(2000, 0, 1, h + 2, m); start = `DTSTART:${d}T${a.time.replace(":", "")}00`; end = `DTEND:${d}T${String(h + 2 > 23 ? 23 : e.getHours()).padStart(2, "0")}${h + 2 > 23 ? "59" : String(e.getMinutes()).padStart(2, "0")}00`; }
    else { const n = new Date(a.date + "T12:00:00"); n.setDate(n.getDate() + 1); start = `DTSTART;VALUE=DATE:${d}`; end = `DTEND;VALUE=DATE:${n.toISOString().slice(0, 10).replace(/-/g, "")}`; }
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Leaders Knot//AR", "BEGIN:VEVENT", `UID:ann-${a.id}@knot.saidaone.space`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`, start, end,
      `SUMMARY:${esc2(a.title)}`, a.place ? `LOCATION:${esc2(a.place)}` : "", `DESCRIPTION:${esc2((a.details ? a.details + "\n\n" : "") + SITE + "/#team/meetings")}`,
      "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", `DESCRIPTION:${esc2(a.title)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");
  }
  // Banner with the next announced meeting (shown on every My team tab except Meetings, and on the home page).
  const annBanner = (link) => { const a = upcomingAnn()[0]; if (!a) return "";
    const more = upcomingAnn().length - 1;
    return `<div class="ann-banner" dir="rtl" lang="ar">${ic("flag")}<div><small>اجتماع مهم · ${esc(annLeft(a))}${more > 0 ? ` · و${more} ${more === 1 ? "إعلان آخر" : "إعلانات أخرى"}` : ""}</small><b dir="auto">${esc(a.title)}</b><span>${esc(annWhen(a))}${a.place ? " · " + esc(a.place) : ""}</span></div>${link ? `<a class="btn sm" href="#team/meetings">التفاصيل</a>` : `<button class="btn sm" data-team-tab="meetings">التفاصيل</button>`}</div>`; };
  function pushCard() {
    const msg = { on: ["bell-on", "الإشعارات مفعّلة على هذا الجهاز", "يصلك إشعار عند إعلان اجتماع، وتذكير قبله بيوم."],
      off: ["", "فعّل إشعارات الهاتف", "ليصلك إشعار فور إعلان اجتماع مهم، وتذكير قبله بيوم. فعّلها على كل جهاز تستعمله."],
      ios: ["", "الإشعارات على iPhone", "افتح الموقع في Safari، اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية». افتح الموقع من الأيقونة الجديدة، ثم فعّل الإشعارات من هنا."],
      denied: ["", "الإشعارات محظورة", "سبق أن رفضت الإشعارات لهذا الموقع. فعّلها من إعدادات المتصفح (رمز القفل بجانب العنوان) ثم أعد تحميل الصفحة."],
      unsupported: ["", "الإشعارات غير مدعومة", "هذا المتصفح لا يدعم الإشعارات. جرّب Chrome على أندرويد أو الكمبيوتر."], unknown: ["", "الإشعارات", "جارٍ التحقق…"] }[pushState] || [];
    const btn = !ann.push ? "" : pushState === "on" ? `<button class="btn sm ghost" data-team="push-off">إيقاف</button>` : pushState === "off" ? `<button class="btn sm" data-team="push-on">${ic("zap")}تفعيل الإشعارات</button>` : "";
    return `<div class="panel ann-push ${pushState === "on" ? "on" : ""}"><span class="ann-push-ic">${ic(pushState === "on" ? "check" : "zap")}</span><div><h3>${msg[1]}</h3><p class="muted">${ann.push ? msg[2] : "الإشعارات غير متاحة بعد على الخادم."}</p></div>${btn}</div>`;
  }
  function annForm() {
    const a = annEdit ? ann.list.find((x) => String(x.id) === String(annEdit)) || {} : {};
    return `<form class="panel tm-form ann-form" id="ann-form"><div class="tm-ph"><h3>${annEdit ? "تعديل الإعلان" : "إعلان اجتماع جديد"}</h3></div>
      <div class="tm-fields">
        <label class="field wide"><span>عنوان الاجتماع *</span><input id="ann-title" maxlength="120" required value="${esc(a.title || "")}" placeholder="مثال: اجتماع القادة الشهري"></label>
        <label class="field"><span>التاريخ *</span><input id="ann-date" type="date" required min="${annEdit ? "" : ann.today || todayISO()}" value="${esc(a.date || "")}"></label>
        <label class="field"><span>الساعة</span><input id="ann-time" type="time" value="${esc(a.time || "")}"></label>
        <label class="field wide"><span>المكان</span><input id="ann-place" maxlength="160" value="${esc(a.place || "")}" placeholder="مثال: مقر الفوج"></label>
        <label class="field wide"><span>التفاصيل</span><textarea id="ann-details" maxlength="1500" rows="4" placeholder="جدول الأعمال، ما يجب إحضاره…">${esc(a.details || "")}</textarea></label>
        ${annEdit ? `<label class="tm-check"><input type="checkbox" id="ann-notify"> أرسل إشعاراً بالتعديل إلى القادة</label>` : `<p class="muted tm-check">عند النشر يصل إشعار إلى كل قائد فعّل الإشعارات، وتذكير قبل الاجتماع بيوم.</p>`}
      </div>
      <div class="actions"><button class="btn" type="submit">${ic("check")}${annEdit ? "حفظ" : "نشر وإرسال إشعار"}</button><button type="button" class="btn ghost" data-team="ann-cancel">إلغاء</button></div></form>`;
  }
  const annCard = (a, past) => `<article class="ann-card${past ? " past" : ""}" dir="rtl"><div class="ann-date"><small>${esc(annDay(a))}</small><b>${new Date(a.date + "T12:00:00").getDate()}</b><small>${esc(new Date(a.date + "T12:00:00").toLocaleDateString("ar-LB", { month: "long" }))}</small></div>
      <div class="ann-body"><span class="ann-left">${esc(annLeft(a))}</span><h3 dir="auto">${esc(a.title)}</h3>
        <p class="ann-meta">${a.time ? `<span>${ic("clock")}${esc(a.time)}</span>` : ""}${a.place ? `<span>${ic("map")}${esc(a.place)}</span>` : ""}</p>
        ${a.details ? `<p class="ann-details" dir="auto">${esc(a.details)}</p>` : ""}
        <p class="ann-by muted">أعلنه ${esc(a.by_name || "قيادة الفوج")}</p>
        ${past ? "" : `<div class="ann-actions"><a class="btn sm ann-wa" href="https://wa.me/?text=${encodeURIComponent(waText(a))}" target="_blank" rel="noopener">${ic("chat")}مشاركة على واتساب</a><button class="btn sm ghost" data-team="ann-ics" data-id="${a.id}">${ic("calendar")}أضف إلى التقويم</button>
          ${ann.canPost ? `<button class="btn sm ghost" data-team="ann-edit" data-id="${a.id}">${ic("pen")}تعديل</button><button class="btn sm ghost danger" data-team="ann-del" data-id="${a.id}">${ic("x")}حذف</button>` : ""}</div>`}
      </div></article>`;
  function teamMeetings() {
    if (!ann.loaded) return `<div class="empty-state">${ic("calendar")}<p>جارٍ التحميل…</p></div>`;
    const up = upcomingAnn(), past = ann.list.filter((a) => a.date < (ann.today || todayISO()));
    return `${pushCard()}
      ${ann.canPost ? (annEdit !== null ? annForm() : `<div class="ann-new"><button class="btn" data-team="ann-new">${ic("plus")}إعلان اجتماع جديد</button><span class="muted">يصل إشعار إلى كل القادة الذين فعّلوا الإشعارات.</span></div>`) : ""}
      <h3 class="ann-h">الاجتماعات القادمة</h3>
      ${up.length ? `<div class="ann-list">${up.map((a) => annCard(a)).join("")}</div>` : `<div class="empty-state small">${ic("calendar")}<p>لا اجتماعات معلنة حالياً.${ann.canPost ? "" : " سيظهر هنا ما يعلنه قائد الفوج ومساعده."}</p></div>`}
      ${past.length ? `<details class="ann-past"><summary>اجتماعات سابقة (${past.length})</summary><div class="ann-list">${past.map((a) => annCard(a, true)).join("")}</div></details>` : ""}`;
  }
  function annClick(a, t) {
    const id = t.dataset.id, item = ann.list.find((x) => String(x.id) === String(id));
    if (a === "push-on") { pushOn().catch((e) => toast(e.message || "تعذّر تفعيل الإشعارات.", "x")).finally(() => teamRedraw()); return true; }
    if (a === "push-off") { pushOff().catch(() => {}).finally(() => teamRedraw()); return true; }
    if (a === "ann-new") { annEdit = ""; teamRedraw(); document.getElementById("ann-title").focus(); return true; }
    if (a === "ann-edit") { annEdit = id; teamRedraw(); document.getElementById("ann-form").scrollIntoView({ behavior: "smooth", block: "start" }); return true; }
    if (a === "ann-cancel") { annEdit = null; teamRedraw(); return true; }
    if (a === "ann-ics" && item) { download(`meeting-${item.date}.ics`, annICS(item), "text/calendar"); return true; }
    if (a === "ann-del" && item) { if (confirm(`حذف إعلان «${item.title}»؟`)) sync(async () => { await api("announce", "DELETE", { id: item.id }); ann.list = ann.list.filter((x) => x !== item); }, "حُذف الإعلان"); return true; }
    if (a === "ann-save") {
      const g = (k) => (document.getElementById(k) || {}).value || "", data = { id: annEdit || undefined, title: g("ann-title").trim(), date: g("ann-date"), time: g("ann-time"), place: g("ann-place").trim(), details: g("ann-details").trim(), notify: !!(document.getElementById("ann-notify") || {}).checked };
      if (!data.title) { toast("الرجاء كتابة عنوان الاجتماع.", "x"); return true; }
      if (!data.date) { toast("الرجاء اختيار التاريخ.", "x"); return true; }
      sync(async () => { const r = await api("announce", "POST", data); annEdit = null; await loadAnn(); toast(data.id && !data.notify ? "حُفظ التعديل" : r.sent ? `نُشر وأُرسل إشعار إلى ${r.sent} ${r.sent === 1 ? "جهاز" : "أجهزة"}` : "نُشر الإعلان. لم يفعّل أي قائد آخر الإشعارات بعد."); });
      return true;
    }
    return false;
  }
  // Home page: signed-in leaders see the next announced meeting under the hero.
  async function homeAnn() {
    if (localStorage.getItem("lk_in") !== "1") return; // only devices where a leader has signed in
    try { const r = await api("announcements"); ann = Object.assign(ann, { list: r.announcements || [], loaded: true, canPost: !!r.canPost, push: !!r.push, today: r.today || todayISO() }); } catch (e) { if (e.status === 401 || e.status === 403) localStorage.removeItem("lk_in"); return; }
    const html = annBanner(true), hero = main.querySelector(".hero");
    if (html && hero && !main.querySelector(".ann-banner")) hero.insertAdjacentHTML("afterend", `<div class="wrap ann-home">${html}</div>`);
  }

  document.addEventListener("submit", (e) => { if (e.target.id !== "ann-form") return; e.preventDefault(); if (!teamBusy) annClick("ann-save", e.target); });

  // ----- page -----
  function teamBody() {
    if (account === undefined) return `<div class="empty-state">${ic("team")}<p>جارٍ التحميل…</p></div>`;
    if (!account) return authScreen();
    if (!account.approved) return waitScreen();
    if (acctError && teamLoaded && !team.units.length) return waitScreen(acctError);
    const tabs = [["dashboard", "target", "Dashboard"], ["meetings", "calendar", "Meetings"], ["members", "users", "Members"], ["patrols", "flag", isLd(singleUnit()) ? "Units" : "Patrols"], ["attendance", "check", "Attendance"], ["account", "shield", "Account"]];
    const body = teamTab === "patrols" ? teamPatrols() : teamTab === "members" ? teamMembers() : teamTab === "attendance" ? teamAttendance() : teamTab === "account" ? teamAccount() : teamTab === "meetings" ? teamMeetings() : teamDashboard();
    return `<div class="tm-top"><div class="tm-hello"><span class="tm-av big">${esc((account.name || "?").trim().charAt(0))}</span><div><small>${account.all ? "أهلاً بعودتك" : esc(unitName(account.unit))}</small><b dir="auto">${esc(account.name)}</b></div></div>
        ${account.all ? `<label class="tm-scope"><span>الوحدة</span><select id="tm-scope"><option value="all"${teamScope === "all" ? " selected" : ""}>كل الوحدات</option>${unitOpts(teamScope)}</select></label>` : ""}
        <div class="seg" role="tablist">${tabs.map(([id, i, t]) => `<button data-team-tab="${id}" aria-pressed="${teamTab === id}">${ic(i)}${t}</button>`).join("")}</div>
        <button class="btn sm ghost" data-team="logout">${ic("back")}تسجيل الخروج</button></div>
      ${teamTab !== "meetings" ? annBanner() : ""}${body}`;
  }
  function teamPage(tab) {
    if (["dashboard", "meetings", "members", "patrols", "attendance", "account"].includes(tab)) teamTab = tab;
    if (account === undefined || (account && account.approved && !teamLoaded)) setTimeout(loadAccount, 0);
    else setTimeout(() => { if (teamTab === "account") drawAdmin(); if (account && account.approved && !ann.loaded) loadAnn().then(teamRedraw); else checkPush(); }, 0);
    return pageHead({ eyebrow: "حسابات القادة", title: "فريقي", text: "أفراد وحدتك في مكان واحد: الملفات، المراحل، الطلائع، أعياد الميلاد والحضور، يعمل عليها كل قادة الوحدة معاً.", icon: "team", accent: "#0d4a38", rtl: true }) +
      `<section class="section"><div class="wrap" id="team-root" dir="rtl" lang="ar">${teamBody()}</div></section>`;
  }
  const teamRedraw = () => { const r = document.getElementById("team-root"); if (!r) return; r.innerHTML = teamBody(); if (account && account.approved && teamTab === "account") drawAdmin(); if (teamTab === "patrols" && patQ) patFilter(); };
  const download = (name, txt, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  const importData = (d) => sync(async () => { const r = await api("import", "POST", { members: d.members, meetings: d.meetings || [], unit: singleUnit() }); await loadTeam(); toast(`أُضيف ${r.members} أفراد و${r.meetings} اجتماعات`); });
  const afterLogout = () => { account = null; teamLoaded = false; team = { units: [], members: [], meetings: [], patrols: {} }; teamTab = "dashboard"; teamScope = "all"; ann = { list: [], loaded: false, canPost: false, push: false, today: "" }; annEdit = null; try { localStorage.removeItem("lk_in"); } catch (e) {} };

  document.addEventListener("click", (e) => {
    if (!document.getElementById("team-root")) return;
    if (e.target.closest("[data-stop]")) return;
    const s = e.target.closest("[data-sort]"); if (s) { const k = s.dataset.sort; teamSort = [k, teamSort[0] === k ? -teamSort[1] : 1]; teamRedraw(); return; }
    const au = e.target.closest("[data-auth]"); if (au) { authMode = au.dataset.auth; acctError = ""; teamRedraw(); return; }
    const t = e.target.closest("[data-team],[data-team-tab],[data-team-open],[data-team-del],[data-att-date]"); if (!t || teamBusy) return;
    if (t.dataset.teamTab) { teamTab = t.dataset.teamTab; teamEdit = null; history.replaceState(null, "", "#team/" + teamTab); teamRedraw(); return; }
    if (t.dataset.teamOpen) { teamTab = "members"; teamEdit = t.dataset.teamOpen; teamRedraw(); document.getElementById("tm-form").scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (t.dataset.attDate) { if (!singleUnit()) return; teamTab = "attendance"; attDate = t.dataset.attDate; teamRedraw(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    if (t.dataset.teamDel) { const m = team.members.find((x) => x.id === t.dataset.teamDel); if (m && confirm(`حذف ${m.name}؟ سيُحذف ملفه وسجل حضوره من الوحدة نهائياً لكل القادة.`)) { team.members = team.members.filter((x) => x.id !== m.id); team.meetings.forEach((x) => { x.present = x.present.filter((id) => id !== m.id); }); teamEdit = null; sync(() => api("member", "DELETE", { id: m.id }), `حُذف ${m.name}`); } return; }
    const a = t.dataset.team;
    if (annClick(a, t)) return;
    if (a === "add") { teamTab = "members"; teamEdit = ""; teamRedraw(); document.getElementById("tm-name").focus(); }
    else if (a === "cancel") { teamEdit = null; teamRedraw(); }
    else if (a === "recheck") loadAccount();
    else if (a === "logout") sync(async () => { await api("logout", "POST", {}); afterLogout(); }, "تم تسجيل الخروج");
    else if (a === "all-in") { document.querySelectorAll("[data-att]").forEach((c) => { c.checked = true; }); const n = document.querySelectorAll("[data-att]").length; document.getElementById("tm-att-n").textContent = `${n} / ${n} حاضر`; }
    else if (a === "save-att") {
      const unit = singleUnit(), present = [...document.querySelectorAll("[data-att]:checked")].map((c) => c.dataset.att), d = document.getElementById("tm-date").value || todayISO();
      const ex = team.meetings.find((x) => x.date === d); if (ex) ex.present = present; else team.meetings.push({ unit, date: d, present });
      attDate = d; sync(() => api("meeting", "POST", { unit, date: d, present }), `حُفظ حضور ${fmtDate(d)}`);
    }
    else if (a === "del-att") { if (confirm(`حذف حضور ${fmtDate(attDate)}؟`)) { const d = attDate, unit = singleUnit(); team.meetings = team.meetings.filter((x) => x.date !== d); sync(() => api("meeting", "DELETE", { unit, date: d }), "حُذف الاجتماع"); } }
    else if (a === "import-local") { const lt = localTeam(); if (lt) importData(lt).then(() => { try { localStorage.setItem(LOCAL_TEAM_KEY + "-imported", localStorage.getItem(LOCAL_TEAM_KEY)); localStorage.removeItem(LOCAL_TEAM_KEY); } catch (err) {} teamRedraw(); }); }
    else if (a === "dismiss-local") { const b = document.querySelector(".tm-import"); if (b) b.remove(); }
    else if (a === "export") download(`team-backup-${todayISO()}.json`, JSON.stringify({ app: "The Leaders Knot", saved: new Date().toISOString(), units: team.units, members: team.members, meetings: team.meetings }, null, 1), "application/json");
    else if (a === "csv") {
      const cols = [["name", "الاسم"], ["unit", "الوحدة"], ["dob", "تاريخ الميلاد"], ["age", "العمر"], ["gender", "الجنس"], ["level", "المرحلة"], ["patrol", "الطليعة"], ["phone", "هاتف الفرد"], ["email", "البريد الإلكتروني"], ["parent_type", "وليّ الأمر"], ["parent", "اسم وليّ الأمر"], ["parent_phone", "هاتف وليّ الأمر"], ["blood", "فصيلة الدم"], ["nationality", "الجنسية"], ["joined", "تاريخ الانتساب"], ["badges", "الأوسمة"], ["health", "ملاحظات صحية"], ["notes", "ملاحظات"], ["att", "نسبة الحضور %"], ["active", "ناشط"]];
      const cell = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
      const rows = team.members.map((m) => cols.map(([k]) => cell(k === "age" ? ageOf(m.dob) : k === "unit" ? unitName(m.unit) : k === "att" ? attOf(m) : k === "active" ? (m.active === false ? "لا" : "نعم") : m[k])).join(","));
      download(`team-${todayISO()}.csv`, "﻿" + [cols.map((c) => cell(c[1])).join(","), ...rows].join("\r\n"), "text/csv");
    }
    else if (a === "delete-account") {
      const pw = prompt("سيُحذف حسابك نهائياً (أفراد الوحدة يبقون لبقية القادة). اكتب كلمة المرور للتأكيد:");
      if (pw) sync(async () => { await api("delete-account", "POST", { password: pw }); afterLogout(); }, "حُذف حسابك");
    }
    else if (a === "save-leader") {
      const row = t.closest("tr"), email = row.dataset.leader;
      sync(async () => { await api("admin-leader", "POST", { email, unit: row.querySelector(".lu").value, approved: row.querySelector(".la").checked || row.querySelector(".lad").checked, admin: row.querySelector(".lad").checked }); await loadAccount(); }, "حُفظ القائد");
    }
    else if (a === "code-off") { if (confirm("إيقاف رمز الفوج؟ كل حساب جديد سينتظر موافقتك.")) sync(() => api("admin-code", "POST", { code: "" }), "أُوقف الرمز"); }
  });
  // ----- drag members between patrols -----
  // Mouse: press and move. Touch: hold ~0.35 s without moving, then drag (a quick swipe still scrolls).
  // While dragging, a bar of patrol targets stays pinned at the bottom of the screen, and the page
  // auto-scrolls when the finger/mouse is held near the top or bottom edge.
  let drag = null, lastDrag = 0;
  const dropAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest && el.closest("[data-drop-patrol]"); };
  function dragDock(unit, from) {
    const names = patrolsOf(unit);
    const dock = document.createElement("div");
    dock.className = "tm-dock"; dock.dir = "rtl";
    dock.innerHTML = `<small>أفلت هنا</small><div>${names.map((p, i) => `<span data-drop-patrol="${esc(p)}" style="--c:${PATROL_COLORS[i % PATROL_COLORS.length]}"${p === from ? ' class="cur"' : ""}>${esc(p)}</span>`).join("")}<span data-drop-patrol="" style="--c:#9a9a9a"${from ? "" : ' class="cur"'}>${isLd(unit) ? "بلا وحدة" : "بلا طليعة"}</span></div>`;
    document.body.appendChild(dock);
    return dock;
  }
  function dragStart(d) {
    const m = team.members.find((z) => z.id === d.id);
    if (!m) { drag = null; return; }
    d.on = true;
    d.ghost = document.createElement("div");
    d.ghost.className = "tm-ghost"; d.ghost.dir = "auto";
    d.ghost.innerHTML = `<span class="tm-av">${esc((m.name || "?").trim().charAt(0))}</span><b>${esc(m.name)}</b>`;
    document.body.appendChild(d.ghost);
    d.dock = dragDock(singleUnit(), m.patrol || "");
    d.li.classList.add("tm-dragging"); document.body.classList.add("tm-drag-on");
    try { window.getSelection().removeAllRanges(); } catch (e) {}
    if (d.touch && navigator.vibrate) navigator.vibrate(12);
    place(d); d.last = 0; d.raf = requestAnimationFrame(tick);
  }
  function place(d) {
    d.ghost.style.transform = `translate3d(${d.x - 24}px, ${d.y - 28}px, 0)`;
    const t = dropAt(d.x, d.y);
    if (t !== d.target) { if (d.target) d.target.classList.remove("drop"); if (t) t.classList.add("drop"); d.target = t; }
  }
  function tick(now) { // auto-scroll while held near an edge (keeps going even when the pointer is still)
    const d = drag; if (!d || !d.on) return;
    const dt = Math.min(500, d.last ? now - d.last : 16); d.last = now; // speed by time, so slow phones scroll as fast
    const dock = d.dock ? d.dock.offsetHeight + 20 : 0, top = 150, zone = 90, h = innerHeight;
    let f = 0;
    if (d.y < top) f = -(top - Math.max(0, d.y)) / top;
    else if (d.y > h - dock - zone && d.y < h - dock) f = (d.y - (h - dock - zone)) / zone;
    if (f) { window.scrollTo({ top: window.scrollY + f * 1.4 * dt, behavior: "instant" }); place(d); }
    d.raf = requestAnimationFrame(tick);
  }
  function dragEnd(drop) {
    const d = drag; drag = null; if (!d) return;
    clearTimeout(d.timer);
    if (!d.on) return;
    cancelAnimationFrame(d.raf); lastDrag = Date.now();
    const t = drop ? dropAt(d.x, d.y) : null;
    d.ghost.remove(); d.dock.remove(); d.li.classList.remove("tm-dragging"); document.body.classList.remove("tm-drag-on");
    document.querySelectorAll(".tm-patrol.drop").forEach((p) => p.classList.remove("drop"));
    if (!t) return;
    const m = team.members.find((z) => z.id === d.id), to = t.dataset.dropPatrol;
    if (!m || (m.patrol || "") === to) return;
    m.patrol = to; teamRedraw(); // move it on screen straight away, then save
    const card = document.querySelector(`[data-drop-patrol="${CSS.escape(to)}"].tm-patrol`);
    if (card) { card.classList.add("landed"); setTimeout(() => card.classList.remove("landed"), 700); }
    api("member", "POST", { member: m }).then(() => toast(to ? `نُقل ${m.name} إلى ${to}` : `أُخرج ${m.name} من الطليعة`))
      .catch((e) => { toast(e.status === 401 ? "تم تسجيل خروجك. ادخل من جديد." : e.message, "x"); loadTeam().then(teamRedraw); });
  }
  const dragItem = (e) => e.target.closest && e.target.closest("#team-root [data-drag-id]");
  // mouse
  document.addEventListener("mousedown", (e) => {
    const li = dragItem(e); if (!li || e.button !== 0) return;
    e.preventDefault(); // no text selection
    drag = { li, id: li.dataset.dragId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, touch: false, on: false };
  });
  document.addEventListener("mousemove", (e) => {
    const d = drag; if (!d || d.touch) return;
    d.x = e.clientX; d.y = e.clientY;
    if (!d.on) { if (Math.hypot(d.x - d.sx, d.y - d.sy) > 5) dragStart(d); return; }
    place(d);
  });
  document.addEventListener("mouseup", () => { if (drag && !drag.touch) dragEnd(true); });
  window.addEventListener("scroll", () => { if (drag && drag.on) place(drag); }, { passive: true }); // mouse wheel while dragging
  window.addEventListener("blur", () => { if (drag) dragEnd(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && drag) dragEnd(false); });
  // touch
  document.addEventListener("touchstart", (e) => {
    const li = dragItem(e); if (!li || e.touches.length > 1) { if (drag) dragEnd(false); return; }
    const t = e.touches[0];
    const d = drag = { li, id: li.dataset.dragId, x: t.clientX, y: t.clientY, sx: t.clientX, sy: t.clientY, touch: true, on: false };
    li.classList.add("tm-press");
    d.timer = setTimeout(() => { li.classList.remove("tm-press"); if (drag === d) dragStart(d); }, 350);
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    const d = drag; if (!d || !d.touch) return;
    const t = e.touches[0]; d.x = t.clientX; d.y = t.clientY;
    if (!d.on) { if (Math.hypot(d.x - d.sx, d.y - d.sy) > 8) { clearTimeout(d.timer); d.li.classList.remove("tm-press"); drag = null; } return; } // a scroll, not a drag
    e.preventDefault(); place(d);
  }, { passive: false });
  document.addEventListener("touchend", (e) => {
    const d = drag; if (!d || !d.touch) return;
    d.li.classList.remove("tm-press");
    if (d.on) e.preventDefault(); // no tap/click after a drag
    dragEnd(true);
  }, { passive: false });
  document.addEventListener("touchcancel", () => { if (drag && drag.touch) { drag.li.classList.remove("tm-press"); dragEnd(false); } });
  document.addEventListener("contextmenu", (e) => { if (dragItem(e)) e.preventDefault(); }); // long-press menu
  document.addEventListener("click", (e) => { if (Date.now() - lastDrag < 350 && dragItem(e)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  document.addEventListener("dragstart", (e) => { if (dragItem(e)) e.preventDefault(); });

  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches && e.target.matches("tr[data-team-open]")) e.target.click(); });
  document.addEventListener("submit", (e) => {
    const id = e.target.id;
    if (!["tm-form", "tm-auth", "tm-profile", "tm-pass", "tm-patrols-form", "tm-code-form", "tm-sb-form"].includes(id)) return;
    e.preventDefault(); if (teamBusy) return;
    const g = (k) => { const el = document.getElementById(k); return el ? el.value.trim() : ""; };
    if (id === "tm-auth") {
      const err = document.getElementById("au-err"), su = authMode === "signup";
      const data = { email: g("au-email"), password: document.getElementById("au-pw").value };
      if (su) Object.assign(data, { name: g("au-name"), unit: g("au-unit"), code: g("au-code") });
      const fail = (m) => { err.textContent = m; err.hidden = false; };
      if (su && !data.name) return fail("الرجاء إدخال اسمك.");
      if (su && !data.unit) return fail("الرجاء اختيار وحدتك.");
      if (!data.email || !data.password) return fail("الرجاء إدخال البريد الإلكتروني وكلمة المرور.");
      if (su && data.password.length < 8) return fail("كلمة المرور يجب أن تكون ٨ أحرف على الأقل.");
      const btn = e.target.querySelector("[type=submit]"); btn.disabled = true;
      api(su ? "signup" : "login", "POST", data).then(async (r) => { account = r.leader; acctError = ""; teamTab = "dashboard"; teamLoaded = false; if (account.approved) await Promise.all([loadTeam(), loadAnn()]); teamRedraw(); toast(su ? `أهلاً ${account.name}!` : `أهلاً بعودتك ${account.name}`); })
        .catch((x) => { btn.disabled = false; fail(x.code === "no_database" ? "الحسابات غير متصلة بعد." : x.message); });
      return;
    }
    if (id === "tm-profile") { const name = g("pf-name"); sync(async () => { account = (await api("profile", "POST", { name })).leader; }, "حُفظ الملف"); return; }
    if (id === "tm-pass") { const current = document.getElementById("pw-cur").value, password = document.getElementById("pw-new").value; if (password.length < 8) { toast("كلمة المرور الجديدة يجب أن تكون ٨ أحرف على الأقل.", "x"); return; } sync(() => api("password", "POST", { current, password }), "تم تغيير كلمة المرور"); return; }
    if (id === "tm-patrols-form") { const unit = singleUnit(), patrols = document.getElementById("tm-patrols").value.split("\n").map((x) => x.trim()).filter(Boolean); sync(async () => { const r = await api("patrols", "POST", { unit, patrols }); team.patrols[unit] = r.patrols; }, "حُفظت الطلائع"); return; }
    if (id === "tm-code-form") { const code = g("tm-code"); if (code.length < 6) { toast("اجعل الرمز ٦ أحرف على الأقل.", "x"); return; } sync(() => api("admin-code", "POST", { code }), "حُفظ رمز الفوج. شاركه مع قادتك."); return; }
    if (id === "tm-sb-form") {
      const url = g("sb-url"), key = g("sb-key"), out = document.getElementById("sb-out");
      out.textContent = "جارٍ الاستيراد…";
      sync(async () => { const r = await api("admin-supabase", "POST", { url, key }); teamLoaded = false; await loadTeam(); toast(`استُورد ${r.imported} فرداً و${r.badges} وساماً و${r.roster} بريداً للقادة`); }); return;
    }
    const mid = e.target.dataset.id || newId();
    const m = { id: mid, name: g("tm-name"), unit: g("tm-unit"), dob: g("tm-dob"), gender: g("tm-gender"), level: g("tm-level"), patrol: g("tm-patrol"), phone: g("tm-phone"), email: g("tm-email"), parent_type: g("tm-parent_type"), parent: g("tm-parent"), parent_phone: g("tm-parent_phone"), blood: g("tm-blood"), nationality: g("tm-nationality"), joined: g("tm-joined"), badges: g("tm-badges"), health: g("tm-health"), notes: g("tm-notes"), active: document.getElementById("tm-active").checked };
    if (!m.name) return;
    const i = team.members.findIndex((x) => x.id === mid); if (i >= 0) team.members[i] = m; else team.members.push(m);
    teamEdit = null; sync(() => api("member", "POST", { member: m }), i >= 0 ? "حُفظت التعديلات" : `أُضيف ${m.name}`);
  });
  document.addEventListener("change", (e) => {
    if (!document.getElementById("team-root")) return;
    if (e.target.id === "tm-unit") {
      const u = e.target.value, lv = levelsFor(u), pts = patrolsOf(u);
      document.getElementById("tm-level").innerHTML = `<option value="">غير محدد</option>${lv.map((l) => `<option>${esc(l)}</option>`).join("")}`;
      document.getElementById("tm-patrol").innerHTML = `<option value="">بلا طليعة</option>${pts.map((l) => `<option>${esc(l)}</option>`).join("")}`;
    }
    if (e.target.id === "tm-scope") { teamScope = e.target.value; teamUnit = ""; teamEdit = null; teamBusy = true; loadTeam().then(() => { teamBusy = false; teamRedraw(); }); }
    if (e.target.id === "tm-unit-f") { teamUnit = e.target.value; teamRedraw(); }
    if (e.target.id === "tm-date") { attDate = e.target.value; teamRedraw(); }
    if (e.target.dataset && e.target.dataset.att) document.getElementById("tm-att-n").textContent = `${document.querySelectorAll("[data-att]:checked").length} / ${document.querySelectorAll("[data-att]").length} حاضر`;
    if (e.target.id === "tm-import" && e.target.files[0]) {
      e.target.files[0].text().then((txt) => {
        let d; try { d = JSON.parse(txt); } catch (err) { d = null; }
        if (!d || !Array.isArray(d.members)) { toast("هذا الملف ليس نسخة احتياطية لفريقك.", "x"); return; }
        if (confirm(`إضافة ${d.members.length} أفراد من هذه النسخة؟ يُحدَّث الأفراد الموجودون مسبقاً.`)) importData(d);
      });
    }
  });
  document.addEventListener("input", (e) => { if (e.target.id === "tm-psearch") { patQ = e.target.value.trim().toLowerCase(); patFilter(); } });
  document.addEventListener("keydown", (e) => { if (e.target.id === "tm-psearch" && e.key === "Escape") { e.target.value = ""; patQ = ""; patFilter(); } });
  document.addEventListener("input", (e) => { if (e.target.id === "tm-q") { teamQ = e.target.value; const pos = e.target.selectionStart; teamRedraw(); const q = document.getElementById("tm-q"); if (q) { q.focus(); q.setSelectionRange(pos, pos); } } });

  function savedPage() {
    return pageHead({ eyebrow: "Your bag", title: "My kit", text: "Everything you've saved, plus ideas from the Idea Lab. Stored on this device.", icon: "bookmark", accent: "#f28c38" }) +
      `<section class="section"><div class="wrap">${saved.length ? `<div class="grid wide reveal-anim">${saved.map((s) => s.html
        ? `<div class="card"><span class="tag ember" style="align-self:flex-start">${ic("spark")}Idea</span><h3>${esc(s.title)}</h3><details><summary>Open</summary><div style="margin-top:.8rem">${s.html}</div></details><div class="meta"><button class="btn ghost sm" data-remove="${esc(s.k)}">Remove</button></div></div>`
        : `<div class="card"><span class="tag" style="align-self:flex-start">${esc(s.k.split(":")[0])}</span><h3><a href="${esc(s.href)}">${esc(s.title)}</a></h3><div class="meta"><a class="btn ghost sm" href="${esc(s.href)}">Open</a><button class="btn ghost sm" data-remove="${esc(s.k)}">Remove</button></div></div>`).join("")}</div>`
        : `<div class="empty-state">${ic("bookmark")}<p>Nothing saved yet. Press Save on any game, song, session or Idea Lab result.</p><a class="btn" href="#lab">${ic("spark")}Open the Idea Lab</a></div>`}</div></section>`;
  }
  function search(q) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const score = (title, text) => { const T = title.toLowerCase(), X = (title + " " + text).toLowerCase(); if (!terms.every((t) => X.includes(t))) return 0; return terms.reduce((n, t) => n + (T.includes(t) ? 3 : 1), 0); };
    const res = [], an = (ids) => ids.map((id) => AGE[id] ? AGE[id].name : "").join(" ");
    AGES.forEach((a) => { const s = score(a.name, [a.profile, ...a.works, ...a.needs].join(" ")); if (s) res.push([s + 2, ageCard(a)]); });
    SESSIONS.forEach((x) => { const s = score(`${x.title} ${x.num}`, [x.goal, x.group, x.level, ...x.flow.map((f) => f.title + " " + f.text)].join(" ")); if (s) res.push([s, sessionCard(x)]); });
    GAMES.forEach((g) => { const s = score(g.title, [g.type, (CAT[g.type] || {}).name, g.learn, g.twist, ...g.how, an(g.ages)].join(" ")); if (s) res.push([s, gameCard(g)]); });
    SONGS.forEach((x) => { const s = score(x.title, [x.type, x.lyrics, x.actions, an(x.ages)].join(" ")); if (s) res.push([s, songCard(x)]); });
    TOOLS.forEach((t) => { const s = score(t.title, [t.intro, t.tag, ...t.points].join(" ")); if (s) res.push([s, toolCard(t)]); });
    if (RB && RB.annexes) RB.annexes.forEach((a) => annexItems(a).forEach(([, it]) => { const s = score(a.title, it.text); if (s) res.push([s, `<a class="card" style="--c:#b91111" href="#redbook" dir="rtl" lang="ar"><span class="num" style="color:#b91111">الدفتر الأحمر · ملحق ${arNum(a.n)}</span><h3>${esc(a.title)}</h3><p>${arNum(it.n)}. ${esc(it.text.slice(0, 140))}</p><div class="meta"><span class="pts">${arNum(it.pts)} وحدات</span></div></a>`]); }));
    if (YB) YB.stages.forEach((s) => s.areas.forEach((ar) => ar.items.forEach((it) => { const sc = score(s.name, it.text + " " + ar.name); if (sc) res.push([sc, `<a class="card" style="--c:#c9a400" href="#yellowbook" dir="rtl" lang="ar"><span class="num" style="color:#a88900">الدفتر الأصفر · ${esc(s.name)}</span><h3>${esc(ar.name)} · ${arNum(it.n)}</h3><p>${esc(it.text)}</p></a>`]); })));
    RES_ITEMS.forEach((x) => { const s = score(x.it.name + " " + (x.it.en || ""), [x.it.gist, x.it.needs, x.s.title, x.r.title].join(" ")); if (s) res.push([s - 1, resItemCard(x)]); });
    LG_PAGES.forEach((p) => { const s = score(p.title, [p.sec.ar, p.sec.en, ...p.blocks.map((b) => b.t)].join(" ")); if (s) res.push([s, lgCard(p)]); });
    res.sort((a, b) => b[0] - a[0]);
    return pageHead({ eyebrow: "Search", title: `“${q}”`, text: `${res.length} result${res.length === 1 ? "" : "s"} across games, songs, books, age groups and the toolkit.`, icon: "search", accent: "#f28c38" }) +
      `<section class="section"><div class="wrap">${res.length ? `<div class="grid reveal-anim">${res.slice(0, 60).map((r) => r[1]).join("")}</div>` : `<div class="empty-state">${ic("search")}<p>Nothing found for “${esc(q)}”. Try a simpler word, or let the Idea Lab invent something.</p><a class="btn" href="#lab/spark">${ic("dice")}Spark an idea</a></div>`}</div></section>`;
  }
  const notFound = () => `<section class="section"><div class="wrap empty-state">${ic("compass")}<h2>Off the trail</h2><p>That page doesn't exist.</p><a class="btn" href="#home">Back home</a></div></section>`;


  // ---------- fun: an icon for everything ----------
  const ICON_RULES = [
    ["flame", /نار|سمر|حطب|موقد|campfire|fire/i], ["tent", /خيم|مخيم|تخييم|camp|tent/i], ["knot", /عقد|ربط|حبل|ربطة|knot|lash|rope/i],
    ["map", /خريط|بوصل|اتجاه|مسير|رحلة|طريق|درب|map|compass|hike|route|trail/i], ["star", /نجم|نجمة|درج|مرحلة|star|badge/i],
    ["flag", /علم|أعلام|تحية|مراسم|احتفال|وعد|flag|salute|ceremon|promise/i], ["plus", /إسعاف|جرح|صحة|طبيب|إصاب|first aid|health|injur/i],
    ["food", /طعام|وجبة|طبخ|أكل|مطبخ|food|cook|meal/i], ["drop", /ماء|مياه|سباح|نهر|بحر|water|swim|river/i], ["tree", /شجر|غاب|نبات|طبيعة|بيئة|زرع|forest|tree|nature|plant/i],
    ["paw", /حيوان|ذئب|قطيع|جرموز|آكيلا|قندس|animal|wolf|pack|beaver/i], ["bird", /طائر|طيور|bird/i], ["music", /غن|أغني|نشيد|أنشود|صيحة|صرخ|song|sing|yell|cheer/i],
    ["dice", /لعب|لعبة|مسابق|game|play|quiz/i], ["users", /فريق|طليع|سداسي|مجموعة|رهط|عشيرة|فرقة|team|patrol|six|group/i], ["award", /شارة|وسام|جائز|تكريم|award|prize|medal/i],
    ["whistle", /صافر|نداء|إشار|مورس|سيمافور|whistle|signal|morse/i], ["pen", /اكتب|كتابة|رسم|ارسم|دفتر|تقرير|write|draw|report|journal/i], ["eye", /راقب|مراقب|لاحظ|ملاحظ|observe|watch|spot/i],
    ["globe", /عالم|دول|وطن|لبنان|بلد|world|global|country|nation/i], ["heart", /خدمة|مساعد|تطوع|محب|عطاء|service|help|kind|care/i], ["sun", /صباح|نهار|شمس|morning|day|sun/i], ["moon", /ليل|مساء|night|evening/i],
    ["brain", /فكر|تعلّم|تعلم|معلوم|اعرف|تعرّف|ذكاء|learn|know|think|idea/i], ["shield", /سلام|أمان|سلامة|safe|safety|protect/i], ["clock", /دقيق|ساعة|وقت|زمن|min|time|hour/i],
    ["run", /ركض|جري|رياض|حرك|بدني|sport|run|active|physical/i], ["chat", /حوار|ناقش|نقاش|اسأل|سؤال|تحدث|discuss|talk|ask|question/i], ["book", /كتاب|قرأ|قراءة|اقرأ|تاريخ|book|read|history/i],
    ["camera", /صور|تصوير|photo|camera/i], ["scroll", /قانون|شريعة|نظام|قواعد|حكم|law|rule/i], ["smile", /فرح|مرح|ضحك|fun|joy|laugh/i], ["hand", /صافح|يد|hand/i],
  ];
  const FUN = ["#f28c38", "#26a44f", "#7c5cff", "#e5484d", "#0e9aa7", "#c28a00", "#3b4a8f", "#da6bff"];
  const iconFor = (t) => { for (const [i, r] of ICON_RULES) if (r.test(t)) return i; return null; };
  const hue = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return FUN[Math.abs(h) % FUN.length]; };
  function decorate(root) {
    root.querySelectorAll("ul.clean > li, ol.steps > li, ul.steps > li, .lg-toc a, .annex-body label, .checklist label").forEach((li) => {
      if (li.dataset.dec) return; li.dataset.dec = 1;
      const t = li.textContent, i = iconFor(t) || (li.closest(".steps") ? null : "check"); if (!i) return;
      const s = document.createElement("span"); s.className = "fun-ico"; s.style.setProperty("--k", hue(i)); s.innerHTML = ic(i); li.classList.add("has-fun"); li.prepend(s);
    });
    root.querySelectorAll(".prose h3, .flow li > b, .panel > h3, .detail h2, .section-head h2").forEach((h) => {
      if (h.dataset.dec || h.querySelector("svg")) return; h.dataset.dec = 1;
      const i = iconFor(h.textContent) || "spark"; const s = document.createElement("span"); s.className = "fun-badge"; s.style.setProperty("--k", hue(h.textContent)); s.innerHTML = ic(i); h.prepend(s);
    });
    root.querySelectorAll("a.card").forEach((c) => {
      if (c.dataset.dec || c.querySelector(".ico-badge, .swatch")) return; c.dataset.dec = 1;
      const h = c.querySelector("h3"); if (!h) return; const i = iconFor(h.textContent + " " + (c.querySelector("p") || {}).textContent) || "spark";
      const s = document.createElement("span"); s.className = "card-sticker"; s.style.setProperty("--k", hue(h.textContent)); s.innerHTML = ic(i); c.prepend(s);
    });
  }
  function confetti() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = document.createElement("div"); box.className = "confetti"; document.body.appendChild(box);
    for (let i = 0; i < 70; i++) { const p = document.createElement("i"); p.style.left = Math.random() * 100 + "vw"; p.style.background = FUN[i % FUN.length]; p.style.animationDelay = Math.random() * 0.4 + "s"; p.style.setProperty("--x", (Math.random() * 200 - 100) + "px"); p.style.setProperty("--r", Math.random() * 720 + "deg"); box.appendChild(p); }
    setTimeout(() => box.remove(), 2600);
  }
  new MutationObserver(() => { clearTimeout(decorate.t); decorate.t = setTimeout(() => decorate(main), 30); }).observe(main, { childList: true, subtree: true });
  addEventListener("scroll", () => { const b = document.getElementById("read-bar"); if (!b) return; const h = document.documentElement; b.style.width = (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) * 100 + "%"; }, { passive: true });

  // ---------- after-render effects ----------
  let io;
  function effects() {
    if (document.getElementById("song-grid")) drawSongs();
    if (io) io.disconnect();
    io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -40px" }) : null;
    main.querySelectorAll(".rv").forEach((el, i) => { el.style.transitionDelay = `${(i % 6) * 0.05}s`; io ? io.observe(el) : el.classList.add("in"); });
    main.querySelectorAll("[data-count]").forEach((el) => { const n = +el.dataset.count, t0 = performance.now(); const step = (t) => { const p = Math.min(1, (t - t0) / 900); el.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); });
    main.querySelectorAll("[data-check]").forEach((c) => { c.checked = store.get("lg-check-" + c.dataset.check) === "1"; });
    main.querySelectorAll("[data-rb]").forEach((c) => { c.checked = store.get(c.dataset.rb) === "1"; });
    main.querySelectorAll("[data-bb]").forEach((c) => { c.checked = store.get(bbKey(c.dataset.bb, c.dataset.n)) === "1"; });
    main.querySelectorAll("[data-yb]").forEach((c) => { c.checked = store.get(ybKey(c.dataset.yb, c.dataset.n)) === "1"; });
    const hq = document.getElementById("hero-q");
    if (hq) { const ph = ["Try “first aid”…", "Try “night game”…", "Try “Beavers song”…", "Try “compass”…", "Try “rainy day”…"]; let i = 0; clearInterval(effects.ph); effects.ph = setInterval(() => { if (!document.body.contains(hq)) return clearInterval(effects.ph); if (document.activeElement !== hq) hq.placeholder = ph[i++ % ph.length]; }, 2600); }
  }

  // ---------- router ----------
  function route() {
    const raw = decodeURIComponent(location.hash.slice(1)) || "home";
    const [path, query] = raw.split("?"), [page, arg] = path.split(/\/(.*)/s), params = new URLSearchParams(query || "");
    if (timer.id) { clearInterval(timer.id); timer.id = null; }
    const views = { home, ages, books, greenbook, redbook, yellowbook, beaverbook, badgebook, games, songs, toolkit, guide, resources, saved: savedPage };
    const detail = { guide: guideDetail, age: ageDetail, session: sessionDetail, game: gameDetail, song: songDetail, tool: toolDetail, resource: resourceDetail };
    main.innerHTML = page === "team" ? teamPage(arg) : page === "resources" ? resources(arg) : views[page] && !(page === "guide" && arg) ? views[page]() : detail[page] ? detail[page](arg) : page === "lab" ? lab(arg, params) : page === "search" ? search(arg || "") : notFound();
    const sect = { guide: "guide", age: "ages", session: "books", greenbook: "books", redbook: "books", yellowbook: "books", beaverbook: "books", badgebook: "books", game: "resources", song: "resources", games: "resources", songs: "resources", tool: "resources", toolkit: "resources", resource: "resources" }[page] || page;
    document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href").slice(1) === sect));
    document.getElementById("nav").classList.remove("open");
    document.getElementById("menu-btn").setAttribute("aria-expanded", "false");
    if (page === "games") drawGames();
    if (page === "home") homeAnn();
    if (page === "resource") { drawRes.n = 60; drawRes(); }
    if (page === "lab" && params.toString()) generate();
    effects();
    const h1 = main.querySelector("h1");
    document.title = page === "home" ? "The Leaders Knot · Saida 1 Scouts" : `${h1 ? h1.textContent : "Not found"} · The Leaders Knot`;
    if (!route.first) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
    route.first = false;
  }
  route.first = true;

  // ---------- events ----------
  document.addEventListener("click", (e) => { if (e.target.id === "bdg-sheet") e.target.hidden = true; });
  document.addEventListener("keydown", (e) => { const s = document.getElementById("bdg-sheet"); if (e.key === "Escape" && s) s.hidden = true; });
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, [data-lock]"); if (!t) return;
    if (t.dataset.save) { toggleSave({ k: t.dataset.save, title: t.dataset.title, href: t.dataset.href }); const on = isSaved(t.dataset.save); t.setAttribute("aria-pressed", on); const ar = t.closest("[dir=rtl]"); t.querySelector("span").textContent = on ? (ar ? "محفوظة" : "Saved") : (ar ? "حفظ" : "Save"); }
    else if (t.hasAttribute("data-print")) window.print();
    else if (t.dataset.level) { gbLevel = t.dataset.level; main.innerHTML = greenbook(); effects(); }
    else if (t.dataset.songtype) { songType = t.dataset.songtype; document.querySelectorAll("[data-songtype]").forEach((x) => x.setAttribute("aria-pressed", String(x === t))); drawSongs(); }
    else if (t.id === "song-random") { t.classList.remove("rolling"); void t.offsetWidth; t.classList.add("rolling"); const l = SONGS.filter((s) => s.book); if (l.length) setTimeout(() => { location.hash = "song/" + pick(l).id; }, 450); }
    else if (t.id === "yell-big") { const sh = document.getElementById("yell-sheet"); sh.classList.toggle("big"); t.setAttribute("aria-pressed", sh.classList.contains("big")); }
    else if (t.dataset.cat !== undefined && t.classList.contains("cat")) { gf.cat = t.dataset.cat; drawGames(); }
    else if (t.dataset.lab) location.hash = "lab/" + t.dataset.lab;
    else if (t.hasAttribute("data-gen")) { const b = document.querySelector(".lab-grid [data-gen]"); if (b) { b.classList.remove("rolling"); void b.offsetWidth; b.classList.add("rolling"); } generate(); }
    else if (t.dataset.lock) { sparkLocks[t.dataset.lock] = !sparkLocks[t.dataset.lock]; t.classList.toggle("locked", sparkLocks[t.dataset.lock]); t.setAttribute("aria-pressed", sparkLocks[t.dataset.lock]); t.querySelector("small span").textContent = sparkLocks[t.dataset.lock] ? "Locked" : "Click to lock"; }
    else if (t.dataset.saveIdea) { const out = document.getElementById("lab-out").cloneNode(true); out.querySelectorAll(".no-print").forEach((n) => n.remove()); saved.unshift({ k: "idea:" + Date.now(), title: t.dataset.saveIdea, html: out.innerHTML, at: Date.now() }); persist(); toast("Saved to My kit", "bookmark"); }
    else if (t.dataset.remove) { saved = saved.filter((s) => s.k !== t.dataset.remove); persist(); main.innerHTML = savedPage(); effects(); }
    else if (t.dataset.utab) { const p = document.getElementById("up-" + t.dataset.utab), open = t.getAttribute("aria-expanded") !== "true";
      document.querySelectorAll("[data-utab]").forEach((x) => x.setAttribute("aria-expanded", "false")); document.querySelectorAll(".unit-panel").forEach((x) => { x.hidden = true; });
      if (open && p) { t.setAttribute("aria-expanded", "true"); p.hidden = false; p.classList.remove("reveal-anim"); void p.offsetWidth; p.classList.add("reveal-anim"); p.scrollIntoView({ behavior: "smooth", block: "start" }); } }
    else if (t.dataset.bdgOpen) bdgOpen(t.dataset.bdgOpen);
    else if (t.hasAttribute("data-bdg-close")) document.getElementById("bdg-sheet").hidden = true;
    else if (t.dataset.bdgFilter !== undefined) { document.querySelectorAll("[data-bdg-filter]").forEach((x) => x.setAttribute("aria-pressed", String(x === t))); bdgFilter(); }
    else if (t.id === "res-more") { drawRes.n = (drawRes.n || 60) + 60; drawRes(); }
    else if (t.dataset.ressec !== undefined) { resSec = t.dataset.ressec ? +t.dataset.ressec : ""; drawRes.n = 60; drawRes(); }
    else if (t.id === "res-random") { const it = pick(RES_ITEMS.filter((x) => !val("res-age") || (x.it.ages || []).includes(val("res-age")))); const h = document.getElementById("res-hits"); document.getElementById("res-shelf").hidden = true; h.innerHTML = `<div class="grid reveal-anim" style="max-width:480px;margin:auto;grid-template-columns:1fr">${resItemCard(it)}</div>`; confetti(); }
    else if (t.id === "gf-random") { t.classList.remove("rolling"); void t.offsetWidth; t.classList.add("rolling"); const l = filteredGames(); if (l.length) setTimeout(() => { location.hash = "game/" + pick(l).id; }, 450); }
    else if (t.id === "home-spark") { t.classList.remove("rolling"); void t.offsetWidth; t.classList.add("rolling"); const o = document.getElementById("home-spark-out"); o.innerHTML = sparkCards(); o.classList.remove("reveal-anim"); void o.offsetWidth; o.classList.add("reveal-anim"); }
    else if (t.id === "menu-btn") { const n = document.getElementById("nav"); n.classList.toggle("open"); t.setAttribute("aria-expanded", n.classList.contains("open")); }
    else if (t.id === "flip") t.classList.toggle("on");
    else if (t.id === "to-top") window.scrollTo({ top: 0 });
    else if (t.id === "t-go") {
      const f = document.getElementById("t-face");
      if (timer.id) { clearInterval(timer.id); timer.id = null; t.innerHTML = ic("play") + "Resume"; return; }
      if (!timer.left || f.classList.contains("done") || timer.total !== +t.dataset.min * 60 && !timer.left) { timer.total = +t.dataset.min * 60; timer.left = timer.total; f.classList.remove("done"); }
      timer.id = setInterval(tick, 1000); t.innerHTML = ic("pause") + "Pause";
    }
    else if (t.id === "t-reset") { clearInterval(timer.id); timer.id = null; const go = document.getElementById("t-go"); timer.total = +go.dataset.min * 60; timer.left = 0; document.getElementById("t-face").textContent = go.dataset.min + ":00"; document.getElementById("t-face").classList.remove("done"); document.getElementById("t-bar").style.width = "100%"; go.innerHTML = ic("play") + "Start"; }
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.dataset && (e.target.dataset.lock || e.target.id === "flip")) { e.preventDefault(); e.target.click(); }
    if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); document.getElementById("q").focus(); }
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "res-age") { drawRes.n = 60; drawRes(); return; }
    if (t.dataset.check) {
      store.set("lg-check-" + t.dataset.check, t.checked ? "1" : "0");
      const box = t.closest(".checklist"), all = box.querySelectorAll("input"), on = box.querySelectorAll("input:checked").length, bar = document.getElementById("so-bar");
      if (bar) bar.style.width = on / all.length * 100 + "%";
      if (on === all.length && t.checked) { toast("كل البنود منجزة! يمكن التوقيع", "check"); confetti(); }
    }
    if (t.dataset.bdg) {
      store.set(bdgKey(t.dataset.bdg, t.dataset.n), t.checked ? "1" : "0");
      const b = BDG_ALL.find((x) => x.id === t.dataset.bdg), d = bdgDone(b), tot = b.items.length, p = d / tot * 360;
      const big = document.getElementById("bdg-big"); big.style.setProperty("--p", p + "deg"); document.getElementById("bdg-bar").style.width = d / tot * 100 + "%";
      const m = document.querySelector(`[data-bdg-open="${b.id}"]`); if (m) { m.style.setProperty("--p", p + "deg"); m.classList.toggle("earned", d === tot); }
      document.querySelectorAll(`[data-bdg-count="${b.id}"]`).forEach((e) => (e.textContent = arNum(d) + " من " + arNum(tot)));
      if (t.checked) t.closest("label").classList.add("pop");
      big.classList.toggle("earned", d === tot);
      if (t.checked && d === tot) { toast("أحسنت! نال الكشاف " + b.name, "award"); confetti(); }
      const s = document.getElementById("sash"); if (s) s.outerHTML = sash();
      return;
    }
    if (t.dataset.bb) {
      store.set(bbKey(t.dataset.bb, t.dataset.n), t.checked ? "1" : "0");
      const s = BB.stages.find((x) => x.id === t.dataset.bb), d = bbDone(s), tot = bbItems(s).length;
      document.getElementById("bb-bar-" + s.id).style.width = d / tot * 100 + "%";
      document.querySelectorAll(`[data-bb-count="${s.id}"]`).forEach((e) => (e.textContent = arNum(d)));
      if (t.checked && d === tot) { toast("أحسنت! اكتملت " + s.name, "star"); confetti(); }
      return;
    }
    if (t.dataset.yb) {
      store.set(ybKey(t.dataset.yb, t.dataset.n), t.checked ? "1" : "0");
      const s = YB.stages.find((x) => x.id === t.dataset.yb), d = ybDone(s), tot = ybTotal(s);
      document.getElementById("yb-bar-" + s.id).style.width = d / tot * 100 + "%";
      document.querySelectorAll(`[data-yb-count="${s.id}"]`).forEach((e) => (e.textContent = arNum(d)));
      if (t.checked) { t.closest("label").classList.add("pop"); if (d === tot) { toast("أحسنت! أُنجزت " + s.name, "star"); confetti(); } }
    }
    if (t.dataset.rb) {
      store.set(t.dataset.rb, t.checked ? "1" : "0");
      const total = (RB.stages || []).reduce((n, s) => n + (+s.units || 0), 0) || 264, earned = rbPoints();
      document.getElementById("rb-earned").textContent = `${arNum(earned)} / ${arNum(total)}`;
      document.getElementById("rb-bar").style.width = Math.min(100, earned / total * 100) + "%";
      if (t.checked) { t.closest("label") && t.closest("label").classList.add("pop"); if (earned >= total) confetti(); }
    }
    if (t.id === "gf-age") { gf.age = t.value; drawGames(); }
    if (t.id === "gf-space") { gf.space = t.value; drawGames(); }
  });
  document.addEventListener("input", (e) => { if (e.target.id === "gf-q") { gf.q = e.target.value; drawGames(); } if (e.target.id === "bdg-q") bdgFilter(); if (e.target.id === "song-q") { songQ = e.target.value; drawSongs(); } if (e.target.id === "res-q") { drawRes.n = 60; drawRes(); } if (e.target.id === "morse-in") document.getElementById("morse-out").textContent = toMorse(e.target.value); });
  document.addEventListener("submit", (e) => {
    const f = e.target; if (f.id !== "search-form" && !f.hasAttribute("data-search")) return;
    e.preventDefault(); const q = (f.querySelector("input").value || "").trim(); if (q) location.hash = "search/" + encodeURIComponent(q);
  });
  window.addEventListener("scroll", () => document.getElementById("to-top").classList.toggle("show", window.scrollY > 700), { passive: true });
  window.addEventListener("hashchange", route);
  updateCount();
  route();
})();
