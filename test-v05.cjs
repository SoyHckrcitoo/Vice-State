// Verificación VICE STATE v0.5: IA NPC por arquetipos, hablar con
// todos, combate, robo de coche animado e interiores físicos en
// todos los edificios (puerta que se abre, entrar caminando).
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const htmlPath = process.argv[2] && process.argv[2].endsWith(".html")
  ? process.argv[2]
  : path.join(process.env.HOME, "workspace/goals/vice-state-mundo-abierto-lite/files/VICE-STATE-JUGAR.html");
const shotDir = path.join(process.env.HOME,
  "workspace/goals/vice-state-mundo-abierto-lite/hidden_files/capturas-v05");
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
  const state = async () => { try { return await ev("typeof __VICE__==='undefined'?{mode:'booting',frames:0,charsReady:false,carsReady:false}:__VICE__.state()"); } catch(e) { return {mode:"booting",frames:0,charsReady:false,carsReady:false}; } };
  async function waitFor(label, fn, timeout = 120000) {
    const t0 = Date.now();
    let st = await state();
    while (!fn(st)) {
      if (Date.now() - t0 > timeout) throw new Error("timeout " + label + " " + JSON.stringify(st).slice(0, 600));
      await sleep(600);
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
    let st = await waitFor("menú", s => s.mode === "menu" && s.charsReady && s.carsReady);
    await ev("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra')");
    st = await waitFrames(3);
    check("carga sin errores de consola", consoleErrors.length === 0, consoleErrors.join(" | ").slice(0, 300));
    check("todos los edificios registrados como enterables", st.enterable > 300, "enterables=" + st.enterable);
    check("arquetipos NPC presentes", Object.keys(st.npcArchetypes).length >= 3, JSON.stringify(st.npcArchetypes));

    await ev("__VICE__.setQuality('baja',false);__VICE__.setFsr('rendimiento');__VICE__.start(false);__VICE__.setWeather('sol');__VICE__.setTime(11);__VICE__.giveMoney(500)");
    st = await waitFor("partida", s => s.mode === "foot");
    check("empiezas como Marco", st.hero === "marco");

    // --- Hablar con ciudadano: info con consecuencia ---
    await ev("__VICE__.teleport(34,-20)");
    let npc = await ev("__VICE__.setupNPC('ciudadano',36,-20,false)");
    await waitFrames(2);
    let talked = await ev("__VICE__.talk()");
    st = await waitFor("diálogo ciudadano", s => s.dialogueOpen);
    check("hablar con ciudadano abre diálogo con opciones",
      st.dialogue && st.dialogue.archetype === "ciudadano" && st.dialogue.options.length === 4,
      JSON.stringify(st.dialogue));
    await shot("01-conversacion-ciudadano");
    await ev("__VICE__.chooseDialogue(0)");
    st = await waitFrames(2);
    check("preguntar por la zona da información real",
      st.dialogue && /está a \d+ m/.test(st.dialogue.text), st.dialogue && st.dialogue.text);
    await ev("__VICE__.chooseDialogue(3)");
    st = await waitFrames(2);
    check("despedirse cierra el diálogo", !st.dialogueOpen);

    // --- Amenazar a ciudadano: miedo/huida ---
    await ev("__VICE__.setupNPC('ciudadano',36,-20,false);__VICE__.talk()");
    await waitFor("diálogo 2", s => s.dialogueOpen);
    await ev("__VICE__.chooseDialogue(2)");
    st = await waitFor("ciudadano asustado", s => !s.dialogueOpen &&
      ((s.pedStates.fear || 0) + (s.pedStates.flee || 0) + (s.pedStates.film || 0)) > 0);
    check("amenazar a ciudadano: miedo/huida/graba", true, JSON.stringify(st.pedStates));

    // --- Banda: negociar paga y da paz; provocar pelea ---
    npc = await ev("__VICE__.setupNPC('banda',36,-20,true)");
    await waitFrames(2);
    await ev("__VICE__.talk()");
    st = await waitFor("diálogo banda", s => s.dialogueOpen && s.dialogue.archetype === "banda");
    check("hablar con banda (nombre de banda inventado)", !!st.dialogue, JSON.stringify(st.dialogue));
    const moneyBefore = st.money;
    await ev("__VICE__.chooseDialogue(1)");
    st = await waitFrames(2);
    check("negociar con banda cuesta $50 y da paz",
      st.money === moneyBefore - 50 && st.gangPeaceT > 0, "dinero=" + st.money + " paz=" + st.gangPeaceT);
    await ev("__VICE__.chooseDialogue(3)");
    await waitFrames(2);

    // --- Banda armada hostil dispara ---
    await ev("__VICE__.setupNPC('banda',46,-20,true);__VICE__.makeHostileNearest()");
    const shotsBefore = (await state()).shotsFired;
    const healthBefore = (await state()).health;
    st = await waitFor("banda dispara", s => s.shotsFired > shotsBefore, 90000);
    check("banda armada apunta y dispara (fogonazo/trazadora/sonido)",
      st.shotsFired > shotsBefore, "disparos=" + st.shotsFired + " salud " + healthBefore + "->" + st.health);
    await shot("02-banda-dispara");

    // --- Valiente pega ---
    await ev("__VICE__.start(false);__VICE__.setQuality('baja',false);__VICE__.setFsr('rendimiento');__VICE__.teleport(34,-20);__VICE__.setupNPC('valiente',35.4,-20,false);__VICE__.makeHostileNearest()");
    const hp0 = (await state()).health;
    st = await waitFor("valiente pega", s => s.health < hp0, 90000);
    check("valiente se encara y pega", st.health < hp0, "salud " + hp0 + "->" + st.health);

    // --- Puñetazo del jugador ---
    await ev("__VICE__.start(false);__VICE__.setQuality('baja',false);__VICE__.setFsr('rendimiento');__VICE__.teleport(34,-20);__VICE__.setupNPC('ciudadano',35.2,-20,false)");
    await waitFrames(2);
    await ev("__VICE__.punch()");
    st = await waitFor("npc reacciona al puñetazo", s =>
      ((s.pedStates.flee || 0) + (s.pedStates.film || 0) + (s.pedStates.down || 0)) > 0);
    check("puñetazo del jugador (V) con reacción NPC", true, JSON.stringify(st.pedStates));

    // --- Policía: hablar, soborno/entrega ---
    await ev("__VICE__.start(false);__VICE__.setQuality('baja',false);__VICE__.setFsr('rendimiento');__VICE__.teleport(34,-20);__VICE__.setupOfficer(36,-20,1)");
    await waitFrames(2);
    await ev("__VICE__.talk()");
    st = await waitFor("diálogo policía", s => s.dialogueOpen && s.dialogue.archetype === "policia");
    check("hablar con policía", !!st.dialogue, JSON.stringify(st.dialogue));
    await ev("__VICE__.chooseDialogue(0)");
    st = await waitFrames(2);
    check("policía informa de tu búsqueda", st.dialogue && /estrella/.test(st.dialogue.text),
      st.dialogue && st.dialogue.text);
    await ev("__VICE__.chooseDialogue(3)");
    await ev("__VICE__.setStars(0)");
    await waitFrames(2);

    // --- Robo de coche: ciudadano huye/graba ---
    await ev("__VICE__.teleport(28,-14)");
    let cj = await ev("__VICE__.setupCarjack('ciudadano')");
    st = await waitFor("robo en curso", s => !!s.carjack);
    check("robo de coche animado empieza (tirar de la puerta)",
      !!st.carjack, JSON.stringify(cj) + " fase=" + st.carjack.phase);
    await shot("03-robo-coche");
    st = await waitFor("robo completado ciudadano", s => s.inCar && !s.carjack, 90000);
    check("conductor ciudadano sale y acabas en su coche", st.inCar,
      "estados=" + JSON.stringify(st.pedStates));
    await ev("__VICE__.exitCar()");
    await waitFrames(2);

    // --- Robo de coche: banda se resiste ---
    await ev("__VICE__.teleport(20,-30)");
    cj = await ev("__VICE__.setupCarjack('banda')");
    st = await waitFor("robo banda", s => !!s.carjack && s.carjack.resist);
    check("conductor de banda se resiste (forcejeo)", st.carjack.resist === true, JSON.stringify(cj));
    st = await waitFor("robo banda completado", s => s.inCar && !s.carjack, 90000);
    check("tras el forcejeo entras en el coche de la banda", st.inCar,
      "estados=" + JSON.stringify(st.pedStates));
    await shot("04-robo-banda");
    await ev("__VICE__.exitCar();__VICE__.setStars(0)");
    await waitFrames(2);

    // --- Interiores: entrar y salir caminando de varios tipos ---
    for (const type of ["vivienda", "tienda", "bar", "oficina", "taller", "comisaria", "restaurante"]) {
      const info = await ev(`__VICE__.gotoBuildingDoor('${type}')`);
      if (!info) { check("interior " + type + " existe", false, "sin edificio"); continue; }
      await waitFrames(3);
      st = await state();
      const doorSeen = st.interior && st.interior.type === type;
      await ev("__VICE__.press('KeyW')");
      st = await waitFor("entrar en " + type, s => s.interior && s.interior.inside, 90000);
      await ev("__VICE__.release('KeyW')");
      check("entrar caminando en " + type + " (puerta física, sin carga)",
        st.interior.inside && st.interior.doorOpen > 0.4,
        `puerta=${st.interior.doorOpen} npc=${st.interior.npc} shell=${doorSeen}`);
      if (["restaurante","tienda","vivienda"].includes(type)) {
        await ev("__VICE__.press('KeyW')");
        await waitFor("fondo " + type, s2 => s2.z < info.doorZ - 4.5, 60000).catch(() => state());
        await ev("__VICE__.release('KeyW');__VICE__.setCam(Math.PI,0.1,null)");
        await waitFrames(3);
        await shot(type === "restaurante" ? "05-interior-restaurante" :
          type === "tienda" ? "06-interior-tienda" : "07-interior-vivienda");
      }
      // salir caminando hacia el sur
      await ev("__VICE__.setCam(0,0.22,null);__VICE__.press('KeyW')");
      st = await waitFor("salir de " + type, s => !s.interior || !s.interior.inside, 90000);
      await ev("__VICE__.release('KeyW')");
      check("salir caminando de " + type + " sin quedarse atrapado",
        !st.interior || !st.interior.inside, `pos ${st.x},${st.z}`);
    }

    // --- Hablar con NPC dentro de un interior ---
    await ev("__VICE__.gotoBuildingDoor('restaurante')");
    await waitFrames(3);
    await ev("__VICE__.press('KeyW')");
    st = await waitFor("dentro de La Brasa", s => s.interior && s.interior.inside);
    await ev("__VICE__.release('KeyW')");
    // acercarse a Nora (fondo del restaurante) caminando al norte
    await ev("__VICE__.setCam(Math.PI,0.22,null);__VICE__.press('ShiftLeft');__VICE__.press('KeyW')");
    await waitFor("pasillo norte", s => s.interior && s.z < s.interior.npcZ + 1.2, 90000).catch(() => state());
    await ev("__VICE__.release('KeyW');__VICE__.press('KeyA')");
    await waitFor("cerca de Nora", s => s.interior && s.interior.npcX !== null &&
      Math.hypot(s.x - s.interior.npcX, s.z - s.interior.npcZ) < 3.2, 90000).catch(() => state());
    await ev("__VICE__.release('KeyA');__VICE__.release('ShiftLeft')");
    await waitFrames(2);
    const noraTalk = await ev("__VICE__.talk()");
    st = await waitFrames(2);
    check("hablar con el NPC de dentro (Nora)", st.dialogueOpen && st.dialogue.name === "Nora",
      "talk=" + noraTalk + " " + JSON.stringify(st.dialogue));
    if (st.dialogueOpen) await ev("__VICE__.chooseDialogue(3)");

    // --- Regresión: Tab, guardado, calidades/FSR ---
    await ev("__VICE__.start(false);__VICE__.setQuality('baja',false);__VICE__.setFsr('rendimiento')");
    await waitFrames(2);
    await ev("__VICE__.press('Tab')");
    st = await waitFor("Tab a Lola", s => s.hero === "lola");
    check("Tab sigue cambiando a Lola", st.hero === "lola");
    await ev("__VICE__.save()");
    check("guardado sigue funcionando", await ev("__VICE__.hasSave()"));
    for (const [qual, pat] of [["baja", false], ["media", false], ["alta", false], ["baja", true]]) {
      await ev(`__VICE__.setQuality('${qual}',${pat})`);
      st = await waitFrames(2);
      check(`calidad ${pat ? "PATATA" : qual} sin romperse`, st.quality === qual && st.patata === pat,
        `calls=${st.drawCalls} tris=${st.triangles}`);
    }
    for (const mode of ["no", "calidad", "equilibrado", "rendimiento", "ultra"]) {
      const r = await ev(`__VICE__.setFsr('${mode}')`);
      st = await waitFrames(2);
      check(`FSR ${mode}`, mode === "no" ? r.renderW === r.canvasW : r.renderW < r.canvasW,
        `render ${r.renderW}x${r.renderH}`);
    }
    // capturas calle / huida
    await ev("__VICE__.setQuality('media',false);__VICE__.setFsr('rendimiento');__VICE__.start(false);__VICE__.setWeather('sol');__VICE__.setTime(11);__VICE__.teleport(20,-46);__VICE__.setCam(Math.PI,0.22,10)");
    await waitFrames(8);
    await shot("08-calle-v05");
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
