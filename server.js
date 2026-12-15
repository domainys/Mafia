import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

const server = createServer(async (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    response.writeHead(400);
    response.end("طلب غير صالح");
    return;
  }
  if (pathname === "/") pathname = "/index.html";
  const file = resolve(root, `.${pathname}`);
  if (!file.startsWith(`${root}${sep}`)) {
    response.writeHead(403);
    response.end("غير مسموح");
    return;
  }
  try {
    const content = await readFile(file);
    response.writeHead(200, {
      "content-type": contentTypes[extname(file)] || "application/octet-stream",
      "x-content-type-options": "nosniff"
    });
    response.end(content);
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "EISDIR") console.error("تعذر تقديم الملف:", error);
    response.writeHead(error.code === "ENOENT" || error.code === "EISDIR" ? 404 : 500);
    response.end(error.code === "ENOENT" || error.code === "EISDIR" ? "الملف غير موجود" : "تعذر تقديم الصفحة");
  }
});

server.listen(8000, "127.0.0.1", () => {
  console.log("مافيا تعمل على http://localhost:8000");
});
