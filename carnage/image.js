// L'image : la lumière, le ciel, la brume et l'étalonnage, tirés de l'ambiance du circuit. Chaque couche se règle ou se coupe au curseur.
import * as THREE from 'three';
import { AMBIANCES } from './ambiances.js';
import { R, carte, moi, partie } from './regles.js';

// ombre : finesse et adoucissement (0 = bords nets) ; portee : demi-largeur couverte (m) ; ciel : finesse
const QUALITES = [
  { ombre: 1024, doux: 0, portee: 26, ciel: 256, reflets: false },
  { ombre: 2048, doux: 1.8, portee: 36, ciel: 512, reflets: true },
  { ombre: 3072, doux: 2.6, portee: 50, ciel: 1024, reflets: true },
];

// ---------- Ce que tous les matériaux partagent : brume et étalonnage se calculent dans la même passe que la scène ----------
const communs = {
  horizon: { value: new THREE.Color() }, lueurSoleil: { value: new THREE.Color() }, versSoleil: { value: new THREE.Vector3(0, 1, 0) }, halo: { value: 0 }, brume: { value: 250 },
  contraste: { value: 1 }, saturation: { value: 1 }, ombres: { value: new THREE.Vector3(1, 1, 1) }, clartes: { value: new THREE.Vector3(1, 1, 1) }, cinema: { value: 1 }, cadre: { value: new THREE.Vector2(1, 1) },
};
THREE.Material.prototype.onBeforeCompile = function (shader) { Object.assign(shader.uniforms, communs); };
const AIR = /* glsl */`
uniform vec3 horizon, lueurSoleil, versSoleil; uniform float halo;
vec3 air(vec3 sens) { // la couleur de l'air au loin : l'horizon, plus chaud du côté du soleil
  float d = max(dot(vec3(sens.x, max(sens.y, 0.), sens.z), versSoleil), 0.), d5 = d * d; d5 *= d5 * d; float d40 = d5 * d5; d40 *= d40; d40 *= d40;
  return horizon + lueurSoleil * halo * (0.35 * d5 + 0.5 * d40); // puissances 5 et 40
}`;
Object.assign(THREE.ShaderChunk, {
  fog_pars_vertex: '#ifdef USE_FOG\nvarying vec3 vRayon;\n#endif',
  fog_vertex: '#ifdef USE_FOG\nvRayon = ( vec4( mvPosition.xyz, 0. ) * viewMatrix ).xyz;\n#endif',
  fog_pars_fragment: `#ifdef USE_FOG\nvarying vec3 vRayon; uniform float brume;\n${AIR}\n#endif`,
  fog_fragment: '',
  // la brume avant l'étalonnage, pour que le décor lointain se fonde exactement dans le ciel
  tonemapping_fragment: `#ifdef USE_FOG
    float trajet = length( vRayon ), loin = trajet / brume;
    gl_FragColor.rgb = mix( gl_FragColor.rgb, air( vRayon / trajet ), 1. - exp( - 3. * loin * loin * loin ) );
  #endif
  ${THREE.ShaderChunk.tonemapping_fragment}`,
  tonemapping_pars_fragment: THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
    uniform float contraste, saturation, cinema; uniform vec3 ombres, clartes; uniform vec2 cadre;
    vec3 CustomToneMapping( vec3 color ) {
      vec3 brut = clamp( color * toneMappingExposure * 0.8, 0., 1. ), c = ACESFilmicToneMapping( color );
      c = pow( max( c, 0. ) / 0.2, vec3( contraste ) ) * 0.2;
      float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      c = mix( vec3( l ), c, saturation ) * mix( ombres, clartes, smoothstep( 0., 0.5, l ) );
      vec2 bord = gl_FragCoord.xy / cadre - 0.5;
      c *= 1. - 0.55 * dot( bord, bord ); // les coins un peu plus sombres
      c = mix( brut, c, cinema ) + ( fract( 52.98 * fract( dot( gl_FragCoord.xy, vec2( 0.0671, 0.00584 ) ) ) ) - 0.5 ) / 400.; // ce grain évite les bandes dans le ciel
      return clamp( c, 0., 1. );
    }`),
  // l'ambiance vient de la lumière du jour ; le ciel ne sert qu'aux reflets
  lights_fragment_maps: THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', ''),
  // l'ombre s'efface au bord de la zone couverte, au lieu d'apparaître d'un coup
  shadowmap_pars_fragment: THREE.ShaderChunk.shadowmap_pars_fragment.replace('return mix( 1.0, shadow, shadowIntensity );', 'vec2 rive = min( shadowCoord.xy, 1. - shadowCoord.xy ); return mix( 1.0, shadow, shadowIntensity * smoothstep( 0., 0.12, min( rive.x, rive.y ) ) );'),
});

const rendu = new THREE.WebGLRenderer({ antialias: true });
rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
rendu.toneMapping = THREE.CustomToneMapping;
const scene = new THREE.Scene(), jour = new THREE.HemisphereLight(), soleil = new THREE.DirectionalLight();
scene.fog = new THREE.Fog(); // seulement pour que les matériaux calculent la brume
soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.09;
scene.add(jour, soleil, soleil.target);

// ---------- Le ciel : calculé une fois par ambiance sur les six faces d'un cube, puis simplement lu ----------
const voute = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
  uniforms: { ...communs, haut: { value: new THREE.Color() }, sol: { value: new THREE.Color() }, disque: { value: 1 }, etoiles: { value: 0 }, couvert: { value: 0 }, nuageClair: { value: new THREE.Color() }, nuageSombre: { value: new THREE.Color() }, crete: { value: new THREE.Color() }, relief: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec3 vSens; void main() { vSens = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
  fragmentShader: /* glsl */`
    varying vec3 vSens; ${AIR}
    uniform vec3 haut, sol, nuageClair, nuageSombre, crete; uniform float disque, etoiles, couvert; uniform vec2 relief;
    float hasard( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
    float bruit( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3. - 2. * f ); return mix( mix( hasard( i ), hasard( i + vec2( 1, 0 ) ), f.x ), mix( hasard( i + vec2( 0, 1 ) ), hasard( i + 1. ), f.x ), f.y ); }
    float flou( vec2 p ) { float s = 0., a = 0.5; for ( int i = 0; i < 5; i ++ ) { s += a * bruit( p ); p = p * 2.03 + 17.; a *= 0.5; } return s; }
    void main() {
      vec3 v = normalize( vSens ), fond = air( v ), c = mix( fond, haut + lueurSoleil * halo * 0.25 * pow( max( dot( v, versSoleil ), 0. ), 12. ), pow( clamp( v.y, 0., 1. ), 0.55 ) );
      if ( v.y > 0. ) {
        vec2 e = v.xz / ( v.y + 0.6 ) * 90.; float tire = hasard( floor( e ) ); // étoiles
        c += etoiles * step( 0.985, tire ) * smoothstep( 0.35, 0., length( fract( e ) - 0.5 ) ) * fract( tire * 977. ) * smoothstep( 0.05, 0.3, v.y );
        float d = dot( v, versSoleil ); c += lueurSoleil * disque * ( 9. * smoothstep( 0.99935, 0.9997, d ) + 0.6 * pow( max( d, 0. ), 400. ) );
        vec2 p = v.xz / ( v.y + 0.16 ) * 1.3; // nuages, éclairés du côté du soleil
        float n = flou( p ), masse = smoothstep( 0.72 - 0.5 * couvert, 0.95 - 0.45 * couvert, n ), jourNuage = clamp( 0.55 + 3. * ( n - flou( p + versSoleil.xz * 0.22 ) ), 0., 1. );
        c = mix( c, mix( nuageSombre, nuageClair + lueurSoleil * 0.25 * pow( max( d, 0. ), 6. ), jourNuage ), masse * 0.9 * smoothstep( 0.02, 0.22, v.y ) );
      }
      vec2 cap = normalize( v.xz ); // trois rangs de relief, de plus en plus pâles
      for ( int i = 2; i >= 0; i -- ) {
        float k = float( i ), b = flou( cap * ( 3.2 + 1.7 * k ) + 11. * k ), plat = smoothstep( 0.42, 0.5, b ) * 0.55 + 0.12 * bruit( cap * 40. + k );
        float h = relief.x * ( 0.5 + 0.35 * k ) * mix( b * 1.5, plat * 1.4, relief.y );
        c = mix( c, mix( crete, fond, 0.42 + 0.2 * k ), smoothstep( h + 0.002, h - 0.002, v.y ) );
      }
      c = mix( c, mix( fond, sol, smoothstep( 0., - 0.35, v.y ) ), smoothstep( 0.012, - 0.012, v.y ) );
      gl_FragColor = vec4( c, 1. );
    }`,
});
const bulle = new THREE.Scene().add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), voute)), filtre = new THREE.PMREMGenerator(rendu);
let fonds = [];
function peindreCiel(finesse, reflets) {
  for (const f of fonds.splice(0)) f.dispose();
  const cube = (taille, disque) => {
    const toile = new THREE.WebGLCubeRenderTarget(taille, { type: THREE.HalfFloatType });
    voute.uniforms.disque.value = disque; new THREE.CubeCamera(0.1, 10, toile).update(rendu, bulle);
    return toile;
  };
  fonds.push(cube(finesse, 1)); scene.background = fonds[0].texture; scene.environment = null;
  if (!reflets) return;
  const petit = cube(128, 0), env = filtre.fromCubemap(petit.texture); petit.dispose(); // sans le disque : le soleil fait déjà son propre éclat
  fonds.push(env); scene.environment = env.texture;
}

// ---------- Appliquer l'ambiance et la qualité quand elles changent, suivre la voiture à chaque image ----------
const cote = new THREE.Vector3(), dessus = new THREE.Vector3(), centre = new THREE.Vector3(), rad = THREE.MathUtils.degToRad;
let fait = '', qualite, ambiance, allege = 0, choisie = R.qualite;
const alleger = n => R.qualite - allege - n in QUALITES && (allege += n, true); // pour la boucle, quand le téléphone peine ; false s'il n'y a pas plus bas
function eclairer(regard, changer) { // changer : prévient que les carrosseries changent de matière
  if (choisie !== R.qualite) { choisie = R.qualite; allege = 0; }
  const nom = Object.keys(AMBIANCES)[R.ambiance - 1] ?? carte.ambiance, q = Math.max(0, R.qualite - allege), reflets = QUALITES[q].reflets && R.reflets > 0, cle = [nom, q, reflets, R.ombres].join();
  if (cle !== fait) {
    fait = cle; qualite = QUALITES[q]; ambiance = AMBIANCES[nom];
    const { soleil: s, voute: v, jour: j, lointain: l, nuages: n, image: i } = ambiance, u = voute.uniforms;
    communs.versSoleil.value.set(Math.cos(rad(s.cap)) * Math.cos(rad(s.hauteur)), Math.sin(rad(s.hauteur)), -Math.sin(rad(s.cap)) * Math.cos(rad(s.hauteur)));
    communs.lueurSoleil.value.set(s.couleur); communs.horizon.value.set(v.horizon); communs.halo.value = v.halo; communs.brume.value = ambiance.brume;
    u.haut.value.set(v.haut); u.sol.value.set(v.sol); u.etoiles.value = ambiance.etoiles;
    u.couvert.value = n[0]; u.nuageClair.value.set(n[1]); u.nuageSombre.value.set(n[2]); u.crete.value.set(l[0]); u.relief.value.set(l[1], l[2]);
    soleil.color.set(s.couleur); soleil.intensity = s.force; jour.color.set(j[0]); jour.groundColor.set(j[1]); jour.intensity = j[2];
    communs.contraste.value = i[1]; communs.saturation.value = i[2]; communs.ombres.value.fromArray(i[3]); communs.clartes.value.fromArray(i[4]);
    peindreCiel(qualite.ciel, reflets);
    const o = soleil.shadow, p = qualite.portee;
    rendu.shadowMap.enabled = soleil.castShadow = !!R.ombres; rendu.shadowMap.type = qualite.doux ? THREE.PCFShadowMap : THREE.BasicShadowMap;
    o.map?.dispose(); o.map = null; o.mapSize.setScalar(qualite.ombre); o.radius = qualite.doux;
    Object.assign(o.camera, { left: -p, right: p, top: p, bottom: -p, near: 1, far: 190 }); o.camera.updateProjectionMatrix();
    cote.set(0, 1, 0).cross(communs.versSoleil.value).normalize(); dessus.crossVectors(communs.versSoleil.value, cote);
    changer(reflets);
    scene.traverse(x => { if (x.material) x.material.needsUpdate = true; });
  }
  rendu.toneMappingExposure = ambiance.image[0] * R.luminosite; communs.cinema.value = R.cinema; scene.environmentIntensity = R.reflets;
  rendu.getDrawingBufferSize(communs.cadre.value);
  // la zone d'ombre est surtout devant la voiture ; elle avance par pas d'un point d'ombre, sinon les bords scintillent
  centre.copy(moi.auto.position).addScaledVector(regard, partie.garage ? 0 : qualite.portee * 0.6);
  const grain = 2 * qualite.portee / qualite.ombre;
  for (const axe of [cote, dessus]) { const d = centre.dot(axe); centre.addScaledVector(axe, Math.round(d / grain) * grain - d); }
  soleil.target.position.copy(centre); soleil.position.copy(centre).addScaledVector(communs.versSoleil.value, 90);
}

export { scene, rendu, eclairer, alleger };
