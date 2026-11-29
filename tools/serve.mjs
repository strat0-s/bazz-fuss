// Tiny static server with HTTP Range support (python's http.server has none, so video seeking breaks).
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = process.argv[3] ? path.resolve(process.argv[3]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), port = +process.argv[2] || 8000;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".mp4": "video/mp4", ".wav": "audio/wav", ".pdf": "application/pdf" };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
  const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("not found"); }
  const size = fs.statSync(f).size, type = types[path.extname(f)] || "application/octet-stream", r = req.headers.range;
  if (r) { const m = /bytes=(\d*)-(\d*)/.exec(r); let a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : size - 1; if (!m[1] && m[2]) { a = size - +m[2]; b = size - 1; } b = Math.min(b, size - 1);
    res.writeHead(206, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Range": `bytes ${a}-${b}/${size}`, "Content-Length": b - a + 1 }); fs.createReadStream(f, { start: a, end: b }).pipe(res); }
  else { res.writeHead(200, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": size }); fs.createReadStream(f).pipe(res); }
}).listen(port, () => console.log("http://localhost:" + port));
