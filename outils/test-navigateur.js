// Joue à build/docteur-bocal.html dans un téléphone simulé : doigts, défaite, puis partie entière.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium, devices } = require("playwright");
const page_ = path.join(__dirname, "../build/docteur-bocal.html");
const partie = JSON.parse(fs.readFileSync(path.join(__dirname, "../build/partie.json"), "utf8"));
const photos = process.argv[2];
let echecs = 0;
const verifier = (ok, quoi) => { console.log(`${ok ? "ok" : "ÉCHEC"} : ${quoi}`); if (!ok) echecs++; };

const serveur = http.createServer((req, res) => {
  if (req.url !== "/") { res.writeHead(204).end(); return; }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  fs.createReadStream(page_).pipe(res);
});

serveur.listen(0, "127.0.0.1", async () => {
  const nav = await chromium.launch();
  try {
    const { defaultBrowserType, ...telephone } = devices["iPhone 13"];
    const ctx = await nav.newContext(telephone);
    ctx.setDefaultTimeout(8000);
    const page = await ctx.newPage(), erreurs = [];
    page.on("pageerror", (e) => erreurs.push(e.message));
    await page.route(/fonts\.g/, (r) => r.continue().catch(() => {}));
    await page.goto(`http://127.0.0.1:${serveur.address().port}/`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#jouer:not([disabled])");
    const photo = async (nom) => { if (photos) await page.screenshot({ path: path.join(photos, `${nom}.png`) }); };
    const v = () => page.evaluate(() => ({ ...essai.v }));
    await page.waitForTimeout(600);
    await photo("1-titre");
    await page.tap("#jouer");
    await page.waitForTimeout(400);
    const depart = await v();

    // Deux doigts en même temps : droite tenue, saut et rayon par-dessus.
    const cdp = await ctx.newCDPSession(page);
    const centre = async (s) => { const b = await page.locator(s).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    const [gauche, droite, saut, tir] = [await centre('[data-b="1"]'), await centre('[data-b="2"]'), await centre("#saut"), await centre("#tir")];
    const doigts = (type, ...p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p.map((q, id) => ({ ...q, id })) });
    await doigts("touchStart", droite);
    await page.waitForTimeout(450);
    const couru = await v();
    verifier(couru.x > depart.x + 20, "un doigt sur la flèche fait courir");
    await doigts("touchStart", droite, saut);
    await page.waitForTimeout(200);
    const enLair = await v();
    verifier(enLair.y < couru.y - 15 && enLair.vx > 0, "un deuxième doigt fait sauter sans arrêter la course");
    await photo("2-saut");
    await doigts("touchEnd");
    await page.waitForTimeout(500);
    await doigts("touchStart", tir);
    await page.waitForTimeout(80);
    verifier((await v()).cadence > 0, "le bouton Rayon tire");
    await doigts("touchEnd");
    const avant = await v();
    await doigts("touchStart", droite);
    await doigts("touchMove", gauche);
    await page.waitForTimeout(400);
    verifier((await v()).x < avant.x, "glisser le doigt d'une flèche à l'autre change de sens");
    await doigts("touchEnd");

    await page.tap("#pause");
    const fige = (await v()).t;
    await page.waitForTimeout(250);
    verifier((await v()).t === fige, "la pause arrête le jeu");
    await photo("3-pause");
    await page.tap("#suite");
    const large = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    verifier(large, "rien ne dépasse de l'écran");

    // Courir et sauter sans regarder finit par une défaite, puis on repart.
    await page.evaluate(() => { for (let i = 0; i < 400 && essai.v.phase === 0; i++) essai.jouer([2, 2, 6, 6, 6], 8); });
    await page.waitForSelector("#carte:not([hidden])");
    verifier((await v()).phase === 1, "courir sans réfléchir finit par une défaite");
    await photo("4-defaite");
    await page.tap("#suite");
    await page.waitForTimeout(200);
    verifier((await v()).phase === 0 && (await v()).coeurs === 3, "Réessayer rend trois cœurs");

    // Partie complète, avec les gestes trouvés par outils/joueur-automatique.js.
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#jouer:not([disabled])");
    // En pause, seule la suite enregistrée fait avancer la partie.
    const decoupe = [0.17, 0.3, 0.45, 0.6, 0.72, 0.85];
    await page.tap("#jouer");
    await page.tap("#pause");
    await page.evaluate(() => essai.neuf());
    let i = 0;
    for (const [k, part] of decoupe.entries()) {
      const fin = Math.floor(partie.suite.length * part);
      await page.evaluate(([s, p]) => essai.jouer(s, p), [partie.suite.slice(i, fin), partie.pas]);
      i = fin;
      await page.evaluate(() => { document.getElementById("carte").hidden = true; });
      await page.waitForTimeout(700);
      await photo(`5-partie-${k + 1}`);
    }
    await page.evaluate(([s, p]) => essai.jouer(s, p), [partie.suite.slice(i), partie.pas]);
    const fin = await v();
    verifier(fin.phase === 2 && fin.etoiles >= 1, `la partie complète est gagnée (${Math.round(fin.t / 60)} s, ${fin.ampoules}/${fin.total} ampoules)`);
    await page.waitForTimeout(200);
    await photo("6-victoire");
    verifier(await page.locator("#carte").isVisible() && (await page.textContent("#grand")).includes("Mâchoire"), "l'écran de victoire s'affiche");

    if (photos) {
      for (const [nom, w, h] of [["7-paysage", 844, 340], ["8-petit", 360, 600]]) {
        const c2 = await nav.newContext({ ...telephone, viewport: { width: w, height: h }, screen: { width: w, height: h } });
        const p2 = await c2.newPage();
        await p2.goto(page.url(), { waitUntil: "domcontentloaded" });
        await p2.waitForSelector("#jouer:not([disabled])");
        await p2.waitForTimeout(500);
        await p2.screenshot({ path: path.join(photos, `${nom}-titre.png`) });
        await p2.tap("#jouer");
        await p2.evaluate(([s, p]) => essai.jouer(s, p), [partie.suite.slice(0, 40), partie.pas]);
        await p2.waitForTimeout(500);
        await p2.screenshot({ path: path.join(photos, `${nom}.png`) });
      }
    }
    verifier(erreurs.length === 0, `aucune erreur dans la page${erreurs.length ? " : " + erreurs.join(" | ") : ""}`);
  } catch (e) {
    verifier(false, e.message);
  } finally {
    await nav.close();
    serveur.close();
  }
  process.exitCode = echecs ? 1 : 0;
});
