// Ce qui vole : débris solides, étincelles, flammes, fumée, poussière et halos. Les règles et le dessin jettent ; ici on choisit l'aspect, on anime et on dessine en deux appels.
import * as THREE from 'three';
import { borne, hasard, R, pesanteur, carte, nature, hauteur, sol, moi, PALIERS, voitures, flammes, monde, partie } from './regles.js';
import { scene, communs, etage } from './image.js';
import { bruit, grener } from './matieres.js';
import { fondre } from './formes.js';
import { eclat } from './modeles.js';

const MAX = 700, PLACE = 1100, eclats = [], moule = new THREE.Object3D(), teintes = {}, teinte = c => teintes[c] ??= new THREE.Color(c);
const SOLIDE = -1, FUMEE = 0, FLAMME = 1, ETINCELLE = 2, HALO = 3, CHARGE = 4; // CHARGE : les couleurs du turbo de dérapage, à lire d'un coup d'œil
const FEU = new Set(['#ff7a1f', '#ffe08a', '#ff5a1f', '#ffb02e', '#fff0b0', '#ffd23f', '#ff3b1f']), CHAIR = '#4c7a20', CLAIR = new Set(['#b9a4ff']);
const TURBOS = new Set(PALIERS.map(p => p?.couleur)), SOLS = { '#e6cb8f': () => carte.sol[2], '#a89e90': () => carte.sol[0] }; // la poussière prend la couleur du décor

// ---------- Jeter : même appel qu'avant, l'aspect se déduit de la couleur, du poids et du gonflement ----------
function aspect(couleur, taille, poids, gonfle) {
  if (TURBOS.has(couleur) && taille < 0.18) return CHARGE;
  if (gonfle) return FEU.has(couleur) ? FLAMME : FUMEE;
  if (!poids) return HALO;
  return couleur !== CHAIR && (FEU.has(couleur) || taille < 0.18) ? ETINCELLE : SOLIDE;
}
function jeter(p, v, couleur, taille, duree, poids = 1, gonfle = 0, genre = aspect(couleur, taille, poids, gonfle)) {
  const plein = Math.min(MAX, 420 + 280 * etage.rang / 3);
  if (eclats.length >= plein) eclats.shift();
  if (couleur === '#fff0b0' && taille > 0.5) embraser(p, taille * 9);
  if (couleur === CHAIR && Math.random() < 0.25 * R.particules) jeter(p, [v[0] * 0.5, 1, v[2] * 0.5], '#54682a', 0.5, 0.6, 0.1, 2, FUMEE);
  eclats.push({ p: [p.x, p.y, p.z], v, couleur: SOLS[couleur]?.() ?? couleur, taille, duree: duree * (0.7 + Math.random() * 0.6), poids, gonfle, age: 0, tour: hasard(9), genre });
}
// Une explosion : un éclair, que le décor alentour reçoit
const brasiers = [];
function embraser(p, force) {
  if (brasiers.some(b => b.age < 0.12 && Math.hypot(b.x - p.x, b.z - p.z) < 4)) return;
  brasiers.push({ x: p.x, y: p.y + 1, z: p.z, force, age: 0 }); if (brasiers.length > 6) brasiers.shift();
}

