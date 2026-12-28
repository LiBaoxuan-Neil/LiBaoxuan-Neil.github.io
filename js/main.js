(() => {
  "use strict";

  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isZh = root.lang.startsWith("zh");

  // Theme toggle
  const themeButtons = document.querySelectorAll("[data-theme-toggle]");
  const applyTheme = (theme) => {
    root.dataset.theme = theme;
    try { localStorage.setItem("trace-theme", theme); } catch (_) {}
    const metaColor = document.querySelector('meta[name="theme-color"]');
    if (metaColor) metaColor.setAttribute("content", theme === "dark" ? "#141413" : "#f4f4f1");
    themeButtons.forEach((btn) => btn.setAttribute("aria-pressed", String(theme === "dark")));
  };
  themeButtons.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(root.dataset.theme === "dark"));
    btn.addEventListener("click", () => {
      applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
    });
  });

  // Mobile menu dialog
  const menu = document.getElementById("menu");
  const menuOpenBtn = document.querySelector("[data-menu-open]");
  const menuCloseBtn = menu ? menu.querySelector("[data-menu-close]") : null;
  const openMenu = () => {
    if (!menu || menu.open) return;
    menu.showModal();
    document.body.style.overflow = "hidden";
  };
  const closeMenu = () => {
    if (!menu || !menu.open) return;
    menu.close();
    document.body.style.overflow = "";
    if (menuOpenBtn) menuOpenBtn.focus();
  };
  if (menuOpenBtn) menuOpenBtn.addEventListener("click", openMenu);
  if (menuCloseBtn) menuCloseBtn.addEventListener("click", closeMenu);
  if (menu) {
    menu.addEventListener("click", (ev) => { if (ev.target === menu) closeMenu(); });
    menu.addEventListener("close", () => { document.body.style.overflow = ""; });
  }

  // Search dialog
  const search = document.getElementById("search");
  const searchInput = search ? search.querySelector("[data-search-input]") : null;
  const searchResults = search ? search.querySelector("[data-search-results]") : null;
  const searchHint = search ? search.querySelector("[data-search-hint]") : null;
  const searchAll = search ? search.querySelector("[data-search-all]") : null;
  const searchForm = search ? search.querySelector("[data-search-form]") : null;
  const searchOpenBtns = document.querySelectorAll("[data-search-open]");
  const searchCloseBtn = search ? search.querySelector("[data-search-close]") : null;
  let searchIndex = null;
  let searchIndexPromise = null;
  let activeIndex = -1;
  let currentItems = [];

  const loadIndex = () => {
    if (searchIndex) return Promise.resolve(searchIndex);
    if (searchIndexPromise) return searchIndexPromise;
    const url = (search && search.dataset.index) || "/index.json";
    searchIndexPromise = fetch(url, { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => { searchIndex = Array.isArray(data) ? data : []; return searchIndex; })
      .catch(() => { searchIndex = []; return searchIndex; });
    return searchIndexPromise;
  };

  const scoreItem = (item, query) => {
    const title = (item.title || "").toLowerCase();
    const desc = (item.description || "").toLowerCase();
    const cat = (item.category || "").toLowerCase();
    const tags = (item.tags || []).join(" ").toLowerCase();
    if (title === query) return 100;
    if (title.startsWith(query)) return 60;
    if (title.includes(query)) return 40;
    if (tags.includes(query)) return 25;
    if (cat.includes(query)) return 18;
    if (desc.includes(query)) return 8;
    return 0;
  };

  const renderResults = (items) => {
    if (!searchResults) return;
    searchResults.textContent = "";
    currentItems = items;
    activeIndex = -1;
    if (!items.length) {
      const li = document.createElement("li");
      li.className = "search__empty";
      li.textContent = searchResults.dataset.empty || "没找到对得上的文章，换个词试试。";
      searchResults.appendChild(li);
      return;
    }
    items.forEach((item, idx) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.className = "search__result";
      a.href = item.url;
      a.dataset.index = String(idx);
      const title = document.createElement("span");
      title.className = "search__result-title";
      title.textContent = item.title;
      const meta = document.createElement("span");
      meta.className = "search__result-meta";
      const parts = [];
      if (item.date) parts.push(item.date.replaceAll("-", "."));
      if (item.category) parts.push(item.category);
      meta.textContent = parts.join(" · ");
      a.append(title, meta);
      li.appendChild(a);
      searchResults.appendChild(li);
    });
    if (searchHint) {
      searchHint.textContent = items.length + (isZh ? " 条结果" : items.length === 1 ? " result" : " results");
    }
  };

  const runSearch = (raw) => {
    const query = raw.trim().toLowerCase();
    if (!query) {
      renderResults((searchIndex || []).slice(0, 6));
      if (searchHint) searchHint.textContent = searchHint.dataset.recent || "最近更新";
      if (searchAll) searchAll.href = searchAll.dataset.base || searchAll.getAttribute("href");
      return;
    }
    if (searchAll) {
      const base = searchAll.dataset.base || searchAll.getAttribute("href").split("?")[0];
      searchAll.dataset.base = base;
      searchAll.href = base + "?q=" + encodeURIComponent(raw.trim());
    }
    const ranked = (searchIndex || [])
      .map((item) => ({ item, score: scoreItem(item, query) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || String(b.item.date).localeCompare(String(a.item.date)))
      .slice(0, 12)
      .map((entry) => entry.item);
    renderResults(ranked);
  };

  const moveActive = (delta) => {
    const links = searchResults ? [...searchResults.querySelectorAll(".search__result")] : [];
    if (!links.length) return;
    activeIndex = (activeIndex + delta + links.length) % links.length;
    links.forEach((el, i) => {
      el.classList.toggle("is-active", i === activeIndex);
      el.setAttribute("aria-selected", String(i === activeIndex));
    });
    links[activeIndex].scrollIntoView({ block: "nearest" });
  };

  const openSearch = () => {
    if (!search) return;
    if (menu && menu.open) closeMenu();
    if (!search.open) search.showModal();
    document.body.style.overflow = "hidden";
    loadIndex().then(() => {
      if (searchInput && !searchInput.value) runSearch("");
      if (searchInput) { searchInput.focus(); searchInput.select(); }
    });
  };
  const closeSearch = () => {
    if (!search || !search.open) return;
    search.close();
    document.body.style.overflow = "";
    const trigger = document.querySelector("[data-search-open]");
    if (trigger) trigger.focus();
  };

  searchOpenBtns.forEach((btn) => btn.addEventListener("click", openSearch));
  if (searchCloseBtn) searchCloseBtn.addEventListener("click", closeSearch);
  if (search) {
    search.addEventListener("click", (ev) => { if (ev.target === search) closeSearch(); });
    search.addEventListener("close", () => { document.body.style.overflow = ""; });
  }
  if (searchInput) {
    searchInput.addEventListener("input", () => loadIndex().then(() => runSearch(searchInput.value)));
    searchInput.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown") { ev.preventDefault(); moveActive(1); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); moveActive(-1); }
      else if (ev.key === "Enter") {
        const active = searchResults && searchResults.querySelector(".search__result.is-active");
        if (active) { ev.preventDefault(); window.location.href = active.href; }
      }
    });
  }
  if (searchResults) {
    searchResults.addEventListener("pointermove", (ev) => {
      const item = ev.target.closest(".search__result");
      if (!item) return;
      activeIndex = Number(item.dataset.index);
      searchResults.querySelectorAll(".search__result").forEach((el, i) => {
        el.classList.toggle("is-active", i === activeIndex);
        el.setAttribute("aria-selected", String(i === activeIndex));
      });
    });
  }
  if (searchForm) {
    searchForm.addEventListener("submit", (ev) => {
      const active = searchResults && searchResults.querySelector(".search__result.is-active");
      if (active) { ev.preventDefault(); window.location.href = active.href; return; }
      if (!searchInput || !searchInput.value.trim()) {
        ev.preventDefault();
        if (searchInput) searchInput.focus();
      }
    });
  }
  document.addEventListener("keydown", (ev) => {
    const tag = (ev.target.tagName || "").toLowerCase();
    const typing = tag === "input" || tag === "textarea" || ev.target.isContentEditable;
    if ((ev.key === "k" || ev.key === "K") && (ev.metaKey || ev.ctrlKey)) {
      ev.preventDefault();
      openSearch();
      return;
    }
    if (ev.key === "/" && !typing && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      if (search && search.open) return;
      ev.preventDefault();
      openSearch();
    }
  });

  // Scroll reveal
  const revealEls = document.querySelectorAll("[data-reveal]");
  if (!("IntersectionObserver" in window) || reduceMotion.matches) {
    revealEls.forEach((el) => el.classList.add("is-in"));
  } else {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        revealObserver.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.01 });
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  // TOC scrollspy
  const prose = document.querySelector("[data-prose]");
  const tocLinks = document.querySelectorAll(".toc a");
  if (prose && tocLinks.length && "IntersectionObserver" in window) {
    const headings = [...prose.querySelectorAll("h2, h3")].filter((h) => h.id);
    const byId = new Map();
    tocLinks.forEach((link) => {
      const id = decodeURIComponent((link.getAttribute("href") || "").replace(/^#/, ""));
      if (id) byId.set(id, link);
    });
    const highlight = (id) => {
      tocLinks.forEach((l) => l.classList.remove("is-active"));
      const link = byId.get(id);
      if (link) link.classList.add("is-active");
    };
    const spy = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting);
      if (visible.length) highlight(visible[0].target.id);
    }, { rootMargin: "-18% 0px -70% 0px", threshold: 0 });
    headings.forEach((h) => spy.observe(h));
  }

  // Archive instant filter
  const filterInput = document.querySelector("[data-filter]");
  const yearList = document.querySelector("[data-year-list]");
  if (filterInput && yearList) {
    const entries = [...yearList.querySelectorAll("[data-entry]")];
    const yearGroups = [...yearList.querySelectorAll("[data-year]")];
    const filterCount = document.querySelector("[data-filter-count]");
    const emptyEl = document.querySelector(".archive [data-empty]");
    const total = entries.length;
    const unit = isZh ? " 篇" : " essays";
    const applyFilter = (raw, updateUrl) => {
      const q = raw.trim().toLowerCase();
      let shown = 0;
      entries.forEach((el) => {
        const match = !q || (el.dataset.text || "").includes(q);
        el.hidden = !match;
        if (match) shown++;
      });
      yearGroups.forEach((group) => {
        group.hidden = ![...group.querySelectorAll("[data-entry]")].some((el) => !el.hidden);
      });
      if (filterCount) filterCount.textContent = (isZh ? shown + " / " + total : shown) + unit;
      if (emptyEl) emptyEl.hidden = shown !== 0;
      if (updateUrl) {
        const url = new URL(window.location.href);
        if (raw.trim()) url.searchParams.set("q", raw.trim());
        else url.searchParams.delete("q");
        history.replaceState(null, "", url);
      }
    };
    const initialQ = new URLSearchParams(window.location.search).get("q") || "";
    if (initialQ) filterInput.value = initialQ;
    applyFilter(initialQ, false);
    filterInput.addEventListener("input", () => applyFilter(filterInput.value, true));
    filterInput.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") { filterInput.value = ""; applyFilter("", true); }
    });
  }

  // Topic & tag instant filter
  const topicFilter = document.querySelector("[data-topic-filter]");
  if (topicFilter) {
    const topicItems = [...document.querySelectorAll("[data-topic-item]")];
    const tagItems = [...document.querySelectorAll("[data-tag-item]")];
    const tagDetails = document.querySelector("[data-tag-details]");
    const topicCount = document.querySelector("[data-topic-count]");
    const topicEmpty = document.querySelector("[data-topic-empty]");
    const topicTotal = topicItems.length;
    const tagTotal = tagItems.length;
    const formatCount = (t, g) => (isZh ? t + " 个主题 · " + g + " 个标签" : t + " topics · " + g + " tags");
    const applyTopicFilter = () => {
      const q = topicFilter.value.trim().toLowerCase();
      let visibleTopics = 0;
      let visibleTags = 0;
      topicItems.forEach((el) => {
        const match = !q || (el.dataset.text || "").includes(q);
        el.hidden = !match;
        if (match) visibleTopics++;
      });
      tagItems.forEach((el) => {
        const match = !q || (el.dataset.text || "").includes(q);
        el.hidden = !match;
        if (match) visibleTags++;
      });
      if (q && tagDetails) tagDetails.open = true;
      if (topicCount) topicCount.textContent = q ? formatCount(visibleTopics, visibleTags) : formatCount(topicTotal, tagTotal);
      if (topicEmpty) topicEmpty.hidden = visibleTopics + visibleTags !== 0;
    };
    topicFilter.addEventListener("input", applyTopicFilter);
    const clearBtn = document.querySelector("[data-topic-clear]");
    if (clearBtn) clearBtn.addEventListener("click", () => { topicFilter.value = ""; applyTopicFilter(); topicFilter.focus(); });
    applyTopicFilter();
  }

  // Lightbox for prose images
  const lightbox = document.getElementById("lightbox");
  if (lightbox) {
    const lbImg = lightbox.querySelector("[data-lightbox-img]");
    const lbCaption = lightbox.querySelector("[data-lightbox-caption]");
    const lbClose = lightbox.querySelector("[data-lightbox-close]");
    let lastTrigger = null;
    const closeLb = () => { lightbox.close(); document.body.style.overflow = ""; if (lastTrigger) lastTrigger.focus(); };
    document.querySelectorAll("[data-zoom]").forEach((img) => {
      const openLb = () => {
        lbImg.src = img.currentSrc || img.src;
        lbImg.alt = img.alt || "";
        if (lbCaption) lbCaption.textContent = img.alt || "";
        lastTrigger = img;
        lightbox.showModal();
        document.body.style.overflow = "hidden";
      };
      img.addEventListener("click", openLb);
      img.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); openLb(); }
      });
    });
    if (lbClose) lbClose.addEventListener("click", closeLb);
    lightbox.addEventListener("click", (ev) => { if (ev.target === lightbox) closeLb(); });
    lightbox.addEventListener("close", () => { document.body.style.overflow = ""; });
  }

})();
