// Les matières : du bruit, du relief, de la rugosité et de la lumière qui traverse, ajoutés aux matériaux de Three.js. Tout se calcule, aucune image à charger.
import * as THREE from 'three';
import { communs, etage } from './image.js';

// Ce qu'on roule : deux teintes, rugosité, force des fissures, du grain (m) et de la poussière des bords. Un circuit en nomme un (`revetement`).
export const REVETEMENTS = {
  asphalte: { teintes: ['#5b585e', '#454249'], rugosite: 0.85, fissures: 1, grain: 1, poussiere: 0.8 },
  beton: { teintes: ['#62636a', '#4c4d55'], rugosite: 0.8, fissures: 0.8, grain: 0.5, poussiere: 0.45 },
  terre: { teintes: ['#7a5f45', '#654c37'], rugosite: 1, fissures: 0.15, grain: 1.6, poussiere: 1 },
  glace: { teintes: ['#a9c3d4', '#8fb0c6'], rugosite: 0.12, fissures: 0.9, grain: 0.15, poussiere: 0.5 },
};

// ---------- Une seule petite image de bruit, qui se répète sans couture : pente du grain (rouge, vert), taches (bleu), fissures (alpha) ----------
const T = 256;
function tisser() {
  const tirage = new Float32Array(4096).map((_, i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); });
  const au = (i, j, p, g) => tirage[((i % p + p) % p * 57 + (j % p + p) % p * 131 + g * 977) & 4095];
  const lisse = (x, y, p, g) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, a = f * f * (3 - 2 * f), b = h * h * (3 - 2 * h); return (au(i, j, p, g) * (1 - a) + au(i + 1, j, p, g) * a) * (1 - b) + (au(i, j + 1, p, g) * (1 - a) + au(i + 1, j + 1, p, g) * a) * b; };
  const somme = (x, y, p, n, g) => { let s = 0, a = 0.5, t = 0; for (let k = 0; k < n; k++) { s += a * lisse(x * p, y * p, p, g + k); t += a; p *= 2; a *= 0.55; } return s / t; };
  const grain = new Float32Array(T * T), px = new Uint8Array(T * T * 4), C = 7;
  for (let i = 0; i < T * T; i++) grain[i] = somme(i % T / T, (i / T | 0) / T, 16, 4, 9);
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    const x = i / T, y = j / T, o = (j * T + i) * 4, de = (a, b) => grain[(b + T) % T * T + (a + T) % T];
    px[o] = 128 + (de(i - 1, j) - de(i + 1, j)) * 700; px[o + 1] = 128 + (de(i, j - 1) - de(i, j + 1)) * 700;
    px[o + 2] = 255 * Math.min(1, Math.max(0, (somme(x, y, 4, 5, 3) - 0.25) * 2));
    const u = x * C + somme(x, y, 8, 3, 21) * 0.9, v = y * C + somme(x, y, 8, 3, 31) * 0.9; let un = 9, deux = 9; // fissures : là où deux cellules se touchent
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ci = Math.floor(u) + a, cj = Math.floor(v) + b, d = Math.hypot(ci + au(ci, cj, C, 41) - u, cj + au(ci, cj, C, 51) - v); if (d < un) { deux = un; un = d; } else if (d < deux) deux = d; }
    px[o + 3] = 255 * Math.max(0, 1 - (deux - un) / 0.07);
  }
  const t = new THREE.DataTexture(px, T, T); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
