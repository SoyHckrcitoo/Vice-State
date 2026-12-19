// Capturas finales v0.2 para revisión visual y web.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs"), path = require("node:path");
const htmlPath = path.join(process.env.HOME, "workspace/goals/vice-state-mundo-abierto-lite/files/VICE-STATE-JUGAR.html");
const shotDir = path.join(process.env.HOME, "workspace/goals/vice-state-mundo-abierto-lite/hidden_files/capturas-v02");
app.disableHardwareAcceleration();
app.commandLine.appendSwitch("enable-unsafe-swiftshader");
const sleep = ms => new Promise(r => setTimeout(r, ms));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1280, height: 720, show: true,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false } });
  const errs = [];
  win.webContents.on("console-message", (e, l, m) => { if (l >= 3) errs.push(m); });
  const ev = x => win.webContents.executeJavaScript(x, true);
  const state = () => ev("__VICE__.state()");
  async function waitFrames(n) {
    const start = (await state()).frames;
    const t0 = Date.now();
    while ((await state()).frames < start + n) {
      if (Date.now() - t0 > 180000) throw new Error("timeout frames");
      await sleep(800);
    }
  }
  async function shot(name) {
    await waitFrames(4);
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(shotDir, name + ".png"), img.toPNG());
    console.log("shot", name, JSON.stringify(await state()));
  }
  try {
    await win.loadFile(htmlPath);
    while (!(await state()).charsReady) await sleep(1000);
    await ev("__VICE__.setQuality('media',false);__VICE__.setFsr('calidad')");
    await shot("01-menu");
    await ev("__VICE__.start(false);__VICE__.setCam(2.35,0.2,5.2)");
    await shot("02-madrid-a-pie");
    await ev("__VICE__.setCam(5.5,0.12,3.4)");
    await shot("17-jugador-cerca");
    await ev("__VICE__.teleport(20,-72);__VICE__.setCam(3.14,0.22,6.5)");
    await shot("18-calle-peatones");
    await ev("__VICE__.teleport(34,-28);__VICE__.enterNearestCar();__VICE__.teleport(360,37);__VICE__.setCam(1.47,0.24,9.5)");
    await shot("12-autovia-gps");
    await ev("__VICE__.exitCar();__VICE__.teleport(850,-500);__VICE__.setCam(3.6,0.26,7)");
    await shot("13-barcelona");
    await ev("__VICE__.teleport(815,70);__VICE__.setCam(1.35,0.24,7)");
    await shot("14-valencia");
    await ev("__VICE__.teleport(52,-31);__VICE__.interact()");
    await waitFrames(3);
    await ev("__VICE__.teleport(0,5.8);__VICE__.setCam(3.14,-0.04,3.8)");
    await shot("06-interior");
    await ev("__VICE__.teleport(0,7.4);__VICE__.interact()");
    await waitFrames(3);
    await ev("__VICE__.press('KeyM')");
    await shot("11-mapa-espana");
    await ev("__VICE__.press('KeyM');__VICE__.enterNearestCar();__VICE__.teleport(46,-16);__VICE__.setTime(22.4);__VICE__.setWeather('lluvia');__VICE__.setCam(2.7,0.24,9.5)");
    await shot("05-noche-lluvia");
    await ev("__VICE__.setWeather('sol');__VICE__.setTime(18.65);__VICE__.exitCar();__VICE__.teleport(34,-28);__VICE__.setQuality('alta',false);__VICE__.setFsr('calidad');__VICE__.setCam(2.35,0.2,5.2)");
    await shot("16-alta-madrid");
    await ev("__VICE__.setQuality('baja',true);__VICE__.setFsr('rendimiento')");
    await shot("15-patata");
    console.log("consoleErrors", errs.length, errs.join("|").slice(0, 500));
  } catch (e) { console.error("ERR", e.message); }
  app.exit(errs.length ? 1 : 0);
});
