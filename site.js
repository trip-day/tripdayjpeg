// Words the script writes on the page: Arabic pages carry their own (window.L10N, from ar.json via build_ar.py)
const t = s => (window.L10N && window.L10N.strings[s]) || s;

// Arabic lengthened with kashida (ـ): joining strokes grow, letters never change and stay connected.
const NO_LEFT_JOIN = "اأإآدذرزوؤةىء", MARK = /[\u064B-\u065F\u0670]/;
const joins = text => {               // positions (after a letter and its marks) where a kashida can go
  const out = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (!/[\u0620-\u064A]/.test(c) || NO_LEFT_JOIN.includes(c)) continue;
    let k = i + 1;
    while (k < text.length && MARK.test(text[k])) k++;
    if (c === "ل" && "اأإآ".includes(text[k])) continue;   // never split the لا ligature
    if (k < text.length && /[\u0620-\u064A]/.test(text[k])) out.push(k);
  }
  return out;
};
// Menus (homepage and top of every page): each Arabic name made exactly as wide as the English one above it
const trackMenu = () => document.querySelectorAll("nav a, header .name, footer a, footer .copy, .label, .sec-title, .send .flip, .send button").forEach(a => {
  const en = a.querySelector(".en"), ar = a.querySelector(".ar-sub");
  if (en && ar && en.offsetParent) kashidaFit(ar, en.getBoundingClientRect().width);
});
// A word with no joins to lengthen (e.g. الأردن): space it out instead, only at the gaps where its letters
// already don't touch, so nothing that should be joined is ever pulled apart
const spaceOut = (ar, text, target) => {
  const pieces = [];
  let cur = "";
  for (let i = 0; i < text.length; i++) {
    cur += text[i];
    const next = text[i + 1];
    if (next === undefined || MARK.test(next)) continue;
    const c = text[i].match(MARK) ? cur.replace(/[\u064B-\u065F\u0670]/g, "").slice(-1) : text[i];
    if (c === " " || next === " " || NO_LEFT_JOIN.includes(c) || !/[\u0620-\u064A]/.test(c)) { pieces.push(cur); cur = ""; }
  }
  if (cur) pieces.push(cur);
  ar.textContent = "";
  const spans = pieces.map(p => { const s = document.createElement("span"); s.textContent = p; ar.appendChild(s); return s; });
  if (spans.length < 2) return;
  const gap = (target - ar.getBoundingClientRect().width) / (spans.length - 1);
  if (gap > 0) spans.slice(1).forEach(s => s.style.marginRight = `${gap}px`);
};
// Lengthen an Arabic element to a target width (px), adding strokes in turn along its joins; keeps the closest fit
const kashidaFit = (ar, target) => {
  const text = ar.dataset.text || (ar.dataset.text = ar.textContent);
  const spots = joins(text);
  if (!spots.length) return spaceOut(ar, text, target);
  const build = counts => { let s = "", last = 0; spots.forEach((p, i) => { s += text.slice(last, p) + "ـ".repeat(counts[i]); last = p; }); return s + text.slice(last); };
  const counts = spots.map(() => 0);
  ar.textContent = text;
  const order = spots.map((_, i) => i).sort((x, y) => ((x * 0.618) % 1) - ((y * 0.618) % 1));
  for (let step = 0, guard = 0; spots.length && guard < 600; guard++, step++) {
    const n = order[step % order.length];
    counts[n]++; ar.textContent = build(counts);
    const w = ar.getBoundingClientRect().width;
    if (w > target) {
      const over = w - target; counts[n]--; ar.textContent = build(counts);
      if (target - ar.getBoundingClientRect().width > over) { counts[n]++; ar.textContent = build(counts); }
      break;
    }
  }
};

// Region pages: turn the menu into a solid black bar once the opening photo has scrolled away
(() => {
  const lead = document.querySelector(".lead"), bar = document.querySelector("header");
  if (!lead) return;
  const check = () => document.body.classList.toggle("past", lead.getBoundingClientRect().bottom <= bar.offsetHeight);
  check();
  addEventListener("scroll", check, { passive: true });
  addEventListener("resize", check);

  // Clicking the opening photo scrolls just far enough to show the heading below it
  lead.addEventListener("click", ev => {
    ev.preventDefault();
    const t = document.querySelector("#title").getBoundingClientRect();
    const toTop = t.top - bar.offsetHeight;                  // heading right under the menu
    const reveal = Math.min(t.bottom - innerHeight, toTop);  // heading just in view at the bottom
    scrollBy({ top: reveal > 5 ? reveal : toTop });
  });
})();