export const bruit = { value: tisser() };
const sable = { value: new THREE.Color('#a88763') }; // sable : ce qui salit les tôles
// les phares du joueur et les trois feux les plus proches éclairent ce qui les entoure, sans vraie lampe de Three.js
const TETE = () => `${etage.rang ? '' : '#define SOBRE\n'}${etage.relief ? '#define RELIEF\n' : ''}${etage.lampes ? '#define LAMPES\n' : ''}${etage.miroir ? '#define MIROIR\n' : ''}uniform sampler2D bruit; uniform float relief, mouille, manteau; uniform vec3 manteauCouleur, lueurDirecte;
#ifdef LAMPES
uniform vec3 phareLieu, phareSens; uniform float phareForce; uniform vec4 feux[ 3 ];
vec3 lampes( vec3 ici, vec3 n ) {
  vec3 s = vec3( 0. ), d = ici - phareLieu; float l = length( d ); d /= l;
  s += vec3( 1., 0.86, 0.62 ) * phareForce * smoothstep( 0.8, 0.97, dot( d, phareSens ) ) * smoothstep( 0.5, 4., l ) / ( 1. + l * l * 0.005 ) * max( dot( n, ( viewMatrix * vec4( - d, 0. ) ).xyz ) + 0.3, 0. );
  for ( int i = 0; i < 3; i ++ ) { vec3 v = feux[ i ].xyz - ici; float q = dot( v, v ); s += vec3( 1., 0.4, 0.1 ) * feux[ i ].w / ( 1. + q * 0.1 ) * max( dot( n, ( viewMatrix * vec4( v / sqrt( q + 0.01 ), 0. ) ).xyz ) + 0.2, 0. ); }
  return s;
}
#endif\n`;
const LAMPES = '#ifdef LAMPES\noutgoingLight += diffuseColor.rgb * lampes( vRayon + cameraPosition, normal );\n#endif\n';
const cle = nom => () => [nom, !etage.rang, etage.relief, etage.lampes, etage.miroir].join();
// bosses tirées d'une hauteur, sans coordonnées ni tangentes
const BOSSE = `vec3 bosseler( vec3 n, float h ) {
  vec3 x = dFdx( vViewPosition ), y = dFdy( vViewPosition ), a = cross( y, n ), b = cross( n, x ); float d = dot( x, a );
  vec3 r = abs( d ) * n + sign( d ) * ( dFdx( h ) * a + dFdy( h ) * b ); float l = dot( r, r ); return l > 1e-20 && l < 1e10 ? r / sqrt( l ) : n; // au ras des arêtes, le calcul peut déraper
}\n`;
const TRAVERSE = `{ // la lumière qui traverse : forte à contre-jour, douce sur les côtés
  vec3 versLui = ( viewMatrix * vec4( versSoleil, 0. ) ).xyz; float face = dot( normal, versLui ), contre = max( dot( - normalize( vViewPosition ), versLui ), 0. ); contre *= contre;
  outgoingLight += diffuseColor.rgb * lueurDirecte * translucide * ( 0.35 * contre * contre + 0.3 * ( clamp( ( face + 0.6 ) / 1.6, 0., 1. ) - max( face, 0. ) ) );
}\n`;
const remplacer = (texte, paires) => paires.reduce((s, [ou, quoi]) => s.replace(`#include <${ou}>`, quoi), texte);

// Les membres tournent autour de leur attache (os.xy), dans le sens de la marche. vie : le pas, l'ampleur, et l'attitude :
// 0 debout, 1 un corps qui vole, 2 au galop à quatre pattes (bras et jambes opposés), 3 accroché, qui martèle des deux bras
const MEMBRES = `attribute vec4 os; attribute vec3 vie, habit;
vec3 bouger( vec3 p, float lieu ) {
  float a = 0., s = sin( vie.x ), m = os.z;
  if ( m > 0.5 && vie.z > 1.5 ) {
    bool galop = vie.z < 2.5; float cote = mod( m, 2. ) < 0.5 ? 1. : - 1.;
    if ( m > 4.5 ) a = galop ? 1.1 + 0.12 * s : 0.45 + 0.2 * sin( vie.x * 2. );
    else if ( m > 2.5 ) a = galop ? - 0.7 * sin( vie.x + cote * 0.3 ) : mix( - 0.55, 1.5, smoothstep( 0., 1., 0.5 + 0.5 * s * cote ) );
    else {
      a = galop ? 1.75 + 0.7 * sin( vie.x - cote * 0.3 ) : 1.5 + cote * 0.25;
      if ( position.y < 0.5 ) { float k = - 1.25 * smoothstep( 0.5, 0.42, position.y ), x = cos( k ), y = sin( k ); vec2 g = vec2( 0.045, 0.46 ) * lieu, j = p.xy - g; p.xy = vec2( j.x * x - j.y * y, j.x * y + j.y * x ) + g; } // le genou plié
    }
  }
  else if ( m > 4.5 ) a = 0.13 * sin( vie.x * 0.5 ) + vie.z * 0.5; // la tête dodeline
  else if ( m > 2.5 ) a = ( m > 3.5 ? 1. : - 1. ) * s * 0.22 * vie.y + vie.z * ( m > 3.5 ? 1.1 : - 0.9 ); // les bras
  else if ( m > 0.5 ) { a = ( m > 1.5 ? 1. : - 1. ) * s * vie.y; a -= max( 0., - a ) * 0.0 + 0.9 * vie.y * smoothstep( 0.5, 0.3, position.y / os.y ) * max( 0., cos( vie.x ) * ( m > 1.5 ? 1. : - 1. ) ); } // les jambes, le genou plie quand elle revient
  else return p;
  vec2 o = os.xy * lieu, q = p.xy - o; float c = cos( a ), n = sin( a );
  return vec3( q.x * c - q.y * n + o.x, q.x * n + q.y * c + o.y, p.z );
}\n`;

