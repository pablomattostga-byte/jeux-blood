// Ouvre web/index.html dans Chromium et vérifie que la page appelle bien Blood.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const racine = path.resolve(__dirname, "..");
const types = { ".html": "text/html", ".wasm": "application/wasm", ".js": "text/javascript" };

const serveur = http.createServer((req, res) => {
  const f = path.join(racine, decodeURIComponent(req.url.split("?")[0]));
  if (!f.startsWith(racine + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});

serveur.listen(0, "127.0.0.1", async () => {
  const nav = await chromium.launch();
  let ok = false;
  try {
    const page = await nav.newPage({ viewport: { width: 560, height: 320 } });
    const erreurs = [];
    page.on("pageerror", (e) => erreurs.push(e.message));
    await page.goto(`http://127.0.0.1:${serveur.address().port}/web/index.html`);
    await page.waitForFunction(() => document.getElementById("etat").textContent !== "Chargement…");
    const texte = await page.textContent("#etat");
    const image = () => page.evaluate(() => document.getElementById("terrain").toDataURL());
    const avant = await image();
    await page.waitForTimeout(300);
    const bouge = avant !== (await image());
    ok = texte === "rebond(130, 100) = 70" && bouge && erreurs.length === 0;
    console.log(`${ok ? "ok" : "ÉCHEC"} : « ${texte} », animation : ${bouge ? "oui" : "non"}, erreurs : ${erreurs.length ? erreurs.join(" | ") : "aucune"}`);
    if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  } finally {
    await nav.close();
    serveur.close();
  }
  process.exitCode = ok ? 0 : 1;
});
