// The Leaders Knot · chatbot ("Knot AI").
// 1) Turns every data file the site loads into small searchable pieces ("chunks").
// 2) For each question: finds the best chunks locally (asking /api/chat for keywords only for non-Arabic questions),
//    then asks /api/chat to answer from those chunks only (streamed).
(function (root) {
  "use strict";
  const W = root.window || root;

  // ---------- turning the data into chunks ----------
  const SKIP = new Set(["id", "color", "ink", "icon", "file", "url", "k", "c", "key", "outline", "letter"]);
  function flat(v, depth) {
    depth = depth || 0;
    if (v == null || typeof v === "boolean") return "";
    if (typeof v === "string" || typeof v === "number") return String(v).trim();
    if (Array.isArray(v)) {
      const short = v.every((x) => (typeof x === "string" && x.length < 40) || typeof x === "number");
      return v.map((x) => flat(x, depth + 1)).filter(Boolean).join(short ? "، " : "\n");
    }
    if (typeof v === "object") {
      return Object.entries(v).filter(([k]) => !SKIP.has(k)).map(([k, x]) => {
        const t = flat(x, depth + 1); if (!t) return "";
        return typeof x === "object" && !Array.isArray(x) ? t : (/^\d+$/.test(k) ? t : `${k}: ${t}`);
      }).filter(Boolean).join("\n");
    }
    return "";
  }
  const MAX = 2800;
  function buildChunks() {
    const out = [];
    const add = (src, title, href, obj) => {
      const text = typeof obj === "string" ? obj : flat(obj);
      if (!text) return;
      if (text.length <= MAX) { out.push({ src, title: String(title || src), href, text }); return; }
      const lines = text.split("\n"); let buf = "", part = 1;
      for (const l of lines) {
        if (buf && buf.length + l.length > MAX) { out.push({ src, title: `${title} (${part++})`, href, text: buf }); buf = ""; }
        buf += (buf ? "\n" : "") + l.slice(0, MAX);
      }
      if (buf) out.push({ src, title: part > 1 ? `${title} (${part})` : String(title), href, text: buf });
    };

    (W.AGES || []).forEach((a) => add("الفئات العمرية", a.name, "#age/" + a.id, a));
    (W.GAMES || []).forEach((g) => add("الألعاب", g.title, "#game/" + g.id, g));
    ((W.YELLS || {}).items || []).forEach((y) => add("كتاب الصرخات", y.title, "#song/y" + y.num, { title: y.title, lines: y.lines, note: y.note }));
    (W.TOOLKIT || []).forEach((t) => add("عدّة القائد", t.title, "#tool/" + t.id, t));
    Object.entries(W.IDEAS || {}).forEach(([k, v]) => add("مختبر الأفكار", "أفكار: " + k, "#lab", v));

    if (W.GB_LEVELS) add("الدفتر الأخضر", "مراحل الدفتر الأخضر", "#greenbook", { levels: W.GB_LEVELS, principles: W.GB_PRINCIPLES, note: W.GB_OUTLINE_NOTE });
    (W.GREENBOOK || []).forEach((s) => add("الدفتر الأخضر", `جلسة ${s.num}: ${s.title}`, "#session/" + s.id, s));

    const RB = W.REDBOOK;
    if (RB) {
      const { stages, annexes, ...head } = RB;
      add("الدفتر الأحمر", RB.title || "الدفتر الأحمر", "#redbook", head);
      (stages || []).forEach((s) => add("الدفتر الأحمر", s.name || s.heading, "#redbook", s));
      (annexes || []).forEach((a) => add("الدفتر الأحمر", `ملحق ${a.n}: ${a.title}`, "#redbook", a));
    }
    const BB = W.BEAVERBOOK;
    if (BB) {
      (BB.chapters || []).forEach((c) => add("دفتر القنادس", c.title, "#beaverbook", (c.blocks || []).map((b) => b.t || flat(b)).join("\n")));
      (BB.stages || []).forEach((s) => add("دفتر القنادس", s.name, "#beaverbook", s));
      (BB.badges || []).forEach((b) => add("دفتر القنادس", `شارة ${b.name}`, "#beaverbook", b));
    }
    const BG = W.BADGEBOOK;
    if (BG) {
      add("دليل الأوسمة", BG.title || "دليل الأوسمة", "#badgebook", (BG.intro || []).map((b) => b.t || flat(b)).join("\n"));
      (BG.groups || []).forEach((g) => (g.badges || []).forEach((b) => add("دليل الأوسمة", `${b.name} (${g.name})`, "#badgebook", b)));
    }
    const YB = W.YELLOWBOOK;
    if (YB) {
      add("الدفتر الأصفر", YB.title || "الدفتر الأصفر", "#yellowbook", { title: YB.title, branch: YB.branch, note: YB.note, intro: YB.intro });
      (YB.stages || []).forEach((s) => add("الدفتر الأصفر", s.name, "#yellowbook", s));
      (YB.annexes || []).forEach((a) => add("الدفتر الأصفر", a.heading, "#yellowbook", a));
    }
    const LG = W.LEADERS_GUIDE;
    if (LG) (LG.sections || []).forEach((s) => (s.pages || []).forEach((p) => add("دليل القائد · " + s.ar, p.title, "#guide/" + p.id, (p.blocks || []).map((b) => b.t || flat(b)).join("\n"))));
    (W.RESOURCES || []).forEach((r) => (r.sections || []).forEach((s) => (s.items || []).forEach((it) => add("الموارد · " + r.title, `${it.name}${it.en ? " (" + it.en + ")" : ""}`, "#resource/" + r.key, Object.assign({ section: s.title }, it)))));
    return out;
  }

  // ---------- search (BM25 with light Arabic normalisation) ----------
  const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
  function norm(s) {
    return String(s).toLowerCase()
      .replace(/[ً-ْٰـ]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d));
  }
  const STOP = new Set("في من على الى عن مع او ان ما هو هي هذا هذه ذلك التي الذي كل ثم لا لم قد كان the a an of to and or in on for is are what how with my me i".split(" "));
  function stem(w) {
    if (/^[a-z0-9]+$/.test(w)) return w.length > 4 ? w.replace(/(ing|es|s)$/, "") : w;
    for (const p of ["وبال", "وال", "بال", "كال", "فال", "لل", "ال"]) if (w.startsWith(p) && w.length - p.length >= 3) { w = w.slice(p.length); break; }
    for (const s of ["ات", "ون", "ين", "ها", "هم", "يه", "ه"]) if (w.endsWith(s) && w.length - s.length >= 3) { w = w.slice(0, -s.length); break; }
    return w;
  }
  const tokens = (s) => norm(s).split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 1 && !STOP.has(t)).map(stem);

  function Index(chunks) {
    this.chunks = chunks; this.df = new Map(); this.tf = []; this.len = [];
    chunks.forEach((c) => {
      const toks = tokens(c.title + " " + c.title + " " + c.src + " " + c.text), m = new Map();
      toks.forEach((t) => m.set(t, (m.get(t) || 0) + 1));
      m.forEach((_, t) => this.df.set(t, (this.df.get(t) || 0) + 1));
      this.tf.push(m); this.len.push(toks.length);
    });
    this.avg = this.len.reduce((a, b) => a + b, 0) / Math.max(1, this.len.length);
  }
  Index.prototype.search = function (query, n) {
    const q = [...new Set(tokens(query))], N = this.chunks.length, k1 = 1.4, b = 0.75;
    const scores = [];
    this.tf.forEach((m, i) => {
      let s = 0;
      for (const t of q) {
        const f = m.get(t); if (!f) continue;
        const df = this.df.get(t), idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * this.len[i] / this.avg));
      }
      if (s > 0) scores.push([s, i]);
    });
    scores.sort((a, b2) => b2[0] - a[0]);
    return scores.slice(0, n || 12).map(([s, i]) => Object.assign({ score: s }, this.chunks[i]));
  };

  const api = { buildChunks, Index, tokens };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }

  // ---------- chat UI ----------
  const CONTEXT_BUDGET = 18000; // characters of site content sent with each question
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let index = null;
  const history = []; // {role, content}

  function md(text) {
    const inline = (s) => esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/\[([^\]]+)\]\((#[^)\s]*)\)/g, (m, t, h) => `<a href="index.html${h}">${t}</a>`);
    const lines = text.split("\n"); let html = "", list = null, tbl = [];
    const close = () => { if (list) { html += `</${list}>`; list = null; } };
    // Markdown tables (| a | b |) become real tables with a "Copy table" button (pastes cleanly into Excel / Google Sheets).
    const cells = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
    const isSep = (r) => cells(r).every((c) => /^:?-{2,}:?$/.test(c));
    const flushTable = () => {
      if (!tbl.length) return;
      const hasHead = tbl.length > 1 && isSep(tbl[1]);
      const rows = tbl.filter((r) => !isSep(r)).map(cells);
      const head = hasHead ? rows.shift() : null;
      const width = Math.max(...rows.concat(head ? [head] : []).map((r) => r.length));
      const row = (r, tag) => "<tr>" + Array.from({ length: width }, (_, i) => `<${tag}>${inline(r[i] || "")}</${tag}>`).join("") + "</tr>";
      html += `<div class="tbl"><div class="tbl-scroll"><table dir="auto">${head ? "<thead>" + row(head, "th") + "</thead>" : ""}<tbody>${rows.map((r) => row(r, "td")).join("")}</tbody></table></div>` +
        `<button type="button" class="copy-table"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg><span>Copy table</span></button></div>`;
      tbl = [];
    };
    for (const raw of lines) {
      const l = raw.trimEnd();
      let m;
      if (/^\s*\|.*\|\s*$/.test(l)) { close(); tbl.push(l); continue; }
      flushTable();
      if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (list !== "ul") { close(); html += "<ul>"; list = "ul"; } html += `<li>${inline(m[1])}</li>`; }
      else if ((m = l.match(/^\s*(\d+|[٠-٩]+)[.)]\s+(.*)/))) { if (list !== "ol") { close(); html += "<ol>"; list = "ol"; } html += `<li>${inline(m[2])}</li>`; }
      else if ((m = l.match(/^#{1,4}\s+(.*)/))) { close(); html += `<h4>${inline(m[1])}</h4>`; }
      else if (!l.trim()) close();
      else { close(); html += `<p>${inline(l)}</p>`; }
    }
    close(); flushTable(); return html;
  }

  // Copies a table as both HTML and tab-separated text, so Excel, Google Sheets and Word all paste it into cells.
  async function copyTable(btn) {
    const table = btn.closest(".tbl").querySelector("table");
    const tsv = [...table.rows].map((r) => [...r.cells].map((c) => c.innerText.replace(/[\t\n\r]+/g, " ").trim()).join("\t")).join("\n");
    const htmlTable = `<table border="1">${table.innerHTML}</table>`;
    const label = btn.querySelector("span");
    try {
      if (W.ClipboardItem && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([tsv], { type: "text/plain" }), "text/html": new Blob([htmlTable], { type: "text/html" }) })]);
      } else { await navigator.clipboard.writeText(tsv); }
      label.textContent = "Copied"; btn.classList.add("done");
    } catch (e) { label.textContent = "Select the table and copy"; }
    setTimeout(() => { label.textContent = "Copy table"; btn.classList.remove("done"); }, 2000);
  }

  function bubble(role, html) {
    const d = document.createElement("div");
    d.className = "msg " + role; d.dir = "auto"; d.innerHTML = html;
    $("log").appendChild(d); d.scrollIntoView({ block: "end", behavior: "smooth" });
    $("welcome").hidden = true; return d;
  }

  async function getKeywords(question) {
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "keywords", messages: history.slice(-6).concat([{ role: "user", content: question }]) }) });
      if (!r.ok) return [];
      const j = await r.json(); return Array.isArray(j.keywords) ? j.keywords : [];
    } catch (e) { return []; }
  }

  // Arabic questions search the (Arabic) site directly; others need Claude to translate them into Arabic keywords.
  const isArabic = (s) => (s.match(/[\u0600-\u06FF]/g) || []).length >= (s.match(/[A-Za-z]/g) || []).length;

  function pickContext(question, keywords, prevQuestion) {
    const seen = new Set(), picked = [];
    const take = (list, w) => list.forEach((c) => { const k = c.href + "|" + c.title; if (!seen.has(k)) { seen.add(k); if (w) c.score *= w; picked.push(c); } });
    take(index.search(keywords.join(" ") + " " + question, 14));
    keywords.slice(0, 12).forEach((k) => take(index.search(k, 3)));
    if (prevQuestion) take(index.search(prevQuestion, 4), 0.5); // keeps the topic for follow-up questions
    picked.sort((a, b) => b.score - a.score);
    let used = 0; const ctx = [];
    for (const c of picked) { const block = `[${c.src} · ${c.title}]${c.href ? ` (link: ${c.href})` : ""}\n${c.text}`; if (used + block.length > CONTEXT_BUDGET) continue; ctx.push(block); used += block.length; c.used = true; }
    return { context: ctx.join("\n\n---\n\n"), sources: picked.filter((c) => c.used && c.href) };
  }

  async function ask(question, label, gen) {
    $("q").value = ""; autosize(); $("send").disabled = true; $("q").disabled = true;
    bubble("user", label ? `<p class="gen-label">${label}</p>` : `<p>${esc(question).replace(/\n/g, "<br>")}</p>`);
    const bot = bubble("bot", `<div class="typing"><i></i><i></i><i></i></div>`);
    let answer = "";
    try {
      // Only ask Claude for keywords when the local search can't handle the question on its own.
      const needKeywords = !isArabic(question) || index.search(question, 3).length < 3;
      const keywords = needKeywords ? await getKeywords(question) : [];
      const prevQuestion = (history.filter((m) => m.role === "user").pop() || {}).content || "";
      const { context, sources } = pickContext(question, keywords, prevQuestion);
      const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "answer", messages: history.slice(-8).concat([{ role: "user", content: question }]), context }) });
      if (!r.ok) {
        let msg = ""; try { msg = (await r.json()).error || ""; } catch (e) {}
        throw new Error(msg === "no_key" ? "المساعد غير مفعّل بعد: مفتاح Claude API غير موجود في إعدادات Vercel." : "تعذّر الوصول إلى المساعد. حاول مرة أخرى. " + msg);
      }
      const reader = r.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { done, value } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split("\n"); buf = parts.pop();
        for (const line of parts) {
          if (!line.startsWith("data:")) continue;
          let ev; try { ev = JSON.parse(line.slice(5)); } catch (e) { continue; }
          if (ev.type === "content_block_delta" && ev.delta && ev.delta.text) { answer += ev.delta.text; bot.innerHTML = md(answer); }
          if (ev.type === "error") throw new Error((ev.error && ev.error.message) || "خطأ");
        }
        $("log").lastElementChild.scrollIntoView({ block: "end" });
      }
      if (!answer) answer = "لم أستطع الإجابة هذه المرة. حاول صياغة السؤال بطريقة أخرى.";
      bot.innerHTML = md(answer);
      addActions(bot, answer, gen);
      history.push({ role: "user", content: question }, { role: "assistant", content: answer });
    } catch (e) {
      bot.classList.add("err"); bot.innerHTML = `<p>${esc(e.message || "حدث خطأ.")}</p>`;
    }
    $("send").disabled = false; $("q").disabled = false; $("q").focus();
  }

  // ---------- share & export (buttons under each finished answer) ----------
  const ICONS = {
    copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    wa: '<svg viewBox="0 0 24 24"><path d="M3 21l1.6-4.6A8.5 8.5 0 1 1 8 19.6L3 21z"/><path d="M9 9.5c.3 2.2 2.3 4.3 4.6 4.8l1.2-1.2 1.7.8c-.2 1-1 1.7-2 1.7C11.5 15.6 8.4 12.5 8.4 9.5c0-1 .7-1.8 1.7-2l.8 1.7z"/></svg>',
    word: '<svg viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13l1.2 5 1.8-4 1.8 4L14 13"/></svg>',
    again: '<svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
    pdf: '<svg viewBox="0 0 24 24"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg>',
  };

  // The answer as clean HTML: no copy buttons, links pointing at the live site.
  function exportHtml(answer) {
    const d = document.createElement("div"); d.innerHTML = md(answer);
    d.querySelectorAll(".copy-table").forEach((b) => b.remove());
    d.querySelectorAll("a[href]").forEach((a) => { a.href = new URL(a.getAttribute("href"), location.href).href; });
    return d.innerHTML;
  }
  const titleOf = (answer) => ((answer.match(/^#{1,4}\s+(.+)$/m) || [])[1] || "Knot AI answer").replace(/\*\*/g, "").trim();

  // Markdown → WhatsApp formatting: *bold*, plain links, table rows as lines.
  function toWhatsApp(answer) {
    const out = [];
    for (const raw of answer.split("\n")) {
      let l = raw.trimEnd();
      if (/^\s*\|.*\|\s*$/.test(l)) {
        const cells = l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
        l = cells.filter(Boolean).join(" · ");
      }
      l = l.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*\*(.+?)\*\*/g, "*$1*").replace(/^#{1,4}\s+(.*)/, "*$1*").replace(/^\s*[-•]\s+/, "• ");
      out.push(l);
    }
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n\n— Knot AI · The Leaders Knot";
  }

  const PAGE_CSS = `body{font-family:Tajawal,Arial,sans-serif;color:#17231d;line-height:1.6;max-width:760px;margin:24px auto;padding:0 16px}
    h1{font-size:20px;color:#14342a;margin:0 0 4px}.meta{color:#69756f;font-size:12px;margin:0 0 18px}
    h4{color:#14342a;font-size:16px;margin:16px 0 6px}table{border-collapse:collapse;width:100%;margin:10px 0;font-size:13px}
    th,td{border:1px solid #c9d3ce;padding:6px 8px;text-align:start;vertical-align:top}th{background:#eef2f0;color:#14342a}
    a{color:#2b6350}`;
  const docFor = (answer) => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(titleOf(answer))}</title><style>${PAGE_CSS}</style></head>` +
    `<body dir="auto"><h1>${esc(titleOf(answer))}</h1><p class="meta">Knot AI · The Leaders Knot · ${new Date().toLocaleDateString("en-GB")}</p>${exportHtml(answer)}</body></html>`;
  const fileName = (answer, ext) => titleOf(answer).replace(/[\\/:*?"<>|#]+/g, "").slice(0, 60).trim() + "." + ext;

  function flash(btn, text) {
    const span = btn.querySelector("span"), old = span.textContent;
    span.textContent = text; btn.classList.add("done");
    setTimeout(() => { span.textContent = old; btn.classList.remove("done"); }, 1800);
  }

  function addActions(bot, answer, gen) {
    const bar = document.createElement("div");
    bar.className = "acts";
    const mk = (key, label, fn) => {
      const b = document.createElement("button"); b.type = "button"; b.innerHTML = ICONS[key] + `<span>${label}</span>`;
      b.addEventListener("click", () => fn(b)); bar.appendChild(b);
    };
    mk("copy", "Copy", async (b) => {
      try {
        if (W.ClipboardItem && navigator.clipboard.write) {
          await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([toWhatsApp(answer)], { type: "text/plain" }), "text/html": new Blob([exportHtml(answer)], { type: "text/html" }) })]);
        } else await navigator.clipboard.writeText(toWhatsApp(answer));
        flash(b, "Copied");
      } catch (e) { flash(b, "Couldn't copy"); }
    });
    mk("wa", "WhatsApp", () => { W.open("https://wa.me/?text=" + encodeURIComponent(toWhatsApp(answer)), "_blank", "noopener"); });
    mk("word", "Word", (b) => {
      // An HTML document saved as .doc: Word, Google Docs and Pages all open it, tables included.
      const blob = new Blob(["\ufeff" + docFor(answer).replace("<html>", '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">')], { type: "application/msword" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fileName(answer, "doc");
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      flash(b, "Downloaded");
    });
    mk("pdf", "PDF", (b) => {
      // Opens the answer alone in a print view; choose "Save as PDF" there.
      const w = W.open("", "_blank");
      if (!w) { flash(b, "Allow pop-ups"); return; }
      w.document.write(docFor(answer).replace("</body>", "<script>onload=()=>setTimeout(()=>print(),300)<\/script></body>"));
      w.document.close();
    });
    if (gen) mk("again", "Another idea", () => { const g = Object.assign({}, gen, { again: (gen.again || 0) + 1 }); runGen(g); });
    bot.appendChild(bar);
  }

  // ---------- voice input (Web Speech API: Chrome, Edge, Safari, Android; hidden where unsupported) ----------
  function setupVoice() {
    const SR = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!SR) return;
    const mic = $("mic"), langBtn = $("lang");
    mic.hidden = false; langBtn.hidden = false;
    const LANGS = { ar: { code: "ar-LB", label: "ع", name: "Arabic" }, en: { code: "en-US", label: "EN", name: "English" } };
    let lang = "ar"; try { lang = localStorage.getItem("knotVoiceLang") || "ar"; } catch (e) {}
    const showLang = () => { const L = LANGS[lang]; langBtn.textContent = L.label; langBtn.title = langBtn.ariaLabel = "Voice language: " + L.name + " (tap to switch)"; };
    showLang();
    langBtn.addEventListener("click", () => { lang = lang === "ar" ? "en" : "ar"; try { localStorage.setItem("knotVoiceLang", lang); } catch (e) {} showLang(); if (rec) rec.stop(); });

    let rec = null, base = "";
    const stop = () => { mic.classList.remove("on"); mic.title = mic.ariaLabel = "Speak your question"; rec = null; };
    mic.addEventListener("click", () => {
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = LANGS[lang].code; rec.interimResults = true; rec.continuous = false;
      base = $("q").value.trim(); base = base ? base + " " : "";
      rec.onresult = (e) => {
        let text = ""; for (const r of e.results) text += r[0].transcript;
        $("q").value = base + text; autosize();
      };
      rec.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") $("q").placeholder = "Allow the microphone in your browser to speak your question.";
        else if (e.error === "no-speech") $("q").placeholder = "Didn't hear anything. Tap the mic and try again.";
      };
      rec.onend = () => { stop(); $("q").focus(); };
      try { rec.start(); mic.classList.add("on"); mic.title = mic.ariaLabel = "Listening… tap to stop"; } catch (e) { stop(); }
    });
  }

  // ---------- AI Idea Lab: the site's 8 Idea Lab generators, built by Knot AI from the site's content ----------
  const UNITS = [["beavers", "Beavers (القنادس) 4–6"], ["cubs", "Cubs & Brownies (الزهرات والجراميز) 7–11"], ["scouts", "Scouts & Guides (الكشافة والمرشدات) 11–15"], ["pioneers", "Pioneers (الرائدات) 16–18"], ["rovers", "Rovers (الجوالة) 16+"]];
  const unitName = (id) => (UNITS.find((u) => u[0] === id) || UNITS[2])[1];
  const pickOne = (a) => (a && a.length ? a[Math.floor(Math.random() * a.length)] : "");
  const GENS = [
    { id: "meeting", ico: "🧩", name: "Meeting builder", c: "#f28c38", blurb: "A full timed meeting: games, yell, skill and reflection.", btn: "Build my meeting", fields: ["unit", "len", "theme", "place"] },
    { id: "spark", ico: "🎲", name: "Spark machine", c: "#7c5cff", blurb: "A surprise mission, place, twist and reward, turned into an activity.", btn: "Spin", fields: ["unit"] },
    { id: "theme", ico: "🚩", name: "Theme night", c: "#e5484d", blurb: "A story world for a meeting, campfire or camp day.", btn: "New theme", fields: ["unit", "event", "theme"] },
    { id: "remix", ico: "🔀", name: "Game remixer", c: "#26a44f", blurb: "A fresh version of a game from the site.", btn: "Remix it", fields: ["game", "unit"] },
    { id: "term", ico: "🗓️", name: "Term planner", c: "#0e9aa7", blurb: "Week-by-week plan following the unit's book.", btn: "Plan the term", fields: ["unit", "weeks"] },
    { id: "reflect", ico: "💬", name: "Reflection questions", c: "#3b82f6", blurb: "Questions to close a meeting or campfire.", btn: "Give me questions", fields: ["unit", "topic"] },
    { id: "rainy", ico: "☔", name: "Rainy day rescue", c: "#64748b", blurb: "The plan fell through? An indoor plan right now.", btn: "Rescue me", fields: ["unit", "rlen"] },
    { id: "service", ico: "❤️", name: "Service project", c: "#da2f6b", blurb: "A community service project the unit can run.", btn: "Give me a project", fields: ["unit"] },
  ];
  function fieldHtml(f, p) {
    const sel = (id, label, opts, v) => `<label class="gf"><span>${label}</span><select id="g-${id}">${opts.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(v) ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
    const themes = ((W.IDEAS || {}).themes || []).map((t) => [t.name, t.name]);
    const games = (W.GAMES || []).map((g) => [g.id, g.title]);
    switch (f) {
      case "unit": return sel("unit", "Unit", UNITS, p.get("age") || "scouts");
      case "len": return sel("len", "Duration", [["60", "1 hour"], ["90", "1.5 hours"], ["120", "2 hours"]], p.get("len") || "120");
      case "rlen": return sel("rlen", "Time available", [["30", "30 minutes"], ["60", "1 hour"], ["90", "1.5 hours"]], "60");
      case "theme": return sel("theme", "Theme", [["surprise", "Surprise me"], ["none", "No theme"]].concat(themes), "surprise");
      case "place": return sel("place", "Place", [["both", "Indoor and outdoor"], ["indoor", "Indoor only"], ["outdoor", "Outdoor only"]], "both");
      case "event": return sel("event", "For", [["meeting", "A weekly meeting"], ["campfire", "A campfire evening"], ["camp", "A camp day"]], "meeting");
      case "weeks": return sel("weeks", "Weeks", [["8", "8"], ["10", "10"], ["12", "12"], ["14", "14"]], "10");
      case "game": return sel("game", "Game", [["", "Random game"]].concat(games), p.get("game") || "");
      case "topic": return `<label class="gf"><span>Topic (optional)</span><input id="g-topic" type="text" dir="auto" placeholder="e.g. teamwork, the scout law, today's hike"></label>`;
    }
    return "";
  }
  function openGen(id, p) {
    const g = GENS.find((x) => x.id === id); if (!g) return;
    p = p || new URLSearchParams();
    document.querySelectorAll(".gen").forEach((b) => b.setAttribute("aria-pressed", b.dataset.gen === id));
    const form = $("gen-form");
    form.style.setProperty("--c", g.c);
    form.innerHTML = `<div class="gf-head"><span class="gico">${g.ico}</span><div><b>${g.name}</b><small>${g.blurb}</small></div></div>
      <div class="gf-grid">${g.fields.map((f) => fieldHtml(f, p)).join("")}
      <label class="gf wide"><span>Anything else? (optional)</span><input id="g-notes" type="text" dir="auto" placeholder="Group size, materials, a goal, a place…"></label></div>
      <button type="submit" class="gf-go">✨ ${g.btn}</button>`;
    form.dataset.gen = id; form.hidden = false;
    form.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  const v = (id) => { const el = $("g-" + id); return el ? el.value.trim() : ""; };
  function readGen(id) {
    const o = { id };
    ["unit", "len", "rlen", "theme", "place", "event", "weeks", "game", "topic", "notes"].forEach((k) => { const x = v(k); if (x) o[k] = x; });
    if (id === "theme" && (!o.theme || o.theme === "surprise" || o.theme === "none")) o.theme = pickOne(((W.IDEAS || {}).themes || []).map((t) => t.name)) || "";
    if (id === "meeting" && o.theme === "surprise") o.theme = pickOne(((W.IDEAS || {}).themes || []).map((t) => t.name)) || "";
    if (id === "spark") { const I = W.IDEAS || {}; o.mission = pickOne(I.missions); o.setting = pickOne(I.settings); o.twist = pickOne(I.twists); o.reward = pickOne(I.rewards); }
    if (id === "remix" && !o.game) o.game = (pickOne(W.GAMES || []) || {}).id || "";
    return o;
  }
  function genPrompt(o) {
    const u = unitName(o.unit), game = (W.GAMES || []).find((x) => x.id === o.game);
    const tail = (o.notes ? `\nExtra details from the leader: ${o.notes}` : "") + (o.again ? `\nGive a clearly different idea from your previous answer${o.again > 1 ? "s" : ""}.` : "");
    switch (o.id) {
      case "meeting": return `Idea Lab · Meeting builder. Build a complete ${o.len || 120}-minute weekly meeting for ${u}. ${o.theme && o.theme !== "none" ? `Theme: «${o.theme}». Tie the games and story to it.` : "No theme."} Place: ${o.place === "indoor" ? "indoor only" : o.place === "outdoor" ? "outdoor only" : "indoor and outdoor"}. Use games, yells and book sessions from the site for this unit: an energetic opening game, a yell, a skill block taken from the unit's book, a main challenge game, and a reflection question. Give the program table, then materials and safety tips.${tail}`;
      case "spark": return `Idea Lab · Spark machine. Turn these four random ingredients into one ready-to-run activity for ${u}: mission «${o.mission}», place «${o.setting}», twist «${o.twist}», reward «${o.reward}». Base it on a game or session from the site where you can. Give: the story hook, how to play step by step, time, materials, and how to adapt it for a smaller group.${tail}`;
      case "theme": return `Idea Lab · Theme night. Build a story world for ${o.event === "campfire" ? "a campfire evening" : o.event === "camp" ? "a full camp day" : "a weekly meeting"} for ${u} around the theme «${o.theme}». Give: the story and the leaders' roles, how to dress up the place, 3 games from the site reskinned for the story, a yell from the site to use, the final challenge and the closing. ${o.event === "camp" ? "Include a day schedule table." : "Include the program table."}${tail}`;
      case "remix": return `Idea Lab · Game remixer. Take the site's game «${game ? game.title : o.game}» and create 3 new versions of it for ${u}: one with a story theme, one with a rule twist, and one for a different place (indoor, night or water). For each: name, what changes, how to play, materials. Link the original game.${tail}`;
      case "term": return `Idea Lab · Term planner. Plan a ${o.weeks || 10}-week term for ${u}, following the stages and sessions of this unit's book on the site (link each session you use). Give a table with: week, focus, book session or badge work, main game, and a yell. Include one outing and one service activity, and end with a celebration or ceremony week.${tail}`;
      case "reflect": return `Idea Lab · Reflection questions. Give 6 short reflection questions for the end of a meeting or campfire with ${u}${o.topic ? `, about «${o.topic}»` : ""}. Match the age, tie them to the scout law or promise where it fits (from the site), and add one tip on how to run the reflection circle. Write the questions in Arabic, with an English translation under each.${tail}`;
      case "rainy": return `Idea Lab · Rainy day rescue. The outdoor plan is cancelled. Build a ${o.rlen || 60}-minute indoor plan for ${u} right now, using indoor games, yells and quiet activities from the site that need little or no material. Give the program table and a short list of what to grab.${tail}`;
      case "service": return `Idea Lab · Service project. Suggest a community service project ${u} can run in Saida over 2–4 meetings. Give: the idea and why it fits the age, the steps meeting by meeting, roles for the patrols, materials, safety, and how to reflect on it after. Link any related badge or book session from the site.${tail}`;
    }
    return "";
  }
  function genLabel(o) {
    const g = GENS.find((x) => x.id === o.id), game = (W.GAMES || []).find((x) => x.id === o.game);
    const bits = [unitName(o.unit).split(" (")[0]];
    if (o.len) bits.push(o.len / 60 + (o.len == 60 ? " hour" : " hours"));
    if (o.rlen) bits.push(o.rlen + " min");
    if (o.weeks) bits.push(o.weeks + " weeks");
    if (o.theme && o.theme !== "none" && o.id !== "spark") bits.push("«" + o.theme + "»");
    if (o.event && o.event !== "meeting") bits.push(o.event === "camp" ? "camp day" : "campfire");
    if (game) bits.push("«" + game.title + "»");
    if (o.topic) bits.push(o.topic);
    if (o.id === "spark") bits.push("«" + o.mission + "»");
    if (o.notes) bits.push(o.notes);
    return `<span class="gen-tag" style="--c:${g.c}">${g.ico} ${g.name}${o.again ? " · another idea" : ""}</span> ${bits.map(esc).join(" · ")}`;
  }
  function runGen(o) { if ($("send").disabled) return; ask(genPrompt(o), genLabel(o), o); }
  function setupLab() {
    const box = $("gens"); if (!box) return;
    box.innerHTML = GENS.map((g) => `<button type="button" class="gen" data-gen="${g.id}" style="--c:${g.c}" aria-pressed="false"><span class="gico">${g.ico}</span><b>${g.name}</b><small>${g.blurb}</small></button>`).join("");
    box.addEventListener("click", (e) => { const b = e.target.closest(".gen"); if (b) openGen(b.dataset.gen); });
    $("gen-form").addEventListener("submit", (e) => { e.preventDefault(); const id = $("gen-form").dataset.gen; if (id) runGen(readGen(id)); });
    const lab = $("open-lab");
    if (lab) lab.addEventListener("click", () => { $("welcome").hidden = false; $("welcome").scrollIntoView({ behavior: "smooth" }); });
    // chat.html?lab=meeting&age=scouts opens a generator (links from the site's units and games)
    const p = new URLSearchParams(location.search);
    if (p.get("lab")) openGen(p.get("lab"), p);
  }

  function autosize() { const t = $("q"); t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 180) + "px"; }

  document.addEventListener("DOMContentLoaded", () => {
    const siteChunks = buildChunks();
    index = new Index(siteChunks);
    $("count").textContent = index.chunks.length.toLocaleString("ar-LB");
    // Add the group's own knowledge (chatbot/knowledge.md): every "## Heading" section becomes one searchable piece.
    fetch("/api/chat?knowledge=1").then((r) => (r.ok ? r.json() : null)).then((j) => {
      const text = (j && j.text) || ""; if (!text.trim()) return;
      const extra = text.split(/^##\s+/m).slice(1).map((sec) => {
        const nl = sec.indexOf("\n"), title = (nl < 0 ? sec : sec.slice(0, nl)).trim(), body = nl < 0 ? "" : sec.slice(nl + 1).trim();
        return body ? { src: "Group knowledge", title, href: "", text: body.slice(0, 6000) } : null;
      }).filter(Boolean);
      if (!extra.length) return;
      index = new Index(siteChunks.concat(extra));
      $("count").textContent = index.chunks.length.toLocaleString("ar-LB");
    }).catch(() => {});
    $("form").addEventListener("submit", (e) => { e.preventDefault(); const q = $("q").value.trim(); if (q && !$("send").disabled) ask(q); });
    $("q").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("form").requestSubmit(); } });
    $("q").addEventListener("input", autosize);
    setupVoice();
    $("log").addEventListener("click", (e) => { const b = e.target.closest(".copy-table"); if (b) copyTable(b); });
    setupLab();
    document.querySelectorAll("[data-ask]").forEach((b) => b.addEventListener("click", () => ask(b.dataset.ask)));
    $("clear").addEventListener("click", () => { history.length = 0; $("log").innerHTML = ""; $("welcome").hidden = false; $("q").focus(); });
  });
})(typeof window !== "undefined" ? window : globalThis);