// ---------- Objets, tôles, peaux : le même grain, posé d'après la forme de l'objet ----------
// echelle : répétitions par mètre ; force : contraste des taches ; bosse : relief (m) ; translucide : 0 à 1 ; tole : rugosité et métal lus par face, saleté, froissement
export function grener(materiau, { echelle = 0.35, force = 0.5, bosse = 0.02, translucide = 0, tole = false, vivant = false, ombre = false } = {}) { // vivant : les membres bougent ; ombre : seulement le mouvement, pour l'ombre portée
  const propres = { bruit, sable, echelle: { value: echelle }, force: { value: force }, bosse: { value: bosse }, translucide: { value: translucide }, froisse: { value: 0 } };
  materiau.froisse = propres.froisse;
  materiau.onBeforeCompile = s => {
    if (vivant) s.vertexShader = MEMBRES + remplacer(s.vertexShader, [['beginnormal_vertex', '#include <beginnormal_vertex>\nobjectNormal = bouger( objectNormal, 0. );'], ['begin_vertex', `#include <begin_vertex>\ntransformed = bouger( transformed, 1. );`], ['color_vertex', '#include <color_vertex>\nvColor *= mix( vec3( 1. ), habit, os.w );']]);
    if (ombre) return;
    Object.assign(s.uniforms, communs, propres);
    s.vertexShader = (tole ? 'attribute vec2 matiere; varying vec2 vMatiere;\n' : '') + 'varying vec3 vLieu, vFace;\n' + remplacer(s.vertexShader, [['project_vertex', `#include <project_vertex>\nvLieu = position; vFace = normal;${tole ? ' vMatiere = matiere;' : ''}`]]);
    s.fragmentShader = TETE() + (tole ? 'varying vec2 vMatiere;\n' : '') + 'varying vec3 vLieu, vFace; uniform float echelle, force, bosse, translucide, froisse; uniform vec3 sable;\n' + remplacer(s.fragmentShader, [
      ['clipping_planes_pars_fragment', '#include <clipping_planes_pars_fragment>\n' + BOSSE],
      ['color_fragment', `#include <color_fragment>
        vec3 cotes = abs( vFace ); vec2 plan = cotes.y > cotes.x && cotes.y > cotes.z ? vLieu.xz : cotes.x > cotes.z ? vLieu.zy : vLieu.xy;
        vec4 fin = texture2D( bruit, plan * echelle );
        #ifdef SOBRE // basse qualité : moitié moins de lectures
          vec4 large = fin;
        #else
          vec4 large = texture2D( bruit, plan * echelle * 0.23 + 0.37 );
        #endif
        float tache = fin.b * 0.55 + large.b * 0.45 - 0.5, sale = 0.;
        ${tole ? `sale = vMatiere.x < 0.1 ? 0. : ( 1. - smoothstep( - 0.55, 0.05, vLieu.y - tache * 1.1 ) ) * 0.75;
        tache *= 0.35 + froisse; diffuseColor.rgb = mix( diffuseColor.rgb * ( 1. + tache * force ), sable, sale );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.1, 0.045, 0.02 ), froisse * smoothstep( 0.5, 0.75, large.b ) * 0.8 ); // rouille là où c'est froissé` : 'diffuseColor.rgb *= 1. + tache * force;'}
        float depot = manteau * smoothstep( 0.35, 0.7, dot( normalize( vNormal ), ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz ) + tache * 0.7 ); diffuseColor.rgb = mix( diffuseColor.rgb, manteauCouleur, depot * ${tole ? '0.55' : '1.'} );`],
      ['roughnessmap_fragment', `float roughnessFactor = ${tole ? 'clamp( mix( vMatiere.x * ( 1. - 0.45 * mouille ) + fin.b * 0.12 + froisse * 0.3, 1., max( sale, depot ) ), 0.05, 1. )' : 'roughness'};`],
      ['metalnessmap_fragment', `float metalnessFactor = ${tole ? 'vMatiere.y * ( 1. - max( sale, depot ) )' : 'metalness'};`],
      ['normal_fragment_maps', `#include <normal_fragment_maps>\n#ifdef RELIEF\nnormal = bosseler( normal, relief * ( fin.b * bosse${tole ? ' * step( 0.1, vMatiere.x ) + froisse * 0.07 * texture2D( bruit, plan * 0.45 ).b' : ''} ) );\n#endif`],
      ['opaque_fragment', LAMPES + (translucide ? TRAVERSE : '') + '#include <opaque_fragment>'],
    ]);
  };
  materiau.customProgramCacheKey = cle(`grain${tole}${!!translucide}${vivant}${ombre}`);
  return materiau;
}

