(function () {
  "use strict";

  const STORAGE_KEY = "ai-chat-sessions";
  const DEMO_MODE = true;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const els = {
    history: $("#chat-history"),
    messages: $("#chat-messages"),
    welcome: $("#chat-welcome"),
    wrap: $("#chat-messages-wrap"),
    input: $("#chat-input"),
    form: $("#chat-form"),
    sendBtn: $("#chat-send-btn"),
    title: $("#chat-title"),
    newBtn: $("#chat-new-btn"),
    sidebar: $("#chat-sidebar"),
    menuBtn: $("#chat-menu-btn"),
    backdrop: $("#chat-sidebar-backdrop"),
    suggestions: $("#chat-suggestions"),
  };

  if (!els.messages) return;

  let sessions = [];
  let activeId = null;
  let generating = false;
  let typeAbort = null;

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function loadSessions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      sessions = raw ? JSON.parse(raw) : [];
    } catch {
      sessions = [];
    }
    if (!sessions.length) {
      const s = createSessionData();
      sessions.push(s);
      activeId = s.id;
      saveSessions();
    } else if (!activeId || !sessions.find((s) => s.id === activeId)) {
      activeId = sessions[0].id;
    }
  }

  function saveSessions() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  }

  function createSessionData() {
    return {
      id: uid(),
      title: "新对话",
      messages: [],
      updatedAt: Date.now(),
    };
  }

  function getActive() {
    return sessions.find((s) => s.id === activeId);
  }

  function sessionTitle(session) {
    const first = session.messages.find((m) => m.role === "user");
    if (!first) return "新对话";
    const t = first.content.trim();
    return t.length > 28 ? t.slice(0, 28) + "…" : t;
  }

  function renderSidebar() {
    const sorted = [...sessions].sort((a, b) => b.updatedAt - a.updatedAt);
    els.history.innerHTML = sorted
      .map(
        (s) => `
      <li class="chat-history-item${s.id === activeId ? " active" : ""}" role="listitem">
        <button type="button" class="chat-history-btn" data-id="${s.id}">${escapeHtml(sessionTitle(s))}</button>
        <button type="button" class="chat-history-del" data-id="${s.id}" aria-label="删除对话">×</button>
      </li>`
      )
      .join("");
  }

  function escapeHtml(str) {
    const d = document.createElement("div");
    d.textContent = str;
    return d.innerHTML;
  }

  function renderMessages() {
    const session = getActive();
    if (!session) return;

    els.title.textContent = sessionTitle(session);

    $$(".chat-msg", els.messages).forEach((el) => el.remove());
    $("#chat-typing-indicator")?.remove();

    if (!session.messages.length) {
      if (els.welcome) els.welcome.hidden = false;
      return;
    }

    if (els.welcome) els.welcome.hidden = true;

    session.messages.forEach((m) => {
      const content = document.createElement("div");
      content.className = "chat-msg-content";
      content.textContent = m.content;
      appendMessageEl(m.role, content);
    });
    scrollToBottom();
  }

  function scrollToBottom() {
    const box = els.wrap?.querySelector(".chat-messages") || els.messages;
    requestAnimationFrame(() => {
      box.scrollTop = box.scrollHeight;
    });
  }

  function setGenerating(on) {
    generating = on;
    els.sendBtn.disabled = !on && !els.input.value.trim();
    els.sendBtn.classList.toggle("is-generating", on);
    els.sendBtn.setAttribute("aria-label", on ? "停止生成" : "发送消息");
    els.input.disabled = on;
  }

  function updateSendState() {
    if (!generating) {
      els.sendBtn.disabled = !els.input.value.trim();
    }
  }

  function showTypingIndicator() {
    const el = document.createElement("div");
    el.className = "chat-typing";
    el.id = "chat-typing-indicator";
    el.innerHTML = `
      <div class="chat-msg-avatar" aria-hidden="true">AI</div>
      <div class="chat-msg-body">
        <div class="chat-msg-role">Assistant</div>
        <div class="chat-typing-dots" aria-label="正在输入">
          <span></span><span></span><span></span>
        </div>
      </div>`;
    if (els.welcome) els.welcome.hidden = true;
    els.messages.appendChild(el);
    scrollToBottom();
    return el;
  }

  function removeTypingIndicator() {
    $("#chat-typing-indicator")?.remove();
  }

  function appendMessageEl(role, contentEl) {
    const isUser = role === "user";
    const article = document.createElement("article");
    article.className = `chat-msg ${role}`;
    article.innerHTML = `
      <div class="chat-msg-avatar" aria-hidden="true">${isUser ? "你" : "AI"}</div>
      <div class="chat-msg-body">
        <div class="chat-msg-role">${isUser ? "你" : "Assistant"}</div>
      </div>`;
    article.querySelector(".chat-msg-body").appendChild(contentEl);
    if (els.welcome) els.welcome.hidden = true;
    els.messages.appendChild(article);
    return contentEl;
  }

  function getDemoReply(userText) {
    const t = userText.toLowerCase();
    if (/全栈|学习路径|roadmap/.test(t)) {
      return `全栈开发可以这样规划学习路径：

**1. 基础（2–3 个月）**
HTML、CSS、JavaScript 核心语法，理解 DOM、事件、异步（Promise / async）。

**2. 前端框架（2 个月）**
选 React 或 Vue，掌握组件化、状态管理、路由与常见 UI 模式。

**3. 后端（2 个月）**
Node.js 或 Python，REST API 设计，数据库（PostgreSQL）与基础认证。

**4. 工程化（持续）**
Git、测试、CI/CD、Docker 入门，再逐步接触云部署。

建议每个阶段都做一个小项目巩固。有具体方向（偏前端 / 偏后端）可以告诉我，我帮你细化。`;
    }
    if (/个人介绍|自我介绍/.test(t)) {
      return `你好，我是一名全栈开发者，专注于构建简洁、高性能的 Web 体验。

我熟悉从前端界面到 API 设计与部署的完整链路，相信好的产品应当在美观、易用与可维护之间取得平衡。欢迎交流合作。`;
    }
    if (/rest\s*api|什么是\s*rest/.test(t)) {
      return `**REST API** 是一种基于 HTTP 的 API 设计风格，核心思想是用 URL 表示资源，用 HTTP 方法表示操作：

- \`GET\` — 读取资源
- \`POST\` — 创建资源
- \`PUT/PATCH\` — 更新资源
- \`DELETE\` — 删除资源

例如 \`GET /users/1\` 获取 id 为 1 的用户。REST 强调无状态、统一接口与可缓存，是 Web 服务中最常见的集成方式之一。`;
    }
    if (/代码质量|质量建议/.test(t)) {
      return `三个实用的代码质量建议：

1. **小函数、单一职责** — 每个函数只做一件事，命名表达意图，降低阅读成本。
2. **自动化检查** — 使用 ESLint / Prettier、类型检查与 CI，在合并前拦住低级错误。
3. **可测试的设计** — 业务逻辑与 UI/IO 分离，为核心路径写测试，重构更有底气。`;
    }
    if (/你好|hello|hi\b/.test(t)) {
      return `你好！我是集成在个人主页中的 AI 助手演示（OpenAI 风格界面）。

当前为 **Demo 模式**，回复由本地模拟。接入真实 OpenAI 时，只需在后端添加 \`/api/chat\` 代理，前端改为流式 \`fetch\` 即可。

有什么想聊的，尽管说。`;
    }
    if (/openai|api|后端|部署/.test(t)) {
      return `接入真实 **OpenAI** 的推荐步骤：

1. 在后端（Node / Python）设置 \`OPENAI_API_KEY\` 环境变量，切勿暴露到前端。
2. 实现 \`POST /api/chat\`，接收 \`messages\` 数组并转发至 \`chat.completions\`。
3. 前端用 \`fetch\` + SSE 或 \`ReadableStream\` 实现流式打字效果。
4. 部署到 Vercel / Railway 等，并配置 CORS 与简单限流。

本 Demo 的 \`streamReply\` 函数已预留替换点，将 \`getDemoReply\` 换成 API 调用即可。`;
    }

    const fallbacks = [
      `关于「${userText.slice(0, 40)}${userText.length > 40 ? "…" : ""}」，这是个很好的问题。

作为演示助手，我可以从技术选型、学习规划、代码审查思路等角度帮你梳理。你可以问得更具体一些，例如「如何学 React」或「REST 和 GraphQL 的区别」。`,
      `我理解你的意思。在正式接入 OpenAI 后，我会根据上下文给出更精准的回答。

目前 Demo 会模拟流式输出体验。你也可以点击上方的快捷问题试试。`,
    ];
    return fallbacks[Math.floor(Math.random() * fallbacks.length)];
  }

  async function streamReply(text, contentEl, signal) {
    contentEl.classList.add("typing");
    let i = 0;
    const delay = () => 12 + Math.random() * 28;

    return new Promise((resolve, reject) => {
      function tick() {
        if (signal.aborted) {
          contentEl.classList.remove("typing");
          resolve(contentEl.textContent);
          return;
        }
        if (i < text.length) {
          const chunk = Math.min(1 + Math.floor(Math.random() * 3), text.length - i);
          i += chunk;
          contentEl.textContent = text.slice(0, i);
          scrollToBottom();
          setTimeout(tick, delay());
        } else {
          contentEl.classList.remove("typing");
          resolve(text);
        }
      }
      tick();
    });
  }

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed || generating) return;

    let session = getActive();
    if (!session) {
      session = createSessionData();
      sessions.unshift(session);
      activeId = session.id;
    }

    const userMsg = { id: uid(), role: "user", content: trimmed };
    session.messages.push(userMsg);
    session.updatedAt = Date.now();
    if (session.title === "新对话") session.title = sessionTitle(session);
    saveSessions();

    const userContent = document.createElement("div");
    userContent.className = "chat-msg-content";
    userContent.textContent = trimmed;
    appendMessageEl("user", userContent);

    els.input.value = "";
    els.input.style.height = "";
    updateSendState();

    setGenerating(true);
    typeAbort = new AbortController();

    showTypingIndicator();
    await pause(400 + Math.random() * 400);
    if (typeAbort.signal.aborted) {
      removeTypingIndicator();
      setGenerating(false);
      return;
    }
    removeTypingIndicator();

    const replyText = DEMO_MODE
      ? getDemoReply(trimmed)
      : await fetchOpenAI(session.messages, typeAbort.signal);

    const assistantContent = document.createElement("div");
    assistantContent.className = "chat-msg-content";
    assistantContent.textContent = "";
    appendMessageEl("assistant", assistantContent);

    const finalText = await streamReply(replyText, assistantContent, typeAbort.signal);

    const assistantMsg = { id: uid(), role: "assistant", content: finalText };
    session.messages.push(assistantMsg);
    session.updatedAt = Date.now();
    saveSessions();
    renderSidebar();
    setGenerating(false);
    typeAbort = null;
    els.input.focus();
  }

  function pause(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  async function fetchOpenAI(messages, signal) {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
      signal,
    });
    if (!res.ok) throw new Error("API request failed");
    return res.json().then((d) => d.content || "");
  }

  function stopGeneration() {
    typeAbort?.abort();
    removeTypingIndicator();
    setGenerating(false);
    typeAbort = null;
  }

  function switchSession(id) {
    activeId = id;
    renderSidebar();
    renderMessages();
    closeSidebar();
    els.input.focus();
  }

  function newSession() {
    const s = createSessionData();
    sessions.unshift(s);
    activeId = s.id;
    saveSessions();
    renderSidebar();
    renderMessages();
    closeSidebar();
    els.input.focus();
  }

  function deleteSession(id, e) {
    e?.stopPropagation();
    const idx = sessions.findIndex((s) => s.id === id);
    if (idx === -1) return;
    sessions.splice(idx, 1);
    if (!sessions.length) {
      const s = createSessionData();
      sessions.push(s);
      activeId = s.id;
    } else if (activeId === id) {
      activeId = sessions[0].id;
    }
    saveSessions();
    renderSidebar();
    renderMessages();
  }

  function openSidebar() {
    els.sidebar?.classList.add("open");
    els.menuBtn?.setAttribute("aria-expanded", "true");
    els.backdrop?.removeAttribute("hidden");
  }

  function closeSidebar() {
    els.sidebar?.classList.remove("open");
    els.menuBtn?.setAttribute("aria-expanded", "false");
    els.backdrop?.setAttribute("hidden", "");
  }

  function bindSuggestions() {
    $$(".chat-suggestion", els.messages).forEach((btn) => {
      btn.addEventListener("click", () => {
        const prompt = btn.getAttribute("data-prompt");
        if (prompt) sendMessage(prompt);
      });
    });
  }

  function autoResizeInput() {
    const ta = els.input;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
  }

  els.form?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (generating) {
      stopGeneration();
      return;
    }
    sendMessage(els.input.value);
  });

  els.sendBtn?.addEventListener("click", (e) => {
    if (generating) {
      e.preventDefault();
      stopGeneration();
    }
  });

  els.input?.addEventListener("input", () => {
    autoResizeInput();
    updateSendState();
  });

  els.input?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!generating && els.input.value.trim()) {
        els.form?.requestSubmit();
      }
    }
  });

  els.newBtn?.addEventListener("click", newSession);

  els.history?.addEventListener("click", (e) => {
    const del = e.target.closest(".chat-history-del");
    if (del) {
      deleteSession(del.getAttribute("data-id"), e);
      return;
    }
    const btn = e.target.closest(".chat-history-btn");
    if (btn) switchSession(btn.getAttribute("data-id"));
  });

  els.menuBtn?.addEventListener("click", () => {
    els.sidebar?.classList.contains("open") ? closeSidebar() : openSidebar();
  });

  els.backdrop?.addEventListener("click", closeSidebar);

  bindSuggestions();
  loadSessions();
  renderSidebar();
  renderMessages();
  updateSendState();
})();
