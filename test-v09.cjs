// Verificación VICE STATE v0.9: cooperativo online de 2 personas.
// DOS instancias reales (particiones separadas) conectadas por la
// sala P2P: crear, elegir chica/chico, verse moverse, mismo coche
// conductor+pasajero, paso de misión entre los dos, chat,
// desconexión y reconexión automática.
const { app, BrowserWindow, session } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const htmlPath = process.argv[2] && process.argv[2].endsWith(".html")
  ? process.argv[2]
  : path.join(process.env.HOME, "workspace/goals/vice-state-mundo-abierto-lite/files/VICE-STATE-JUGAR.html");
const shotDir = path.join(process.env.HOME,
  "workspace/goals/vice-state-mundo-abierto-lite/hidden_files/capturas-v09");
fs.mkdirSync(shotDir, { recursive: true });
app.disableHardwareAcceleration();
app.commandLine.appendSwitch("enable-unsafe-swiftshader");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [], consoleErrors = [];
function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log((ok ? "PASS" : "FAIL"), name, detail);
}
async function makeWin(partition, x) {
  const win = new BrowserWindow({ width: 560, height: 340, x, y: 0, show: true,
    webPreferences: { sandbox: true, contextIsolation: true,
      backgroundThrottling: false,
      session: session.fromPartition(partition) } });
  win.webContents.on("console-message", (e, level, message) => {
    if (level >= 3) consoleErrors.push(partition + ": " + message);
  });
  console.log('cargando', partition);
  await win.loadFile(htmlPath, { query: { safe: '1' } });
  for (let i = 0; i < 120; i++) {
    const m = await win.webContents.executeJavaScript(
      "!document.getElementById('mainMenu').classList.contains('hidden')").catch(() => false);
    if (m) break; await sleep(500);
    if (i % 20 === 19) console.log('esperando menú', partition, i);
  }
  return win;
}
app.whenReady().then(async () => {
  const host = await makeWin("coop-host", 0);
  console.log("host listo");
  const guest = await makeWin("coop-guest", 500);
  console.log("guest listo");
  const H = expr => host.webContents.executeJavaScript(expr, true);
  const G = expr => guest.webContents.executeJavaScript(expr, true);
  async function shot(win, name) {
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(shotDir, name + ".png"), img.toPNG());
    console.log("captura:", name);
  }
  async function waitNet(ev, fn, tries = 60, ms = 700) {
    let n;
    for (let i = 0; i < tries; i++) {
      n = await ev("__VICE__.net()").catch(() => null);
      if (n && fn(n)) return n;
      await sleep(ms);
    }
    return n;
  }
  try {
    check("menú v0.9", await H("document.title.includes('v0.9')"));
    await H("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra')");
    await G("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra')");

    // Crear sala + unirse con código
    await H("document.getElementById('btnOnline').click()");
    await sleep(600);
    await shot(host, "01-online");
    const code = await H("__VICE__.netCreate()");
    check("sala creada con código", !!code && code.length === 6, code);
    await sleep(2500);
    await G("document.getElementById('btnOnline').click()");
    await sleep(400);
    await G(`document.getElementById('joinCode').value='${code}'`);
    await G("__VICE__.netJoin('" + code + "')");
    let nh = await waitNet(H, n => n.connected);
    let ng = await waitNet(G, n => n.connected);
    check("dos instancias conectadas P2P", !!(nh && nh.connected && ng && ng.connected));

    // Elegir protagonista: anfitrión la chica, invitado el chico
    await H("__VICE__.netPick('lola')");
    await sleep(900);
    ng = await G("__VICE__.net()");
    check("invitado ve que Lola está cogida", ng.partnerPick === "lola", JSON.stringify(ng));
    await G("__VICE__.netPick('marco')");
    await sleep(900);
    nh = await H("__VICE__.net()");
    check("anfitrión ve a Marco cogido", nh.partnerPick === "marco");
    await shot(host, "02-sala-eleccion");
    await shot(guest, "03-sala-invitado");

    // Empezar juntos (historia nueva para la prueba)
    await H("document.getElementById('coopStory').value='new'");
    await H("__VICE__.netStart()");
    nh = await waitNet(H, n => n.phase === "playing");
    ng = await waitNet(G, n => n.phase === "playing");
    await sleep(3500);
    const sh = await H("__VICE__.state()");
    const sg = await G("__VICE__.state()");
    check("anfitrión es Lola en partida", sh.hero === "lola" && sh.mode !== "menu", sh.hero + "/" + sh.mode);
    check("invitado es Marco en partida", sg.hero === "marco" && sg.mode !== "menu", sg.hero + "/" + sg.mode);
    check("misma misión al empezar", sh.mission === sg.mission && sh.step === sg.step,
      sh.mission + "." + sh.step + " vs " + sg.mission + "." + sg.step);
    check("dinero compartido igual", sh.money === sg.money, sh.money + " vs " + sg.money);
    const dist0 = Math.hypot(sh.x - sg.x, sh.z - sg.z);
    check("empiezan juntos", dist0 < 25, "dist=" + Math.round(dist0));

    // Verse moverse: el invitado se teletransporta y camina
    await G("__VICE__.teleport(80,-60)");
    await sleep(2500);
    nh = await H("__VICE__.net()");
    check("anfitrión ve moverse al compañero",
      nh.partner && Math.abs(nh.partner.x - 80) < 6 && Math.abs(nh.partner.z + 60) < 6,
      JSON.stringify(nh.partner));
    await G("__VICE__.teleport(" + (sh.x + 3) + "," + sh.z + ")");
    await sleep(2000);
    await H("__VICE__.setCam(2.6,0.3)");
    await sleep(700);
    await shot(host, "04-companero-en-juego");

    // Mismo coche: anfitrión conduce, invitado de pasajero
    await H("__VICE__.enterNearestCar()");
    let st = await H("__VICE__.state()");
    for (let i = 0; i < 20 && (!st.inCar || st.carAnim); i++) { await sleep(600); st = await H("__VICE__.state()"); }
    check("anfitrión entra en coche", st.inCar === true, st.carType);
    await sleep(2000);
    ng = await G("__VICE__.net()");
    check("invitado ve el coche del compañero", ng.remoteCar === true);
    const carPos = await H("__VICE__.state()");
    await G(`__VICE__.teleport(${carPos.x + 2.5},${carPos.z})`);
    await sleep(1500);
    await G("__VICE__.toggleCar()");
    await sleep(1200);
    ng = await G("__VICE__.net()");
    const sgCar = await G("__VICE__.state()");
    check("invitado sube de pasajero", ng.passenger === true && sgCar.inCar === true,
      JSON.stringify(ng));
    const beforeDrive = await G("__VICE__.state()");
    await H("__VICE__.press('KeyW')");
    await sleep(4500);
    await H("__VICE__.release('KeyW')");
    const afterDrive = await G("__VICE__.state()");
    const moved = Math.hypot(afterDrive.x - beforeDrive.x, afterDrive.z - beforeDrive.z);
    check("pasajero se mueve con el conductor", moved > 4, "movido=" + Math.round(moved));
    await shot(guest, "05-pasajero");
    await G("__VICE__.toggleCar()");
    await sleep(1000);
    ng = await G("__VICE__.net()");
    check("pasajero baja del coche", ng.passenger === false);
    await H("__VICE__.exitCar()");
    await sleep(1500);

    // Paso de misión completado por el invitado cuenta para los dos
    const mBefore = await H("__VICE__.state()");
    await G("__VICE__.gotoObjective()");
    await sleep(4000);
    const mHost = await H("__VICE__.state()");
    const mGuest = await G("__VICE__.state()");
    const advanced = (mHost.mission > mBefore.mission) ||
      (mHost.mission === mBefore.mission && mHost.step > mBefore.step);
    check("objetivo del invitado avanza la historia de los dos",
      advanced && mHost.mission === mGuest.mission && mHost.step === mGuest.step,
      mBefore.mission + "." + mBefore.step + " -> host " + mHost.mission + "." + mHost.step +
      " guest " + mGuest.mission + "." + mGuest.step);

    // Chat
    await G("__VICE__.netChat('¡Vamos a por la siguiente misión!')");
    await sleep(1200);
    const chatSeen = await H("document.getElementById('chatLog').textContent.includes('siguiente')");
    check("chat llega al compañero", chatSeen === true);

    // N no cambia de protagonista en cooperativo
    await G("__VICE__.press('KeyN')");
    await sleep(800);
    const sgN = await G("__VICE__.state()");
    check("N no roba el protagonista en coop", sgN.hero === "marco");

    // Desconexión y reconexión automática
    await G("__VICE__.netDrop()");
    await sleep(1500);
    ng = await G("__VICE__.net()");
    check("caída detectada", ng.connected === false);
    ng = await waitNet(G, n => n.connected, 45, 800);
    nh = await waitNet(H, n => n.connected, 20, 800);
    check("reconexión automática", !!(ng && ng.connected && nh && nh.connected));
    await sleep(2500);
    const rHost = await H("__VICE__.state()");
    const rGuest = await G("__VICE__.state()");
    check("historia sincronizada tras reconectar",
      rHost.mission === rGuest.mission && rHost.step === rGuest.step &&
      rGuest.hero === "marco",
      rHost.mission + "." + rHost.step + " vs " + rGuest.mission + "." + rGuest.step);
    nh = await H("__VICE__.net()");
    check("ping medido", nh.ping !== null && nh.ping >= 0, "ping=" + nh.ping);
    await shot(host, "06-reconectado");

    check("sin errores de consola", consoleErrors.length === 0,
      consoleErrors.slice(0, 3).join(" | "));
  } catch (e) {
    console.error("ERROR TEST", e, "CONSOLE:", consoleErrors.join(" | "));
    check("test sin excepción", false, String(e && e.message || e));
  }
  const pass = results.filter(r => r.ok).length;
  console.log(`RESULTADO ${pass}/${results.length}`);
  app.exit(pass === results.length ? 0 : 1);
});
