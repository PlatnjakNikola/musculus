"""
Turns the front and back body of the muscle map (src/data/tijelo.ts) into lines the app can bend (src/data/likPrednji.ts):
each muscle as a closed line, and under each limb one outline that keeps it together.

    pip install shapely numpy svgpathtools && python3 scripts/lik-prednji.py

Millimetres, measured from the middle of the body and the floor. Only the left half is kept; the right one is its mirror.
"""
import json
import os
import re
import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union
from svgpathtools import parse_path

OVDJE = os.path.dirname(__file__)
JEDINICA = .689  # units of the drawing in a millimetre
POD = 1338
izvor = open(os.path.join(OVDJE, '..', 'src', 'data', 'tijelo.ts')).read()
TIJELA = json.loads(re.search(r'export const TIJELA[^=]*= (\{.*\});', izvor, re.S).group(1))
OSI = {'prednji': 364.1, 'straznji': 1083.5}
SIRINA_BOCNOG, SIRINA_ROTATORA = .42, .45  # as in src/lib/kartaMisica.ts
SKUPINA = {'chest': 'trup', 'obliques': 'trup', 'abs': 'trup', 'trapezius': 'trup', 'neck': 'vrat', 'upper-back': 'trup', 'lower-back': 'trup', 'gluteal': 'trup',
           'deltoids': 'rame', 'biceps': 'nad', 'triceps': 'nad', 'forearm': 'pod', 'adductors': 'noga', 'quadriceps': 'noga', 'hamstring': 'noga', 'knees': 'noga',
           'tibialis': 'noga', 'calves': 'noga', 'ankles': 'noga', 'feet': 'noga', 'head': 'glava', 'hair': 'glava'}


def misic(pogled, dio, i):
    return {'chest': 'prsa', 'obliques': 'kosi', 'abs': 'trbuh', 'biceps': 'biceps', 'triceps': 'triceps', 'neck': 'vrat', 'trapezius': 'trapez',
            'deltoids': 'straznje_rame' if pogled == 'straznji' else 'prednje_rame', 'upper-back': 'lats' if i == 1 else 'gornja_ledja', 'lower-back': 'donja_ledja',
            'forearm': 'podlaktice', 'gluteal': 'abduktori' if i == 0 else 'gluteus', 'adductors': 'aduktori', 'quadriceps': 'kvadriceps', 'hamstring': 'loza',
            'calves': 'listovi', 'tibialis': 'tibijalis', 'head': 'glava', 'hair': 'kosa'}.get(dio, '-')


def likovi(d, os_):
    for sub in parse_path(d).continuous_subpaths():
        P = []
        for seg in sub:
            L = seg.length(error=1e-2)
            if L < .01:
                continue
            k = max(1, int(np.ceil(L / 5)))
            P += [seg.point(i / k) for i in range(k)]
        if len(P) > 2:
            yield Polygon([(z.real - os_, POD - z.imag) for z in P]).buffer(0)


def prsten(g, korak):
    o = []
    for q in g.geoms if hasattr(g, 'geoms') else [g]:
        if q.geom_type != 'Polygon' or q.area < 20:
            continue
        P = np.array(LineString(q.exterior.coords).simplify(.7).coords)
        r = []
        for a, c in zip(P, P[1:]):
            n = max(1, int(np.ceil(np.linalg.norm(c - a) / korak)))
            r += [a + (c - a) * i / n for i in range(n)]
        o.append([round(float(x) / JEDINICA) for p in r for x in p])
    return o


izlaz = {}
for pogled in ('prednji', 'straznji'):
    redovi, po = [], {}
    for dio, lijevo, sredina in TIJELA['muski'][pogled]:
        if dio == 'hands':
            continue  # a hand that holds something is drawn on its own
        g = SKUPINA[dio]
        if pogled == 'prednji' and dio == 'trapezius':
            g = 'vrat'
        for srednji, popis in ((0, lijevo), (1, sredina)):
            for i, d in enumerate(popis):
                for q in likovi(d, OSI[pogled]):
                    po.setdefault(g, []).append(q)
                    m = misic(pogled, dio, i)
                    komadi = [(m, q)]
                    x0, _, x1, _ = q.bounds
                    if dio == 'deltoids':  # the outer part of the shoulder is the side delt
                        x = x0 + (x1 - x0) * SIRINA_BOCNOG
                        komadi = [('bocno_rame', q.intersection(box(-999, 0, x - 1.5, 2000))), (m, q.intersection(box(x + 1.5, 0, 999, 2000)))]
                    elif pogled == 'straznji' and dio == 'upper-back' and i == 0:
                        x = x0 + (x1 - x0) * SIRINA_ROTATORA
                        komadi = [('rotatori', q.intersection(box(-999, 0, x - 1.5, 2000))), (m, q.intersection(box(x + 1.5, 0, 999, 2000)))]
                    for ime, lik in komadi:
                        for r in prsten(lik, 9 if g == 'noga' else 13):
                            redovi.append([g, ime, srednji, r])
    zrcalo = lambda g: unary_union([g, affinity.scale(g, -1, 1, origin=(0, 0))])
    zatvori = lambda g, r: g.buffer(r).buffer(-r)
    podloge = []
    noga = unary_union(po['noga'] + ([q.buffer(-8) for q in po['trup'] if q.bounds[1] < POD - 760 and q.bounds[3] < POD - 630] if pogled == 'straznji' else []))
    podloge.append(['noga', 'pod', 0, zatvori(noga, 26).buffer(5)])
    podloge.append(['nad', 'pod', 0, zatvori(unary_union(po['nad'] + po['rame']), 26).buffer(4)])
    podloge.append(['pod', 'pod', 0, zatvori(unary_union(po['pod']), 26).buffer(5)])
    podloge.append(['trup', 'pod', 1, zatvori(zrcalo(zatvori(unary_union(po['trup']), 26)), 40).buffer(4)])
    podloge.append(['glava', 'pod', 1, unary_union([q for q in po['glava']]).buffer(3)])
    redovi = [[g, b, s, r] for g, b, s, q in podloge for r in prsten(q, 9 if g == 'noga' else 14)] + redovi
    izlaz[pogled] = redovi

put = os.path.join(OVDJE, '..', 'src', 'data', 'likPrednji.ts')
tekst = lambda redovi: ',\n'.join("    ['%s', '%s', %d, %s]" % (g, b, s, json.dumps(r, separators=(',', ':'))) for g, b, s, r in redovi)
with open(put, 'w') as f:
    f.write(f'''/**
 * The front and the back of the body as lines that can bend: [part of the body, muscle or part, 1 in the middle (0 has a mirror), x, y, x, y…].
 * Millimetres from the middle of the body and the floor. The drawing is the one in tijelo.ts (MIT, its licence is there).
 * Generated by scripts/lik-prednji.py; edit that, not this file.
 */
export type DioPrednji = 'noga' | 'nad' | 'pod' | 'trup' | 'glava' | 'vrat' | 'rame';
export type KomadPrednji = [dio: DioPrednji, boja: string, sredina: 0 | 1, linija: number[]];

export const LIK_PREDNJI: Record<'prednji' | 'straznji', KomadPrednji[]> = {{
  prednji: [
{tekst(izlaz['prednji'])}
  ],
  straznji: [
{tekst(izlaz['straznji'])}
  ]
}};
''')
print({k: (len(v), sum(len(r[3]) // 2 for r in v)) for k, v in izlaz.items()}, os.path.getsize(put))