// ---------- Le sol : la carte dit la distance à la route (rouge), aux pistes (vert), le sable et les traits (bleu) ; en ville, à toutes les rues (rouge), à celles de la course (vert), le béton (bleu) ; le reste se calcule au point près ----------
const LOIN = 16;
export function plan(taille, dessiner) { // dessiner(d, LOIN) trace des bandes de plus en plus étroites et claires
  const toile = Object.assign(document.createElement('canvas'), { width: taille, height: taille }), d = toile.getContext('2d', { alpha: false });
  d.globalCompositeOperation = 'lighten';
  dessiner(d, LOIN);
  const t = new THREE.CanvasTexture(toile); t.anisotropy = 4; return t;
}
export function terrain(map, carte, riche) { // riche : avec reflets (route mouillée, glace)
  const r = REVETEMENTS[carte.revetement], c = x => ({ value: new THREE.Color(x) }), materiau = riche ? new THREE.MeshStandardMaterial({ map, metalness: 0 }) : new THREE.MeshLambertMaterial({ map });
  sable.value.set(carte.sol[1]); if (carte.ville) materiau.defines = { ...materiau.defines, VILLE: '' };
  const propres = { bruit, sol1: c(carte.sol[0]), sol2: c(carte.sol[1]), sable1: c(carte.sol[2]), sable2: c(carte.sol[3]), piste1: c(carte.piste[0]), piste2: c(carte.piste[1]), route1: c(r.teintes[0]), route2: c(r.teintes[1]), bassin: { value: new THREE.Vector4() }, lieu: { value: new THREE.Vector4(1e6, 0, 0, 1) }, lieu1: c(carte.lieu?.sol[0]), lieu2: c(carte.lieu?.sol[1]), route: { value: new THREE.Vector4(r.rugosite, r.fissures, r.grain, r.poussiere) }, translucide: { value: 1 } };
  { const b = carte.bassins[0]; propres.bassin.value.set(b.x, b.z, b.r * 1.25, b.niveau); }
  if (carte.lieu) { const { x, z, r, fond } = carte.lieu; propres.lieu.value.set(x, z, r, fond ? 22 : 7); } // la terre d'un lieu de méga-boss ; creusé, elle habille aussi le talus
  materiau.onBeforeCompile = s => {
    Object.assign(s.uniforms, communs, propres);
    s.vertexShader = 'varying vec3 vMonde; varying float vPlat;\n' + remplacer(s.vertexShader, [['begin_vertex', '#include <begin_vertex>\nvMonde = position; vPlat = normal.y;']]);
    s.fragmentShader = TETE() + 'varying vec3 vMonde; varying float vPlat; uniform vec3 sol1, sol2, sable1, sable2, piste1, piste2, route1, route2, lieu1, lieu2; uniform vec4 route, bassin, lieu; uniform float translucide;\n#ifdef MIROIR\nuniform sampler2D miroir; uniform mat4 miroirVers; uniform float miroirHaut;\n#endif\n' + remplacer(s.fragmentShader, [
      ['map_fragment', /* glsl */`
        vec4 lu = texture2D( map, vMapUv ); vec2 m = vMonde.xz;
        vec4 n1 = texture2D( bruit, m * 0.011 ), n2 = texture2D( bruit, m.yx * 0.083 + 0.3 );
        #ifdef SOBRE
          vec4 n3 = vec4( 0.5 ); float veine = 0.;
        #else
          vec4 n3 = texture2D( bruit, m * 0.7 ); float veine = texture2D( bruit, m * 0.05 ).a;
        #endif
        float dRoute = ( 1. - lu.r ) * ${LOIN}., dPiste = ( 1. - lu.g ) * ${LOIN}., fin = fwidth( dRoute ) + 0.02, large = n1.b - 0.5, moyen = n2.b - 0.5, menu = n3.b - 0.5;
        // la terre, le sable par plaques, la roche dans les pentes
        vec3 terre = mix( sol1, sol2, clamp( 0.5 + large * 1.3 + moyen * 1.1, 0., 1. ) ) * ( 1. + menu * 0.3 );
        float pente = ( 1. - smoothstep( 0.8, 0.93, vPlat + moyen * 0.12 ) ); terre *= 1. - 0.3 * pente * smoothstep( 0.3, 0.6, n2.b );
        float estSable = smoothstep( 0.38, 0.62, lu.b + moyen * 0.7 ) * step( 8.6, dRoute ) * ( 1. - pente * 0.6 );
        terre = mix( terre, mix( sable1, sable2, clamp( 0.5 + moyen * 1.6, 0., 1. ) ) * ( 1. + menu * 0.14 ), estSable );
        float estLieu = 1. - smoothstep( lieu.z - 3., lieu.z + lieu.w, distance( m, lieu.xy ) + moyen * 12. ); estSable *= 1. - estLieu;
        terre = mix( terre, mix( lieu1, lieu2, clamp( 0.5 + large * 1.2 + moyen * 1.5, 0., 1. ) ) * ( 1. + menu * 0.35 ) * ( 1. - 0.35 * pente ), estLieu );
        // les pistes : bords mangés, deux ornières
        float surPiste = ( 1. - smoothstep( 5., 6.4, dPiste + moyen * 2.6 ) ), orniere = ( 1. - smoothstep( 0.3, 0.75, abs( dPiste - 1.9 + large * 0.5 ) ) ) * surPiste;
        #ifdef VILLE // trottoirs de dalles, bordure claire ; aux carrefours, les passages pour piétons
          surPiste = 0.; orniere = 0.;
          vec2 joint = abs( fract( m / 2.4 ) - 0.5 ); float trottoir = 1. - smoothstep( - fin, fin, dRoute - 12. );
          terre = mix( terre, vec3( 0.43, 0.42, 0.4 ) * ( 1. + menu * 0.25 + moyen * 0.3 ) * ( 1. - 0.3 * smoothstep( 0.475, 0.49, max( joint.x, joint.y ) ) ), trottoir );
          terre = mix( terre, vec3( 0.62, 0.6, 0.56 ), trottoir * ( 1. - smoothstep( - fin, fin, dRoute - 8.9 ) ) );
          float dCourse = ( 1. - lu.g ) * 16.; vec2 rue = abs( mod( m + 360., 120. ) - 60. ); float auBout = max( rue.x, rue.y ), auBord = min( rue.x, rue.y ), horsCarrefour = smoothstep( 9.4, 9.6, auBout );
          float zebre = step( 10.4, auBout ) * step( auBout, 13.4 ) * step( auBord, 7.4 ) * step( 0.5, fract( auBord / 1.5 + 0.25 ) ), axe = ( 1. - smoothstep( - fin, fin, dCourse - 0.5 ) );
        #endif
        terre = mix( terre, mix( piste2, piste1, clamp( 0.35 + moyen + orniere, 0., 1. ) ) * ( 1. + menu * 0.4 ), surPiste * 0.92 ); estSable *= 1. - surPiste;
        // la route
        float surRoute = ( 1. - smoothstep( - fin, fin, dRoute - 8.45 ) ), poussiere = route.w * smoothstep( 5.2, 8.6, dRoute + moyen * 5. + large * 3. ) * 0.75;
        float fente = route.y * smoothstep( 0.3, 0.9, veine ) * smoothstep( 0.42, 0.62, n1.b + moyen * 0.4 ), passage = ( 1. - smoothstep( 0.2, 1.3, abs( dRoute - 2.6 ) ) );
        vec3 chaussee = mix( route1, route2, clamp( 0.45 + large * 0.9 + moyen * 0.5 + passage * 0.3, 0., 1. ) ) * ( 1. + menu * 0.5 * route.z ) * ( 1. - 0.65 * fente );
        float trait = max( ( 1. - smoothstep( - fin, fin, abs( dRoute - 8.05 ) - 0.32 ) ), ( 1. - smoothstep( - fin, fin, dRoute - 0.3 ) ) * smoothstep( 0.35, 0.65, lu.b ) ) * smoothstep( 0.1, 0.34, n2.b + menu * 0.5 ) * ( 1. - fente );
        #ifdef VILLE // la course suit la ligne jaune, les rues libres ont des tirets blancs
          trait = max( max( trait * step( 7., dRoute ), ( 1. - smoothstep( - fin, fin, dRoute - 0.5 ) ) * step( 0.5, lu.b ) * step( 1., dCourse ) ) * horsCarrefour * step( 13.8, auBout ), zebre * smoothstep( 0.1, 0.3, n2.b + menu * 0.5 ) ); poussiere *= 0.25;
        #endif
        chaussee = mix( mix( chaussee, vec3( 0.78, 0.74, 0.64 ), trait * 0.85 ), terre, poussiere );
        #ifdef VILLE
          chaussee = mix( chaussee, vec3( 0.85, 0.55, 0.08 ), axe * 0.9 );
        #endif
        diffuseColor.rgb = mix( terre, chaussee, surRoute );
        // ce que le temps dépose : neige en couche, eau dans les creux
        float depot = manteau * mix( smoothstep( 0.15, 0.4, n2.b + large * 0.6 + 0.35 ), smoothstep( 0.35, 0.75, poussiere * 1.5 + moyen + 0.18 - passage * 0.3 ), surRoute );
        diffuseColor.rgb = mix( diffuseColor.rgb, manteauCouleur * ( 1. + menu * 0.12 ), depot );
        diffuseColor.rgb *= 1. - 0.45 * ( 1. - smoothstep( 0.05, 0.4, vMonde.y - bassin.w + moyen * 0.2 ) ) * step( distance( m, bassin.xy ), bassin.z ); // la rive mouillée
        float flaque = mouille * mix( 0.9 * smoothstep( 0.985, 0.998, vPlat ), 1., surRoute ) * ( 1. - depot ) * smoothstep( 0.52, 0.62, n2.b * 0.55 + n1.b * 0.5 + passage * 0.08 );
        diffuseColor.rgb *= 1. - mouille * ( 1. - depot ) * mix( 0.25, 0.5, flaque );`],
      ['roughnessmap_fragment', 'float roughnessFactor = mix( mix( mix( 0.96, route.x - passage * 0.12 + menu * 0.15, surRoute * ( 1. - poussiere ) ), 0.42, mouille * surRoute * 0.8 ), 0.04, flaque ); roughnessFactor = mix( roughnessFactor, 0.7, depot );'],
      ['normal_fragment_maps', /* glsl */`#include <normal_fragment_maps>
        #ifdef RELIEF
          float pres = clamp( 1. - length( vViewPosition ) / 70., 0., 1. );
          vec2 bosse = ( n3.rg - 0.5 ) * mix( 1.1, 0.75 * route.z, surRoute ) + ( n2.rg - 0.5 ) * mix( 1.5, 0.35, surRoute );
          #ifndef VILLE
          bosse += estSable * pres * vec2( 0.8, 0.5 ) * 0.28 * cos( dot( m, vec2( 4.2, 2.6 ) ) + n2.b * 9. + n1.b * 14. ); // rides du sable
          #endif
          bosse *= ( 1. - flaque ) * mix( 1., 0.45, depot );
          normal = normalize( normal + ( viewMatrix * vec4( bosse.x, 0., bosse.y, 0. ) ).xyz * relief );
        #endif`],
      ['opaque_fragment', `${LAMPES}if ( manteau > 0. ) ${TRAVERSE.replace('translucide', '( translucide * depot )')}
        #ifdef MIROIR // l'eau et la glace renvoient la scène, dessinée une seconde fois à l'envers
          vec4 q = miroirVers * vec4( vMonde.x, miroirHaut, vMonde.z, 1. ); float biais = 1. - max( dot( normal, normalize( vViewPosition ) ), 0. ), net = max( flaque, surRoute * ( 1. - poussiere ) * ( 1. - depot ) * ( 1. - smoothstep( 0.1, 0.4, route.x ) ) );
          outgoingLight = mix( outgoingLight, texture2D( miroir, q.xy / q.w + ( n3.rg - 0.5 ) * 0.02 * ( 1. - flaque ) ).rgb, net * ( 0.12 + 0.8 * biais * biais * biais ) * ( 1. - smoothstep( 1., 4., abs( vMonde.y - miroirHaut ) ) ) );
        #endif
        #include <opaque_fragment>`],
    ]);
  };
  materiau.customProgramCacheKey = cle('terrain');
  return materiau;
}

