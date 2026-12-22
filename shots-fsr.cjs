// Capturas comparativas FSR 1280x720: node shots-fsr.cjs <html> <prefijo>
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs"); const path = require("node:path");
const args = process.argv.filter(a => a.endsWith(".html") || ["antes","despues"].includes(a));
const htmlPath = args.find(a => a.endsWith(".html"));
const prefix = args.find(a => ["antes","despues"].includes(a)) || "antes";
const shotDir = path.join(process.env.HOME, "workspace/goals/vice-state-mundo-abierto-lite/hidden_files/capturas-v061");
fs.mkdirSync(shotDir, { recursive: true });
app.disableHardwareAcceleration();
app.commandLine.appendSwitch("enable-unsafe-swiftshader");
const sleep = ms => new Promise(r => setTimeout(r, ms));
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1280, height: 720, show: true,
    webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false } });
  const ev = e => win.webContents.executeJavaScript(e, true);
  console.log("cargando",htmlPath); await win.loadFile(htmlPath); console.log("cargado");
  for (let i = 0; i < 120; i++) {
    const ok = await ev("!!(window.__VICE__&&__VICE__.state().bootDone)").catch(() => false);
    if (ok) break; if(i%10===0)console.log("espera boot",i); await sleep(500);
  }
  await ev("__VICE__.setRes&&__VICE__.setRes(1);__VICE__.start(true);__VICE__.teleport(52,-30);__VICE__.setWeather('sol');__VICE__.setTime(11)");
  await sleep(3000);
  const combos = [["baja","equilibrado"],["baja","calidad"],["media","calidad"],["alta","calidad"],["media","rendimiento"]];
  for (const [q, f] of combos) {
    const info = await ev(`__VICE__.setQuality('${q}',false);__VICE__.setFsr('${f}')`);
    await sleep(2500);
    const img = await win.webContents.capturePage();
    const name = `${prefix}-${q}-${f}.png`;
    fs.writeFileSync(path.join(shotDir, name), img.toPNG());
    console.log(name, JSON.stringify(info));
  }
  app.quit();
});
