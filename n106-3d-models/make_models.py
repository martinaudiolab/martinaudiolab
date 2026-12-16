"""Generate OBJ/MTL models of the N-106 through-hole parts.

Units are millimetres. Origin is the centre of the footprint (midway between
the two pins), Z = 0 is the top surface of the PCB, +Z points up and the leads
run down through the board. Pins lie on the X axis. On the electrolytics,
pin 1 (+) is at -X and the negative stripe faces the negative lead at +X.

Run:  python make_models.py   (writes the .obj/.mtl files next to this script)
"""

import math
import os

SEG = 64            # facets around every round part
PCB = 1.6           # board thickness
PROTRUDE = 1.9      # lead length left below the board after trimming
LEAD_END = -(PCB + PROTRUDE)

MATERIALS = {
    # name: (diffuse RGB, specular RGB, shininess)
    "lead_tin":    ((0.78, 0.78, 0.80), (0.9, 0.9, 0.9), 120),
    "cmf_body":    ((0.58, 0.31, 0.20), (0.15, 0.15, 0.15), 20),
    "pr02_body":   ((0.82, 0.24, 0.13), (0.10, 0.10, 0.10), 10),
    "band_red":    ((0.62, 0.03, 0.03), (0.10, 0.10, 0.10), 10),
    "band_black":  ((0.05, 0.05, 0.05), (0.10, 0.10, 0.10), 10),
    "band_gold":   ((0.83, 0.66, 0.22), (0.9, 0.8, 0.4), 80),
    "cap_sleeve":  ((0.05, 0.05, 0.06), (0.35, 0.35, 0.35), 60),
    "cap_stripe":  ((0.55, 0.56, 0.58), (0.35, 0.35, 0.35), 60),
    "cap_top":     ((0.74, 0.75, 0.77), (0.8, 0.8, 0.8), 90),
    "cap_vent":    ((0.32, 0.33, 0.35), (0.2, 0.2, 0.2), 30),
    "cap_bung":    ((0.13, 0.13, 0.13), (0.05, 0.05, 0.05), 5),
    "c430_body":   ((0.93, 0.80, 0.12), (0.25, 0.25, 0.2), 25),
    "gold":        ((0.86, 0.66, 0.26), (1.0, 0.85, 0.5), 150),
    "gold_dark":   ((0.42, 0.31, 0.11), (0.5, 0.4, 0.2), 60),
    "rca_body":    ((0.06, 0.06, 0.06), (0.12, 0.12, 0.12), 15),
    "rca_thread":  ((0.08, 0.08, 0.08), (0.25, 0.25, 0.25), 30),
    "ptfe_white":  ((0.93, 0.93, 0.91), (0.2, 0.2, 0.2), 20),
    "ring_red":    ((0.85, 0.06, 0.04), (0.3, 0.3, 0.3), 40),
}


# ----------------------------------------------------------------- geometry

def sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def mul(a, s): return (a[0] * s, a[1] * s, a[2] * s)
def dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0])
def norm(a):
    l = math.sqrt(dot(a, a))
    return (a[0] / l, a[1] / l, a[2] / l) if l > 1e-12 else (0.0, 0.0, 0.0)


