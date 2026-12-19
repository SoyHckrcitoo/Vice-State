// Construye VICE-STATE-JUGAR.html: un solo archivo offline.
// Incrusta Three.js r170 (MIT), GLTFLoader/SkeletonUtils (MIT),
// texturas PBR CC0, personajes Rocketbox MIT y el juego (src/game.js).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const template = readFileSync(join(root, "src/template.html"), "utf8");
const game = readFileSync(join(root, "src/game.js"), "utf8");
const textures = readFileSync(join(root, "src/textures.js"), "utf8");
const characters = readFileSync(join(root, "src/characters.js"), "utf8");
const cars = readFileSync(join(root, "src/cars.js"), "utf8");
const threePath = existsSync(join(root, "src/vendor/three.module.js"))
  ? join(root, "src/vendor/three.module.js")
  : join(root, "../umbra-drive/three.module.js");
let three = readFileSync(threePath, "utf8");

// export { A, B as C, ... };  ->  return { A, C: B, ... };
const m = three.match(/export\s*\{([\s\S]*?)\};?\s*$/);
if (!m) throw new Error("No se encontró el bloque export de Three.js");
const entries = m[1].split(",").map(s => s.trim()).filter(Boolean).map(e => {
  const parts = e.split(/\s+as\s+/);
  return parts.length === 2 ? `${parts[1]}: ${parts[0]}` : e;
});
three = three.slice(0, m.index) + "return {\n" + entries.join(",\n") + "\n};\n";

// Convierte un módulo ESM de three/examples en IIFE sobre el THREE global
function bundleModule(file, extraGlobals = "") {
  let src = readFileSync(join(root, "src/vendor", file), "utf8");
  const imported = [];
  src = src.replace(/import\s*\{([\s\S]*?)\}\s*from\s*'[^']+';/g, (_, names) => {
    names.split(",").map(s => s.trim()).filter(Boolean).forEach(n => {
      const parts = n.split(/\s+as\s+/);
      imported.push(parts.length === 2 ? `${parts[0]}: ${parts[1]}` : n);
    });
    return "";
  });
  const exp = src.match(/export\s*\{([\s\S]*?)\};?\s*$/);
  if (!exp) throw new Error("Sin export en " + file);
  const expEntries = exp[1].split(",").map(s => s.trim()).filter(Boolean).map(e => {
    const parts = e.split(/\s+as\s+/);
    return parts.length === 2 ? `${parts[1]}: ${parts[0]}` : e;
  });
  src = src.slice(0, exp.index).replace(/^export\s+(function|class|const|let)/gm, "$1");
  const threeNames = new Set(entries.map(e => e.split(":")[0].trim()));
  const fromThree = [...new Set(imported)].filter(n => threeNames.has(n.split(":")[0].trim()));
  const destructure = fromThree.length
    ? `const { ${fromThree.join(", ")} } = THREE;\n` : "";
  return `(() => {\n${destructure}${extraGlobals}\n${src}\nreturn { ${expEntries.join(", ")} };\n})()`;
}
const bufferUtils = bundleModule("BufferGeometryUtils.js");
const skeletonUtils = bundleModule("SkeletonUtils.js");
const gltfLoader = bundleModule("GLTFLoader.js",
  `const { toTrianglesDrawMode } = ${bufferUtils};`);
const meshopt = bundleModule("MeshoptDecoder.js");
const vendor = `const SkeletonUtils = ${skeletonUtils};\nconst { GLTFLoader } = ${gltfLoader};\nconst { MeshoptDecoder } = ${meshopt};\n`;

for (const [name, code] of [["Three.js", three], ["game.js", game], ["vendor", vendor]])
  if (code.includes("</script")) throw new Error(name + " contiene </script");

const html = template
  .replace("/*__THREE__*/", () => three)
  .replace("/*__VENDOR__*/", () => vendor)
  .replace("/*__TEX__*/", () => textures)
  .replace("/*__CHARS__*/", () => characters)
  .replace("/*__CARS__*/", () => cars)
  .replace("/*__GAME__*/", () => game);
const goalsDir = join(root, "../goals/vice-state-mundo-abierto-lite/files");
const outDir = existsSync(join(root, "../goals")) ? goalsDir : join(root, "dist");
mkdirSync(outDir, { recursive: true });
mkdirSync(join(root, "electron/game"), { recursive: true });
writeFileSync(join(outDir, "VICE-STATE-JUGAR.html"), html);
writeFileSync(join(root, "electron/game/index.html"), html);
console.log("VICE-STATE-JUGAR.html:", (html.length / 1024).toFixed(0), "KB");