// Homepage: stretch the name sideways so its edges line up with the page links below
(() => {
  const h = document.querySelector(".cover h1");
  if (!h) return;
  const links = [...document.querySelectorAll(".cover nav a:not(.lang)")];
  const ctx = document.createElement("canvas").getContext("2d");
  const fit = () => {
    h.style.transform = "none";
    // Size follows the link row, so the letters keep the same proportions at any window width
    const row = links[links.length - 1].getBoundingClientRect(), one = links[0].getBoundingClientRect();
    h.style.fontSize = row.top === one.top ? `${(row.right - one.left) * 0.205}px` : "";
    const r = document.createRange();
    r.selectNodeContents(h);
    const box = r.getBoundingClientRect(), cs = getComputedStyle(h);
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const first = ctx.measureText("T"), last = ctx.measureText("Y");
    const left = box.left - first.actualBoundingBoxLeft;   // true edge of the T
    const right = box.right - parseFloat(cs.letterSpacing) - (last.width - last.actualBoundingBoxRight); // true edge of the Y
    const rects = links.map(a => a.getBoundingClientRect());
    const L = Math.min(...rects.map(x => x.left)), R = Math.max(...rects.map(x => x.right));
    const s = (R - L) / (right - left), o = h.getBoundingClientRect().left;
    h.style.transform = `translateX(${L - o - (left - o) * s}px) scaleX(${s})`;
    h.dataset.stretch = s.toFixed(2);
  };
  // Center the name and links together on the physical screen, allowing for the
  // browser's tabs and toolbar. On phones, center them in the visible page.
  const cover = document.querySelector(".cover");
  const center = () => {
    cover.style.top = "0px";
    const n = h.getBoundingClientRect(), m = links[links.length - 1].getBoundingClientRect();
    const caps = parseFloat(getComputedStyle(h).fontSize) * 0.36;
    const top = (n.top + n.bottom) / 2 - caps, bottom = (m.top + m.bottom) / 2 + 6;
    const page = innerHeight / 2;
    let goal = page;
    if (!matchMedia("(pointer:coarse)").matches) {
      const pageTop = screenY + outerHeight - innerHeight;
      goal = screen.height / 2 - pageTop;
      goal = Math.min(page, Math.max(innerHeight * 0.3, goal)); // only ever lift, and not too far in small windows
    }
    const LIFT = 0.4; // 0 = name centered in the window, 1 = block centered on the whole screen
    cover.style.top = `${Math.round((goal - (top + bottom) / 2) * LIFT)}px`;
  };
  // Arabic name laid over the English one, centred on it (English homepage)
  const ar = document.querySelector(".cover .ar-name");
  const overlay = () => {
    if (!ar) return;
    ar.style.fontSize = getComputedStyle(h).fontSize;
    ar.style.left = ar.style.top = "0px";
    const n = h.getBoundingClientRect(), a = ar.getBoundingClientRect();
    // Right edge of the ت lines up with the right edge of the Y (fit() puts the Y's edge at the end of the link row),
    // then تريب is spaced out until the left edge of the last ي lines up with the left edge of the T
    const rects = links.map(l => l.getBoundingClientRect());
    const tLeft = Math.min(...rects.map(x => x.left)), yRight = Math.max(...rects.map(x => x.right));
    // Stretch the whole red name sideways (letters stay joined) so the ت ends at the Y's right edge
    // and the last ي starts at the T's left edge
    const tr = ar.querySelector(".k-tr");
    const charBox = (node, i) => { const r = document.createRange(); r.setStart(node, i); r.setEnd(node, i + 1); return r.getBoundingClientRect(); };
    const acs = getComputedStyle(ar);
    ctx.font = `${acs.fontWeight} ${acs.fontSize} ${acs.fontFamily}`;
    const bearing = -ctx.measureText("ي").actualBoundingBoxLeft;
    ar.style.transform = "none"; ar.style.transformOrigin = "0 50%";
    const box = ar.getBoundingClientRect(), lastText = ar.lastChild;
    const inkL = charBox(lastText, lastText.length - 1).left + bearing - box.left;   // from the box's left edge
    const inkR = charBox(tr.firstChild, 0).right - box.left;
    const s = (yRight - tLeft) / (inkR - inkL);
    ar.style.left = `${tLeft - inkL * s - (box.left - parseFloat(ar.style.left || 0))}px`;
    ar.style.transform = `scaleX(${s})`;
    const UP = 0; // Trip: was 25px up, then back down 25px
    ar.style.top = `${(n.top + n.bottom) / 2 - (a.top + a.bottom) / 2 - UP}px`;
  };
  // Arabic menu names: each is lengthened to exactly the width of the English name above it.
  // Arabic tracking is done with kashida (ـ): the joining strokes between letters get longer, the letters
  // themselves never change and stay connected. Strokes are added in turn across the word's joins until it fits.
  const place = () => { trackMenu(); fit(); center(); overlay(); };
  place();
  addEventListener("resize", place);
})();

