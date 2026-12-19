// Verificación automatizada de VICE STATE v0.4 en Electron + Xvfb.
// Doble protagonista Marco/Lola, animaciones, misiones alternas,
// reacciones de peatones, FSR/Patata, guardado de ambos e historia completa.
// SwiftShader es CPU: se espera por frames/tiempo de juego, no por reloj.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const htmlPath = process.argv[2] && process.argv[2].endsWith(".html")
  ? process.argv[2]
  : path.join(process.env.HOME, "workspace/goals/vice-state-mundo-abierto-lite/files/VICE-STATE-JUGAR.html");
const shotDir = path.join(process.env.HOME,
  "workspace/goals/vice-state-mundo-abierto-lite/hidden_files/capturas-v04");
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
    width: 1280, height: 720, show: true,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false }
  });
  win.webContents.on("console-message", (e, level, message) => {
    if (level >= 3) consoleErrors.push(message);
    if (level === 2 && !/GPU stall|Electron Security Warning/.test(message))
      console.log("WARN", message.slice(0, 220));
  });
  const ev = expr => win.webContents.executeJavaScript(expr, true);
  const state = () => ev("__VICE__.state()");
  async function waitFor(label, fn, timeout = 120000) {
    const t0 = Date.now();
    let st = await state();
    while (!fn(st)) {
      if (Date.now() - t0 > timeout) throw new Error("timeout esperando " + label + " " + JSON.stringify(st));
      await sleep(700);
      st = await state();
    }
    return st;
  }
  async function waitFrames(n, timeout = 120000) {
    const start = (await state()).frames;
    return waitFor(n + " frames", st => st.frames >= start + n, timeout);
  }
  async function shot(name) {
    await waitFrames(2);
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(shotDir, name + ".png"), img.toPNG());
    console.log("captura:", name);
  }
  try {
    await win.loadFile(htmlPath);
    let st = await waitFor("menú y personajes", s => s.mode === "menu" && s.charsReady && s.carsReady);
    await ev("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra')");
    st = await waitFrames(3);
    console.log("estado inicial:", JSON.stringify(st));
    check("carga sin errores de consola", consoleErrors.length === 0,
      consoleErrors.join(" | ").slice(0, 300));
    check("personajes Rocketbox cargados", st.charsReady === true);
    check("coches modelo cargados", st.carsReady === true);
    check("ambos protagonistas existen", !!st.heroes.marco && !!st.heroes.lola,
      JSON.stringify(st.heroes));

    // --- Nueva partida: Marco activo, Lola en La Brasa ---
    await ev("__VICE__.setQuality('baja',false);__VICE__.setFsr('rendimiento');__VICE__.start(false)");
    st = await waitFor("partida a pie", s => s.mode === "foot" && s.mission === 0);
    check("empiezas como Marco Vidal", st.hero === "marco" && st.missionHero === "marco", st.heroName);
    check("Lola espera en su zona (La Brasa)",
      Math.hypot(st.heroes.lola.x - 49, st.heroes.lola.z + 29) < 6,
      `Lola en ${st.heroes.lola.x},${st.heroes.lola.z}`);
    check("salud/chaleco propios", st.heroes.marco.armor === 50 && st.heroes.lola.armor === 30,
      `Marco chaleco ${st.heroes.marco.armor}, Lola ${st.heroes.lola.armor}`);

    // --- Animaciones: caminar, correr, agacharse ---
    const before = await state();
    await ev("__VICE__.press('KeyW')");
    st = await waitFor("caminar", s => s.playTime >= before.playTime + 1.0);
    const walked = Math.hypot(st.x - before.x, st.z - before.z);
    check("caminar con aceleración suave", walked > 1.5, walked.toFixed(1) + " m, anim=" + st.anim);
    await ev("__VICE__.press('ShiftLeft')");
    st = await waitFor("correr", s => s.anim === "walk" && s.speed > 4.7, 60000);
    check("correr (walk rápido Rocketbox)", st.anim === "walk" && st.speed > 4.7, "speed=" + st.speed);
    await ev("__VICE__.release('KeyW');__VICE__.release('ShiftLeft');__VICE__.press('KeyC')");
    st = await waitFor("agacharse", s => s.crouch, 60000);
    check("agacharse con C (procedural)", st.crouch === true);
    await ev("__VICE__.release('KeyC')");
    await waitFrames(2);

    // --- Cambio Marco -> Lola conserva estado de cada uno ---
    await ev("__VICE__.setHeroVitals('marco',73,21);__VICE__.giveMoney(400)");
    const moneyShared = (await state()).money;
    const carType = await ev("__VICE__.enterNearestCar()");
    st = await waitFor("Marco en coche", s => s.inCar && s.hero === "marco");
    const marcoCarPos = { x: st.x, z: st.z };
    check("Marco entra en coche (" + carType + ")", st.inCar);
    await ev("__VICE__.press('Tab')");
    st = await waitFor("ahora Lola", s => s.hero === "lola");
    check("Tab cambia a Lola Ferrer", st.hero === "lola" && st.heroName === "Lola Ferrer");
    check("Lola conserva su posición y salud/chaleco",
      Math.hypot(st.x - 49, st.z + 29) < 8 && st.health === 100 && st.armor === 30,
      `pos ${st.x},${st.z} salud ${st.health} chaleco ${st.armor}`);
    check("dinero compartido entre ambos", st.money === moneyShared, "$" + st.money);
    check("Marco queda en su coche en el mundo",
      st.heroes.marco.inCar && Math.hypot(st.heroes.marco.x - marcoCarPos.x, st.heroes.marco.z - marcoCarPos.z) < 3,
      JSON.stringify(st.heroes.marco));

    await ev("__VICE__.setHeroVitals('lola',88,44);__VICE__.teleport(-60,40)");
    await waitFrames(2);
    await ev("__VICE__.press('Tab')");
    st = await waitFor("vuelta a Marco", s => s.hero === "marco");
    check("volver a Marco: sigue en su coche con su salud",
      st.inCar && st.health === 73 && st.armor === 21,
      `enCoche=${st.inCar} salud=${st.health} chaleco=${st.armor}`);
    await ev("__VICE__.exitCar();__VICE__.press('Tab')");
    st = await waitFor("Lola otra vez", s => s.hero === "lola");
    check("Lola conserva posición y vitals tras dos cambios",
      Math.hypot(st.x + 60, st.z - 40) < 3 && st.health === 88 && st.armor === 44,
      `pos ${st.x},${st.z} salud ${st.health} chaleco ${st.armor}`);

    // --- Misiones alternan protagonista ---
    await ev("__VICE__.start(false)");
    await waitFrames(2);
    for (let i = 0; i < 3; i++) { await ev("__VICE__.gotoObjective()"); await waitFrames(3); }
    st = await state();
    check("misión 1 (Marco) completada", st.mission === 1, "misión=" + st.mission);
    check("misión 2 fuerza a Lola", st.hero === "lola" && st.missionHero === "lola",
      "hero=" + st.hero);
    await ev("__VICE__.gotoObjective()"); await waitFrames(3); // roba el Falco
    st = await state();
    check("Lola roba el Falco (misión 2)", st.step === 1 && st.inCar,
      `paso=${st.step} enCoche=${st.inCar} estrellas=${st.stars}`);
    await ev("__VICE__.setStars(0)");
    await waitFor("escape completado", x => x.step === 2, 120000);
    await ev("__VICE__.gotoObjective()"); await waitFrames(3); // taller
    st = await state();
    check("misión 2 (Lola) completada y misión 3 fuerza a Marco",
      st.mission === 2 && st.hero === "marco",
      `misión=${st.mission} hero=${st.hero} dinero=$${st.money}`);

    // --- Reacciones de peatones + policía a pie ---
    await ev("__VICE__.teleport(34,-28);__VICE__.setStars(3)");
    st = await state();
    for (let i = 0; i < 70; i++) {
      const p = st.pedStates || {};
      if ((p.film || 0) + (p.watch || 0) > 0) break;
      await ev(`__VICE__.setStars(3);__VICE__.teleport(${34 + (i % 2) * 8},${-28 + (i % 3) * 5})`);
      await sleep(700);
      st = await state();
    }
    check("peatones graban/miran/huyen con búsqueda",
      ((st.pedStates.film || 0) + (st.pedStates.watch || 0) + (st.pedStates.flee || 0)) > 0,
      JSON.stringify(st.pedStates));
    check("policía persigue con 3 estrellas", st.police >= 3, st.police + " patrullas");
    await ev("__VICE__.setStars(0)"); await waitFrames(3);

    // --- Guardado incluye a ambos ---
    await ev("__VICE__.start(false);__VICE__.teleport(120,60);__VICE__.setHeroVitals('marco',66,12)");
    await ev("__VICE__.switchHero('lola');__VICE__.teleport(-140,-90);__VICE__.setHeroVitals('lola',55,9);__VICE__.giveMoney(321)");
    await waitFrames(2);
    const moneySaved = (await state()).money;
    await ev("__VICE__.save()");
    check("guardado existe", await ev("__VICE__.hasSave()"));
    await ev("__VICE__.giveMoney(999);__VICE__.start(true)");
    st = await waitFrames(3);
    check("continuar restaura a ambos y el dinero compartido",
      st.hero === "lola" && st.money === moneySaved &&
      Math.hypot(st.heroes.lola.x + 140, st.heroes.lola.z + 90) < 3 &&
      st.heroes.lola.health === 55 && st.heroes.marco.health === 66 &&
      Math.hypot(st.heroes.marco.x - 120, st.heroes.marco.z - 60) < 3,
      JSON.stringify({ hero: st.hero, money: st.money, heroes: st.heroes }));

    // --- FSR y calidades ---
    for (const [qual, pat] of [["baja", false], ["media", false], ["alta", false], ["baja", true]]) {
      await ev(`__VICE__.setQuality('${qual}',${pat})`);
      st = await waitFrames(2);
      check(`calidad ${pat ? "PATATA" : qual} sin romperse`,
        st.quality === qual && st.patata === pat,
        `fps(swiftshader)=${st.fps} calls=${st.drawCalls} tris=${st.triangles}`);
    }
    for (const mode of ["no", "calidad", "equilibrado", "rendimiento", "ultra"]) {
      const r = await ev(`__VICE__.setFsr('${mode}')`);
      st = await waitFrames(2);
      check(`FSR ${mode} cambia render interno`,
        mode === "no" ? r.renderW === r.canvasW : r.renderW < r.canvasW,
        `render ${r.renderW}x${r.renderH} canvas ${r.canvasW}x${r.canvasH}`);
    }

    // --- Capturas v0.4 ---
    await ev("__VICE__.setQuality('media',false);__VICE__.setFsr('rendimiento');__VICE__.start(false);__VICE__.setWeather('sol');__VICE__.setTime(11)");
    await waitFrames(3);
    await ev("__VICE__.teleport(34,-28);__VICE__.setCam(2.36+Math.PI,0.1,3.4)");
    await shot("01-marco-cerca");
    await ev("__VICE__.switchHero('lola')");
    await waitFor("transición de cámara", x => !x.switching, 120000);
    await ev("__VICE__.setCam(0,0.1,3.4)");
    await waitFrames(8);
    await shot("02-lola-cerca");
    await shot("03-hud-cambio-personaje");
    await ev("__VICE__.teleport(20,-46);__VICE__.setCam(Math.PI,0.22,10)");
    await waitFrames(10);
    await shot("04-calle-detallada-dia");
    await ev("__VICE__.setTime(22.4)");
    await waitFrames(6);
    await shot("05-noche-ciudad");
    await ev("__VICE__.setTime(12);__VICE__.teleport(876,60);__VICE__.setCam(Math.PI/2,0.3,16)");
    await waitFrames(3);
    await shot("06-costa-valencia");
    await ev("__VICE__.teleport(300,240);__VICE__.setCam(0.8,0.55,26)");
    await waitFrames(10);
    await shot("07-campo-parcelas");
    await ev("__VICE__.setTime(11);__VICE__.teleport(28,-18);__VICE__.setCam(2.6,0.28,7)");
    await waitFrames(8);
    await shot("08-coche-cerca");

    // --- Historia completa alternando ---
    await ev("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra');__VICE__.start(false);__VICE__.giveMoney(2000)");
    await waitFrames(2);
    const heroesSeen = new Set();
    for (let i = 0; i < 130; i++) {
      st = await state();
      heroesSeen.add(st.hero);
      if (st.storyDone) break;
      if (st.choiceOpen) { await ev("__VICE__.choose(false)"); await waitFrames(3); continue; }
      if (!st.objective) {
        if (st.stars > 0) await ev("__VICE__.setStars(0)");
        await ev("__VICE__.enterNearestCar();__VICE__.teleport(-128,96);__VICE__.interact()");
        await waitFrames(4);
        continue;
      }
      if (st.mission === 3 && st.inCar) await ev("__VICE__.exitCar()");
      await ev("__VICE__.gotoObjective()");
      await waitFrames(3);
    }
    st = await state();
    check("historia completa (6 misiones)", st.storyDone === true,
      "misión=" + st.mission + " dinero=$" + st.money + " hero=" + st.hero);
    check("la historia usó a Marco y a Lola",
      heroesSeen.has("marco") && heroesSeen.has("lola"),
      [...heroesSeen].join(","));
    console.log("FPS finales VM swiftshader:", st.fps, "frameMs:", st.frameMs,
      "calls:", st.drawCalls, "tris:", st.triangles);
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
