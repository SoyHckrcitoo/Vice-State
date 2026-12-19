// Genera src/characters.js v0.4: personajes Microsoft Rocketbox (MIT)
// procesados en characters-raw/rocketbox-v04/ (sin morphs faciales,
// meshopt) + animaciones Rocketbox idle/walk/talk/phone_text.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const dir = join(root, "characters-raw/rocketbox-v04");
const models = {
  marco: ["marco.glb", "male"], lola: ["lola.glb", "female"],
  "ped-m1": ["ped-m1.glb", "male"], "ped-m2": ["ped-m2.glb", "male"],
  "ped-f1": ["ped-f1.glb", "female"], "ped-f2": ["ped-f2.glb", "female"],
  "ped-f3": ["ped-f3.glb", "female"],
  police: ["police.glb", "male"], security: ["security.glb", "male"]
};
const data = { models: {}, gender: {}, anims: {} };
for (const [key, [file, gender]] of Object.entries(models)) {
  data.models[key] = "data:model/gltf-binary;base64," +
    readFileSync(join(dir, file)).toString("base64");
  data.gender[key] = gender;
}
for (const g of ["male", "female"])
  data.anims[g] = "data:model/gltf-binary;base64," +
    readFileSync(join(dir, `anims-${g}.glb`)).toString("base64");
const out = "/* Personajes Microsoft Rocketbox (MIT, ver LICENCIAS-ASSETS.md) " +
  "embebidos v0.4: Marco, Lola, peatones y policía realistas + animaciones. */\n" +
  "const CHAR_DATA=" + JSON.stringify(data) + ";\n";
writeFileSync(join(root, "src/characters.js"), out);
console.log("characters.js", (out.length / 1048576).toFixed(2), "MB");
