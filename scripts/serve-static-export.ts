import { extname, resolve, sep } from "node:path";

const exportRoot = resolve(import.meta.dir, "../out");

if (!(await Bun.file(resolve(exportRoot, "index.html")).exists())) {
  throw new Error("静的ビルドが見つかりません。先に bun run build を実行してください。 Run bun run build first.");
}

const server = Bun.serve({
  hostname: "localhost",
  port: Number(process.env.PORT ?? 3000),
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    let pathname: string;
    try {
      pathname = decodeURIComponent(new URL(request.url).pathname);
    } catch {
      return new Response(null, { status: 400 });
    }

    const relativePath = pathname.replace(/^\/+|\/+$/g, "") || "index";
    const path = resolve(exportRoot, extname(relativePath) ? relativePath : `${relativePath}.html`);
    if (!path.startsWith(`${exportRoot}${sep}`) || /[\\:\0]/.test(relativePath)) {
      return new Response(null, { status: 400 });
    }

    const file = Bun.file(path);
    if (!(await file.exists())) {
      return new Response(request.method === "HEAD" ? null : Bun.file(resolve(exportRoot, "404.html")), {
        status: 404, headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    return new Response(request.method === "HEAD" ? null : file, {
      headers: { "Content-Type": extname(path) === ".txt" ? "text/x-component" : file.type },
    });
  },
});

console.log(`UltiType ${server.url}`);
