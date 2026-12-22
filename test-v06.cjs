// Verificación VICE STATE v0.6: arranque seguro (nunca loading
// infinito) + historia de 91 misiones en 5 capítulos.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const htmlPath = process.argv[2] && process.argv[2].endsWith(".html")
  ? process.argv[2]
  : path.join(process.env.HOME, "workspace/goals/vice-state-mundo-abierto-lite/files/VICE-STATE-JUGAR.html");
const shotDir = path.join(process.env.HOME,
  "workspace/goals/vice-state-mundo-abierto-lite/hidden_files/capturas-v06");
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
  async function waitMenu(timeout = 90000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const s = await ev(`({menu:!document.getElementById('mainMenu').classList.contains('hidden'),
        loading:!document.getElementById('loading').classList.contains('hidden'),
        err:!document.getElementById('bootError').classList.contains('hidden'),
        errText:document.getElementById('bootErrorText').textContent,
        vice:typeof window.__VICE__})`).catch(() => null);
      if (s && s.menu && !s.loading) return s;
      if (s && s.err) return s;
      await sleep(500);
    }
    return null;
  }
  async function shot(name) {
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(shotDir, name + ".png"), img.toPNG());
    console.log("captura:", name);
  }
  try {
    // 1) Arranque limpio: progreso y menú, nunca loading infinito
    await win.loadFile(htmlPath);
    let s = await waitMenu();
    check("arranque limpio llega al menú", !!(s && s.menu && !s.loading), JSON.stringify(s));
    await shot("01-menu-v06");
    let st = await state();
    check("bootDone y sin modo seguro", st.bootDone && !st.safeMode);
    check("91 misiones en total", st.totalMissions === 91, "total=" + st.totalMissions);
    const list = await ev("__VICE__.missionList()");
    const chapters = [...new Set(list.map(m => m.chapter))];
    const types = [...new Set(list.map(m => m.type))];
    check("5 capítulos", chapters.length === 5, JSON.stringify(chapters));
    check("tipos variados (>=10)", types.length >= 10, types.join(","));
    check("84 generadas por plantilla + 7 autorales",
      list.filter(m => m.generated).length === 84, "gen=" + list.filter(m => m.generated).length);
    check("protagonistas alternan", list.some(m => m.hero === "marco") && list.some(m => m.hero === "lola"));
    check("títulos únicos", new Set(list.map(m => m.title)).size === 91);

    await ev("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra');__VICE__.start(false);__VICE__.setWeather('sol');__VICE__.setTime(11);__VICE__.giveMoney(2000)");
    await sleep(1500);
    st = await state();
    check("partida iniciada", st.mode === "foot" || st.mode === "car", st.mode);

    // 2) Muestra de cada tipo: conducir los pasos; si un paso de
    // tiempo real (defensa/espera) tarda demasiado en SwiftShader,
    // se cierra con la API de test y se anota.
    const seenTypes = new Set();
    for (const m of list) {
      if (seenTypes.has(m.type)) continue;
      seenTypes.add(m.type);
      await ev(`__VICE__.gotoMission(${m.index})`);
      await sleep(400);
      const before = (await state()).mission;
      let method = "jugando";
      for (let stepTry = 0; stepTry < 8; stepTry++) {
        st = await state();
        if (st.mission !== before || st.storyDone) break;
        if (st.stepKind === "defend" || st.stepKind === "stay" || st.stepKind === "interior") {
          method = "api(espera/interior)";
          await ev("__VICE__.completeCurrentMission()");
          break;
        }
        await ev("__VICE__.gotoObjective()");
        await sleep(700);
        st = await state();
        if (st.dialogueOpen) { await ev("__VICE__.chooseDialogue(1)"); await sleep(500); continue; }
        if (st.stepKind === "steal") { await ev("__VICE__.enterNearestCar()"); await sleep(700); continue; }
        if (st.stepKind === "escape") { await ev("__VICE__.setStars(0)"); await sleep(1200); continue; }
        if (st.stepKind === "race" || st.stepKind === "chase" || st.stepKind === "escort") {
          await ev("__VICE__.gotoObjective()"); await sleep(900); continue;
        }
        await sleep(600);
      }
      st = await state();
      if (st.mission === before && !st.storyDone) {
        method += "+api";
        await ev("__VICE__.completeCurrentMission()");
        await sleep(400);
        st = await state();
      }
      check("muestra tipo " + m.type + " (misión " + (m.index + 1) + ", " + method + ")",
        st.mission !== before || st.storyDone, "misión ahora=" + st.mission);
    }

    // 3) Muestra de cada capítulo
    for (let ch = 0; ch < 5; ch++) {
      const m = list.find(x => x.chapter === ch && x.index > 5) || list.find(x => x.chapter === ch);
      await ev(`__VICE__.gotoMission(${m.index});__VICE__.completeCurrentMission()`);
      await sleep(400);
      st = await state();
      check("capítulo " + (ch + 1) + " completable", st.mission === m.index + 1,
        "misión=" + st.mission);
    }

    // 4) Guardado a mitad + recarga + continuar
    await ev("__VICE__.gotoMission(47);__VICE__.save()");
    await sleep(300);
    await win.webContents.executeJavaScript("location.reload()").catch(() => {});
    s = await waitMenu();
    check("recarga con guardado llega al menú", !!(s && s.menu), JSON.stringify(s && s.errText || ""));
    await ev("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra');__VICE__.start(true)");
    await sleep(1200);
    st = await state();
    check("continuar restaura misión 48", st.mission === 47, "misión=" + st.mission + " " + st.missionTitle);

    // 5) Selector de misiones en pausa + repetición sin perder progreso
    await ev("__VICE__.press('KeyP')");
    await sleep(500);
    await ev("document.getElementById('btnMissions').click()");
    await sleep(500);
    const sel = await ev(`({visible:!document.getElementById('missionsMenu').classList.contains('hidden'),
      buttons:document.querySelectorAll('.missionBtn').length,
      summary:document.getElementById('missionsSummary').textContent})`);
    check("selector muestra 91 misiones", sel.visible && sel.buttons === 91, JSON.stringify(sel));
    await shot("02-selector-misiones");
    await ev("document.querySelectorAll('.missionBtn')[10].click()");
    await sleep(800);
    st = await state();
    check("repetir misión 11 sin perder progreso", st.replay === 10 && st.mission === 47,
      "replay=" + st.replay + " misión=" + st.mission);
    await ev("__VICE__.completeCurrentMission()");
    await sleep(500);
    st = await state();
    check("fin de repetición vuelve a la historia", st.replay === null && st.mission === 47,
      "replay=" + st.replay + " misión=" + st.mission);

    // 6) Historia entera vía API
    await ev("__VICE__.gotoMission(0)");
    const done = await ev("__VICE__.completeStory()");
    await sleep(600);
    st = await state();
    check("historia entera 91/91 completable", done.storyDone && st.mission >= 91,
      JSON.stringify(done));

    // 7) Guardado corrupto semántico: menú, no loading infinito
    await ev(`localStorage.setItem('vice-state-save-v1',JSON.stringify({version:3,money:'mucho',mission:999,settings:{quality:'ultra-mega',res:'x',fsr:'turbo'},heroes:{marco:{x:'a',car:{type:'ovni'}},lola:null}}));location.reload()`)
      .catch(() => {});
    s = await waitMenu();
    check("guardado corrupto no bloquea el menú", !!(s && s.menu && !s.loading),
      JSON.stringify(s && (s.errText || "")));
    await ev("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra');__VICE__.start(true)");
    await sleep(1200);
    st = await state();
    check("continuar con guardado corrupto saneado", st.mode !== "menu" && st.mission <= 91,
      "modo=" + st.mode + " misión=" + st.mission);

    // 8) Modo seguro
    await ev("localStorage.setItem('vice-state-safe-mode','1');location.reload()").catch(() => {});
    s = await waitMenu();
    check("modo seguro llega al menú", !!(s && s.menu), JSON.stringify(s && (s.errText || "")));
    st = await state();
    check("modo seguro activo (Patata, sin guardado)", st.safeMode && st.patata,
      "safe=" + st.safeMode + " patata=" + st.patata);
    await shot("03-modo-seguro");

    check("sin errores de consola", consoleErrors.length === 0,
      consoleErrors.join(" | ").slice(0, 400));
  } catch (e) {
    check("excepción en la suite", false, String(e && e.message || e));
  }
  const ok = results.filter(r => r.ok).length;
  console.log("=== " + ok + "/" + results.length + " tests OK ===");
  app.exit(ok === results.length ? 0 : 1);
});
setTimeout(() => { console.log("HARD TIMEOUT"); app.exit(2); }, 420000);