// ---------- L'eau des bassins : claire au bord, sombre au fond, ridée par le vent ; elle renvoie le ciel, et mousse sur la rive et autour de ma voiture ----------
const houle = { value: 0 }, sillage = { value: new THREE.Vector4() };
export function onduler(heure, { lieu, allure }) { houle.value = heure; sillage.value.set(lieu.x, lieu.y, lieu.z, Math.min(1, Math.abs(allure) / 15)); }
export function eau({ teintes: [profond, clair] }) {
  const materiau = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false }), propres = { bruit, houle, sillage, profond: { value: new THREE.Color(profond) }, clair: { value: new THREE.Color(clair) } };
  materiau.onBeforeCompile = s => {
    Object.assign(s.uniforms, communs, propres);
    s.vertexShader = 'attribute float fond; varying vec3 vMonde; varying float vFond;\n' + remplacer(s.vertexShader, [['begin_vertex', '#include <begin_vertex>\nvMonde = position; vFond = fond;']]);
    s.fragmentShader = TETE() + 'varying vec3 vMonde; varying float vFond; uniform float houle; uniform vec4 sillage; uniform vec3 profond, clair;\n' + remplacer(s.fragmentShader, [
      ['color_fragment', /* glsl */`
        vec2 m = vMonde.xz; vec4 r1 = texture2D( bruit, m * 0.055 + houle * vec2( 0.012, 0.007 ) ), r2 = texture2D( bruit, m.yx * 0.13 - houle * vec2( 0.016, 0.021 ) );
        vec2 ride = r1.rg + r2.rg - 1.; float fond = clamp( vFond, 0., 1. ), d = distance( vMonde, sillage.xyz ), menu = r1.b * 0.5 + r2.b * 0.5;
        float mousse = 1. - smoothstep( 0., 0.16, vFond + ( menu - 0.5 ) * 0.25 ); // la rive
        mousse = max( mousse, sillage.w * 0.75 * smoothstep( 0.48, 0.66, texture2D( bruit, m * 0.35 - houle * 0.05 ).b + 0.22 * sin( d * 3.4 - houle * 11. ) ) * ( 1. - smoothstep( 1.8, 5., d ) ) );
        diffuseColor.rgb = mix( mix( clair, profond, smoothstep( 0.1, 0.85, fond + ( menu - 0.5 ) * 0.3 ) ), vec3( 0.95 ), mousse * 0.8 );`],
      ['normal_fragment_maps', '#include <normal_fragment_maps>\nnormal = normalize( normal + ( viewMatrix * vec4( ride.x, 0., ride.y, 0. ) ).xyz * 0.45 );'],
      ['opaque_fragment', /* glsl */`
        vec3 oeil = normalize( vViewPosition ), vers = ( viewMatrix * vec4( versSoleil, 0. ) ).xyz; float biais = 1. - max( dot( normal, oeil ), 0. ), ciel = 0.06 + 0.42 * biais * biais * biais;
        outgoingLight = mix( outgoingLight, horizon, ciel * ( 1. - mousse ) ) + lueurDirecte * pow( max( dot( reflect( - vers, normal ), oeil ), 0. ), 90. ) * 0.5;
        ${LAMPES}diffuseColor.a = smoothstep( - 0.02, 0.06, vFond ) * max( mix( 0.55, 0.9, smoothstep( 0., 0.7, fond ) ), mousse );
        #include <opaque_fragment>`],
    ]);
  };
  materiau.customProgramCacheKey = cle('eau');
  return materiau;
}
