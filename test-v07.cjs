// Verificación VICE STATE v0.7: cámara con colisión, interiores,
// daño/gasolina, inventario Tab, N cambia, V cámara, Ctrl/C
// agacharse y secuencia entrar/salir coche repetida sin bucles.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const htmlPath = process.argv[2] && process.argv[2].endsWith(".html")
  ? process.argv[2]
  : path.join(process.env.HOME, "workspace/goals/vice-state-mundo-abierto-lite/files/VICE-STATE-JUGAR.html");
const shotDir = path.join(process.env.HOME,
  "workspace/goals/vice-state-mundo-abierto-lite/hidden_files/capturas-v07");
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
  try {
    await win.loadFile(htmlPath);
    for (let i = 0; i < 120; i++) {
      const m = await ev("!document.getElementById('mainMenu').classList.contains('hidden')").catch(() => false);
      if (m) break; await sleep(500);
    }
    await ev("__VICE__.setQuality('baja',true);__VICE__.setFsr('ultra');__VICE__.start(false);__VICE__.setWeather('sol');__VICE__.setTime(11);__VICE__.giveMoney(3000)");
    await sleep(2500);
    let st = await state();
    check("partida iniciada", st.mode === "foot", st.mode);

    // Inventario Tab + usar objeto
    await ev("__VICE__.press('Tab')");
    await sleep(400); st = await state();
    check("Tab abre inventario", st.invOpen === true && st.invVisible === true);
    await shot("01-inventario");
    const boc0 = st.inventory.bocadillo;
    await ev("__VICE__.damage(40);__VICE__.useItem('bocadillo')");
    await sleep(300); st = await state();
    check("usar bocadillo cura y consume", st.inventory.bocadillo === boc0 - 1 && st.health > 60,
      "salud=" + st.health);
    await ev("__VICE__.press('Tab')");
    await sleep(300); st = await state();
    check("Tab cierra inventario", st.invOpen === false);

    // N cambia de personaje (Tab ya no)
    const hero0 = st.hero;
    await ev("__VICE__.press('KeyN')");
    await sleep(2200); st = await state();
    check("N cambia de protagonista", st.hero !== hero0, hero0 + "->" + st.hero);
    await ev("__VICE__.press('KeyN')");
    await sleep(4500); st = await state();
    check("N vuelve", st.hero === hero0);

    // Agacharse con Ctrl y con C, suave
    await ev("__VICE__.press('ControlLeft')");
    for(let i=0;i<20;i++){await sleep(700);st=await state();if(st.crouchAmt>0.55)break;}
    check("Ctrl agacha suave", st.crouch && st.crouchAmt > 0.55, "amt=" + st.crouchAmt);
    await shot("02-agachado");
    await ev("__VICE__.release('ControlLeft')");
    await sleep(900);
    await ev("__VICE__.press('KeyC')");
    for(let i=0;i<20;i++){await sleep(700);st=await state();if(st.crouchAmt>0.55)break;}
    check("C también agacha", st.crouch && st.crouchAmt > 0.55);
    await ev("__VICE__.release('KeyC')");
    await sleep(700);

    // V cámara: cerca, primera persona, lejos
    await ev("__VICE__.press('KeyV')"); await sleep(600);
    await ev("__VICE__.press('KeyV')"); await sleep(600); st = await state();
    check("V primera persona oculta personaje", st.meshVisible === false, "camView="+st.camView+" cam="+JSON.stringify(st.camPos));
    await shot("03-primera-persona");
    await ev("__VICE__.press('KeyV')"); await sleep(600); st = await state();
    check("V vuelve a tercera", st.meshVisible === true);

    // Interior restaurante: entrar caminando, cámara dentro sin atravesar
    const door = await ev("__VICE__.gotoBuildingDoor('restaurante')");
    await sleep(1200);
    await ev("__VICE__.press('KeyW')");
    for(let i=0;i<40;i++){await sleep(1500);st=await state();if(st.interior&&st.interior.inside)break;}
    await ev("__VICE__.release('KeyW')");
    await sleep(800); st = await state();
    check("entra al interior caminando", !!(st.interior && st.interior.inside),
      JSON.stringify(st.interior));
    await shot("04-interior-restaurante");
    // cámara contra la pared: distancia acortada, dentro del edificio
    await ev("__VICE__.setCam(0,0.1,5.8)");
    await sleep(1200); st = await state();
    const b = st.interior;
    const camInside = b && Math.abs(st.camPos.x - b.x) <= 40 && st.camPos.y < 3.4;
    check("cámara interior sin atravesar techo/pared", !!camInside,
      "cam=" + JSON.stringify(st.camPos) + " dist=" + st.camDist);
    await shot("05-camara-interior");
    // salir caminando (sur)
    await ev("__VICE__.setCam(0,0.22);__VICE__.press('KeyW')");
    for(let i=0;i<40;i++){await sleep(1500);st=await state();if(!(st.interior&&st.interior.inside))break;}
    await ev("__VICE__.release('KeyW')");
    await sleep(600); st = await state();
    check("sale del interior", !(st.interior && st.interior.inside));

    // Coche: entrar/salir repetido sin bucles (bug vídeo 2)
    await ev("__VICE__.teleport(60,-10)");
    await sleep(800);
    let cyclesOk = true;
    for (let i = 0; i < 3; i++) {
      await ev("__VICE__.enterNearestCar()");
      for(let j=0;j<30;j++){await sleep(1000);st=await state();if(!st.carAnim)break;}
      if (!st.inCar || st.carAnim) { cyclesOk = false; console.log("ciclo entrar mal", i, st.inCar, st.carAnim); }
      // F repetido rápido no debe crear bucle
      await ev("__VICE__.press('KeyF');__VICE__.press('KeyF');__VICE__.press('KeyF')");
      await sleep(400); st = await state();
      for(let j=0;j<30;j++){await sleep(1000);st=await state();if(!st.carAnim&&!st.inCar)break;}
      if (st.inCar || st.carAnim || st.meshY < -0.05 || !st.meshVisible) {
        cyclesOk = false; console.log("ciclo salir mal", i, JSON.stringify({inCar:st.inCar,anim:st.carAnim,y:st.meshY,vis:st.meshVisible}));
      }
      await sleep(700);
    }
    check("entrar/salir coche x3 sin bucles ni caída", cyclesOk);
    await shot("06-fuera-del-coche");

    // Daño por piezas + gasolina
    await ev("__VICE__.enterNearestCar()");
    await sleep(5200);
    await ev("__VICE__.damageCar(38,'front')");
    await sleep(500); st = await state();
    check("daño frontal por piezas", st.carParts.front > 30 && st.carParts.hood > 15 && st.carHealth < 75,
      JSON.stringify(st.carParts));
    await shot("07-coche-danado");
    await ev("__VICE__.setFuel(4)");
    await sleep(300); st = await state();
    check("gasolina baja visible", st.carFuel <= 4);
    // repostar en gasolinera pagando
    const money0 = st.money;
    await ev("__VICE__.teleport(668,128)");
    await sleep(800);
    await ev("__VICE__.interact()");
    await sleep(500); st = await state();
    check("repostar llena y cobra", st.carFuel > 95 && st.money < money0,
      "fuel=" + st.carFuel + " money " + money0 + "->" + st.money);
    // bidón desde inventario
    await ev("__VICE__.setFuel(10);__VICE__.giveItem('bidon',1);__VICE__.useItem('bidon')");
    await sleep(400); st = await state();
    check("bidón suma gasolina", st.carFuel >= 34, "fuel=" + st.carFuel);
    await ev("__VICE__.exitCar()");
    await sleep(4200);

    // Guardado con inventario/gasolina
    await ev("__VICE__.press('Tab')"); await sleep(300);
    await shot("08-inventario-final");
    await ev("__VICE__.press('Tab')"); await sleep(300);

    check("sin errores de consola", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));
  } catch (e) {
    console.error("ERROR TEST", e, "CONSOLE:", consoleErrors.join(" | "));
    check("test sin excepción", false, String(e && e.message || e));
  }
  const pass = results.filter(r => r.ok).length;
  console.log(`RESULTADO ${pass}/${results.length}`);
  app.exit(pass === results.length ? 0 : 1);
});
