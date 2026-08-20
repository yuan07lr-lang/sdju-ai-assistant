// Netlify Function：AI 网关（在 Netlify 后台配环境变量 DEEPSEEK_API_KEY）
// 通过 netlify.toml 的 redirect，把 /api/chat 指向这里 → 与网站同域名，国内可访问，无 CORS 问题
const BASE = process.env.DEEPSEEK_BASE || "https://api.deepseek.com";

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*"
  };

  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) {
    return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: "服务端未配置 DEEPSEEK_API_KEY（Netlify 后台 → 环境变量）" }) };
  }

  let messages = [];
  try {
    messages = (JSON.parse(event.body || "{}").messages || []).slice(0, 20);
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: "请求格式不对" }) };
  }
  if (!messages.length) {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: "没有要问的内容" }) };
  }

  const upstream = await fetch(BASE + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({ model: process.env.DEEPSEEK_MODEL || "deepseek-chat", messages, stream: false })
  }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: { message: "网络错误" } }) }));

  const data = await upstream.json().catch(() => ({}));
  if (upstream.ok && data.choices && data.choices[0]) {
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, content: data.choices[0].message.content || "" }) };
  }
  return { statusCode: 502, headers, body: JSON.stringify({ ok: false, error: (data.error && data.error.message) || "DeepSeek 接口错误 " + upstream.status }) };
};
