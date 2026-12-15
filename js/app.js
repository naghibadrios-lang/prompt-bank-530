(function () {
  "use strict";

  const DATA = window.PROMPT_BANK_DATA;
  if (!DATA) return;

  const GRADES = [
    { id: "all", label: "همه پایه‌ها" },
    { id: "اول", label: "پایه اول" },
    { id: "دوم", label: "پایه دوم" },
    { id: "سوم", label: "پایه سوم" },
    { id: "چهارم", label: "پایه چهارم" },
    { id: "پنجم", label: "پایه پنجم" },
    { id: "ششم", label: "پایه ششم" },
  ];

  const STORAGE_KEY = "prompt_bank_530_state_v1";

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          theme: parsed.theme || "light",
          fontScale: parsed.fontScale || 1,
          bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
          notes: parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {},
        };
      }
    } catch (e) {}
    return { theme: "light", fontScale: 1, bookmarks: [], notes: {} };
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          theme: state.theme,
          fontScale: state.fontScale,
          bookmarks: state.bookmarks,
          notes: state.notes,
        })
      );
    } catch (e) {}
  }

  const persisted = loadState();
  const state = {
    view: "home", // home | section | tools | intro | guide | closing | saved | search
    activeSectionId: 1,
    activeToolCatId: 1,
    searchQuery: "",
    toolSearchQuery: "",
    gradeFilter: "all",
    openTopics: new Set([1]),
    theme: persisted.theme,
    fontScale: persisted.fontScale,
    bookmarks: persisted.bookmarks,
    notes: persisted.notes,
    customizerPrompt: null,
    noteTargetKey: null,
  };

  function toPersianDigits(val) {
    const map = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
    return String(val).replace(/\d/g, (d) => map[Number(d)]);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function makePromptKey(secId, topicId, pIdx) {
    return `${secId}-${topicId}-${pIdx}`;
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2400);
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast(successMsg || "با موفقیت کپی شد"))
        .catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(successMsg || "با موفقیت کپی شد");
    } catch (e) {
      showToast("امکان کپی خودکار نبود؛ متن را انتخاب و کپی کنید.");
    }
  }

  function applyThemeAndFont() {
    document.documentElement.setAttribute("data-theme", state.theme);
    document.documentElement.style.setProperty("--font-scale", String(state.fontScale));
    const themeBtn = document.getElementById("themeToggleBtn");
    if (themeBtn) {
      themeBtn.textContent = state.theme === "dark" ? "☀️" : "🌙";
      themeBtn.title = state.theme === "dark" ? "حالت روشن" : "حالت تاریک";
    }
  }

  function getAllPromptEntries() {
    const list = [];
    DATA.sections.forEach((sec) => {
      sec.topics.forEach((topic) => {
        topic.prompts.forEach((text, idx) => {
          list.push({
            key: makePromptKey(sec.id, topic.id, idx),
            secId: sec.id,
            secTitle: sec.title,
            secIcon: sec.icon,
            secColor: sec.color,
            topicId: topic.id,
            topicTitle: topic.title,
            promptIndex: idx + 1,
            text,
          });
        });
      });
    });
    return list;
  }

  const ALL_PROMPTS = getAllPromptEntries();

  function navigate(view, opts) {
    state.view = view;
    if (opts && opts.sectionId) {
      state.activeSectionId = opts.sectionId;
      const sec = DATA.sections.find((s) => s.id === opts.sectionId);
      if (sec && sec.topics.length) {
        state.openTopics.add(sec.topics[0].id);
      }
    }
    if (opts && opts.topicId) {
      state.openTopics.add(opts.topicId);
    }
    if (opts && opts.toolCatId) {
      state.activeToolCatId = opts.toolCatId;
    }
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleBookmark(key) {
    const idx = state.bookmarks.indexOf(key);
    if (idx >= 0) {
      state.bookmarks.splice(idx, 1);
      showToast("از بانک شخصی حذف شد");
    } else {
      state.bookmarks.push(key);
      showToast("در بانک شخصی ذخیره شد");
    }
    saveState();
    render();
  }

  function openNoteModal(key) {
    state.noteTargetKey = key;
    const modal = document.getElementById("noteModal");
    const input = document.getElementById("noteTextInput");
    if (!modal || !input) return;
    input.value = state.notes[key] || "";
    modal.classList.add("open");
  }

  function closeNoteModal() {
    const modal = document.getElementById("noteModal");
    if (modal) modal.classList.remove("open");
    state.noteTargetKey = null;
  }

  function saveNoteFromModal() {
    if (!state.noteTargetKey) return;
    const input = document.getElementById("noteTextInput");
    const val = (input ? input.value : "").trim();
    if (val) {
      state.notes[state.noteTargetKey] = val;
      showToast("یادداشت اجرایی ذخیره شد");
    } else {
      delete state.notes[state.noteTargetKey];
      showToast("یادداشت پاک شد");
    }
    saveState();
    closeNoteModal();
    render();
  }

  function openCustomizer(promptEntry) {
    state.customizerPrompt = promptEntry;
    const modal = document.getElementById("customizerModal");
    if (!modal) return;
    document.getElementById("custGrade").value = "";
    document.getElementById("custSubject").value = "";
    document.getElementById("custDuration").value = "";
    document.getElementById("custLevel").value = "";
    document.getElementById("custTools").value = "";
    document.getElementById("custOutput").value = "";
    updateCustomizerPreview();
    modal.classList.add("open");
  }

  function closeCustomizer() {
    const modal = document.getElementById("customizerModal");
    if (modal) modal.classList.remove("open");
    state.customizerPrompt = null;
  }

  function buildCustomizedText() {
    if (!state.customizerPrompt) return "";
    const parts = [];
    const g = document.getElementById("custGrade").value.trim();
    const s = document.getElementById("custSubject").value.trim();
    const d = document.getElementById("custDuration").value.trim();
    const l = document.getElementById("custLevel").value.trim();
    const t = document.getElementById("custTools").value.trim();
    const o = document.getElementById("custOutput").value.trim();

    if (g) parts.push(`پایه تحصیلی: ${g}`);
    if (s) parts.push(`نام درس / موضوع دقیق: ${s}`);
    if (d) parts.push(`مدت زمان کلاس: ${d}`);
    if (l) parts.push(`سطح دانش‌آموزان: ${l}`);
    if (t) parts.push(`امکانات و ابزار در دسترس: ${t}`);
    if (o) parts.push(`شکل خروجی مطلوب: ${o}`);

    if (!parts.length) return state.customizerPrompt.text;
    return `${state.customizerPrompt.text}\n\nمشخصات تکمیلی کلاس من:\n- ${parts.join("\n- ")}`;
  }

  function updateCustomizerPreview() {
    const box = document.getElementById("custPreview");
    if (box) box.textContent = buildCustomizedText();
  }

  function renderPromptCard(entry, showOrigin) {
    const isSaved = state.bookmarks.includes(entry.key);
    const note = state.notes[entry.key] || "";
    return `
      <article class="prompt-card">
        <div class="prompt-head">
          <span class="prompt-index">پرامپت ${toPersianDigits(entry.promptIndex)} از ۵</span>
          ${
            showOrigin
              ? `<button type="button" class="chip" data-action="go-topic" data-sec="${entry.secId}" data-topic="${entry.topicId}">
                   ${entry.secIcon} ${escapeHtml(entry.secTitle)} ← ${escapeHtml(entry.topicTitle)}
                 </button>`
              : ""
          }
        </div>
        <div class="prompt-text">${escapeHtml(entry.text)}</div>
        ${
          note
            ? `<div class="note-box"><strong>📝 یادداشت اجرایی شما:</strong> ${escapeHtml(note)}</div>`
            : ""
        }
        <div class="prompt-actions">
          <button type="button" class="btn btn-primary btn-sm" data-action="copy-prompt" data-key="${entry.key}">
            📋 کپی دقیق پرامپت
          </button>
          <button type="button" class="btn btn-outline btn-sm" data-action="customize-prompt" data-key="${entry.key}">
            ✨ شخصی‌سازی برای کلاس
          </button>
          <button type="button" class="btn btn-outline btn-sm" data-action="toggle-bookmark" data-key="${entry.key}">
            ${isSaved ? "★ ذخیره شده" : "☆ ذخیره در بانک شخصی"}
          </button>
          <button type="button" class="btn btn-outline btn-sm" data-action="edit-note" data-key="${entry.key}">
            📝 ${note ? "ویرایش یادداشت" : "افزودن یادداشت"}
          </button>
        </div>
      </article>
    `;
  }

  function renderHome() {
    const m = DATA.meta;
    const totalTools = DATA.toolCategories.reduce((acc, c) => acc + c.tools.length, 0);
    const logoTemplate = document.getElementById("logoTemplate");
    const logoHtml = logoTemplate ? logoTemplate.innerHTML : "";

    return `
      <section class="hero-card">
        <div class="hero-grid">
          <div class="hero-emblem" aria-label="لوگوی مجموعه">
            ${logoHtml}
          </div>
          <div>
            <div class="hero-org">${escapeHtml(m.org)} • ${escapeHtml(m.dept)} • ${escapeHtml(m.group)}</div>
            <h1 class="hero-title">${escapeHtml(m.fullTitle)}</h1>
            <p class="hero-subtitle">${escapeHtml(m.subtitle)} — ${escapeHtml(m.tagline)}</p>
            <div class="hero-stats">
              <span class="stat-pill">📚 ${toPersianDigits(DATA.sections.length)} فصل تخصصی</span>
              <span class="stat-pill">🧩 ${toPersianDigits(106)} موضوع آموزشی</span>
              <span class="stat-pill">💡 ${toPersianDigits(ALL_PROMPTS.length)} پرامپت کامل</span>
              <span class="stat-pill">🤖 ${toPersianDigits(totalTools)} ابزار هوش مصنوعی</span>
            </div>
            <div class="hero-actions">
              <button type="button" class="btn btn-gold" data-nav="section" data-sec="1">🚀 شروع با فصل ۱</button>
              <button type="button" class="btn btn-glass" data-nav="tools">🤖 بانک ۱۲۰ ابزار هوش مصنوعی</button>
              <button type="button" class="btn btn-glass" data-nav="guide">🧭 راهنمای ۷ گامی</button>
            </div>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">🏛️ شناسنامه اثر و عوامل تهیه مجموعه</h2>
          <span class="chip">${escapeHtml(m.statsText)}</span>
        </div>
        <div class="credits-grid">
          ${m.credits
            .map(
              (c) => `
            <div class="credit-item">
              <div class="credit-name">${escapeHtml(c.name)}</div>
              <div class="credit-role">${escapeHtml(c.role)}</div>
            </div>
          `
            )
            .join("")}
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">🔍 جستجوی سریع در کل بانک ۵۳۰ پرامپت</h2>
        </div>
        <div class="search-box">
          <div class="search-input-wrap">
            <span class="search-icon">🔎</span>
            <input id="homeSearchInput" class="search-input" type="search" placeholder="عبارت مورد نظر را بنویسید (مثلاً: کسر، املا، بازی، دانش‌آموز خجالتی، ارزشیابی...)" value="${escapeHtml(state.searchQuery)}" />
          </div>
          <button type="button" class="btn btn-primary" id="homeSearchBtn">جستجو</button>
        </div>
        <div class="chip-row">
          ${GRADES.map(
            (g) => `<button type="button" class="chip ${state.gradeFilter === g.id ? "active" : ""}" data-grade="${g.id}">${g.label}</button>`
          ).join("")}
        </div>
      </section>

      <section class="quick-links">
        <button type="button" class="quick-card" data-nav="intro">
          <div class="quick-icon">📖</div>
          <div>
            <strong>مقدمه مجموعه</strong>
            <span>چرا این بانک پرامپت تدوین شد؟</span>
          </div>
        </button>
        <button type="button" class="quick-card" data-nav="guide">
          <div class="quick-icon">🧭</div>
          <div>
            <strong>راهنمای استفاده</strong>
            <span>۷ گام کاربردی برای بهترین خروجی</span>
          </div>
        </button>
        <button type="button" class="quick-card" data-nav="tools">
          <div class="quick-icon">🤖</div>
          <div>
            <strong>۱۲۰ ابزار هوش مصنوعی</strong>
            <span>۶ دسته تخصصی با لینک مستقیم</span>
          </div>
        </button>
        <button type="button" class="quick-card" data-nav="saved">
          <div class="quick-icon">⭐</div>
          <div>
            <strong>بانک شخصی من (${toPersianDigits(state.bookmarks.length)})</strong>
            <span>پرامپت‌های نشان‌شده و یادداشت‌ها</span>
          </div>
        </button>
        <button type="button" class="quick-card" data-nav="closing">
          <div class="quick-icon">🌱</div>
          <div>
            <strong>سخن پایانی</strong>
            <span>جمع‌بندی و پیام کارگروه</span>
          </div>
        </button>
      </section>

      <section>
        <div class="panel-header">
          <h2 class="panel-title">📂 فهرست کامل ۱۲ فصل مجله</h2>
          <span class="chip">بدون کم و کاست — تمامی ۱۰۶ موضوع و ۵۳۰ پرامپت</span>
        </div>
        <div class="sections-grid">
          ${DATA.sections
            .map((sec) => {
              const pCount = sec.topics.reduce((a, t) => a + t.prompts.length, 0);
              return `
              <button type="button" class="section-card" style="--sec-color:${sec.color}" data-nav="section" data-sec="${sec.id}">
                <div class="section-card-top">
                  <span class="sec-badge">${sec.icon} فصل ${toPersianDigits(sec.id)}</span>
                  <span class="chip">${toPersianDigits(sec.topics.length)} موضوع</span>
                </div>
                <div class="sec-title">${escapeHtml(sec.title)}</div>
                <div class="sec-desc">${escapeHtml(sec.description)}</div>
                <div class="sec-meta">
                  <span>${toPersianDigits(pCount)} پرامپت کاربردی</span>
                  <span>مشاهده فصل ←</span>
                </div>
              </button>
            `;
            })
            .join("")}
        </div>
      </section>
    `;
  }

  function renderSectionView() {
    const sec = DATA.sections.find((s) => s.id === state.activeSectionId) || DATA.sections[0];
    const pCount = sec.topics.reduce((a, t) => a + t.prompts.length, 0);
    return `
      <div class="section-switcher" aria-label="انتخاب فصل">
        ${DATA.sections
          .map(
            (s) => `
          <button type="button" class="sec-pill ${s.id === sec.id ? "active" : ""}" data-nav="section" data-sec="${s.id}">
            ${s.icon} فصل ${toPersianDigits(s.id)}: ${escapeHtml(s.title)}
          </button>
        `
          )
          .join("")}
      </div>

      <section class="panel" style="border-top:4px solid ${sec.color}">
        <div class="panel-header">
          <div>
            <div class="kicker">فصل ${toPersianDigits(sec.id)} از ۱۲</div>
            <h1 class="panel-title">${sec.icon} ${escapeHtml(sec.title)}</h1>
          </div>
          <div class="chip-row">
            <span class="chip">${toPersianDigits(sec.topics.length)} موضوع</span>
            <span class="chip">${toPersianDigits(pCount)} پرامپت</span>
            <button type="button" class="btn btn-outline btn-sm" id="expandAllTopicsBtn">باز کردن همه موضوعات</button>
            <button type="button" class="btn btn-outline btn-sm" id="collapseAllTopicsBtn">بستن همه</button>
          </div>
        </div>
        <p style="color:var(--text-muted);font-size:0.92rem;">${escapeHtml(sec.description)}</p>
        <div style="margin-top:10px;font-size:0.84rem;color:var(--primary);font-weight:700;">
          💡 ${escapeHtml(DATA.meta.executionTip)}
        </div>
      </section>

      <section>
        ${sec.topics
          .map((topic) => {
            const isOpen = state.openTopics.has(topic.id);
            const entries = topic.prompts.map((text, idx) => ({
              key: makePromptKey(sec.id, topic.id, idx),
              secId: sec.id,
              secTitle: sec.title,
              secIcon: sec.icon,
              topicId: topic.id,
              topicTitle: topic.title,
              promptIndex: idx + 1,
              text,
            }));
            return `
            <div class="topic-card" id="topic-${topic.id}">
              <button type="button" class="topic-header" data-toggle-topic="${topic.id}">
                <div class="topic-title-wrap">
                  <span class="topic-num">موضوع ${toPersianDigits(topic.id)}</span>
                  <span class="topic-title">${escapeHtml(topic.title)}</span>
                </div>
                <div class="chip-row">
                  <span class="chip">${toPersianDigits(topic.prompts.length)} پرامپت</span>
                  <span>${isOpen ? "▲" : "▼"}</span>
                </div>
              </button>
              ${
                isOpen
                  ? `<div class="topic-body">${entries.map((e) => renderPromptCard(e, false)).join("")}</div>`
                  : ""
              }
            </div>
          `;
          })
          .join("")}
      </section>
    `;
  }

  function renderToolsView() {
    const q = state.toolSearchQuery.trim().toLowerCase();
    const activeCat =
      DATA.toolCategories.find((c) => c.id === state.activeToolCatId) || DATA.toolCategories[0];

    let toolsToShow = [];
    if (q) {
      DATA.toolCategories.forEach((cat) => {
        cat.tools.forEach((t) => {
          if (
            t.name.toLowerCase().includes(q) ||
            t.use.toLowerCase().includes(q) ||
            t.url.toLowerCase().includes(q)
          ) {
            toolsToShow.push({ ...t, catTitle: cat.shortTitle, catColor: cat.color });
          }
        });
      });
    } else {
      toolsToShow = activeCat.tools.map((t) => ({
        ...t,
        catTitle: activeCat.shortTitle,
        catColor: activeCat.color,
      }));
    }

    return `
      <section class="panel">
        <div class="panel-header">
          <div>
            <div class="kicker">پیوست جامع مجله (صفحات ۱۲۹ تا ۱۳۳)</div>
            <h1 class="panel-title">🤖 بانک ۱۲۰ ابزار هوش مصنوعی آموزشی</h1>
          </div>
          <span class="chip">۶ دسته تخصصی × ۲۰ ابزار = ۱۲۰ لینک مستقیم</span>
        </div>

        <div class="search-box">
          <div class="search-input-wrap">
            <span class="search-icon">🔎</span>
            <input id="toolSearchInput" class="search-input" type="search" placeholder="جستجو در نام یا کاربرد ۱۲۰ ابزار (مثلاً: ChatGPT، تصویر، آزمون، پاورپوینت، ریاضی...)" value="${escapeHtml(state.toolSearchQuery)}" />
          </div>
          ${
            q
              ? `<button type="button" class="btn btn-outline" id="clearToolSearchBtn">پاک کردن جستجو</button>`
              : ""
          }
        </div>

        <div class="tools-tabs">
          ${DATA.toolCategories
            .map(
              (c) => `
            <button type="button" class="sec-pill ${!q && c.id === activeCat.id ? "active" : ""}" data-tool-cat="${c.id}">
              ${c.icon} ${toPersianDigits(c.id)}. ${escapeHtml(c.shortTitle)} (${toPersianDigits(c.tools.length)})
            </button>
          `
            )
            .join("")}
        </div>
      </section>

      <section>
        <div class="panel-header">
          <h2 class="panel-title">
            ${
              q
                ? `نتایج جستجو (${toPersianDigits(toolsToShow.length)} ابزار)`
                : `${activeCat.icon} ${escapeHtml(activeCat.title)}`
            }
          </h2>
        </div>
        <div class="tools-grid">
          ${toolsToShow
            .map(
              (t) => `
            <article class="tool-card" style="border-top:3px solid ${t.catColor}">
              <div class="tool-top">
                <span class="tool-rank">رتبه ${toPersianDigits(t.rank)} • ${escapeHtml(t.catTitle)}</span>
                <span class="tool-name">${escapeHtml(t.name)}</span>
              </div>
              <p class="tool-use">${escapeHtml(t.use)}</p>
              <div class="tool-footer">
                <span class="tool-url" title="${escapeHtml(t.url)}">${escapeHtml(t.url)}</span>
                <div class="chip-row">
                  <button type="button" class="btn btn-outline btn-sm" data-copy-url="${escapeHtml(t.url)}">کپی لینک</button>
                  <a class="btn btn-primary btn-sm" href="${escapeHtml(t.url)}" target="_blank" rel="noopener noreferrer">ورود ↗</a>
                </div>
              </div>
            </article>
          `
            )
            .join("")}
        </div>
      </section>
    `;
  }

  function renderEditorial(docObj, extraNote) {
    return `
      <article class="editorial-card">
        <div class="kicker">${escapeHtml(docObj.kicker)}</div>
        <h1 class="editorial-title">${escapeHtml(docObj.title)}</h1>
        ${
          docObj.paragraphs
            ? docObj.paragraphs.map((p) => `<p class="editorial-p">${escapeHtml(p)}</p>`).join("")
            : ""
        }
        ${
          docObj.steps
            ? docObj.steps
                .map(
                  (s, i) => `
              <div class="guide-step">
                <div class="step-num">${toPersianDigits(i + 1)}</div>
                <div>
                  <strong style="display:block;margin-bottom:4px;">${escapeHtml(s.title)}</strong>
                  <p style="color:var(--text-muted);font-size:0.92rem;">${escapeHtml(s.desc)}</p>
                </div>
              </div>
            `
                )
                .join("")
            : ""
        }
        ${docObj.highlight ? `<div class="highlight-box">${escapeHtml(docObj.highlight)}</div>` : ""}
        ${docObj.note ? `<div class="highlight-box">${escapeHtml(docObj.note)}</div>` : ""}
        ${extraNote ? `<div class="note-box" style="margin-top:14px;">💡 ${escapeHtml(extraNote)}</div>` : ""}
        <div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" data-nav="home">بازگشت به صفحه اصلی</button>
          <button type="button" class="btn btn-outline" data-nav="section" data-sec="1">مشاهده فصل‌های پرامپت</button>
        </div>
      </article>
    `;
  }

  function renderSavedView() {
    const savedEntries = ALL_PROMPTS.filter(
      (e) => state.bookmarks.includes(e.key) || Boolean(state.notes[e.key])
    );
    return `
      <section class="panel">
        <div class="panel-header">
          <h1 class="panel-title">⭐ بانک شخصی من (${toPersianDigits(savedEntries.length)})</h1>
          ${
            savedEntries.length
              ? `<button type="button" class="btn btn-outline btn-sm" id="copyAllSavedBtn">📋 کپی همه موارد ذخیره شده</button>`
              : ""
          }
        </div>
        <p style="color:var(--text-muted);font-size:0.9rem;">
          پرامپت‌هایی که نشان‌گذاری کرده‌اید یا برای آن‌ها یادداشت اجرایی نوشته‌اید در این بخش نگهداری می‌شوند.
        </p>
      </section>
      ${
        savedEntries.length
          ? savedEntries.map((e) => renderPromptCard(e, true)).join("")
          : `<div class="panel" style="text-align:center;padding:36px;">
               <p style="margin-bottom:12px;">هنوز پرامپتی در بانک شخصی شما ذخیره نشده است.</p>
               <button type="button" class="btn btn-primary" data-nav="section" data-sec="1">مرور پرامپت‌ها</button>
             </div>`
      }
    `;
  }

  function renderSearchView() {
    const q = state.searchQuery.trim().toLowerCase();
    const g = state.gradeFilter;

    const matchedPrompts = ALL_PROMPTS.filter((e) => {
      const textBlob = `${e.secTitle} ${e.topicTitle} ${e.text}`.toLowerCase();
      const matchQ = !q || textBlob.includes(q);
      const matchG = g === "all" || textBlob.includes(g);
      return matchQ && matchG;
    });

    const matchedTools = [];
    if (q) {
      DATA.toolCategories.forEach((c) => {
        c.tools.forEach((t) => {
          if (t.name.toLowerCase().includes(q) || t.use.toLowerCase().includes(q)) {
            matchedTools.push({ ...t, catTitle: c.shortTitle });
          }
        });
      });
    }

    return `
      <section class="panel">
        <div class="panel-header">
          <h1 class="panel-title">🔎 جستجو در ۵۳۰ پرامپت و ۱۲۰ ابزار</h1>
        </div>
        <div class="search-box">
          <div class="search-input-wrap">
            <span class="search-icon">🔎</span>
            <input id="globalSearchInput" class="search-input" type="search" placeholder="جستجو در عنوان، موضوع، متن پرامپت یا ابزار..." value="${escapeHtml(state.searchQuery)}" />
          </div>
          <button type="button" class="btn btn-primary" id="globalSearchBtn">جستجو</button>
        </div>
        <div class="chip-row">
          ${GRADES.map(
            (gr) => `<button type="button" class="chip ${state.gradeFilter === gr.id ? "active" : ""}" data-grade="${gr.id}">${gr.label}</button>`
          ).join("")}
        </div>
      </section>

      ${
        matchedTools.length
          ? `<section class="panel">
               <div class="panel-header">
                 <h2 class="panel-title">🤖 ابزارهای مرتبط (${toPersianDigits(matchedTools.length)})</h2>
               </div>
               <div class="tools-grid">
                 ${matchedTools
                   .slice(0, 6)
                   .map(
                     (t) => `
                   <div class="tool-card">
                     <div class="tool-top">
                       <span class="tool-rank">${escapeHtml(t.catTitle)}</span>
                       <span class="tool-name">${escapeHtml(t.name)}</span>
                     </div>
                     <p class="tool-use">${escapeHtml(t.use)}</p>
                     <div class="tool-footer">
                       <span class="tool-url">${escapeHtml(t.url)}</span>
                       <a class="btn btn-primary btn-sm" href="${escapeHtml(t.url)}" target="_blank" rel="noopener noreferrer">ورود ↗</a>
                     </div>
                   </div>
                 `
                   )
                   .join("")}
               </div>
             </section>`
          : ""
      }

      <section>
        <div class="panel-header">
          <h2 class="panel-title">💡 پرامپت‌های یافت‌شده (${toPersianDigits(matchedPrompts.length)})</h2>
        </div>
        ${
          matchedPrompts.length
            ? matchedPrompts.slice(0, 60).map((e) => renderPromptCard(e, true)).join("") +
              (matchedPrompts.length > 60
                ? `<div class="panel" style="text-align:center;">نمایش ۶۰ نتیجه اول از ${toPersianDigits(matchedPrompts.length)} مورد؛ برای دقت بیشتر عبارت جستجو را دقیق‌تر کنید.</div>`
                : "")
            : `<div class="panel" style="text-align:center;">موردی یافت نشد. عبارت دیگری را امتحان کنید.</div>`
        }
      </section>
    `;
  }

  function updateActiveNav() {
    document.querySelectorAll("[data-nav-tab]").forEach((btn) => {
      const target = btn.getAttribute("data-nav-tab");
      btn.classList.toggle("active", target === state.view);
    });
  }

  function render() {
    applyThemeAndFont();
    updateActiveNav();
    const app = document.getElementById("appMain");
    if (!app) return;

    if (state.view === "home") app.innerHTML = renderHome();
    else if (state.view === "section") app.innerHTML = renderSectionView();
    else if (state.view === "tools") app.innerHTML = renderToolsView();
    else if (state.view === "intro") app.innerHTML = renderEditorial(DATA.meta.intro);
    else if (state.view === "guide") app.innerHTML = renderEditorial(DATA.meta.guide, DATA.meta.executionTip);
    else if (state.view === "closing") app.innerHTML = renderEditorial(DATA.meta.closing);
    else if (state.view === "saved") app.innerHTML = renderSavedView();
    else if (state.view === "search") app.innerHTML = renderSearchView();

    bindDynamicEvents();
  }

  function bindDynamicEvents() {
    const homeInput = document.getElementById("homeSearchInput");
    const homeBtn = document.getElementById("homeSearchBtn");
    if (homeInput && homeBtn) {
      const goSearch = () => {
        state.searchQuery = homeInput.value;
        navigate("search");
      };
      homeBtn.addEventListener("click", goSearch);
      homeInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") goSearch();
      });
    }

    const gInput = document.getElementById("globalSearchInput");
    const gBtn = document.getElementById("globalSearchBtn");
    if (gInput && gBtn) {
      const doSearch = () => {
        state.searchQuery = gInput.value;
        render();
      };
      gBtn.addEventListener("click", doSearch);
      gInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") doSearch();
      });
    }

    const tInput = document.getElementById("toolSearchInput");
    if (tInput) {
      tInput.addEventListener("input", () => {
        state.toolSearchQuery = tInput.value;
        render();
        const fresh = document.getElementById("toolSearchInput");
        if (fresh) {
          fresh.focus();
          fresh.setSelectionRange(fresh.value.length, fresh.value.length);
        }
      });
    }

    const clearToolBtn = document.getElementById("clearToolSearchBtn");
    if (clearToolBtn) {
      clearToolBtn.addEventListener("click", () => {
        state.toolSearchQuery = "";
        render();
      });
    }

    const expBtn = document.getElementById("expandAllTopicsBtn");
    if (expBtn) {
      expBtn.addEventListener("click", () => {
        const sec = DATA.sections.find((s) => s.id === state.activeSectionId);
        if (sec) sec.topics.forEach((t) => state.openTopics.add(t.id));
        render();
      });
    }

    const colBtn = document.getElementById("collapseAllTopicsBtn");
    if (colBtn) {
      colBtn.addEventListener("click", () => {
        const sec = DATA.sections.find((s) => s.id === state.activeSectionId);
        if (sec) sec.topics.forEach((t) => state.openTopics.delete(t.id));
        render();
      });
    }

    const copyAllSaved = document.getElementById("copyAllSavedBtn");
    if (copyAllSaved) {
      copyAllSaved.addEventListener("click", () => {
        const items = ALL_PROMPTS.filter(
          (e) => state.bookmarks.includes(e.key) || Boolean(state.notes[e.key])
        );
        const text = items
          .map(
            (e) =>
              `[${e.secTitle} - ${e.topicTitle} - پرامپت ${e.promptIndex}]\n${e.text}` +
              (state.notes[e.key] ? `\nیادداشت: ${state.notes[e.key]}` : "")
          )
          .join("\n\n---\n\n");
        copyText(text, "همه پرامپت‌های ذخیره‌شده کپی شدند");
      });
    }
  }

  document.addEventListener("click", (e) => {
    const navEl = e.target.closest("[data-nav]");
    if (navEl) {
      const target = navEl.getAttribute("data-nav");
      const secId = Number(navEl.getAttribute("data-sec") || 0);
      navigate(target, secId ? { sectionId: secId } : undefined);
      return;
    }

    const topicBtn = e.target.closest("[data-toggle-topic]");
    if (topicBtn) {
      const tid = Number(topicBtn.getAttribute("data-toggle-topic"));
      if (state.openTopics.has(tid)) state.openTopics.delete(tid);
      else state.openTopics.add(tid);
      render();
      return;
    }

    const gradeBtn = e.target.closest("[data-grade]");
    if (gradeBtn) {
      state.gradeFilter = gradeBtn.getAttribute("data-grade");
      if (state.view === "home") {
        const inp = document.getElementById("homeSearchInput");
        if (inp) state.searchQuery = inp.value;
        navigate("search");
      } else {
        render();
      }
      return;
    }

    const toolCatBtn = e.target.closest("[data-tool-cat]");
    if (toolCatBtn) {
      state.toolSearchQuery = "";
      state.activeToolCatId = Number(toolCatBtn.getAttribute("data-tool-cat"));
      render();
      return;
    }

    const copyUrlBtn = e.target.closest("[data-copy-url]");
    if (copyUrlBtn) {
      copyText(copyUrlBtn.getAttribute("data-copy-url"), "لینک ابزار کپی شد");
      return;
    }

    const actionEl = e.target.closest("[data-action]");
    if (actionEl) {
      const act = actionEl.getAttribute("data-action");
      const key = actionEl.getAttribute("data-key");
      const entry = ALL_PROMPTS.find((x) => x.key === key);

      if (act === "copy-prompt" && entry) {
        copyText(entry.text, "متن پرامپت کپی شد");
      } else if (act === "toggle-bookmark" && key) {
        toggleBookmark(key);
      } else if (act === "customize-prompt" && entry) {
        openCustomizer(entry);
      } else if (act === "edit-note" && key) {
        openNoteModal(key);
      } else if (act === "go-topic") {
        const sId = Number(actionEl.getAttribute("data-sec"));
        const tId = Number(actionEl.getAttribute("data-topic"));
        navigate("section", { sectionId: sId, topicId: tId });
      }
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    const themeBtn = document.getElementById("themeToggleBtn");
    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        state.theme = state.theme === "dark" ? "light" : "dark";
        saveState();
        applyThemeAndFont();
      });
    }

    const fontPlus = document.getElementById("fontPlusBtn");
    const fontMinus = document.getElementById("fontMinusBtn");
    if (fontPlus) {
      fontPlus.addEventListener("click", () => {
        state.fontScale = Math.min(1.25, Number((state.fontScale + 0.08).toFixed(2)));
        saveState();
        applyThemeAndFont();
      });
    }
    if (fontMinus) {
      fontMinus.addEventListener("click", () => {
        state.fontScale = Math.max(0.85, Number((state.fontScale - 0.08).toFixed(2)));
        saveState();
        applyThemeAndFont();
      });
    }

    ["custGrade", "custSubject", "custDuration", "custLevel", "custTools", "custOutput"].forEach(
      (id) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("input", updateCustomizerPreview);
      }
    );

    const custClose = document.getElementById("custCloseBtn");
    if (custClose) custClose.addEventListener("click", closeCustomizer);

    const custCopy = document.getElementById("custCopyBtn");
    if (custCopy) {
      custCopy.addEventListener("click", () => {
        copyText(buildCustomizedText(), "پرامپت شخصی‌سازی‌شده کپی شد");
        closeCustomizer();
      });
    }

    const noteClose = document.getElementById("noteCloseBtn");
    if (noteClose) noteClose.addEventListener("click", closeNoteModal);

    const noteSave = document.getElementById("noteSaveBtn");
    if (noteSave) noteSave.addEventListener("click", saveNoteFromModal);

    render();
  });
})();
