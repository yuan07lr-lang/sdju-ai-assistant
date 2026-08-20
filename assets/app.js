/* 电机临港·AI生活助手 —— 问答引擎
   策略（P0 要求）：DeepSeek 真 AI 优先 → 失败/未配置时知识库兜底 → 都没有则诚实说不知道
   API Key 绝不写在本文件里：云端走环境变量（Cloudflare），本地试用走"设置"里用户自己填的 Key（仅存本机浏览器）。
*/
(function () {
  "use strict";

  // ========== 配置区（这里填的是"公开的网关地址"，不是密钥） ==========
  const CONFIG = {
    // 云端 AI 网关。留空 = 自动尝试同源 /api/chat（Cloudflare Pages Functions / 本地 server.js）
    // 若网站托管在纯静态平台（Netlify Drop、GitHub Pages 等），把 worker.js 部署后得到的
    // https://xxxx.你的子域.workers.dev 填到这里，所有访客就都能用真 AI 了。
    AI_GATEWAY: "",
    DEEPSEEK_MODEL: "deepseek-chat",
    TIMEOUT_MS: 20000
  };

  const LS_KB = "sdju_kb_overrides";      // 数据管理页保存的增删改
  const LS_SET = "sdju_ai_settings";      // 设置（网关地址 / 本地试用 Key）

  // ========== 知识库加载：kb.json → 离线兜底 → 本机覆盖 ==========
  let _kbPromise = null;
  function loadKB() {
    if (_kbPromise) return _kbPromise;
    _kbPromise = (async () => {
      let base = null;
      try {
        const r = await fetch("data/kb.json", { cache: "no-store" });
        if (r.ok) base = await r.json();
      } catch (e) { /* file:// 直接打开时 fetch 会失败，走下面兜底 */ }
      if (!base && window.KB_FALLBACK) base = window.KB_FALLBACK;
      if (!base) base = { meta: {}, items: [], greetings: [] };

      // 合并本机覆盖（数据管理页的增删改）
      try {
        const overrides = JSON.parse(localStorage.getItem(LS_KB) || "null");
        if (overrides && Array.isArray(overrides) && overrides.length) {
          const map = new Map(base.items.map((i) => [i.id, i]));
          for (const o of overrides) {
            if (o._deleted) map.delete(o.id);
            else map.set(o.id, o);
          }
          base.items = Array.from(map.values());
        }
      } catch (e) { console.warn("本机覆盖数据读取失败", e); }
      return base;
    })();
    return _kbPromise;
  }

  // ========== 匹配 ==========
  function matchGreeting(kb, q) {
    const low = q.toLowerCase();
    for (const g of kb.greetings || []) {
      for (const kw of g.keywords || []) {
        if (low.includes(kw.toLowerCase())) return g;
      }
    }
    return null;
  }

  // 特殊规则（校内导航 → 引导官方 GIS，不重复造校内地图）
  function matchSpecial(kb, q) {
    const low = q.toLowerCase();
    for (const s of kb.special || []) {
      for (const kw of s.keywords || []) {
        if (low.includes(kw.toLowerCase())) return s;
      }
    }
    return null;
  }

  function rankItems(items, q) {
    const low = q.toLowerCase();
    return items
      .map((item) => {
        let score = 0;
        for (const kw of item.keywords || []) {
          if (low.includes(kw.toLowerCase())) score += kw.length >= 2 ? 3 : 2;
        }
        if ((item.question || "").toLowerCase().includes(low)) score += 2;
        return { item, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
  }

  // ========== 真 AI ==========
  function getSettings() {
    try { return JSON.parse(localStorage.getItem(LS_SET) || "{}"); } catch { return {}; }
  }
  function saveSettings(s) { localStorage.setItem(LS_SET, JSON.stringify(s)); }

  function buildSystemPrompt(topItems) {
    const lines = [
      "你是\"电机临港·AI生活助手\"，服务上海电机学院临港校区的新生和家长。",
      "回答规则：",
      "1. 优先依据下方知识库回答，用大白话，100字以内；",
      "2. 知识库里没有的，如实说\"这个我还不知道\"，建议查学校官网 www.sdju.edu.cn 或官方公众号\"上海电机学院\"；",
      "3. 严禁编造楼栋位置、电话号码、开放时间等事实；",
      "4. 涉及日期/政策的内容，提醒\"以学校官方通知为准\"。",
      "知识库（按相关度）："
    ];
    for (const it of topItems) {
      lines.push("- [" + (it.item.category || "其他") + "] " + (it.item.question || "") + " → " + (it.item.answer || ""));
    }
    return lines.join("\n");
  }

  async function callAI(q, topItems) {
    const messages = [
      { role: "system", content: buildSystemPrompt(topItems) },
      { role: "user", content: q }
    ];
    const saved = getSettings();
    const errors = [];

    // 候选网关（按顺序尝试，成功即返回）
    const endpoints = [];
    if (saved.gateway) endpoints.push(saved.gateway.trim().replace(/\/+$/, "") + "/chat");
    if (CONFIG.AI_GATEWAY) endpoints.push(CONFIG.AI_GATEWAY.trim().replace(/\/+$/, "") + "/chat");
    endpoints.push("/api/chat");                       // 同源网关（Netlify 函数 / 本地 server.js）
    endpoints.push("/.netlify/functions/chat");        // Netlify 函数直连兜底

    for (const ep of endpoints) {
      try {
        const r = await fetch(ep, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages }),
          signal: AbortSignal.timeout(CONFIG.TIMEOUT_MS)
        });
        const data = await r.json().catch(() => ({}));
        if (r.ok && data.ok && data.content) return data.content;
        errors.push((data.error || ("HTTP " + r.status)) + " @" + ep);
      } catch (e) {
        errors.push((e.name === "TimeoutError" ? "超时" : "连不上") + " @" + ep);
      }
    }

    // 本地试用：设置里自己填的 DeepSeek Key（仅存本机浏览器，别人打开网页看不到、用不了）
    if (saved.key) {
      try {
        const r = await fetch("https://api.deepseek.com/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + saved.key },
          body: JSON.stringify({ model: CONFIG.DEEPSEEK_MODEL, messages, stream: false }),
          signal: AbortSignal.timeout(CONFIG.TIMEOUT_MS)
        });
        const data = await r.json().catch(() => ({}));
        if (r.ok) {
          const c = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
          if (c) return c;
        }
        errors.push((data && data.error && data.error.message) || ("HTTP " + r.status) + " @直连DeepSeek");
      } catch (e) {
        errors.push((e.name === "TimeoutError" ? "超时" : "连不上") + " @直连DeepSeek");
      }
    }
    throw new Error(errors.join("；") || "AI 不可用");
  }

  // 是否有可能走真 AI：同源 /api/chat（Netlify 函数）也算候选，
  // 所以总是尝试 AI；连不上会快速回退知识库，不会白等。
  function aiMaybeAvailable() {
    return true;
  }

  // ========== 对外接口（供 index.html 使用） ==========
  function resetKB() { _kbPromise = null; }

  // 省流模式：知识库强匹配（score>=5）时直接答，不调 AI（省 token）
  function isSaveMode() {
    try {
      return !!(JSON.parse(localStorage.getItem(LS_SET) || "{}").saveMode);
    } catch { return false; }
  }

  window.SDJU = {
    CONFIG,
    loadKB,
    resetKB,
    matchGreeting,
    matchSpecial,
    rankItems,
    callAI,
    aiMaybeAvailable,
    isSaveMode,
    getSettings,
    saveSettings,
    LS_KB,
    LS_SET
  };
})();