// ---------- Sous les roues : selon le sol traversé ----------
function soulever(dt, camera) {
  const q = R.particules * (etage.rang ? 1 : 0.5), neige = communs.manteau.value, eau = communs.mouille.value;
  for (const v of voitures) {
    const u = v.corps.velocity, vite = Math.hypot(u.x, u.z), p = v.auto.position;
    if (v === moi && (v.surPlace || partie.gaz)) for (const c of [-1, 1]) if (Math.random() < 45 * dt * q) jeter(roueArriere(c), [-v.avant.x * 3 + hasard(1.5), 0.6 + Math.random(), -v.avant.z * 3 + hasard(1.5)], '#dcd8d2', 0.55, 1.1, -0.04, 2.6, FUMEE); // elle patine
    if (vite < 5 || v.vie <= 0 || p.y - hauteur(p.x, p.z) > 1.6 || camera.position.distanceToSquared(p) > 4900) continue;
    const glisse = Math.abs(u.x * v.droite.x + u.z * v.droite.z), ou = nature(p.x, p.z), fort = Math.min(1, vite / 30);
    const derriere = (k = 1) => { const l = v.profil.caisse[0] * 0.38, c = Math.random() < 0.5 ? -0.8 : 0.8; return { x: p.x - v.avant.x * l * k + v.droite.x * c, y: p.y - 0.35, z: p.z - v.avant.z * l * k + v.droite.z * c }; };
    const filer = (couleur, taille, duree, k, poids, gonfle, genre) => jeter(derriere(), [u.x * k + hasard(1.2), 0.6 + Math.random() * 1.4, u.z * k + hasard(1.2)], couleur, taille, duree, poids, gonfle, genre);
    const sort = parS => Math.random() < parS * dt * q;
    if (neige > 0.3 && sort(38 * fort)) filer('#eef4fa', 0.4, 0.8, 0.45, 0.25, 2.2, FUMEE);
    if (ou === 'route') {
      if (glisse > 4 && neige < 0.3 && sort((v.palier ? 2 : 6) * glisse)) filer(eau > 0.4 ? '#c6d3dc' : '#d5d0cb', 0.45, 0.9, 0.3, -0.03, 2.4, FUMEE);
      if (eau > 0.3 && sort(30 * fort)) filer('#c6d3dc', 0.28, 0.45, 0.55, 0.5, 2.5, FUMEE);
    } else if (neige < 0.3 && ou !== 'eau') {
      const c = ou === 'sable' ? carte.sol[2] : ou === 'piste' ? carte.piste[1] : carte.sol[0];
      if (sort((eau > 0.5 ? 8 : 34) * fort)) filer(c, ou === 'sable' ? 0.55 : 0.42, 1.1, 0.35, 0.03, 2.2, FUMEE);
      if (sort(14 * fort)) filer(eau > 0.5 ? '#4a3626' : carte.sol[1], eau > 0.5 ? 0.13 : 0.08, 0.7, 0.5, 1, 0, SOLIDE); // gravier, ou boue
    }
  }
}

// ---------- Les débris solides : des cubes éclairés ----------
const gravat = new THREE.BufferGeometry(), f = fondre(eclat());
gravat.setAttribute('position', new THREE.Float32BufferAttribute(f.pos, 3)); gravat.setAttribute('normal', new THREE.Float32BufferAttribute(f.nor, 3)); gravat.setIndex(f.index);
const nuee = new THREE.InstancedMesh(gravat, grener(new THREE.MeshLambertMaterial(), { echelle: 0.7 }), MAX);
nuee.frustumCulled = false; nuee.castShadow = true; scene.add(nuee);

