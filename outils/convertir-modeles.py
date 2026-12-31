#!/usr/bin/env python3
"""Fabrique carnage/modeles.js à partir de modèles GLB libres (CC0) : python3 -I convertir-modeles.py DOSSIER_DES_PACKS carnage/modeles.js

Chaque modèle devient des triangles à couleur unie, sans image : l'avant est +x, le haut +y, posé au sol et centré.
Un personnage garde ses membres séparés et son image, pour les bras tendus et le visage.
"""
import base64, glob, io, json, math, os, struct, sys
import numpy as np
from PIL import Image

# nom dans le jeu : (pack, fichier, options)
MODELES = {
    'berline': ('car-kit', 'sedan', {}), 'coupe': ('car-kit', 'sedan-sports', {}), 'compacte': ('car-kit', 'hatchback-sports', {}),
    'toutterrain': ('car-kit', 'suv', {}), 'camion': ('car-kit', 'truck', {}), 'fourgon': ('car-kit', 'van', {}),
    'livreur': ('car-kit', 'delivery', {}), 'benne': ('car-kit', 'garbage-truck', {}), 'ambulance': ('car-kit', 'ambulance', {}), 'pompier': ('car-kit', 'firetruck', {}),
    'roue': ('car-kit', 'wheel-default', {}), 'grosseRoue': ('car-kit', 'wheel-truck', {}),
    'cactus': ('Nature', 'cactus_tall', {}), 'arbreMort': ('graveyard', 'pine-fall-crooked', {}),
    'baril': ('survival', 'barrel', {}), 'caisse': ('survival', 'box', {}),
    'usine': ('industrial', 'building-a', {}),
    'zombie': ('blocky', 'character-l', {'membres': True}), 'ogre': ('blocky', 'character-o', {'membres': True}),
}
T = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def lire(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]
    j, bin_ = json.loads(b[20:20 + n]), b[28 + n:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(T[a['componentType']]); k = N[a['type']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); pas = v.get('byteStride') or t.itemsize * k
        r = np.stack([np.frombuffer(bin_, t, k, o + i * pas) for i in range(a['count'])]) if pas != t.itemsize * k else np.frombuffer(bin_, t, a['count'] * k, o).reshape(-1, k)
        return r / np.iinfo(t).max if a.get('normalized') else r
    def image(i):
        im = j['images'][j['textures'][i]['source']]
        if 'uri' in im: return Image.open(os.path.join(os.path.dirname(f), im['uri'].replace('%20', ' '))).convert('RGB')
        v = j['bufferViews'][im['bufferView']]; return Image.open(io.BytesIO(bin_[v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB')
    return j, acc, image

def matrice(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); m = np.eye(4)
    m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', [1, 1, 1]))
    m[:3, 3] = n.get('translation', [0, 0, 0]); return m

def convertir(f, membres=False):
    j, acc, image = lire(f); parts, im, roues = [], None, []
    def aller(i, m, nom):
        nonlocal im
        n = j['nodes'][i]; m = m @ matrice(n); nom = n.get('name', nom)
        if nom.startswith('wheel-') and len(j['nodes']) > 2: roues.append(m[2, 3])
        if 'mesh' in n and not (nom.startswith('wheel') and len(j['nodes']) > 2):
            P, U, C = [], [], []
            for p in j['meshes'][n['mesh']]['primitives']:
                pos = acc(p['attributes']['POSITION']); idx = acc(p['indices']).ravel() if 'indices' in p else np.arange(len(pos))
                pos = (np.c_[pos, np.ones(len(pos))] @ m.T)[:, :3][idx]; mat = j['materials'][p['material']].get('pbrMetallicRoughness', {}) if 'material' in p else {}
                uv = acc(p['attributes']['TEXCOORD_0'])[idx] if 'TEXCOORD_0' in p['attributes'] else np.zeros((len(idx), 2))
                if 'baseColorTexture' in mat:
                    im = image(mat['baseColorTexture']['index']); a = np.asarray(im); c = uv.reshape(-1, 3, 2).mean(1) % 1
                    col = a[(c[:, 1] * a.shape[0]).astype(int).clip(0, a.shape[0] - 1), (c[:, 0] * a.shape[1]).astype(int).clip(0, a.shape[1] - 1)]
                else: # couleur linéaire vers sRGB
                    l = np.array(mat.get('baseColorFactor', [1, 1, 1, 1])[:3]); col = np.tile((np.where(l < .0031308, l * 12.92, 1.055 * l ** (1 / 2.4) - .055) * 255).round(), (len(idx) // 3, 1))
                P.append(pos); U.append(uv); C.append(col)
            parts.append((nom, np.concatenate(P), np.concatenate(U), np.concatenate(C).astype(int)))
        for k in n.get('children', []): aller(k, m, nom)
    for i in j['scenes'][j.get('scene', 0)]['nodes']: aller(i, np.eye(4), '')
    parts = [(n, p[:, [2, 1, 0]] * [1, 1, -1], u, c) for n, p, u, c in parts] # l'avant +z devient +x
    tout = np.concatenate([p for _, p, _, _ in parts]); bas, haut = tout.min(0), tout.max(0)
    if not membres: centre = np.array([(bas[0] + haut[0]) / 2, bas[1], (bas[2] + haut[2]) / 2])
    else: centre = np.array([0, bas[1], 0])
    return [(n, p - centre, u, c) for n, p, u, c in parts], haut - bas, im, [max(roues) - centre[0], min(roues) - centre[0]] if roues else None

def b64(a): return base64.b64encode(a.tobytes()).decode()

def ranger(p, c):
    """points communs, triangles, et une couleur par triangle prise dans une palette"""
    e = float(np.abs(p).max()) / 32767; q, idx = np.unique(np.round(p / e).astype('<i2'), axis=0, return_inverse=True)
    idx = idx.reshape(-1, 3); ok = (idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2]); idx, c = idx[ok], c[ok]
    c = (c // 6 * 6) # les dégradés trop fins se confondent
    aire = np.linalg.norm(np.cross(*(q[idx[:, k]].astype(float) - q[idx[:, 0]] for k in (1, 2))), axis=1)
    pal, k = np.unique(c, axis=0, return_inverse=True); k = k.ravel(); poids = np.bincount(k, aire); ordre = np.argsort(-poids) # la plus étendue d'abord
    rang = np.empty(len(ordre), int); rang[ordre] = np.arange(len(ordre)); assert len(pal) < 256, len(pal)
    return {'e': float(f'{e:.6g}'), 'p': b64(q), 't': b64(idx.astype('<u2')), 'k': b64(rang[k].astype('u1')), 'c': ['#%02x%02x%02x' % tuple(pal[i]) for i in ordre]}, len(idx)

if __name__ == '__main__':
    packs, sortie = sys.argv[1:3]; lignes = []
    for nom, (pack, fichier, o) in MODELES.items():
        f = next(f for f in sorted(glob.glob(f'{packs}/*{pack}*/**/{fichier}.glb', recursive=True)) if os.path.isfile(f)); parts, dim, im, essieux = convertir(f, **o); n = 0
        if o.get('membres'):
            t = io.BytesIO(); im.resize((512, 512), Image.LANCZOS).quantize(64).save(t, 'PNG', optimize=True)
            m = {'image': 'data:image/png;base64,' + base64.b64encode(t.getvalue()).decode(), 'membres': {x: {'p': [round(float(v), 4) for v in p.ravel()], 'uv': [round(float(v), 4) for v in (u - np.floor(u.min(0))).ravel()]} for x, p, u, _ in parts}}; n = sum(len(p) // 3 for _, p, _, _ in parts)
        else: m, n = ranger(np.concatenate([p for _, p, _, _ in parts]), np.concatenate([c for *_, c in parts]))
        if essieux: m['essieux'] = [round(float(v), 3) for v in essieux]
        m['dim'] = [round(float(v), 3) for v in dim]; lignes.append(f'  {nom}: {json.dumps(m, separators=(",", ":"))},')
        print(f'{nom:12} {n:5} triangles {len(lignes[-1]) // 1024:4} Ko  dim {m["dim"]}  {m.get("c", list(m.get("membres", {})))[:7]}')
    open(sortie, 'w').write('// Modèles 3D de Kenney (www.kenney.nl), licence CC0 : Car Kit 3.1, Nature Kit 2.1, Survival Kit 2.0, Graveyard Kit 5.0, City Kit Industrial 2.0, Blocky Characters 2.0.\n// Fabriqué par outils/convertir-modeles.py, à ne pas modifier à la main. p : points, t : triangles, k : couleur de chaque triangle dans c, la plus étendue en premier.\nexport default {\n' + '\n'.join(lignes) + '\n};\n')
    print(os.path.getsize(sortie) // 1024, 'Ko')