class Mesh:
    def __init__(self):
        self.v = []
        self.f = []   # (material, [vertex indices]) counter-clockwise from outside

    def vert(self, p):
        self.v.append(p)
        return len(self.v) - 1

    def face(self, mat, idx):
        self.f.append((mat, idx))

    # Surface of revolution. profile: list of (r, a); seg_mat(i, theta) gives
    # the material of the band between profile points i and i+1. The profile
    # must run counter-clockwise in the (r, a) plane (r right, a up) so the
    # normals face outwards. place(r, theta, a) maps to world coordinates.
    def lathe(self, profile, seg_mat, place):
        rings = []
        for r, a in profile:
            if r < 1e-9:
                rings.append([self.vert(place(0.0, 0.0, a))] * SEG)
            else:
                rings.append([self.vert(place(r, 2 * math.pi * j / SEG, a))
                              for j in range(SEG)])
        for i in range(len(profile) - 1):
            for j in range(SEG):
                k = (j + 1) % SEG
                quad = [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]]
                idx = []
                for q in quad:
                    if q not in idx:
                        idx.append(q)
                if len(idx) >= 3:
                    self.face(seg_mat(i, 2 * math.pi * (j + 0.5) / SEG), idx)

    # Round wire swept along a polyline lying in the XZ plane, capped at both ends.
    def tube(self, path, radius, mat):
        b = (0.0, 1.0, 0.0)
        rings = []
        for i, c in enumerate(path):
            if i == 0:
                t = norm(sub(path[1], path[0]))
            elif i == len(path) - 1:
                t = norm(sub(path[-1], path[-2]))
            else:
                t = norm(add(norm(sub(path[i], path[i - 1])),
                             norm(sub(path[i + 1], path[i]))))
            n = norm(cross(b, t))
            rings.append([self.vert(add(c, add(mul(n, radius * math.cos(th)),
                                                mul(b, radius * math.sin(th)))))
                          for th in (2 * math.pi * j / SEG for j in range(SEG))])
        for i in range(len(path) - 1):
            for j in range(SEG):
                k = (j + 1) % SEG
                self.face(mat, [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]])
        self.face(mat, list(reversed(rings[0])))
        self.face(mat, list(rings[-1]))

    def box(self, lo, hi, mat):
        x0, y0, z0 = lo
        x1, y1, z1 = hi
        p = [self.vert(q) for q in [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
                                    (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]]
        for q in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                  (2, 3, 7, 6), (3, 0, 4, 7)]:
            self.face(mat, [p[i] for i in q])

    # -------------------------------------------------------------- output
    def write(self, path, name, crease_deg=40.0):
        fn = []
        for _, idx in self.f:
            n = (0.0, 0.0, 0.0)
            for i in range(len(idx)):
                a, b2 = self.v[idx[i]], self.v[idx[(i + 1) % len(idx)]]
                n = add(n, ((a[1] - b2[1]) * (a[2] + b2[2]),
                            (a[2] - b2[2]) * (a[0] + b2[0]),
                            (a[0] - b2[0]) * (a[1] + b2[1])))
            fn.append(n)                           # area weighted (Newell)
        unit = [norm(n) for n in fn]
        adj = [[] for _ in self.v]
        for fi, (_, idx) in enumerate(self.f):
            for v in idx:
                adj[v].append(fi)
        limit = math.cos(math.radians(crease_deg))
        normals, nindex = [], {}
        corner_n = []
        for fi, (_, idx) in enumerate(self.f):
            row = []
            for v in idx:
                s = (0.0, 0.0, 0.0)
                for g in adj[v]:
                    if dot(unit[g], unit[fi]) >= limit:
                        s = add(s, fn[g])
                s = norm(s)
                key = (round(s[0], 4), round(s[1], 4), round(s[2], 4))
                if key not in nindex:
                    nindex[key] = len(normals)
                    normals.append(key)
                row.append(nindex[key])
            corner_n.append(row)

        mtl = os.path.splitext(os.path.basename(path))[0] + ".mtl"
        used = sorted({m for m, _ in self.f})
        with open(os.path.join(os.path.dirname(path), mtl), "w", newline="\n") as fh:
            for m in used:
                kd, ks, ns = MATERIALS[m]
                fh.write(f"newmtl {m}\nKa 0 0 0\nKd {kd[0]} {kd[1]} {kd[2]}\n"
                         f"Ks {ks[0]} {ks[1]} {ks[2]}\nNs {ns}\nd 1\nillum 2\n\n")
        with open(path, "w", newline="\n") as fh:
            fh.write(f"# {name}\n# units: mm, origin at footprint centre, Z=0 at PCB top\n")
            fh.write(f"mtllib {mtl}\no {name}\n")
            for p in self.v:
                fh.write(f"v {p[0]:.5f} {p[1]:.5f} {p[2]:.5f}\n")
            for n in normals:
                fh.write(f"vn {n[0]:.4f} {n[1]:.4f} {n[2]:.4f}\n")
            for m in used:
                fh.write(f"usemtl {m}\n")
                for fi, (fm, idx) in enumerate(self.f):
                    if fm == m:
                        fh.write("f " + " ".join(f"{v + 1}//{n + 1}"
                                                 for v, n in zip(idx, corner_n[fi])) + "\n")


# ------------------------------------------------------------------ parts

