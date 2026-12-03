import test from "node:test";
import assert from "node:assert/strict";
import handler, { cleanMessages, reply, config } from "../netlify/functions/chat.mjs";

const req = (body, origin = "https://onlineonesite.netlify.app") =>
  new Request("https://onlineonesite.netlify.app/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

test("config has a rate limit and fixed path", () => {
  assert.equal(config.path, "/api/chat");
  assert.ok(config.rateLimit.windowLimit > 0);
});

test("cleanMessages trims, limits and validates", () => {
  assert.equal(cleanMessages([]), null);
  assert.equal(cleanMessages([{ role: "system", content: "x" }]), null);
  assert.equal(cleanMessages([{ role: "user", content: 5 }]), null);
  assert.equal(cleanMessages([{ role: "assistant", content: "hi" }]), null);
  const long = cleanMessages([{ role: "user", content: "a".repeat(5000) }]);
  assert.equal(long[0].content.length, 800);
  const many = Array.from({ length: 41 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "m" + i }));
  const out = cleanMessages(many);
  assert.ok(out.length <= 12);
  assert.equal(out[0].role, "user");
  assert.equal(out.at(-1).role, "user");
});

test("rejects cross-site and missing-origin requests", async () => {
  process.env.ANTHROPIC_API_KEY = "test";
  const msgs = { messages: [{ role: "user", content: "hi" }] };
  assert.equal((await handler(req(msgs, "https://evil.example"), {})).status, 403);
  assert.equal((await handler(req(msgs, null), {})).status, 403);
});

test("503 with a friendly message when no key is set", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const res = await handler(req({ messages: [{ role: "user", content: "hi" }] }), {});
  assert.equal(res.status, 503);
  assert.match((await res.json()).error, /809-7843/);
});

test("bad JSON, oversized body and honeypot", async () => {
  process.env.ANTHROPIC_API_KEY = "test";
  assert.equal((await handler(req("{nope"), { ip: "1.1.1.1" })).status, 400);
  assert.equal((await handler(req("x".repeat(30000)), { ip: "1.1.1.2" })).status, 413);
  const hp = await handler(req({ hp: "bot", messages: [{ role: "user", content: "hi" }] }), { ip: "1.1.1.3" });
  assert.equal(hp.status, 200);
});

const fake = (content, stop_reason = "end_turn") => {
  const calls = [];
  return {
    calls,
    beta: { messages: { create: async (p) => (calls.push(p), { content, stop_reason }) } },
  };
};

test("reply sends model, system prompt, tool and fallback", async () => {
  const c = fake([{ type: "text", text: "We can help." }]);
  const r = await reply(c, [{ role: "user", content: "hi" }]);
  assert.equal(r.text, "We can help.");
  const p = c.calls[0];
  assert.equal(p.model, "claude-haiku-5-5");
  assert.equal(p.tools[0].name, "save_lead");
  assert.equal(p.fallbacks, undefined); // not offered on Haiku
  assert.match(p.system, /Never give prices/);
});

test("reply returns a lead when save_lead is called", async () => {
  const c = fake(
    [{ type: "tool_use", name: "save_lead", id: "t1", input: { name: "Ana Lopez", business: "Ana's Tacos", phone: "317-555-0100", email: "", interest: "website" } }],
    "tool_use"
  );
  const r = await reply(c, [{ role: "user", content: "I'm Ana, 317-555-0100" }]);
  assert.equal(r.lead.name, "Ana Lopez");
  assert.match(r.text, /Thanks, Ana/);
  assert.match(r.failText, /couldn't send/);
});

test("reply ignores a lead with no contact info, and handles refusals", async () => {
  const c = fake([{ type: "tool_use", name: "save_lead", id: "t1", input: { name: "Bob", business: "", phone: "", email: "", interest: "" } }], "tool_use");
  assert.equal((await reply(c, [{ role: "user", content: "x" }])).lead, undefined);
  const r = await reply(fake([], "refusal"), [{ role: "user", content: "x" }]);
  assert.match(r.text, /809-7843/);
});