// Phone menu (the homepage has none)
(() => {
  const b = document.querySelector(".menu");
  if (!b) return;
  const set = open => {
    document.body.classList.toggle("nav-open", open);
    b.setAttribute("aria-expanded", open);
    b.textContent = open ? t("Close") : t("Menu");
  };
  b.onclick = () => set(!document.body.classList.contains("nav-open"));
  addEventListener("keydown", ev => ev.key === "Escape" && set(false));
})();

// Full-screen photo viewer: click a photo, then use arrows, swipe, or Esc.
(() => {
  const photos = [...document.querySelectorAll("a.photo")];
  if (!photos.length) return;
  const d = document.createElement("dialog");
  d.setAttribute("aria-label", t("Photo viewer"));
  d.tabIndex = -1;
  d.innerHTML = `<img alt=""><button class="x">${t("Close")}</button><button class="prev">${t("Previous")}</button><output></output><button class="fwd">${t("Next")}</button>`;
  document.body.append(d);
  const im = d.querySelector("img");
  const full = a => a.dataset.full || a.href;
  let at = 0, x0 = 0;
  const show = i => {
    at = (i + photos.length) % photos.length;
    im.src = full(photos[at]);
    im.alt = photos[at].querySelector("img").alt;
    d.querySelector("output").textContent = (window.L10N ? window.L10N.patterns["{n} of {total}"] : "{n} of {total}").replace("{n}", at + 1).replace("{total}", photos.length);
    new Image().src = full(photos[(at + 1) % photos.length]);
  };
  photos.forEach((a, i) => !a.matches(".lead") && a.addEventListener("click", ev => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    ev.preventDefault(); show(i); d.showModal(); d.focus();
  }));
  d.querySelector(".x").onclick = () => d.close();
  d.querySelector(".prev").onclick = () => show(at - 1);
  d.querySelector(".fwd").onclick = () => show(at + 1);
  d.addEventListener("click", ev => ev.target === d && d.close());
  d.addEventListener("keydown", ev => {
    if (ev.key === "ArrowRight") show(at + 1);
    if (ev.key === "ArrowLeft") show(at - 1);
  });
  d.addEventListener("touchstart", ev => (x0 = ev.touches[0].clientX), { passive: true });
  d.addEventListener("touchend", ev => {
    const dx = ev.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
  });
})();

// Contact form: sends through FormSubmit (formsubmit.co, emails studio@) without leaving the page; on the local preview there is nowhere to send it, so it says so
(() => {
  const f = document.querySelector("form.send");
  if (!f) return;
  const status = f.querySelector(".status");
  f.addEventListener("submit", async ev => {
    ev.preventDefault();
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { status.textContent = t("Preview only: messages send once the site is online."); return; }
    const btn = f.querySelector("button"); btn.disabled = true; status.textContent = t("Sending…");
    try {
      const d = Object.fromEntries(new FormData(f));
      if (d._honey) throw 0;
      d._subject = "Trip Day site: " + d.subject; d._replyto = d.email;
      const r = await fetch(f.action.replace("formsubmit.co/", "formsubmit.co/ajax/"), { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(d) });
      if (!r.ok || String((await r.json()).success) !== "true") throw 0;
      f.reset(); status.textContent = t("Message sent. Thank you.");
    } catch { status.textContent = t("Something went wrong. Please email studio@dayaudiovisual.com."); }
    btn.disabled = false;
  });
})();

// Page headings: the Arabic on the right is lengthened to the width of the English letters (as drawn, stretched),
// and set in from the right edge by the same distance the English letters start from the left edge
document.querySelectorAll(".title-row").forEach(row => {
  const ar = row.querySelector(".h1-ar");
  if (!ar) return;
  const h = row.querySelector("h1, b"), ctx = document.createElement("canvas").getContext("2d");
  const fit = () => {
    ar.style.marginRight = "0px";
    const text = h.firstChild, r = document.createRange();
    r.selectNodeContents(h);
    const box = r.getBoundingClientRect(), cs = getComputedStyle(h);
    const label = cs.textTransform === "uppercase" ? text.textContent.toUpperCase() : text.textContent;
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const s = box.width / (ctx.measureText(label).width + parseFloat(cs.letterSpacing) * label.length || 1);
    const first = ctx.measureText(label[0]), last = ctx.measureText(label[label.length - 1]);
    const inkL = box.left - first.actualBoundingBoxLeft * s;
    const inkR = box.right - (parseFloat(cs.letterSpacing) + last.width - last.actualBoundingBoxRight) * s;
    kashidaFit(ar, inkR - inkL);
    const rowBox = row.getBoundingClientRect();
    ar.style.marginRight = `${inkL - rowBox.left}px`;
  };
  fit();
  document.fonts.ready.then(fit);
  addEventListener("resize", fit);
});