def quarter(r0, a0, r1, a1, steps=8, outward_first=True):
    """Quarter-ellipse between two profile points (excludes the first point)."""
    pts = []
    for s in range(1, steps + 1):
        t = (math.pi / 2) * s / steps
        if outward_first:   # leaves (r0, a0) moving in +r, arrives at (r1, a1) moving in a
            pts.append((r0 + (r1 - r0) * math.sin(t), a0 + (a1 - a0) * (1 - math.cos(t))))
        else:               # leaves moving in a, arrives moving in r
            pts.append((r0 + (r1 - r0) * (1 - math.cos(t)), a0 + (a1 - a0) * math.sin(t)))
    return pts


def axial_leads(mesh, body_len, height, pitch, lead_d):
    rb = min(1.0 * lead_d + 0.2, pitch / 2 - body_len / 2 - 0.1)  # bend radius
    for side in (-1, 1):
        cx = side * (pitch / 2 - rb)
        path = [(side * (body_len / 2 - 0.6), 0.0, height), (cx, 0.0, height)]
        for s in range(1, 9):
            phi = (math.pi / 2) * s / 8
            path.append((cx + side * rb * math.sin(phi), 0.0, height - rb + rb * math.cos(phi)))
        path.append((side * pitch / 2, 0.0, LEAD_END))
        mesh.tube(path, lead_d / 2, "lead_tin")


def axial_resistor(body_len, body_d, pitch, lead_d, profile_fn):
    m = Mesh()
    R = body_d / 2
    profile, mats = profile_fn(body_len, R, lead_d / 2)
    # axis along X, body resting on the board: centre height = R
    m.lathe(profile, lambda i, th: mats[i],
            lambda r, th, a: (a, r * math.cos(th), R + r * math.sin(th)))
    axial_leads(m, body_len, R, pitch, lead_d)
    return m


def cmf55_profile(L, R, rl):
    a0 = -L / 2
    Rm = R - 0.10                     # slight waist between the end caps
    half = [(rl, a0)]
    half += quarter(rl, a0, R, a0 + 0.45)
    half += [(R, a0 + 1.25), (Rm, a0 + 1.55)]
    mirrored = [(r, -a) for r, a in reversed(half)]
    prof = half + mirrored
    return prof, ["cmf_body"] * (len(prof) - 1)


def pr02_profile(L, R, rl):
    a0 = -L / 2
    nip = rl + 0.18
    half = [(rl, a0), (nip, a0), (nip + 0.25, a0 + 0.35)]
    half += quarter(nip + 0.25, a0 + 0.35, R, a0 + 1.0)
    shoulder = len(half)
    mirrored = [(r, -a) for r, a in reversed(half)]
    # colour code 22R 5 %: red, red, black, gold, read from the -X end
    bands = [(-2.9, 0.65, "band_red"), (-1.75, 0.65, "band_red"),
             (-0.6, 0.65, "band_black"), (2.0, 0.65, "band_gold")]
    middle, mats_mid = [], []
    for start, width, mat in bands:
        middle += [(R, start), (R, start + width)]
        mats_mid += ["pr02_body", mat]
    prof = half + middle + mirrored
    mats = ["pr02_body"] * (shoulder - 1) + mats_mid + ["pr02_body"] * len(mirrored)
    return prof, mats


def c430_profile(L, R, rl):
    """KEMET C430 moulded axial ceramic: straight barrel with well-rounded ends."""
    a0 = -L / 2
    half = [(rl, a0)] + quarter(rl, a0, R, a0 + 0.7, steps=10)
    mirrored = [(r, -a) for r, a in reversed(half)]
    prof = half + mirrored
    return prof, ["c430_body"] * (len(prof) - 1)