// ---------- Tout le reste : des carrés tournés vers la caméra, en un seul appel ----------
const carre = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), champs = ['lieu', 'couleur', 'elan', 'etat'].map(nom => { // lieu + taille, couleur + opacité, vitesse + genre, âge + tour
  const a = new THREE.InstancedBufferAttribute(new Float32Array(PLACE * 4), 4).setUsage(THREE.DynamicDrawUsage); carre.setAttribute(nom, a); return a;
});
const voile = new THREE.Mesh(carre, new THREE.ShaderMaterial({
  fog: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), bruit, temps: { value: 0 } },
  vertexShader: /* glsl */`
    attribute vec4 lieu, couleur, elan, etat; varying vec4 vCouleur; varying vec3 vEtat; varying vec2 vCoin;
    #include <fog_pars_vertex>
    void main() {
      vCouleur = couleur; vEtat = vec3( etat.xy, elan.w ); vCoin = position.xy * 2.;
      vec4 mvPosition = viewMatrix * vec4( lieu.xyz, 1. );
      if ( elan.w > 1.5 && elan.w < 2.5 ) { // étincelle : un trait dans le sens de sa course
        vec2 v = ( viewMatrix * vec4( elan.xyz, 0. ) ).xy; float l = length( v ); v = l > 0.01 ? v / l : vec2( 0., 1. );
        mvPosition.xy += ( v * position.y * ( 1. + l * 0.5 ) + vec2( - v.y, v.x ) * position.x * 0.5 ) * lieu.w;
      } else { float c = cos( etat.y ), s = sin( etat.y ); mvPosition.xy += mat2( c, s, - s, c ) * position.xy * lieu.w; }
      if ( elan.w > 2.5 ) mvPosition.xyz *= 1. - min( 0.5, 1.1 / length( mvPosition.xyz ) ); // un halo passe un peu devant, sinon le sol le coupe net
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D bruit; uniform float temps; uniform vec3 lueurDirecte, jourCouleur; varying vec4 vCouleur; varying vec3 vEtat; varying vec2 vCoin;
    #include <fog_pars_fragment>
    void main() {
      float r = length( vCoin ), a, ajoute; vec3 c = vCouleur.rgb;
      if ( vEtat.z < 0.5 ) { // fumée, poussière : boule floue, mangée par le bruit, éclairée par le soleil
        float n = texture2D( bruit, vCoin * 0.16 + vEtat.y * 0.37 ).b; a = ( 1. - smoothstep( 0.15, 1., r + ( n - 0.5 ) * 0.9 ) ); ajoute = 0.;
        vec3 bombe = vec3( vCoin, sqrt( max( 0., 1. - r * r ) ) ), versLui = ( viewMatrix * vec4( versSoleil, 0. ) ).xyz; float t = - vEtat.y, k = cos( t ), s = sin( t ); bombe.xy = mat2( k, - s, s, k ) * bombe.xy;
        c *= jourCouleur + lueurDirecte * ( 0.35 + 0.65 * max( 0., dot( normalize( bombe + ( n - 0.5 ) * 0.8 ), versLui ) ) );
      } else if ( vEtat.z < 1.5 ) { // flamme : du blanc au rouge, puis à la suie
        float n = texture2D( bruit, vCoin * 0.2 + vec2( vEtat.y, vEtat.y * 1.7 - temps * 0.7 ) ).b, f = 1.15 - r - vEtat.x * 0.55 + ( n - 0.5 ) * 1.1; a = smoothstep( 0., 0.35, f ); ajoute = 0.75 - 0.5 * vEtat.x;
        c = mix( vec3( 0.9, 0.09, 0.01 ), mix( vec3( 2.6, 0.75, 0.08 ), vec3( 4., 2.6, 0.9 ), smoothstep( 0.55, 1.1, f ) ), smoothstep( 0.1, 0.6, f ) ) * ( 1.1 - 0.7 * vEtat.x );
      } else if ( vEtat.z < 2.5 ) { vec2 q = abs( vCoin ); a = ( 1. - q.x ) * ( 1. - q.y * q.y ); ajoute = 1.; c *= 4.;
      } else if ( vEtat.z < 3.5 ) { a = exp( - 4.5 * r * r ) - 0.011; ajoute = 1.; // halo
      } else { a = 1. - smoothstep( 0.25, 1., r ); ajoute = 0.25; c = mix( c * c * 1.5, vec3( 1.6 ), 0.75 * ( 1. - smoothstep( 0., 0.3, r ) ) ); } // charge : cœur blanc, couleur franche, qui cache ce qu'il y a derrière
      a = max( a, 0. ) * vCouleur.a; if ( a < 0.004 ) discard;
      gl_FragColor = vec4( c, 1. );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor = vec4( gl_FragColor.rgb * a, a * ( 1. - ajoute ) );
    }`,
}));
voile.frustumCulled = false; voile.renderOrder = 5; scene.add(voile);