// Top menu on subpages (the homepage does its own in place())
if (!document.querySelector(".cover")) { trackMenu(); document.fonts.ready.then(trackMenu); addEventListener("resize", trackMenu); }

// Places: each Arabic line lengthened to the width of its English line (as drawn, stretched)
(() => {
  const en = [...document.querySelectorAll(".places .pl-en span")], ar = [...document.querySelectorAll(".places .pl-ar span")];
  if (!ar.length) return;
  const fit = () => ar.forEach((a, i) => en[i] && kashidaFit(a, en[i].getBoundingClientRect().width));
  fit(); document.fonts.ready.then(fit); addEventListener("resize", fit);
})();

// Split quote bars: each Arabic line lengthened to the drawn width of the English block, then justified to it exactly
(() => {
  const bars = [...document.querySelectorAll(".quote-bar.split")];
  if (!bars.length) return;
  const fit = () => bars.forEach(bar => {
    const en = bar.querySelector(".q-en blockquote"), ar = bar.querySelector(".q-ar blockquote");
    if (matchMedia("(max-width:700px)").matches) {   // phones: plain text, no stretching
      ar.style.width = ""; ar.querySelectorAll("span").forEach(s => { if (s.dataset.text) s.textContent = s.dataset.text; s.style.textAlignLast = ""; });
      const ac = bar.querySelector(".q-ar figcaption"); if (ac && ac.dataset.text) ac.textContent = ac.dataset.text;
      return;
    }
    const target = en.getBoundingClientRect().width;
    ar.style.width = `${target}px`;
    const enLines = [...en.querySelectorAll("span")];
    ar.querySelectorAll("span").forEach((s, i) => {
      // Each Arabic line matches the drawn length of its own English line; a short English line (one that can't be
      // spread, like G.O.D.) keeps its length and sits at the start, mirrored on the right
      const r = document.createRange(); r.selectNodeContents(enLines[i] || en);
      const w = Math.min(r.getBoundingClientRect().width, target);
      const full = w > target - 4;
      s.style.display = "inline-block"; s.style.width = "max-content";
      kashidaFit(s, (full ? target : w) - 2);
      s.style.display = ""; s.style.width = "";
      s.style.textAlignLast = full ? "" : "start";
    });
    // Credit line under each block: Arabic lengthened to the English credit's drawn width
    const ec = bar.querySelector(".q-en figcaption"), ac = bar.querySelector(".q-ar figcaption");
    if (ec && ac) { ac.style.width = "max-content"; kashidaFit(ac, ec.getBoundingClientRect().width); }
  });
  fit(); document.fonts.ready.then(fit); addEventListener("resize", fit);
})();

// Years: Arabic-Indic numerals tracked to the English year's drawn width, right edges together
(() => {
  const ys = [...document.querySelectorAll(".year-wrap")];
  if (!ys.length) return;
  const fit = () => ys.forEach(w => {
    const en = w.querySelector(".year"), ar = w.querySelector(".year-ar");
    // Chrome won't letter-space Arabic-script digits, so each digit is its own piece and the gaps between them are set
    const digits = [...ar.querySelectorAll("i")];
    digits.forEach(d => d.style.marginLeft = "0px");
    const gap = (en.getBoundingClientRect().width - ar.getBoundingClientRect().width) / Math.max(1, digits.length - 1);
    digits.slice(1).forEach(d => d.style.marginLeft = `${gap}px`);
  });
  fit(); document.fonts.ready.then(fit); addEventListener("resize", fit);
})();

// About text: each Arabic paragraph lengthened to the width of its English paragraph
(() => {
  const en = [...document.querySelectorAll(".ab-en p")], ar = [...document.querySelectorAll(".ab-ar p")];
  if (!ar.length) return;
  const width = el => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
  const fit = () => ar.forEach((a, i) => {
    if (!en[i]) return;
    // Contact details: only the small label is lengthened (to the English label); the email, handle and number stay as written
    const al = a.querySelector(".field > span"), el = en[i].querySelector(".field > span");
    if (a.classList.contains("field")) {
      if (al && el) { al.style.display = "inline-block"; kashidaFit(al, width(el)); al.style.display = ""; }
    } else kashidaFit(a, en[i].getBoundingClientRect().width);
  });
  fit(); document.fonts.ready.then(fit); addEventListener("resize", fit);
})();

// Language choice: ENGLISH ONLY remembers itself for a year (the homepage then skips the Arabic-browser redirect); العربية forgets it
document.querySelectorAll("a.lang").forEach(a => a.addEventListener("click", () => {
  document.cookie = a.hreflang === "en" ? "english_only=1; path=/; max-age=31536000; SameSite=Lax" : "english_only=; path=/; max-age=0; SameSite=Lax";
}));
