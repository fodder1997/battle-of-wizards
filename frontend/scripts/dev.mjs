import * as esbuild from "esbuild";
import { cpSync, mkdirSync } from "node:fs";

mkdirSync("dist", { recursive: true });
cpSync("index.html", "dist/index.html");

const ctx = await esbuild.context({
  entryPoints: ["src/main.ts"],
  bundle: true,
  outfile: "dist/main.js",
  format: "esm",
  sourcemap: true,
});

await ctx.watch();
const { host, port } = await ctx.serve({ servedir: "dist", port: 5173 });
console.log(`Frontend dev server: http://${host}:${port} (backend must be running separately on :3300)`);
