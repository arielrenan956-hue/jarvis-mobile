const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");

const ROOT = path.join(__dirname, "public");
const PORT = Number(process.env.PORT || 3000);
const OPENJARVIS_BASE_URL = (process.env.OPENJARVIS_BASE_URL || "").replace(/\/+$/, "");
const OPENJARVIS_API_KEY = process.env.OPENJARVIS_API_KEY || "";
const OPENJARVIS_MODEL = process.env.OPENJARVIS_MODEL || "";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Cache-Control": "no-store"
  });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", chunk => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error("Corpo muito grande"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/api/health") {
    return send(res, 200, {
      app: "JARVIS Mobile",
      configured: Boolean(OPENJARVIS_BASE_URL),
      modelConfigured: Boolean(OPENJARVIS_MODEL)
    });
  }

  if (req.method === "POST" && url.pathname === "/api/chat") {
    if (!OPENJARVIS_BASE_URL) {
      return send(res, 503, {
        error: "Servidor OpenJarvis ainda não configurado. Defina OPENJARVIS_BASE_URL no servidor."
      });
    }

    try {
      const raw = await readBody(req);
      const input = JSON.parse(raw || "{}");
      if (!Array.isArray(input.messages) || input.messages.length === 0) {
        return send(res, 400, { error: "Envie uma lista de mensagens." });
      }

      const messages = input.messages
        .filter(m => m && ["user", "assistant", "system"].includes(m.role) && typeof m.content === "string")
        .slice(-24);

      if (!messages.length || !messages.some(m => m.role === "user")) {
        return send(res, 400, { error: "Nenhuma mensagem válida encontrada." });
      }

      const payload = {
        model: OPENJARVIS_MODEL || input.model || "default",
        messages,
        temperature: 0.7,
        max_tokens: 700,
        stream: false
      };

      const headers = { "Content-Type": "application/json" };
      if (OPENJARVIS_API_KEY) headers.Authorization = `Bearer ${OPENJARVIS_API_KEY}`;

      const upstream = await fetch(`${OPENJARVIS_BASE_URL}/v1/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(90000)
      });

      const resultText = await upstream.text();
      let result;
      try { result = JSON.parse(resultText); }
      catch { result = { error: resultText || "Resposta inválida do servidor de IA." }; }

      if (!upstream.ok) {
        return send(res, upstream.status, {
          error: result?.error?.message || result?.detail || result?.error || `OpenJarvis respondeu HTTP ${upstream.status}.`
        });
      }

      const answer = result?.choices?.[0]?.message?.content;
      if (typeof answer !== "string") {
        return send(res, 502, { error: "O servidor respondeu, mas não retornou texto em choices[0].message.content." });
      }
      return send(res, 200, { answer });
    } catch (err) {
      return send(res, 502, {
        error: err.name === "TimeoutError" ? "O servidor demorou demais para responder." : "Não foi possível conversar com o OpenJarvis. Verifique o endereço e se o servidor está ativo."
      });
    }
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    return send(res, 405, { error: "Método não permitido." });
  }

  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  const filePath = path.resolve(ROOT, "." + pathname);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== path.join(ROOT, "index.html")) {
    return send(res, 403, { error: "Acesso negado." });
  }

  fs.readFile(filePath, (err, data) => {
    if (err) return send(res, 404, "Arquivo não encontrado.", "text/plain; charset=utf-8");
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Cache-Control": path.basename(filePath) === "service-worker.js" ? "no-cache" : "public, max-age=3600"
    });
    if (req.method === "HEAD") return res.end();
    res.end(data);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`JARVIS Mobile ativo na porta ${PORT}`);
});
