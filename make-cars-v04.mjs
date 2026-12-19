// Genera src/cars.js v0.4: coches genéricos Comrade1280 (CC BY 4.0,
// ver LICENCIAS-ASSETS.md) procesados en assets-raw/cars-v04/.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const data = {};
for (const name of ["sedan","hatchback","wagon","suv","multivan","pickup","coupe"])
  data[name] = "data:model/gltf-binary;base64," +
    readFileSync(join(root, "assets-raw/cars-v04", name + ".glb")).toString("base64");
const out = "/* Coches genéricos Comrade1280 (CC BY 4.0) embebidos v0.4. */\n" +
  "const CAR_DATA=" + JSON.stringify(data) + ";\n";
writeFileSync(join(root, "src/cars.js"), out);
console.log("cars.js", (out.length / 1048576).toFixed(2), "MB");