def electrolytic(D, H, pitch, lead_d, vent):
    m = Mesh()
    R = D / 2
    Rb = R - 0.35
    prof = [(0.0, 0.0), (Rb, 0.0), (Rb, 0.30),               # rubber bung
            (R - 0.30, 0.30)]
    prof += quarter(R - 0.30, 0.30, R, 0.60, steps=6)          # bottom curl
    prof += [(R, H - 0.50)]
    prof += quarter(R, H - 0.50, R - 0.35, H, steps=6, outward_first=False)
    prof += [(R - 0.50, H - 0.05), (R - 0.50, H - 0.20), (0.0, H - 0.20)]
    n_bung = 2      # bung underside and side; the fold under the sleeve is sleeve
    n_top = 1       # only the flat aluminium disc
    n_sleeve = len(prof) - 1 - n_bung - n_top
    stripe_half = math.radians(28)

    def seg_mat(i, th):
        if i < n_bung:
            return "cap_bung"
        if i >= n_bung + n_sleeve:
            return "cap_top"
        d = math.atan2(math.sin(th), math.cos(th))   # angle from +X
        return "cap_stripe" if abs(d) < stripe_half else "cap_sleeve"

    m.lathe(prof, seg_mat, lambda r, th, a: (r * math.cos(th), r * math.sin(th), a))
    if vent:
        ln, w, z = 0.62 * D, 0.16, H - 0.20
        m.box((-ln / 2, -w / 2, z), (ln / 2, w / 2, z + 0.03), "cap_vent")
        m.box((-w / 2, -ln / 2, z), (w / 2, ln / 2, z + 0.03), "cap_vent")
    for x in (-pitch / 2, pitch / 2):
        m.tube([(x, 0.0, 0.25), (x, 0.0, LEAD_END)], lead_d / 2, "lead_tin")
    return m


def prism_xz(poly, y0, y1, mat, mesh):
    """Convex polygon in the XZ plane (counter-clockwise seen from -Y), extruded y0 -> y1 (y0 < y1)."""
    n = len(poly)
    front = [mesh.vert((x, y0, z)) for x, z in poly]
    back = [mesh.vert((x, y1, z)) for x, z in poly]
    mesh.face(mat, front)                         # faces -Y
    mesh.face(mat, list(reversed(back)))          # faces +Y
    for i in range(n):
        k = (i + 1) % n
        mesh.face(mat, [front[k], front[i], back[i], back[k]])


