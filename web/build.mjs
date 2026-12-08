import { build } from "esbuild";
import { cpSync, mkdirSync } from "node:fs";
mkdirSync("public", { recursive: true });
await build({ entryPoints: ["web/main.js"], bundle: true, minify: true, format: "esm", outfile: "public/app.js", target: "es2020", logLevel: "info" });
await build({ entryPoints: ["web/style.css"], bundle: true, minify: true, outfile: "public/app.css", logLevel: "info" });
cpSync("web/index.html", "public/index.html");
cpSync("web/theme.js", "public/theme.js");
cpSync("web/favicon.svg", "public/favicon.svg");
cpSync("cli/nodebridge.mjs", "public/nodebridge.mjs");
