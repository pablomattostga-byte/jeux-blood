// L'image : la lumière, le ciel, la brume et l'étalonnage, tirés de l'ambiance du circuit. Chaque couche se règle ou se coupe au curseur.
import * as THREE from 'three';
import { AMBIANCES } from './ambiances.js';
import { R, carte, etat, hauteur, moi, partie } from './regles.js';

const REFLETANTS = ['glace']; // revêtements qui renvoient la scène même au sec

// ombre : finesse et adoucissement (0 = bords nets) ; portee : demi-largeur couverte (m) ; ciel : finesse ; post : points de mesure de l'occlusion et du flou (0 = aucun post-traitement)
const QUALITES = [
  { ombre: 1024, doux: 0, portee: 26, ciel: 256 },
  { ombre: 2048, doux: 1.8, portee: 36, ciel: 512, reflets: true, relief: true, lampes: true },
  { ombre: 2048, doux: 1.8, portee: 36, ciel: 512, reflets: true, relief: true, lampes: true, post: 6, lissage: 2 },
  { ombre: 3072, doux: 2.6, portee: 50, ciel: 1024, reflets: true, relief: true, lampes: true, post: 10, lissage: 4, miroir: true, rayons: true },
];
const etage = { rang: 0, phares: 0 }; // ce qui est vraiment actif : qualité du moment et curseurs réunis