def rca_er106(ring="ring_red"):
    """Elecaudio ER-106 right-angle PCB RCA socket, from the 35.4 REF drawing.

    Origin: centre (signal) pin. Jack points to -Y (towards the panel),
    Z = 0 is the seating plane (bottom of the standoff feet).
    """
    m = Mesh()
    W, D, H, FEET = 14.7, 14.9, 13.9, 0.55       # body, standoff height
    REAR = 1.3                                    # rear face to the thin pins
    y_rear, y_front = REAR, REAR - D              # +1.3 .. -13.6
    AX = FEET + (H - FEET) / 2                    # jack axis height, ~7.2

    # body block on four standoff feet
    m.box((-W / 2, y_front, FEET), (W / 2, y_rear, H), "rca_body")
    for sx in (-1, 1):
        for y in (y_front + 0.4, y_rear - 2.0):
            x0 = sx * (W / 2 - 0.4)
            m.box((min(x0, x0 - sx * 1.6), y, 0.0), (max(x0, x0 - sx * 1.6), y + 1.6, FEET),
                  "rca_body")

    # revolved front section; a = distance in front of y = 0 (a = -y)
    def place(r, th, a):
        return (r * math.cos(th), -a, AX + r * math.sin(th))

    a_body = -y_front                             # 13.6
    a_thread_end = a_body + 8.8                   # 22.4
    a_tip = a_thread_end + 11.7                   # 34.1 (35.4 overall from the rear)
    a_step = a_tip - 6.2                          # 27.9
    R_TH, R_ROOT, R_COL, R_TIP = 12.3 / 2, 5.75, 10.5 / 2, 8.3 / 2
    prof, mats = [(0.0, a_body - 0.2)], []
    prof.append((R_ROOT, a_body - 0.2)); mats.append("rca_thread")
    half_pitch = 25.4 / 28 / 2
    a = a_body - 0.2
    up = True
    while a + half_pitch < a_thread_end:
        a += half_pitch
        prof.append((R_TH if up else R_ROOT, a)); mats.append("rca_thread")
        up = not up
    prof.append((R_ROOT, a_thread_end)); mats.append("rca_thread")
    prof.append((R_COL, a_thread_end)); mats.append("rca_thread")      # front face of the thread
    for r, a2, mat in [
            (R_COL, a_thread_end + 1.1, "gold"),
            (R_COL - 0.08, a_thread_end + 1.1, "gold"),
            (R_COL - 0.08, a_thread_end + 1.7, ring),                   # colour ring
            (R_COL, a_thread_end + 1.7, ring),
            (R_COL, a_step - 0.35, "gold"),
            (R_COL - 0.35, a_step, "gold"),
            (R_TIP, a_step, "gold"),
            (R_TIP, a_tip - 0.25, "gold"),
            (R_TIP - 0.25, a_tip, "gold"),
            (2.95, a_tip, "gold"),                                      # mouth of the barrel
            (2.95, a_tip - 0.7, "gold"),                                # bore wall
            (1.6, a_tip - 0.7, "ptfe_white"),                           # insulator face
            (1.6, a_tip - 6.0, "gold_dark"),                            # centre contact bore
            (0.0, a_tip - 6.0, "gold_dark")]:
        prof.append((r, a2)); mats.append(mat)
    m.lathe(prof, lambda i, th: mats[i], place)

    # washer and hex nut (16 A/F, flats top and bottom) against the body
    m.lathe([(0.0, a_body), (8.0, a_body), (8.0, a_body + 0.5), (0.0, a_body + 0.5)],
            lambda i, th: "gold", place)
    rc = 8.0 / math.cos(math.radians(30))
    hexagon = [(rc * math.cos(math.radians(60 * k)), AX + rc * math.sin(math.radians(60 * k)))
               for k in range(6)]
    prism_xz(hexagon, -(a_body + 2.9), -(a_body + 0.5), "gold", m)

    # rear opening
    m.lathe([(0.0, -(y_rear + 0.02)), (2.6, -(y_rear + 0.02))], lambda i, th: "gold_dark", place)

    # pins (Z axis lathes): two 0.9 mm pins on the rear row, two 1.9 mm pegs
    def zpin(x, y, prof_z):
        m.lathe(prof_z, lambda i, th: "gold", lambda r, th, a: (x + r * math.cos(th),
                                                               y + r * math.sin(th), a))
    thin = [(0.0, -6.7), (0.2, -6.7), (0.45, -6.2), (0.45, FEET + 1.0), (0.0, FEET + 1.0)]
    zpin(0.0, 0.0, thin)                          # centre pin
    zpin(2.5, 0.0, thin)                          # offset pin, right of centre seen from the front
    peg = [(0.0, -4.9)] + quarter(0.0, -4.9, 0.95, -4.3, steps=6) + [(0.95, FEET + 1.0),
                                                                     (0.0, FEET + 1.0)]
    for sx in (-1, 1):
        zpin(sx * 10.1 / 2, -5.1, peg)
    return m


PARTS = {
    # file name: builder
    "Vishay_CMF55_L6.1_D2.3_P8.2":
        lambda: axial_resistor(6.1, 2.3, 8.2, 0.64, cmf55_profile),
    "Vishay_PR02_L10.0_D3.9_P12.4":
        lambda: axial_resistor(10.0, 3.9, 12.4, 0.80, pr02_profile),
    "KEMET_C430_L6.1_D3.8_P8.7":
        lambda: axial_resistor(6.1, 3.8, 8.7, 0.51, c430_profile),
    "CP_Radial_D5.0_H11.0_P2.00":
        lambda: electrolytic(5.0, 11.0, 2.0, 0.50, vent=False),
    "CP_Radial_D6.3_H11.2_P2.50":
        lambda: electrolytic(6.3, 11.2, 2.5, 0.50, vent=True),
    "CP_Radial_D10.0_H20.0_P5.00":
        lambda: electrolytic(10.0, 20.0, 5.0, 0.60, vent=True),
    "Elecaudio_ER-106_RCA_RightAngle":
        lambda: rca_er106("ring_red"),
}


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    for name, build in PARTS.items():
        mesh = build()
        mesh.write(os.path.join(here, name + ".obj"), name)
        xs, ys, zs = zip(*mesh.v)
        print(f"{name}: {len(mesh.v)} verts, {len(mesh.f)} faces, "
              f"X {min(xs):.2f}..{max(xs):.2f}  Y {min(ys):.2f}..{max(ys):.2f}  "
              f"Z {min(zs):.2f}..{max(zs):.2f}")
