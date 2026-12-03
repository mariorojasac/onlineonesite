// AI chat widget. Talks to /api/chat (netlify/functions/chat.mjs), which holds
// the API key. Nothing secret lives in this file.
(() => {
  const PHONE_TEXT = "(317) 809-7843";
  const STORE_KEY = "oo-chat-v1";
  const GREETING =
    "Hi! We're the Online One Consulting team's AI assistant. Ask about websites, AI tools or IT for your business, and we'll point you the right way.";
  const SUGGESTIONS = [
    "How fast can my site be live?",
    "What does the AI chatbot do?",
    "Can you fix my old website?",
  ];

  const launcher = document.getElementById("chat-launcher");
  const panel = document.getElementById("chat-panel");
  if (!launcher || !panel) return;
  const log = panel.querySelector(".chat-log");
  const form = panel.querySelector(".chat-form");
  const input = form.querySelector("textarea");
  const sendBtn = form.querySelector("button[type=submit]");
  const closeBtn = panel.querySelector(".chat-close");
  const chips = panel.querySelector(".chat-chips");

  let history = [];
  let busy = false;
  let leadSent = false;

  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || "null");
    if (saved && Array.isArray(saved.history)) {
      history = saved.history.slice(-20);
      leadSent = !!saved.leadSent;
    }
  } catch {}

  const save = () => {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify({ history, leadSent }));
    } catch {}
  };

  function bubble(role, text) {
    const div = document.createElement("div");
    div.className = "chat-msg " + (role === "user" ? "from-user" : "from-bot");
    div.textContent = text; // textContent, never innerHTML: replies can't inject markup
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
    return div;
  }

  function render() {
    log.textContent = "";
    bubble("assistant", GREETING);
    history.forEach((m) => bubble(m.role, m.content));
    chips.hidden = history.length > 0;
  }

  function open() {
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    document.body.classList.add("chat-open");
    if (!log.childElementCount) render();
    input.focus();
  }

  function close() {
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    document.body.classList.remove("chat-open");
    launcher.focus();
  }

  async function send(text) {
    text = text.trim().slice(0, 800);
    if (!text || busy) return;
    busy = true;
    sendBtn.disabled = true;
    chips.hidden = true;
    history.push({ role: "user", content: text });
    bubble("user", text);
    input.value = "";
    const typing = bubble("assistant", "Typing…");
    typing.classList.add("typing");

    let reply;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-12), hp: form.elements.hp.value }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.text) {
        reply = data.text;
        if (data.lead && !leadSent) {
          // Only confirm the hand-off once the lead email actually went out.
          const transcript = history.map((m) => `${m.role === "user" ? "Visitor" : "Bot"}: ${m.content}`).join("\n");
          try {
            if (!window.onlineOne) throw new Error("lead sender missing");
            await window.onlineOne.sendLead(data.lead, transcript);
            leadSent = true;
          } catch {
            reply = data.failText || `Sorry, we couldn't send your details just now. Please call or text us at ${PHONE_TEXT}.`;
          }
        }
      } else if (res.status === 429) {
        reply = data.error || `You're sending messages quickly. Please wait a minute, or call us at ${PHONE_TEXT}.`;
      } else {
        reply = data.error || `Chat isn't available right now. Please call ${PHONE_TEXT} or use the form on this page.`;
      }
    } catch {
      reply = `Chat isn't available right now. Please call ${PHONE_TEXT} or use the form on this page.`;
    }

    typing.remove();
    bubble("assistant", reply);
    history.push({ role: "assistant", content: reply });
    save();
    busy = false;
    sendBtn.disabled = false;
    input.focus();
  }

  SUGGESTIONS.forEach((s) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chat-chip";
    b.textContent = s;
    b.addEventListener("click", () => send(s));
    chips.appendChild(b);
  });

  launcher.hidden = false;
  document.querySelectorAll(".js-try-chat").forEach((el) => (el.hidden = false));
  launcher.addEventListener("click", () => (panel.hidden ? open() : close()));
  closeBtn.addEventListener("click", close);
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    send(input.value);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input.value);
    }
  });
  // "Try our AI assistant" links elsewhere on the page open the chat.
  document.querySelectorAll("[data-open-chat]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      open();
    })
  );
})();
