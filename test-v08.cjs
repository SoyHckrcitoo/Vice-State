// Verificación VICE STATE v0.8: playtest GOTY — softlocks de guardado,
// elección, detención/muerte en coche, inventario/diálogo, negociación,
// daño por golpe, consumibles y tour de ciudades/interiores.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const htmlPath = process.argv[2] && process.argv[2].endsWith(".html")
  ? process.argv[2]
  : path.join(process.env.HOME, "workspace/goals/vice-state-mundo-abierto-lite/files/VICE-STATE-JUGAR.html");
const shotDir = path.join(process.env.HOME,
  "workspace/goals/vice-state-mundo-abierto-lite/hidden_files/capturas-v08");
fs.mkdirSync(shotDir, { recursive: true });
app.disableHardwareAcceleration();
app.commandLine.appendSwitch("enable-unsafe-swiftshader");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [], consoleErrors = [];
function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log((ok ? "PASS" : "FAIL"), name, detail);
}
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1280, height: 720, show: true,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false } });
  win.webContents.on("console-message", (e, level, message) => {
    if (level >= 3) consoleErrors.push(message);
  });
  const ev = expr => win.webContents.executeJavaScript(expr, true);
  const state = () => ev("__VICE__.state()");
  async function shot(name) {
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(shotDir, name + ".png"), img.toPNG());
    console.log("captura:", name);
  }
  async function waitFor(fn, tries = 40, ms = 700) {
    let st;
    for (let i = 0; i < tries; i++) { st = await state(); if (fn(st)) return st; await sleep(ms); }
    return st;
  }
  try {
    await win.loadFile(htmlPath);
    for (let i = 0; i < 120; i++) {
      const m = await ev("!document.getElementById('mainMenu').classList.contains('hidden')").catch(() => false);
      if (m) break; await sleep(500);
    }
    check("menú v0.8", await ev("document.title.includes('v0.8')"));
    await ev("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra');__VICE__.start(false);__VICE__.setWeather('sol');__VICE__.setTime(11);__VICE__.giveMoney(3000)");
    await sleep(2500);
    let st = await state();
    check("partida iniciada", st.mode === "foot", st.mode);

    // Pausa + Tab no abre inventario sobre la pausa
    await ev("__VICE__.press('KeyP')"); await sleep(400);
    await ev("__VICE__.press('Tab')"); await sleep(400); st = await state();
    check("Tab en pausa no abre inventario", st.invOpen === false);
    await ev("__VICE__.press('KeyP')"); await sleep(400);
    await ev("__VICE__.press('Tab')"); await sleep(400); st = await state();
    check("Tab abre inventario", st.invOpen === true);
    // consumible al máximo no se gasta
    const boc0 = st.inventory.bocadillo;
    await ev("__VICE__.useItem('bocadillo')"); await sleep(300); st = await state();
    check("bocadillo al máximo no se gasta", st.inventory.bocadillo === boc0);
    await ev("__VICE__.press('Tab')"); await sleep(300);

    // Tour ciudades (suelo urbano nuevo)
    for (const [name, x, z] of [["barcelona", 850, -540], ["palma", 1020, 230], ["sevilla", -540, 580]]) {
      await ev(`__VICE__.teleport(${x},${z});__VICE__.setCam(2.6,0.32)`);
      await sleep(1600); st = await state();
      check("tour " + name, Math.abs(st.x - x) < 3 && Math.abs(st.z - z) < 3, st.zone);
      await shot("tour-" + name);
    }
    await ev("__VICE__.teleport(34,-28)"); await sleep(900);

    // Interior vivienda (cuadro arreglado) + discoteca
    for (const type of ["vivienda", "discoteca", "comisaria"]) {
      await ev(`__VICE__.gotoBuildingDoor('${type}')`);
      await sleep(900);
      await ev("__VICE__.press('KeyW')");
      st = await waitFor(s => s.interior && s.interior.inside, 30, 900);
      await ev("__VICE__.release('KeyW')"); await sleep(600);
      check("interior " + type, !!(st.interior && st.interior.inside));
      await shot("int-" + type);
      await ev("__VICE__.setCam(0,0.22);__VICE__.press('KeyW')");
      st = await waitFor(s => !(s.interior && s.interior.inside), 30, 900);
      await ev("__VICE__.release('KeyW')"); await sleep(500);
      check("sale de " + type, !(st.interior && st.interior.inside));
    }

    // Coche: entrar, daño, gasolina, claxon no rompe
    await ev("__VICE__.teleport(60,-10)"); await sleep(700);
    await ev("__VICE__.enterNearestCar()");
    st = await waitFor(s => s.inCar && !s.carAnim, 30, 800);
    check("entra en coche", st.inCar === true, st.carType);
    await ev("__VICE__.press('KeyH')"); await sleep(300);
    await ev("__VICE__.damageCar(30,'front')"); await sleep(400); st = await state();
    check("daño por piezas", st.carParts.front > 20);
    await shot("coche");

    // Muerte en coche: reaparece en hospital, fuera del coche, sin volver
    await ev("__VICE__.damage(999)"); await sleep(1200); st = await state();
    check("muerte en coche -> hospital a pie",
      !st.inCar && Math.abs(st.x - 52) < 6 && st.z > 95, `x=${st.x} z=${st.z} inCar=${st.inCar}`);
    await sleep(1500); st = await state();
    check("no vuelve al coche tras morir", !st.inCar && Math.abs(st.x - 52) < 6);

    // Policía 5 estrellas + bajar
    await ev("__VICE__.setStars(5)"); await sleep(2500); st = await state();
    check("policía 5 estrellas", st.stars === 5 && st.police > 0, "police=" + st.police);
    await shot("policia5");
    await ev("__VICE__.setStars(0)"); await sleep(600);

    // Misiones muestra capítulos + elección 91 no se pierde en pausa
    for (const idx of [0, 18, 36, 54, 72]) {
      const title = await ev(`__VICE__.gotoMission(${idx})`);
      await sleep(700); st = await state();
      check("misión " + (idx + 1), st.mission === idx, title);
    }
    await ev("__VICE__.gotoMission(90)"); await sleep(800);
    await ev("__VICE__.completeStep()"); await sleep(800); // paso 1
    await ev("__VICE__.completeStep()"); await sleep(800); // defend -> elección
    st = await state();
    check("misión 91 llega a la elección", st.mission === 90);
    await sleep(1500);
    const choiceVisible = await ev("!document.getElementById('choiceMenu').classList.contains('hidden')");
    check("elección final visible", choiceVisible === true);
    await shot("eleccion91");
    await ev("__VICE__.teleport(118,-632)"); await sleep(500);
    await ev("__VICE__.choose(false)"); await sleep(900); st = await state();
    check("elección crea entrega", st.objective !== null);
    // guardado con entrega: recargar no softlockea
    await ev("__VICE__.save()"); await sleep(400);
    const savedDeliver = await ev("(()=>{const d=JSON.parse(localStorage.getItem('vice-state-save-v1'));return !!(d&&d.deliver);})()");
    check("guardado conserva la entrega", savedDeliver === true);
    await ev("__VICE__.start(true)"); await sleep(1800); st = await state();
    check("recargar en entrega no softlockea", st.objective !== null, JSON.stringify(st.objective));

    // N + inventario + mapa siguen vivos
    await ev("__VICE__.press('KeyN')");
    st = await waitFor(s => !s.switching, 20, 700);
    check("N cambia", st.heroName.length > 0, st.heroName);
    await ev("__VICE__.press('KeyM')"); await sleep(600);
    check("mapa abre", await ev("!document.getElementById('bigMap').classList.contains('hidden')"));
    await shot("mapa");
    await ev("__VICE__.press('KeyM')"); await sleep(400);

    check("sin errores de consola", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));
  } catch (e) {
    console.error("ERROR TEST", e, "CONSOLE:", consoleErrors.join(" | "));
    check("test sin excepción", false, String(e && e.message || e));
  }
  const pass = results.filter(r => r.ok).length;
  console.log(`RESULTADO ${pass}/${results.length}`);
  app.exit(pass === results.length ? 0 : 1);
});
