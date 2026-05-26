(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Year
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  // Theme
  const html = document.documentElement;
  const themeBtn = $("#theme-btn");
  const saved = localStorage.getItem("theme");
  const prefersDark = matchMedia("(prefers-color-scheme: dark)").matches;

  function applyTheme(t) {
    html.setAttribute("data-theme", t);
    localStorage.setItem("theme", t);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = t === "dark" ? "#09090b" : "#fafafa";
  }

  applyTheme(saved || (prefersDark ? "dark" : "light"));

  themeBtn?.addEventListener("click", () => {
    applyTheme(html.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });

  // Mobile menu
  const menuBtn = $("#menu-btn");
  const nav = $("#nav");
  const backdrop = $("#nav-backdrop");

  function closeMenu() {
    menuBtn?.setAttribute("aria-expanded", "false");
    nav?.classList.remove("open");
    backdrop?.setAttribute("hidden", "");
    document.body.style.overflow = "";
  }

  function openMenu() {
    menuBtn?.setAttribute("aria-expanded", "true");
    nav?.classList.add("open");
    backdrop?.removeAttribute("hidden");
    document.body.style.overflow = "hidden";
  }

  menuBtn?.addEventListener("click", () => {
    menuBtn.getAttribute("aria-expanded") === "true" ? closeMenu() : openMenu();
  });
  backdrop?.addEventListener("click", closeMenu);
  $$("#nav a").forEach((a) => a.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (e) => e.key === "Escape" && closeMenu());

  // Header scroll
  const header = $(".header");
  const onScroll = () => header?.classList.toggle("scrolled", scrollY > 32);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Active nav
  const sections = $$("main section[id]");
  const links = $$("#nav a");

  function setActive() {
    let id = "";
    const y = scrollY + 100;
    sections.forEach((s) => { if (y >= s.offsetTop) id = s.id; });
    links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${id}`));
  }
  addEventListener("scroll", setActive, { passive: true });
  setActive();

  // Reveal
  const reveals = $$(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("show");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -32px 0px" }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("show"));
  }

  // Contact form → mailto
  const form = $("#form");
  const msg = $("#form-msg");
  const TO = "you@example.com";

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#name", form)?.value.trim();
    const email = $("#email", form)?.value.trim();
    const body = $("#msg", form)?.value.trim();

    if (!name || !email || !body) {
      msg.textContent = "请填写所有必填项。";
      msg.className = "form-msg err";
      return;
    }

    const subject = encodeURIComponent(`来自 ${name} 的消息`);
    const text = encodeURIComponent(`姓名: ${name}\n邮箱: ${email}\n\n${body}`);
    location.href = `mailto:${TO}?subject=${subject}&body=${text}`;

    msg.textContent = "正在打开邮件客户端…";
    msg.className = "form-msg ok";
    form.reset();
  });
})();