// ---------- Ce que tous les matériaux partagent : brume et étalonnage se calculent dans la même passe que la scène ----------
const communs = {
  horizon: { value: new THREE.Color() }, lueurSoleil: { value: new THREE.Color() }, versSoleil: { value: new THREE.Vector3(0, 1, 0) }, halo: { value: 0 }, brume: { value: 250 },
  contraste: { value: 1 }, saturation: { value: 1 }, ombres: { value: new THREE.Vector3(1, 1, 1) }, clartes: { value: new THREE.Vector3(1, 1, 1) }, cinema: { value: 1 }, cadre: { value: new THREE.Vector2(1, 1) },
  relief: { value: 1 }, mouille: { value: 0 }, manteau: { value: 0 }, manteauCouleur: { value: new THREE.Color() }, lueurDirecte: { value: new THREE.Color() }, jourCouleur: { value: new THREE.Color() },
  phareLieu: { value: new THREE.Vector3() }, phareSens: { value: new THREE.Vector3(1, 0, 0) }, phareForce: { value: 0 }, feux: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
  miroir: { value: null }, miroirVers: { value: new THREE.Matrix4() }, miroirHaut: { value: 0 },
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
  uniforms: { ...communs, haut: { value: new THREE.Color() }, sol: { value: new THREE.Color() }, disque: { value: 1 }, etoiles: { value: 0 }, couvert: { value: 0 }, nuageClair: { value: new THREE.Color() }, nuageSombre: { value: new THREE.Color() }, crete: { value: new THREE.Color() }, cretes: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec3 vSens; void main() { vSens = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
  fragmentShader: /* glsl */`
    varying vec3 vSens; ${AIR}
    uniform vec3 haut, sol, nuageClair, nuageSombre, crete; uniform float disque, etoiles, couvert; uniform vec2 cretes;
    float hasard( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
    float bruit( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f *= f * ( 3. - 2. * f ); return mix( mix( hasard( i ), hasard( i + vec2( 1, 0 ) ), f.x ), mix( hasard( i + vec2( 0, 1 ) ), hasard( i + 1. ), f.x ), f.y ); }
    float flou( vec2 p ) { float s = 0., a = 0.5; for ( int i = 0; i < 5; i ++ ) { s += a * bruit( p ); p = p * 2.03 + 17.; a *= 0.5; } return s; }
    void main() {
      vec3 v = normalize( vSens ), fond = air( v ), c = mix( fond, haut + lueurSoleil * halo * 0.25 * pow( max( dot( v, versSoleil ), 0. ), 12. ), pow( clamp( v.y, 0., 1. ), 0.55 ) );
      if ( v.y > 0. ) {
        vec2 e = v.xz / ( v.y + 0.6 ) * 90.; float tire = hasard( floor( e ) ); // étoiles
        c += etoiles * step( 0.985, tire ) * ( 1. - smoothstep( 0., 0.35, length( fract( e ) - 0.5 ) ) ) * fract( tire * 977. ) * smoothstep( 0.05, 0.3, v.y );
        float d = dot( v, versSoleil ); c += lueurSoleil * disque * ( 9. * smoothstep( 0.99935, 0.9997, d ) + 0.6 * pow( max( d, 0. ), 400. ) );
        vec2 p = v.xz / ( v.y + 0.16 ) * 1.3; // nuages, éclairés du côté du soleil
        float n = flou( p ), masse = smoothstep( 0.72 - 0.5 * couvert, 0.95 - 0.45 * couvert, n ), jourNuage = clamp( 0.55 + 3. * ( n - flou( p + versSoleil.xz * 0.22 ) ), 0., 1. );
        c = mix( c, mix( nuageSombre, nuageClair + lueurSoleil * 0.25 * pow( max( d, 0. ), 6. ), jourNuage ), masse * 0.9 * smoothstep( 0.02, 0.22, v.y ) );
      }
      vec2 cap = normalize( v.xz ); // trois rangs de relief, de plus en plus pâles
      for ( int i = 2; i >= 0; i -- ) {
        float k = float( i ), b = flou( cap * ( 3.2 + 1.7 * k ) + 11. * k ), plat = smoothstep( 0.42, 0.5, b ) * 0.55 + 0.12 * bruit( cap * 40. + k );
        float h = cretes.x * ( 0.5 + 0.35 * k ) * mix( b * 1.5, plat * 1.4, cretes.y );
        c = mix( c, mix( crete, fond, 0.42 + 0.2 * k ), smoothstep( h + 0.002, h - 0.002, v.y ) );
      }
      c = mix( c, mix( fond, sol, ( 1. - smoothstep( - 0.35, 0., v.y ) ) ), ( 1. - smoothstep( - 0.012, 0.012, v.y ) ) );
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

// ---------- Post-traitement : la scène va dans une image pleine gamme avec sa profondeur, puis occlusion, flou et étalonnage ----------
const LIRE = `uniform sampler2D profondeur; uniform mat4 deplier; varying vec2 vUv;
  vec3 lieu( vec2 uv ) { vec2 t = vec2( textureSize( profondeur, 0 ) ); uv = ( floor( uv * t + 0.25 ) + 0.5 ) / t; vec4 p = deplier * vec4( vec3( uv, texture2D( profondeur, uv ).x ) * 2. - 1., 1. ); return p.xyz / p.w; }
  float trame( vec2 p ) { return fract( dot( p, vec2( 0.75488, 0.56984 ) ) ); }\n`;
const plat = (fragmentShader, uniforms, defines) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, fog: false, defines, uniforms: { profondeur: { value: null }, deplier: { value: new THREE.Matrix4() }, ...uniforms }, vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0., 1. ); }', fragmentShader: LIRE + fragmentShader });
const occlure = plat(/* glsl */`uniform float echelle, aspect;
  void main() { // à quel point le voisinage bouche le ciel de ce point
    vec3 p = lieu( vUv ), n = normalize( cross( dFdx( p ), dFdy( p ) ) ); float s = 0., tour = trame( gl_FragCoord.xy ) * 6.283, r = min( 0.11, 1.1 * echelle / - p.z );
    if ( p.z > - 90. ) for ( int i = 0; i < POINTS; i ++ ) {
      float k = float( i ) + 0.5, a = tour + k * 2.4; vec3 v = lieu( vUv + vec2( cos( a ) / aspect, sin( a ) ) * r * sqrt( k / float( POINTS ) ) ) - p;
      float d2 = dot( v, v ); s += max( 0., dot( v, n ) + p.z * 0.0015 - 0.02 ) / ( d2 + 0.06 ) * ( 1. - smoothstep( 0.8, 2.6, d2 ) );
    }
    gl_FragColor = vec4( max( 0., 1. - 1.5 * s / float( POINTS ) ), p.z, 0., 1. );
  }`, { echelle: { value: 1 }, aspect: { value: 1 } }, { POINTS: 6 });
const finir = plat(/* glsl */`
  uniform sampler2D scene, ao; uniform vec2 pas, soleilEcran; uniform mat4 avantVers, autoVers; uniform vec3 boite, lueurSoleil; uniform float voile, filer, ouverture, rayons;
  bool mienne( vec2 uv, float z ) { vec4 q = autoVers * vec4( vec3( uv, z ) * 2. - 1., 1. ); return all( lessThan( abs( q.xyz / q.w ), boite ) ); }
  void main() {
    float z = texture2D( profondeur, vUv ).x, zv = lieu( vUv ).z; vec3 c = texture2D( scene, vUv ).rgb;
    if ( filer > 0. && ! mienne( vUv, z ) ) { // flou : là où ce point était à l'image d'avant ; ma voiture reste nette
      vec4 q = avantVers * vec4( vec3( vUv, z ) * 2. - 1., 1. ); vec2 v = ( vUv - ( q.xy / q.w * 0.5 + 0.5 ) ) * filer * ouverture; float l = length( v ); v *= min( 1., 0.045 / max( l, 1e-5 ) ) * smoothstep( 0.06, 0.42, length( vUv - vec2( 0.5, 0.52 ) ) );
      if ( dot( v, v ) > 1e-7 ) { float poids = 1., t = trame( gl_FragCoord.xy ) - 0.5;
        for ( int i = 1; i < POINTS; i ++ ) { vec2 uv = vUv - v * ( ( float( i ) + t ) / float( POINTS ) ); if ( ! mienne( uv, texture2D( profondeur, uv ).x ) ) { c += texture2D( scene, uv ).rgb; poids += 1.; } }
        c /= poids; }
    }
    if ( voile > 0. && z < 1. ) { float s = 0., w = 0.; // les quatre voisins effacent la trame, sans déborder d'un objet à l'autre
      for ( int i = 0; i < 4; i ++ ) { vec2 a = texture2D( ao, vUv + ( vec2( i & 1, i >> 1 ) * 2. - 1. ) * pas ).rg; float k = 1. / ( 0.04 + abs( a.g - zv ) ); s += a.r * k; w += k; }
      c *= mix( 1., s / w, voile * smoothstep( - 90., - 40., zv ) ); }
    #ifdef RAYONS
    if ( rayons > 0. ) { float s = 0.; vec2 v = ( soleilEcran - vUv ) / 14.; for ( int i = 0; i < 12; i ++ ) s += step( 1., texture2D( profondeur, vUv + v * ( float( i ) + trame( gl_FragCoord.xy ) ) ).x ); // rayons : le ciel visible en allant vers le soleil
      c += lueurSoleil * rayons * s / 12. * ( 1. - smoothstep( 0., 1.1, length( soleilEcran - vUv ) ) ); }
    #endif
    gl_FragColor = vec4( c, 1. );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`, { scene: { value: null }, ao: { value: null }, pas: { value: new THREE.Vector2() }, soleilEcran: { value: new THREE.Vector2() }, avantVers: { value: new THREE.Matrix4() }, autoVers: { value: new THREE.Matrix4() }, boite: { value: new THREE.Vector3() }, voile: { value: 0 }, filer: { value: 0 }, ouverture: { value: 1 }, rayons: { value: 0 } }, { POINTS: 6 });
const ecran = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), finir), cadreur = new THREE.Camera(), toile = new THREE.Scene().add(ecran);
ecran.frustumCulled = false;
const pleineGamme = ['EXT_color_buffer_float', 'EXT_color_buffer_half_float'].some(e => rendu.extensions.has(e)); // sans cela, pas de post-traitement ni de miroir
let entiere = null, demie = null, glace = null, duree = 1 / 60;
const vp = new THREE.Matrix4(), vpAvant = new THREE.Matrix4(), inverse = new THREE.Matrix4(), astre = new THREE.Vector3(), derriere = new THREE.Vector3();
function preparer() { // les images intermédiaires, à la taille de l'écran
  const { x, y } = communs.cadre.value;
  if (entiere?.width === x && entiere.height === y && entiere.samples === qualite.lissage) return;
  entiere?.dispose(); entiere?.depthTexture.dispose(); demie?.dispose();
  entiere = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, samples: qualite.lissage, depthTexture: new THREE.DepthTexture(x, y) });
  demie = new THREE.WebGLRenderTarget(x >> 1, y >> 1, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter });
}
function passe(materiau, cible) { ecran.material = materiau; rendu.setRenderTarget(cible); rendu.render(toile, cadreur); }
function rendre(camera) {
  rendu.getDrawingBufferSize(communs.cadre.value);
  if (etage.miroir) refleter(camera);
  const occlusion = R.occlusion, flou = R.flou * (partie.garage ? 0 : 1);
  if (!qualite.post || !pleineGamme || !(occlusion || flou || (qualite.rayons && R.volumes))) { rendu.setRenderTarget(null); rendu.render(scene, camera); entiere?.dispose(); demie?.dispose(); entiere?.depthTexture.dispose(); entiere = demie = null; return; }
  preparer();
  rendu.setRenderTarget(entiere); rendu.render(scene, camera);
  const a = occlure.uniforms, f = finir.uniforms; a.profondeur.value = f.profondeur.value = entiere.depthTexture; a.deplier.value.copy(camera.projectionMatrixInverse); f.deplier.value = a.deplier.value;
  if (occlusion) { a.echelle.value = camera.projectionMatrix.elements[5] / 2; a.aspect.value = camera.aspect; passe(occlure, demie); }
  vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); inverse.copy(vp).invert();
  f.avantVers.value.multiplyMatrices(vpAvant, inverse); vpAvant.copy(vp);
  f.autoVers.value.copy(moi.auto.matrixWorld).invert().multiply(inverse); const [l, h, e] = moi.profil.caisse; f.boite.value.set(l / 2 + 0.5, h + moi.profil.cabine[1] + 0.3, e / 2 + 0.45);
  f.scene.value = entiere.texture; f.ao.value = demie.texture; f.pas.value.set(1 / demie.width, 1 / demie.height);
  f.voile.value = occlusion; f.filer.value = flou; f.ouverture.value = 0.55 * Math.min(1.5, 1 / 60 / duree) * (1 + (moi.turbo > 0 ? 0.6 : 0) + Math.min(1, etat.secousse) * 0.6);
  astre.copy(camera.position).addScaledVector(communs.versSoleil.value, 300).project(camera); camera.getWorldDirection(derriere);
  f.soleilEcran.value.set(astre.x / 2 + 0.5, astre.y / 2 + 0.5); f.rayons.value = R.volumes * communs.halo.value * 0.5 * Math.max(0, derriere.dot(communs.versSoleil.value)) ** 2;
  passe(finir, null);
}

// ---------- Miroir : la scène vue d'en dessous, au niveau du sol sous la voiture ; flaques et glace y lisent leur reflet ----------
const jumelle = new THREE.PerspectiveCamera(), coupe = new THREE.Plane(), tranche = new THREE.Vector4(), vise = new THREE.Vector3(), caches = []; // caches : ce qui ne se reflète pas (le sol)
function refleter(camera) {
  const p = moi.auto.position, h = communs.miroirHaut.value = hauteur(p.x, p.z), { x, y } = communs.cadre.value; camera.updateMatrixWorld();
  if (glace?.width !== x >> 1 || glace.height !== y >> 1) { glace?.dispose(); glace = new THREE.WebGLRenderTarget(x >> 1, y >> 1, { type: THREE.HalfFloatType }); communs.miroir.value = glace.texture; }
  camera.getWorldDirection(vise).add(camera.position); jumelle.up.set(0, 1, 0).applyQuaternion(camera.quaternion); jumelle.up.y *= -1;
  jumelle.position.copy(camera.position); jumelle.position.y = 2 * h - camera.position.y; vise.y = 2 * h - vise.y; jumelle.lookAt(vise);
  jumelle.updateMatrixWorld(); jumelle.projectionMatrix.copy(camera.projectionMatrix);
  communs.miroirVers.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(jumelle.projectionMatrix).multiply(jumelle.matrixWorldInverse);
  coupe.set(jumelle.up.set(0, 1, 0), -h + 0.1).applyMatrix4(jumelle.matrixWorldInverse); tranche.set(coupe.normal.x, coupe.normal.y, coupe.normal.z, coupe.constant); // rien de ce qui est sous l'eau
  const m = jumelle.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(tranche.x) + m[8]) / m[0], (Math.sign(tranche.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
  tranche.multiplyScalar(2 / tranche.dot(q)); m[2] = tranche.x; m[6] = tranche.y; m[10] = tranche.z + 1; m[14] = tranche.w;
  const auto = rendu.shadowMap.autoUpdate; rendu.shadowMap.autoUpdate = false; 
  for (const c of caches) c.visible = false;
  communs.miroir.value = null; rendu.setRenderTarget(glace); rendu.render(scene, jumelle); communs.miroir.value = glace.texture;
  for (const c of caches) c.visible = true;
  rendu.shadowMap.autoUpdate = auto;
}

// ---------- Appliquer l'ambiance et la qualité quand elles changent, suivre la voiture à chaque image ----------
const cote = new THREE.Vector3(), dessus = new THREE.Vector3(), centre = new THREE.Vector3(), rad = THREE.MathUtils.degToRad;
let fait = '', qualite = QUALITES[0], ambiance, allege = 0, choisie = R.qualite;
const alleger = n => R.qualite - allege - n in QUALITES && (allege += n, true); // pour la boucle, quand le téléphone peine ; false s'il n'y a pas plus bas
function eclairer(regard, dt, changer) { // changer : prévient que les matières doivent être refaites
  if (choisie !== R.qualite) { choisie = R.qualite; allege = 0; }
  duree = Math.max(0.004, dt);
  const nom = Object.keys(AMBIANCES)[R.ambiance - 1] ?? carte.ambiance, q = Math.max(0, R.qualite - allege), niveau = QUALITES[q], eau = Math.max(AMBIANCES[nom].pluie ?? 0, carte.eau ?? 0), luisant = eau > 0 || REFLETANTS.includes(carte.revetement);
  Object.assign(etage, { rang: q, reflets: !!niveau.reflets && R.reflets > 0, relief: !!niveau.relief && R.relief > 0, lampes: !!niveau.lampes && R.volumes > 0, miroir: pleineGamme && !!niveau.miroir && R.miroirs > 0 && luisant, phares: AMBIANCES[nom].phares ?? 0 });
  etage.solRiche = etage.reflets && (luisant || q > 2);
  const cle = [nom, carte.nom, R.ombres, ...Object.values(etage)].join();
  if (cle !== fait) {
    fait = cle; qualite = niveau; ambiance = AMBIANCES[nom];
    const { soleil: s, voute: v, jour: j, lointain: l, nuages: n, image: i } = ambiance, u = voute.uniforms;
    communs.versSoleil.value.set(Math.cos(rad(s.cap)) * Math.cos(rad(s.hauteur)), Math.sin(rad(s.hauteur)), -Math.sin(rad(s.cap)) * Math.cos(rad(s.hauteur)));
    communs.lueurSoleil.value.set(s.couleur); communs.horizon.value.set(v.horizon); communs.halo.value = v.halo; communs.brume.value = ambiance.brume;
    u.haut.value.set(v.haut); u.sol.value.set(v.sol); u.etoiles.value = ambiance.etoiles;
    u.couvert.value = n[0]; u.nuageClair.value.set(n[1]); u.nuageSombre.value.set(n[2]); u.crete.value.set(l[0]); u.cretes.value.set(l[1], l[2]);
    soleil.color.set(s.couleur); soleil.intensity = s.force; jour.color.set(j[0]); jour.groundColor.set(j[1]); jour.intensity = j[2];
    communs.contraste.value = i[1]; communs.saturation.value = i[2]; communs.ombres.value.fromArray(i[3]); communs.clartes.value.fromArray(i[4]);
    communs.lueurDirecte.value.set(s.couleur).multiplyScalar(s.force / Math.PI); communs.jourCouleur.value.set(j[0]).lerp(u.sol.value.set(j[1]), 0.4).multiplyScalar(j[2] / Math.PI); u.sol.value.set(v.sol);
    communs.mouille.value = eau; communs.manteau.value = ambiance.manteau?.[1] ?? 0; communs.manteauCouleur.value.set(ambiance.manteau?.[0] ?? '#fff');
    peindreCiel(qualite.ciel, etage.reflets);
    for (const m of [occlure, finir]) { m.defines.POINTS = qualite.post || 1; if (qualite.rayons) m.defines.RAYONS = ''; else delete m.defines.RAYONS; m.needsUpdate = true; }
    if (!etage.miroir) { glace?.dispose(); glace = null; communs.miroir.value = null; }
    const o = soleil.shadow, p = qualite.portee;
    rendu.shadowMap.enabled = soleil.castShadow = !!R.ombres; rendu.shadowMap.type = qualite.doux ? THREE.PCFShadowMap : THREE.BasicShadowMap;
    o.map?.dispose(); o.map = null; o.mapSize.setScalar(qualite.ombre); o.radius = qualite.doux;
    Object.assign(o.camera, { left: -p, right: p, top: p, bottom: -p, near: 1, far: 190 }); o.camera.updateProjectionMatrix();
    cote.set(0, 1, 0).cross(communs.versSoleil.value).normalize(); dessus.crossVectors(communs.versSoleil.value, cote);
    changer();
    scene.traverse(x => { if (x.material) x.material.needsUpdate = true; });
  }
  rendu.toneMappingExposure = ambiance.image[0] * R.luminosite; communs.cinema.value = R.cinema; scene.environmentIntensity = R.reflets; communs.relief.value = R.relief;
  // la zone d'ombre est surtout devant la voiture ; elle avance par pas d'un point d'ombre, sinon les bords scintillent
  centre.copy(moi.auto.position).addScaledVector(regard, partie.garage ? 0 : qualite.portee * 0.6);
  const grain = 2 * qualite.portee / qualite.ombre;
  for (const axe of [cote, dessus]) { const d = centre.dot(axe); centre.addScaledVector(axe, Math.round(d / grain) * grain - d); }
  soleil.target.position.copy(centre); soleil.position.copy(centre).addScaledVector(communs.versSoleil.value, 90);
}

export { scene, rendu, communs, etage, caches, eclairer, alleger, rendre };