let n = 0;
function poser(x, y, z, taille, couleur, alpha, genre, age = 0, tour = 0, v = [0, 0, 0]) {
  if (n >= PLACE || alpha <= 0) return;
  champs[0].setXYZW(n, x, y, z, taille); champs[1].setXYZW(n, couleur.r, couleur.g, couleur.b, alpha); champs[2].setXYZW(n, ...v, genre); champs[3].setXYZW(n++, age, tour, 0, 0);
}
const ORANGE = new THREE.Color(1, 0.36, 0.08), BLANC = new THREE.Color(1, 0.88, 0.66), ROUGE = new THREE.Color(1, 0.05, 0.02), devant = new THREE.Vector3(), feux = [];

// ---------- Phares : un faisceau visible par voiture, tenu par la poussière de l'air ----------
const forme = new THREE.ConeGeometry(1, 1, 18, 1, true).translate(0, -0.5, 0).rotateZ(Math.PI / 2); // la pointe à l'origine, ouvert vers +x
const faisceaux = new THREE.InstancedMesh(forme, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { bruit, force: { value: 0 }, temps: { value: 0 } },
  vertexShader: 'varying vec3 vN, vV, vM; varying float vL; void main() { vL = position.x; mat4 m = modelMatrix * instanceMatrix; vec4 p = m * vec4( position, 1. ); vM = p.xyz; vec4 q = viewMatrix * p; vV = q.xyz; vN = normalize( ( viewMatrix * vec4( ( m * vec4( normal / vec3( 100., 2.9, 2.9 ), 0. ) ).xyz, 0. ) ).xyz ); gl_Position = projectionMatrix * q; }',
  fragmentShader: `uniform sampler2D bruit; uniform float force, temps; varying vec3 vN, vV, vM; varying float vL;
    void main() { float bord = abs( dot( normalize( vN ), normalize( vV ) ) ), n = texture2D( bruit, vM.xz * 0.06 + vM.y * 0.05 + temps * 0.03 ).b;
      gl_FragColor = vec4( vec3( 1., 0.86, 0.6 ) * force * bord * bord * ( 1. - vL ) * ( 1. - vL ) * ( 0.4 + n ), 1. );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}), 32);
faisceaux.frustumCulled = false; faisceaux.renderOrder = 4; scene.add(faisceaux);
function eclairerDevant(camera) {
  const f = etage.lampes ? etage.phares * R.volumes : 0; faisceaux.count = 0; faisceaux.visible = f > 0;
  communs.phareForce.value = etage.phares * 2.6;
  communs.phareSens.value.copy(moi.avant).setY(moi.avant.y - 0.08).normalize(); communs.phareLieu.value.copy(moi.auto.position).addScaledVector(moi.avant, moi.profil.caisse[0] / 2 - 0.3).setY(moi.auto.position.y + 0.35);
  if (!etage.phares) return;
  faisceaux.material.uniforms.force.value = 0.4 * f;
  for (const v of voitures) {
    const p = v.auto.position, [l, , e] = v.profil.caisse; if (v.vie <= 0 || !v.roues[0].pivot.visible || camera.position.distanceToSquared(p) > 14400) continue;
    for (const c of [-1, 1]) {
      devant.set(l / 2 + 0.05, 0.12, c * (e / 2 - 0.3)).applyMatrix4(v.auto.matrixWorld);
      const vers = (camera.position.x - devant.x) * v.avant.x + (camera.position.y - devant.y) * v.avant.y + (camera.position.z - devant.z) * v.avant.z;
      if (vers > 0) poser(devant.x, devant.y, devant.z, 1.7, BLANC, 0.9 * f, HALO);
      if (f && faisceaux.count < 32 && v.auto.visible) { moule.position.copy(devant); moule.quaternion.copy(v.auto.quaternion); moule.scale.set(11, 1.9, 1.9); moule.updateMatrix(); faisceaux.setMatrixAt(faisceaux.count++, moule.matrix); }
      if (vers < 0) { devant.set(-l / 2 - 0.1, 0.15, c * (e / 2 - 0.25)).applyMatrix4(v.auto.matrixWorld); poser(devant.x, devant.y, devant.z, 0.9, ROUGE, 0.8 * f, HALO); }
    }
  }
  faisceaux.instanceMatrix.needsUpdate = true;
}

let vu = 0; // palier du turbo déjà montré
const roueArriere = c => { const l = moi.profil.caisse[0] / 2 - 0.55, e = moi.profil.caisse[2] / 2, p = moi.auto.position; return { x: p.x - moi.avant.x * l + moi.droite.x * c * e, y: p.y - 0.45, z: p.z - moi.avant.z * l + moi.droite.z * c * e }; };

// ---------- À chaque image ----------
const ordre = [];
function animerParticules(dt, camera) {
  if (dt > 0 && !partie.garage) soulever(dt, camera);
  const oeil = camera.position; n = 0; feux.length = 0; ordre.length = 0;
  for (const v of voitures) if (v.vie < 0.8) { // fumée claire, puis noire, puis les flammes : on voit qui achever
    if (Math.random() < dt * 45 * (1 - v.vie)) { // elle fume, puis elle brûle
      const feu = v.vie < 0.3 && Math.random() < 0.5;
      jeter(v.lieu, [hasard(1), 3, hasard(1)], feu ? '#ff7a1f' : v.vie < 0.5 ? '#2a2624' : '#9a938c', 0.4, feu ? 0.5 : 1.3, 0, 1.6);
    }
    if (v.vie < 0.3) feux.push([v.lieu.x, v.lieu.y + 1, v.lieu.z, 1.6 + Math.sin(monde.time * 17 + v.lieu.x) * 0.5]);
  }
  let cubes = 0;
  for (let i = eclats.length - 1; i >= 0; i--) {
    const e = eclats[i];
    if ((e.age += dt) > e.duree) {
      if (e.genre === FLAMME && e.taille > 0.5 && Math.random() < 0.5) Object.assign(e, { genre: FUMEE, couleur: '#1f1b19', age: 0, duree: 1 + Math.random(), taille: e.taille * 1.5, gonfle: 0.9, poids: -0.06, v: [e.v[0] * 0.3, 1.5, e.v[2] * 0.3] }); // le feu finit en fumée noire
      else { eclats.splice(i, 1); continue; }
    }
    e.v[1] -= pesanteur() * e.poids * dt;
    if (e.genre === FUMEE) { const f = 1 - Math.min(1, dt * 2); e.v[0] *= f; e.v[2] *= f; } // l'air la retient
    for (let k = 0; k < 3; k++) e.p[k] += e.v[k] * dt;
    const bas = sol(e.p[0], e.p[2], e.p[1]) + e.taille / 2;
    if (e.p[1] < bas) { e.p[1] = bas; e.v[1] *= -0.45; e.v[0] *= 0.7; e.v[2] *= 0.7; e.tour *= 0.6; }
    const loin = Math.hypot(e.p[0] - oeil.x, e.p[1] - oeil.y, e.p[2] - oeil.z), k = e.age / e.duree;
    if (e.genre === SOLIDE) {
      moule.position.set(...e.p); moule.rotation.set(e.age * e.tour, e.tour, e.age * e.tour * 0.7);
      moule.scale.setScalar(e.taille * Math.min(1, 3 * (1 - k)) * borne((loin - 2) / 4, 0, 1)); moule.updateMatrix();
      nuee.setMatrixAt(cubes, moule.matrix); nuee.setColorAt(cubes++, teinte(e.couleur));
    } else ordre.push([loin, e, k]);
  }
  nuee.count = cubes; nuee.instanceMatrix.needsUpdate = true; if (nuee.instanceColor) nuee.instanceColor.needsUpdate = true;
  for (const [loin, e, k] of ordre.sort((a, b) => b[0] - a[0])) { // du plus loin au plus près
    const t = e.taille * (1 + e.gonfle * e.age), pres = borne((loin - 2.5) / 7, 0, 1), c = teinte(e.couleur); // jamais en travers de la vue
    if (e.genre === FUMEE) poser(...e.p, t * 2.4, c, Math.min(1, k * 8) * (1 - k) * (CLAIR.has(e.couleur) ? 0.8 : 0.55) * Math.min(1, 0.6 / t) * borne((loin - 3) / 12, 0, 1), FUMEE, k, e.tour + e.age * 0.4);
    else if (e.genre === FLAMME) poser(...e.p, t * 2.3, c, Math.min(1, (1 - k) * 3) * pres, FLAMME, k, e.tour);
    else if (e.genre === ETINCELLE) poser(...e.p, e.taille, c, 1 - k * k, ETINCELLE, k, 0, e.v);
    else if (e.genre === CHARGE) poser(...e.p, 0.62 * (1 - 0.6 * k), c, 1, CHARGE);
    else poser(...e.p, t * 3.2, c, 1.3 * (1 - k), HALO);
  }
  if (moi.palier !== vu) { // un palier de plus : une gerbe de sa couleur
    if (moi.palier > vu) for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * Math.PI, u = moi.corps.velocity; jeter(roueArriere(i % 2 ? 1 : -1), [u.x * 0.8 + Math.cos(a) * 5, 2 + Math.random() * 4, u.z * 0.8 + Math.sin(a) * 5], PALIERS[moi.palier].couleur, 0.17, 0.5); }
    vu = moi.palier;
  }
  if (vu) for (const c of [-1, 1]) { // tant que le turbo est prêt, les roues arrière brûlent de sa couleur
    const p = roueArriere(c), couleur = teinte(PALIERS[vu].couleur), bat = 0.85 + 0.15 * Math.sin(monde.time * 30 + c);
    poser(p.x, p.y, p.z, 2.6 + vu * 0.5, couleur, 0.8, HALO); poser(p.x, p.y, p.z, (0.7 + vu * 0.15) * bat, couleur, 1, CHARGE);
  }
  flammes.forEach((f, i) => { // la traînée du Brasier
    const fort = Math.min(1, f.reste, (6.2 - f.reste) * 4) * borne((Math.hypot(oeil.x - f.x, oeil.z - f.z) - 3) / 6, 0, 1), a = (monde.time * 1.6 + i * 0.37) % 1;
    for (const d of [0, 0.5]) { const k = (a + d) % 1; poser(f.x + Math.sin(i * 7 + d * 9) * 0.3, f.y + 0.4 + k * 1.5, f.z, 2.1 - k * 0.9, ORANGE, fort * Math.min(1, k * 6, (1 - k) * 3), FLAMME, k * 0.8, i + d); }
    if (i % 3 === 0) { poser(f.x, f.y + 0.8, f.z, 7, ORANGE, 0.16 * fort * R.volumes, HALO); if (i % 9 === 0) feux.push([f.x, f.y + 1, f.z, 1.5 * fort]); }
  });
  for (let i = brasiers.length - 1; i >= 0; i--) {
    const b = brasiers[i]; if ((b.age += dt) > 0.9) { brasiers.splice(i, 1); continue; }
    const f = (1 - b.age / 0.9) ** 2; feux.push([b.x, b.y, b.z, b.force * f]); poser(b.x, b.y, b.z, 7 + b.force * 1.3, ORANGE, 0.75 * f * R.volumes, HALO);
  }
  feux.sort((a, b) => b[3] / (1 + (b[0] - oeil.x) ** 2 + (b[2] - oeil.z) ** 2) - a[3] / (1 + (a[0] - oeil.x) ** 2 + (a[2] - oeil.z) ** 2));
  communs.feux.value.forEach((f, i) => feux[i] ? f.set(...feux[i]) : f.set(0, 0, 0, 0));
  eclairerDevant(camera);
  carre.instanceCount = n; for (const c of champs) { c.clearUpdateRanges(); c.addUpdateRange(0, n * 4); c.needsUpdate = true; }
  voile.visible = n > 0; voile.material.uniforms.temps.value = faisceaux.material.uniforms.temps.value = monde.time;
}

export { eclats, jeter, teinte, animerParticules };
