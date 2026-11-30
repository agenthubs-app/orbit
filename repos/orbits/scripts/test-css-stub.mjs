// Node test runner only: Next.js resolves `import "./x.css"` in layouts at
// build time, but plain Node cannot load a stylesheet. Tests that import such
// a module (e.g. app/layout.tsx, which loads the generated design tokens since
// R01) get an empty module instead. Production builds never load this file.
import { registerHooks } from "node:module";

// next/font/google (orbit-ns/fonts.ts, 2026-11-30) is a build-time loader too: in Node the font
// functions return the shape next/font gives at runtime, with empty class names.
const FONT_STUB = "orbit-test-stub:next-font-google";
const FONT_NAMES = ["Inter", "Noto_Sans_JP", "Noto_Sans_SC"];

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/font/google") return { url: FONT_STUB, format: "module", shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".css")) return { format: "module", source: "export default {};", shortCircuit: true };
    if (url === FONT_STUB) {
      const font = "() => ({ className: \"\", variable: \"\", style: { fontFamily: \"\" } })";
      return { format: "module", source: FONT_NAMES.map((name) => `export const ${name} = ${font};`).join("\n"), shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});
