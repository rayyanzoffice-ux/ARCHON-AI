import { build } from "esbuild";
import { readFileSync as read, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const req = createRequire(import.meta.url);
let font = read(
  req.resolve("@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"),
).toString("base64");
const out = await build({
  entryPoints: ["app/main.js"],
  bundle: true,
  write: false,
  format: "iife",
  minify: true,
  metafile: true,
  legalComments: "inline",
});
let html = read("app/index.html", "utf8")
  .replace("CSS_HERE", () =>
    read("app/style.css", "utf8").replace("FONT_HERE", font),
  )
  .replace("JS_HERE", () =>
    out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
  );
mkdirSync("portable", { recursive: true });
writeFileSync("portable/ARCHON.html", html);
console.log(html.length);
console.log([
  ...new Set(
    Object.keys(
      out.metafile.outputs["app/main.js"]?.inputs ||
        Object.values(out.metafile.outputs)[0].inputs,
    )
      .filter((x) => x.includes("node_modules"))
      .map((x) => x.split("node_modules/").pop().split("/")[0]),
  ),
]);
