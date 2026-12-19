// Verificación automatizada de VICE STATE v0.2 en Electron + Xvfb.
// SwiftShader es CPU: se espera por tiempo de juego/frames, no por reloj.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const htmlPath = process.argv[2] && process.argv[2].endsWith(".html")
  ? process.argv[2]
  : path.join(process.env.HOME, "workspace/goals/vice-state-mundo-abierto-lite/files/VICE-STATE-JUGAR.html");
const shotDir = path.join(process.env.HOME,
  "workspace/goals/vice-state-mundo-abierto-lite/hidden_files/capturas-v02");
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
  const win = new BrowserWindow({
    width: 960, height: 540, show: true,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false }
  });
  win.webContents.on("console-message", (e, level, message) => {
    if (level >= 3) consoleErrors.push(message);
    if (level === 2 && !/GPU stall|Electron Security Warning/.test(message))
      console.log("WARN", message.slice(0, 220));
  });
  const ev = expr => win.webContents.executeJavaScript(expr, true);
  const state = () => ev("__VICE__.state()");
  async function waitFor(label, fn, timeout = 90000) {
    const t0 = Date.now();
    let st = await state();
    while (!fn(st)) {
      if (Date.now() - t0 > timeout) throw new Error("timeout esperando " + label + " " + JSON.stringify(st));
      await sleep(700);
      st = await state();
    }
    return st;
  }
  async function waitFrames(n, timeout = 90000) {
    const start = (await state()).frames;
    return waitFor(n + " frames", st => st.frames >= start + n, timeout);
  }
  async function shot(name) {
    await waitFrames(2, 60000);
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(shotDir, name + ".png"), img.toPNG());
    console.log("captura:", name);
  }
  try {
    const loadT0 = Date.now();
    await win.loadFile(htmlPath);
    console.log("loadFile ms:", Date.now() - loadT0);
    let st = await waitFor("menú y personajes", s => s.mode === "menu" && s.charsReady, 120000);
    await ev("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra')");
    st = await waitFrames(3);
    console.log("estado inicial:", JSON.stringify(st));
    check("carga sin errores de consola", consoleErrors.length === 0,
      consoleErrors.join(" | ").slice(0, 300));
    check("menú principal", st.mode === "menu");
    check("Madrid construido", st.buildings >= 65, st.buildings + " edificios");
    check("personajes riggeados cargados", st.charsReady === true);
    await shot("01-menu");

    await ev("__VICE__.setQuality('baja',false);__VICE__.setFsr('rendimiento');__VICE__.start(false)");
    st = await waitFor("partida a pie", s => s.mode === "foot" && s.mission === 0);
    await shot("02-madrid-a-pie");

    const before = await state();
    await ev("__VICE__.press('KeyW')");
    st = await waitFor("caminar 1,2 s de juego", s => s.playTime >= before.playTime + 1.2, 120000);
    await ev("__VICE__.release('KeyW')");
    const walked = Math.hypot(st.x - before.x, st.z - before.z);
    const walkSpeed = walked / Math.max(0.1, st.playTime - before.playTime);
    check("caminar con W", walked > 1.2 && walkSpeed > 2.5,
      walked.toFixed(1) + " m a " + walkSpeed.toFixed(1) + " m/s de juego");

    const carType = await ev("__VICE__.enterNearestCar()");
    st = await waitFor("en coche", s => s.inCar);
    check("entrar en coche (" + carType + ")", st.inCar);
    await ev("__VICE__.teleport(430,42);__VICE__.setCam(1.57,0.24);__VICE__.press('KeyW')");
    st = await waitFor("acelerar", s => s.carSpeed > 8, 120000);
    check("conducir acelera", st.carSpeed > 8, st.carSpeed + " m/s");
    await shot("12-autovia-gps");
    await ev("__VICE__.release('KeyW');__VICE__.press('KeyS')");
    await waitFor("frenar", s => Math.abs(s.carSpeed) < 3, 120000);
    await ev("__VICE__.release('KeyS');__VICE__.exitCar()");
    st = await waitFor("fuera del coche", s => !s.inCar && s.mode === "foot");
    check("salir del coche", !st.inCar && st.mode === "foot");

    await ev("__VICE__.start(false)");
    await waitFrames(2);
    for (let i = 0; i < 3; i++) {
      await ev("__VICE__.gotoObjective()");
      await waitFrames(3, 90000);
    }
    st = await state();
    check("misión 1 Madrid→Valencia completada", st.mission === 1,
      "misión=" + st.mission + " dinero=$" + st.money);
    check("recompensa cobrada", st.money >= 750, "$" + st.money);

    await ev("__VICE__.teleport(34,-28);__VICE__.setStars(3)");
    st = await waitFor("policía", s => s.police >= 3, 120000);
    check("policía persigue con 3 estrellas", st.police >= 3, st.police + " patrullas");
    await shot("04-policia");
    await ev("__VICE__.setStars(0)");
    await waitFrames(3);

    await ev("__VICE__.setTime(22.4);__VICE__.setWeather('lluvia');__VICE__.teleport(46,-16);__VICE__.setCam(2.6,0.2)");
    st = await waitFor("lluvia", s => s.raining === true, 90000);
    check("lluvia activa", st.raining === true);
    await shot("05-noche-lluvia");
    await ev("__VICE__.setWeather('sol');__VICE__.setTime(18.65)");

    await ev("__VICE__.exitCar();__VICE__.teleport(52,-31)");
    await waitFrames(2);
    await ev("__VICE__.interact()");
    st = await waitFor("interior", s => s.mode === "interior", 90000);
    check("interior del restaurante", st.mode === "interior", st.mode);
    await shot("06-interior");
    await ev("__VICE__.teleport(0,7.4);__VICE__.interact()");
    st = await waitFor("salir interior", s => s.mode === "foot", 90000);
    check("salir del interior", st.mode === "foot", st.mode);

    await ev("__VICE__.press('KeyM')");
    await waitFrames(3);
    await shot("11-mapa-espana");
    await ev("__VICE__.press('KeyM')");
    await waitFrames(2);

    await ev("__VICE__.giveMoney(1000);__VICE__.enterNearestCar();__VICE__.teleport(-128,96)");
    await waitFrames(2);
    const moneyBefore = (await state()).money;
    await ev("__VICE__.interact()");
    await waitFrames(2);
    st = await state();
    check("taller pinta y cobra", st.money === moneyBefore - 180,
      "$" + moneyBefore + " -> $" + st.money);
    await ev("__VICE__.exitCar()");

    await ev("__VICE__.save()");
    const saved = await ev("__VICE__.hasSave()");
    const moneySaved = (await state()).money;
    await ev("__VICE__.giveMoney(777);__VICE__.start(true)");
    st = await waitFrames(2);
    check("guardado y continuar restaura", saved && st.money === moneySaved,
      "guardado $" + moneySaved + ", restaurado $" + st.money + ", misión " + st.mission + ", armadura " + st.armor);

    for (const [qual, pat] of [["baja", false], ["media", false], ["alta", false], ["baja", true]]) {
      await ev(`__VICE__.setQuality('${qual}',${pat})`);
      st = await waitFrames(2, 120000);
      check(`calidad ${pat ? "PATATA" : qual} sin romperse`,
        st.quality === qual && st.patata === pat,
        `fps(swiftshader)=${st.fps} calls=${st.drawCalls} tris=${st.triangles}`);
    }

    await ev("__VICE__.setQuality('baja',false);__VICE__.setFsr('rendimiento');__VICE__.teleport(850,-500);__VICE__.setCam(3.4,0.28)");
    st = await waitFor("Barcelona", s => s.zone === "BARCELONA", 90000);
    check("Barcelona alcanzable y zona detectada", st.zone === "BARCELONA", st.zone);
    check("ruta GPS calculada", st.gpsPoints >= 3, st.gpsPoints + " puntos");
    await shot("13-barcelona");

    await ev("__VICE__.teleport(790,45);__VICE__.setCam(1.2,0.24)");
    st = await waitFor("Valencia", s => s.zone === "VALENCIA", 90000);
    await shot("14-valencia");

    await ev("__VICE__.teleport(34,-28);__VICE__.setCam(2.4,0.18)");
    await waitFrames(3);
    await shot("17-jugador-cerca");

    const fsrResults = {};
    for (const mode of ["no", "calidad", "equilibrado", "rendimiento", "ultra"]) {
      const r = await ev(`__VICE__.setFsr('${mode}')`);
      st = await waitFrames(3, 120000);
      fsrResults[mode] = { renderW: r.renderW, renderH: r.renderH, canvasW: r.canvasW, fps: st.fps, frameMs: st.frameMs };
      check(`FSR ${mode} cambia render interno`,
        mode === "no" ? r.renderW === r.canvasW : r.renderW < r.canvasW,
        `render ${r.renderW}x${r.renderH} canvas ${r.canvasW}x${r.canvasH} fps(swiftshader)=${st.fps}`);
      if (mode === "rendimiento") await shot("09-fsr-rendimiento");
    }
    console.log("FSR comparativa VM swiftshader:", JSON.stringify(fsrResults));

    // Historia completa con hooks, esperando frames reales entre pasos.
    await ev("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra');__VICE__.start(false);__VICE__.giveMoney(2000)");
    await waitFrames(2);
    for (let i = 0; i < 110; i++) {
      st = await state();
      if (st.storyDone) break;
      if (st.choiceOpen) { await ev("__VICE__.choose(false)"); await waitFrames(3, 90000); continue; }
      if (!st.objective) {
        if (st.stars > 0) await ev("__VICE__.setStars(0)");
        await ev("__VICE__.enterNearestCar();__VICE__.teleport(-128,96);__VICE__.interact()");
        await waitFrames(4, 90000);
        continue;
      }
      if (st.mission === 3 && st.inCar) await ev("__VICE__.exitCar()");
      await ev("__VICE__.gotoObjective()");
      await waitFrames(3, 90000);
    }
    st = await state();
    check("historia completa (6 misiones)", st.storyDone === true,
      "misión=" + st.mission + " dinero=$" + st.money + " zona=" + st.zone);
    console.log("FPS finales VM swiftshader:", st.fps, "frameMs:", st.frameMs,
      "calls:", st.drawCalls, "tris:", st.triangles, "tráfico:", st.traffic, "peatones:", st.peds);
    check("sin errores de consola al final", consoleErrors.length === 0,
      consoleErrors.join(" | ").slice(0, 300));
  } catch (e) {
    console.error("ERROR DEL TEST:", e.message, "CONSOLE:", consoleErrors.join(" | ").slice(0, 900));
    results.push({ name: "harness", ok: false });
  }
  const failed = results.filter(r => !r.ok);
  console.log(`\n=== ${results.length - failed.length}/${results.length} tests OK ===`);
  if (failed.length) console.log("FALLOS:", failed.map(f => f.name).join("; "));
  app.exit(failed.length ? 1 : 0);
});
