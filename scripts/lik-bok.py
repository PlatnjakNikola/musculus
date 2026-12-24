"""
Draws the figure seen from the side, standing with the arm hanging, and writes it to src/data/likBok.ts.
The app bends this one drawing into every pose (src/lib/pokret), so each muscle is drawn once and never redrawn.

    pip install shapely numpy && python3 scripts/lik-bok.py

Metres while drawing, millimetres in the file. The leg and the trunk start at the hip, the arm at the shoulder.
f is the distance to the front, t runs along the bone (0 at the upper joint, 1 at the lower one).
"""
import json
import os
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

BEDRO, GOLJENICA, GLEZANJ = .396, .385, .128
NADLAKTICA, PODLAKTICA = .285, .250
RAZMAK, RUB = .0056, .0052  # between two muscles, and between a muscle and the outline
V = lambda *a: np.array(a, float)


def krivulja(tocke, n=170):
    """A smooth closed line through the points (centripetal Catmull-Rom)."""
    P, o = [np.array(p, float) for p in tocke], []
    m = len(P)
    for i in range(m):
        p0, p1, p2, p3 = (P[(i + j) % m] for j in (-1, 0, 1, 2))
        d = lambda a, b: max(np.linalg.norm(b - a) ** .5, 1e-6)
        t0 = 0; t1 = t0 + d(p0, p1); t2 = t1 + d(p1, p2); t3 = t2 + d(p2, p3)
        for t in np.linspace(t1, t2, max(4, n // m), endpoint=False):
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            o.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    return np.array(o)


class Kost:
    """A bone hanging from A, `duljina` long; the trunk uses metres upwards instead (duljina = -1)."""

    def __init__(self, A, duljina):
        self.A, self.l = A, duljina

    def __call__(self, t, f):
        return self.A + V(f, -t * self.l)

    def lik(self, tocke, n=170):
        return Polygon(krivulja([self(*p) for p in tocke], n)).buffer(0)

    def ravno(self, tocke):
        return Polygon([self(*p) for p in tocke]).buffer(0)


KUK, KOLJENO = V(0, 0), V(0, -BEDRO)
SKOCNI = V(0, -BEDRO - GOLJENICA)
b, g, T = Kost(KUK, BEDRO), Kost(KOLJENO, GOLJENICA), Kost(KUK, -1)
komadi = []  # (layer, colour key, chain, polygon)


def dodaj(sloj, boja, lanac, lik):
    for q in lik.geoms if hasattr(lik, 'geoms') else [lik]:
        if q.geom_type == 'Polygon' and q.area > 1.2e-5:
            komadi.append((sloj, boja, lanac, q))


def dio(sloj, lanac, obris, misici, rub=RUB, podloga=True):
    """One part of the body: its outline, then the muscles, each kept inside it and apart from the ones before."""
    if podloga:
        dodaj(sloj, 'pod', lanac, obris)
    unutra, uzeto = obris.buffer(-rub), None
    for lik, misic in misici:
        q = lik.intersection(unutra)
        if uzeto is not None:
            q = q.difference(uzeto.buffer(RAZMAK))
        q = q.buffer(-.0038).buffer(.0038)
        # A scrap left over between two muscles would only flicker.
        q = unary_union([x for x in (q.geoms if hasattr(q, 'geoms') else [q]) if x.area > 1.4e-4])
        if q.is_empty:
            continue
        dodaj(sloj, misic, lanac, q)
        uzeto = q if uzeto is None else uzeto.union(q)


# ---- leg ----
bedro = b.lik([(-.12, .045), (.02, .080), (.15, .094), (.32, .100), (.50, .096), (.66, .083), (.80, .068), (.90, .061), (1.0, .060), (1.09, .044), (1.11, 0), (1.06, -.036), (.94, -.050), (.80, -.058), (.62, -.070), (.42, -.082), (.22, -.090), (.05, -.090), (-.10, -.07), (-.18, 0)], 260)
goljenica = g.lik([(-.11, .02), (-.03, .054), (.06, .052), (.14, .047), (.24, .0435), (.42, .041), (.62, .036), (.82, .031), (.97, .031), (1.05, 0), (1.0, -.035), (.86, -.032), (.72, -.039), (.56, -.057), (.42, -.073), (.28, -.080), (.15, -.069), (.04, -.050), (-.07, -.035)], 260)
st = lambda tocke: [SKOCNI + V(x * .95, y - GLEZANJ) for x, y in tocke]
stopalo = Polygon(krivulja(st([(-.058, .010), (-.066, .034), (-.056, .065), (-.043, .098), (-.036, .135), (0, .148), (.034, .135), (.046, .104), (.074, .080), (.114, .058), (.150, .041), (.180, .028), (.190, .013), (.174, .002), (.10, .001), (.05, .004), (0, .001), (-.04, 0)]), 220)).buffer(0)
rez = lambda tocke: stopalo.intersection(Polygon(st(tocke)))
gluteus = T.lik([(-.130, -.036), (-.116, -.070), (-.078, -.100), (-.028, -.116), (.028, -.113), (.074, -.099), (.112, -.082), (.128, -.066), (.110, -.048), (.066, -.022), (.018, -.002), (-.030, .002), (-.072, -.008), (-.104, -.020), (-.122, -.026)])
srednji = T.lik([(.004, .020), (.040, .034), (.082, .022), (.110, -.006), (.126, -.040), (.120, -.066), (.09, -.046), (.04, -.022), (.012, -.004)])
noga = unary_union([bedro, goljenica, stopalo]).buffer(.024).buffer(-.024)
cijela = unary_union([noga, gluteus.buffer(RUB), srednji.buffer(RUB)]).buffer(.030).buffer(-.030)
casica = Polygon([KOLJENO + V(.043 + .0125 * np.cos(a), .004 + .030 * np.sin(a)) for a in np.linspace(0, 6.283, 40)])
dodaj('dalja_noga', 'dalje', 'noga', noga)
dodaj('noga', 'pod', 'noga', cijela)
dodaj('noga', 'abduktori', 'trup', srednji.difference(gluteus.buffer(RAZMAK)).buffer(-.0038).buffer(.0038))
dio('noga', 'noga', cijela, [
    (gluteus, 'gluteus'), (casica, '-'),
    (b.lik([(.0, .058), (.12, .084), (.30, .0965), (.50, .0925), (.66, .079), (.80, .064), (.87, .056), (.78, .0535), (.62, .0615), (.42, .0695), (.22, .0675), (.08, .054)]), 'kvadriceps'),
    (b.lik([(.03, .022), (.12, .048), (.25, .0615), (.42, .0635), (.62, .0555), (.78, .0475), (.87, .044), (.885, .032), (.79, .012), (.62, -.004), (.42, -.013), (.22, -.008), (.08, .002)]), 'kvadriceps'),
    (b.lik([(.20, -.014), (.26, -.016), (.42, -.020), (.62, -.011), (.80, .005), (.96, .024), (1.03, .021), (.95, .009), (.80, -.005), (.62, -.021), (.42, -.030), (.28, -.028), (.21, -.024)]), '-'),
    (b.lik([(.05, -.030), (.30, -.037), (.50, -.035), (.70, -.022), (.88, -.007), (1.0, -.001), (1.03, -.012), (.92, -.026), (.76, -.040), (.56, -.055), (.36, -.064), (.20, -.066), (.05, -.056)]), 'loza'),
    (b.lik([(.10, -.068), (.34, -.0675), (.54, -.0595), (.74, -.046), (.90, -.034), (.98, -.034), (.88, -.048), (.72, -.061), (.50, -.075), (.30, -.084), (.10, -.086)]), 'loza'),
    (g.lik([(.04, -.014), (.14, -.006), (.24, -.008), (.34, -.014), (.46, -.024), (.55, -.037), (.555, -.052), (.44, -.0695), (.30, -.0765), (.17, -.067), (.07, -.048), (.02, -.030)]), 'listovi'),
    (g.lik([(.09, .028), (.16, .0425), (.30, .040), (.50, .0355), (.70, .030), (.87, .023), (.84, .016), (.66, .0155), (.46, .0165), (.28, .0175), (.15, .0185)]), 'tibijalis'),
    (g.lik([(.09, .010), (.18, .0135), (.36, .0125), (.58, .0115), (.80, .0110), (.94, .004), (.92, -.006), (.76, -.005), (.56, -.005), (.34, -.003), (.18, -.001), (.09, .001)]), 'tibijalis'),
    (g.lik([(.28, -.008), (.46, -.010), (.64, -.010), (.82, -.011), (.92, -.019), (.80, -.028), (.68, -.037), (.60, -.047), (.565, -.036), (.48, -.026), (.38, -.018)]), 'listovi'),
    (rez([(-.09, -.01), (.012, -.01), (.022, .060), (.052, .102), (.0, .118), (-.09, .085)]), '-'),
    (rez([(.021, -.01), (.120, -.01), (.128, .09), (.056, .12), (.030, .060)]), '-'),
    (rez([(.129, -.01), (.25, -.01), (.25, .09), (.137, .09)]), '-')], podloga=False)

# ---- trunk ----
trup = T.lik([(-.04, .055), (.02, .086), (.09, .097), (.16, .094), (.23, .096), (.30, .108), (.37, .126), (.425, .127), (.475, .105), (.52, .074), (.56, .052), (.61, .044), (.61, -.058), (.57, -.072), (.525, -.100), (.46, -.121), (.39, -.125), (.31, -.112), (.24, -.092), (.175, -.081), (.12, -.088), (.06, -.104), (0, -.10), (-.05, -.05)], 320)
hp = lambda x, y: V(x * .200 + .012, .598 + .0725 + y * .2205)  # head: chin at y = 0, crown at 1
G = lambda tocke, n=260: Polygon(krivulja([hp(*q) for q in tocke], n)).buffer(0)
P = lambda tocke, n=110: Polygon(krivulja(tocke, n)).buffer(0)
vrat = P([T(.48, .085), T(.53, .066), hp(.20, -.12), hp(.25, .05), hp(.05, .30), hp(-.40, .32), hp(-.40, .10), T(.60, -.064), T(.55, -.088), T(.50, -.105)], 220)
spoj = unary_union([vrat.difference(box(-1, .60, 1, 9)), trup]).buffer(.05).buffer(-.05)
blok = lambda a, c, f0: T.ravno([(a, f0), (a, .2), (c, .2), (c, f0)])
zubac = lambda s: T.lik([(s, .054), (s + .020, .052), (s + .036, .022), (s + .030, .008), (s + .008, .024)], 70)
dodaj('trup', 'pod', 'trup', spoj)
dio('vrat', 'glava', vrat, [
    (P([hp(-.10, .24), hp(-.01, .12), hp(.07, -.08), T(.568, .044), T(.545, .030), hp(-.06, -.02), hp(-.17, .14)]), 'vrat'),
    (P([hp(-.33, .22), hp(-.22, .14), hp(-.13, -.02), T(.575, -.002), T(.545, -.030), T(.56, -.070), T(.60, -.056), hp(-.37, .06)]), 'trapez')], .004)
dio('trup', 'trup', trup, [
    (T.lik([(.340, .058), (.330, .096), (.36, .123), (.42, .124), (.468, .104), (.497, .078), (.500, .040), (.46, .010), (.40, .018)]), 'prsa'),
    (blok(.265, .318, .070), 'trbuh'), (blok(.205, .257, .064), 'trbuh'), (blok(.145, .197, .062), 'trbuh'), (blok(-.06, .137, .060), 'trbuh'),
    (T.lik([(.398, -.012), (.440, -.006), (.482, -.020), (.488, -.050), (.462, -.082), (.420, -.092), (.396, -.062)]), 'rotatori'),
    (T.lik([(.150, -.034), (.20, -.018), (.26, .000), (.32, .012), (.38, .016), (.40, .002), (.395, -.05), (.385, -.090), (.32, -.092), (.25, -.074), (.19, -.054)]), 'lats'),
    (T.lik([(.045, -.050), (.09, -.034), (.135, -.032), (.18, -.046), (.225, -.064), (.262, -.080), (.275, -.095), (.262, -.12), (.23, -.11), (.17, -.10), (.10, -.11), (.05, -.115)]), 'donja_ledja'),
    (T.lik([(.300, -.098), (.36, -.094), (.41, -.096), (.45, -.092), (.480, -.070), (.500, -.075), (.500, -.115), (.46, -.14), (.39, -.15), (.30, -.13)]), 'gornja_ledja'),
    (T.lik([(.505, -.030), (.55, -.012), (.60, -.012), (.62, -.04), (.60, -.09), (.55, -.10), (.508, -.12)]), 'trapez'),
    (zubac(.232), 'kosi'), (zubac(.264), 'kosi'), (zubac(.296), 'kosi'),
    (T.lik([(-.02, .052), (.06, .054), (.13, .054), (.20, .054), (.226, .048), (.225, .022), (.195, -.002), (.155, -.020), (.115, -.026), (.07, -.012), (.02, .010), (-.03, .030)]), 'kosi')], podloga=False)

# ---- head ----
glava = G([(-.10, 1.0), (.10, .995), (.26, .935), (.36, .82), (.40, .70), (.40, .62), (.385, .565), (.42, .50), (.472, .42), (.450, .385), (.408, .362), (.408, .310), (.400, .270), (.396, .225), (.378, .180), (.383, .13), (.365, .07), (.30, .035), (.19, .05), (.06, .11), (-.05, .13), (-.22, .17), (-.36, .27), (-.44, .42), (-.47, .60), (-.43, .78), (-.32, .92)], 360)
kosa = G([(-.10, 1.03), (.11, 1.025), (.28, .965), (.375, .845), (.33, .80), (.21, .81), (.115, .77), (.085, .67), (.065, .55), (.03, .49), (-.005, .56), (-.05, .61), (-.115, .58), (-.15, .45), (-.20, .33), (-.30, .25), (-.40, .25), (-.47, .40), (-.505, .60), (-.465, .80), (-.34, .95)])
uho = G([(-.045, .57), (.015, .59), (.035, .53), (.012, .455), (-.015, .40), (-.05, .42), (-.065, .50)], 80)
for lik, boja in ((glava.buffer(.004), 'pod'), (glava.difference(kosa.buffer(.0045)), 'glava'), (kosa.intersection(glava.buffer(.004)), 'kosa'), (uho.buffer(.004), 'pod'), (uho, 'glava')):
    dodaj('vrat', boja, 'glava', lik)

# ---- arm, hanging, thumb to the front ----
n1, n2 = Kost(V(0, 0), NADLAKTICA), Kost(V(0, -NADLAKTICA), PODLAKTICA)
nadlaktica = n1.lik([(-.20, 0), (-.14, .046), (.05, .060), (.26, .055), (.46, .052), (.70, .048), (.92, .037), (1.08, .018), (1.10, -.014), (.98, -.036), (.78, -.047), (.53, -.056), (.26, -.057), (.02, -.058), (-.14, -.038)], 240)
podlaktica = n2.lik([(-.13, 0), (-.08, .032), (.10, .045), (.32, .043), (.55, .035), (.80, .027), (1.04, .025), (1.04, -.025), (.80, -.025), (.55, -.033), (.32, -.041), (.10, -.041), (-.08, -.030)], 240)
ruka = unary_union([nadlaktica, podlaktica]).buffer(.02).buffer(-.02)
rame = n1.lik([(-.18, 0), (-.13, .040), (.04, .055), (.22, .050), (.40, .027), (.52, .000), (.42, -.026), (.22, -.051), (.02, -.053), (-.13, -.034)])
pojas = lambda x0, x1: n1.ravno([(-.4, x0), (.52, x0 * .1), (.52, x1 * .1), (-.4, x1)])
dodaj('dalja_ruka', 'dalje', 'ruka', ruka)
dodaj('ruka', 'pod', 'ruka', ruka)
dio('ruka', 'ruka', ruka, [
    (rame.intersection(pojas(-.022, .020)), 'bocno_rame'), (rame.intersection(pojas(.020, .2)), 'prednje_rame'), (rame.intersection(pojas(-.2, -.022)), 'straznje_rame'),
    (n1.lik([(.32, .046), (.50, .052), (.70, .047), (.92, .032), (.90, .014), (.70, .006), (.55, .009), (.43, .028)]), 'biceps'),
    (n1.lik([(.24, -.056), (.45, -.056), (.68, -.050), (.90, -.038), (1.0, -.022), (.86, -.007), (.64, -.003), (.52, -.012), (.40, -.032)]), 'triceps'),
    (n2.lik([(.0, .024), (.12, .040), (.32, .038), (.55, .030), (.88, .020), (.90, .012), (.55, .013), (.30, .015), (.08, .010)]), 'podlaktice'),
    (n2.lik([(.10, .004), (.32, .006), (.55, .004), (.92, .003), (.92, -.006), (.55, -.010), (.32, -.014), (.12, -.012)]), 'podlaktice'),
    (n2.lik([(.06, -.024), (.30, -.024), (.55, -.019), (.90, -.013), (.86, -.021), (.55, -.030), (.30, -.037), (.10, -.036)]), 'podlaktice')], podloga=False)
# A closed fist round a handle (its centre is the grip) and an open hand; both start at the wrist.
saka = Kost(V(0, 0), 1)
fist = saka.lik([(.008, .018), (.026, .034), (.056, .040), (.084, .032), (.096, .008), (.092, -.020), (.074, -.038), (.044, -.040), (.018, -.030), (.006, -.014)], 120)
dlan = saka.lik([(.0, .020), (.030, .026), (.060, .030), (.090, .022), (.130, .017), (.165, .011), (.176, .0), (.165, -.010), (.120, -.014), (.070, -.017), (.030, -.018), (.0, -.019)], 130)
palac = saka.lik([(.028, .022), (.050, .038), (.078, .046), (.092, .040), (.080, .030), (.060, .020)], 60)
dodaj('saka', 'pod', 'saka', fist.buffer(.004)); dodaj('saka', 'saka', 'saka', fist)
dodaj('dlan', 'pod', 'saka', unary_union([dlan, palac]).buffer(.004)); dodaj('dlan', 'saka', 'saka', unary_union([dlan, palac]).buffer(.006).buffer(-.006))


def gustoca(lanac, y):
    """Points are close together where the drawing bends, and far apart where it only turns."""
    if lanac == 'noga':
        return .009 if y > -.19 or abs(y + BEDRO) < .105 or abs(y + BEDRO + GOLJENICA) < .07 else .022
    if lanac == 'ruka':
        return .009 if y > -.13 or abs(y + NADLAKTICA) < .075 else .022
    return .014


def tocke(prsten, lanac):
    P = np.array(LineString(prsten.coords).simplify(.0007).coords)
    o = []
    for a, c in zip(P, P[1:]):
        n = max(1, int(np.ceil(np.linalg.norm(c - a) / gustoca(lanac, (a[1] + c[1]) / 2))))
        o += [a + (c - a) * i / n for i in range(n)]
    return [round(float(x) * 1000, 1) for p in o for x in p]


if __name__ == '__main__':
    redovi, broj = [], 0
    for sloj, boja, lanac, q in komadi:
        prsteni = [tocke(r, lanac) for r in [q.exterior, *q.interiors]]
        broj += sum(len(r) // 2 for r in prsteni)
        redovi.append(f"  ['{sloj}', '{boja}', '{lanac}', " + json.dumps(prsteni, separators=(',', ':')).replace('.0,', ',').replace('.0]', ']') + ']')
    put = os.path.join(os.path.dirname(__file__), '..', 'src', 'data', 'likBok.ts')
    with open(put, 'w') as f:
        f.write(f'''/**
 * The figure seen from the side, standing with the arm hanging: [layer, muscle or part, chain, closed lines as x, y, x, y…].
 * Millimetres, x to the front, y up. Trunk, head and leg are measured from the hip, the arm from the shoulder, the hand from the wrist.
 * Generated by scripts/lik-bok.py; edit that, not this file.
 */
export type SlojBok = 'dalja_noga' | 'dalja_ruka' | 'trup' | 'vrat' | 'noga' | 'ruka' | 'saka' | 'dlan';
export type LanacBok = 'trup' | 'glava' | 'noga' | 'ruka' | 'saka';
export type KomadBok = [sloj: SlojBok, dio: string, lanac: LanacBok, linije: number[][]];

export const LIK_BOK: KomadBok[] = [
''' + ',\n'.join(redovi) + '\n];\n')
    print(len(komadi), 'pieces,', broj, 'points,', os.path.getsize(put), 'bytes')
