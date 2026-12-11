#!/usr/bin/env python3
"""
SpinCade v0.4.0 — Modern Curved Arcade Bartop Generator (SEGA Astro City Style)
RetroLab OS & SpinCade (Davide A. Cusano — RetroLab © 2026)

Complete aesthetic & structural redesign:
  - Continuous sinuous S-curve arcade side cheeks (01 SX & 02 DX) with R10 mm
    sculpted outer edge radius, overhanging marquee hood, and recessed monitor shroud.
  - Monolithic central cabinet body (03) with 16-deg reclined & 35mm-recessed
    screen bulkhead, integrated 2x 6806-2RS bearing housing, Hall sensor pockets,
    Raspberry Pi 5 + Pimoroni NVMe Base standoffs, and curved tapered rear shell.
  - Overhanging 18-deg curved marquee (04a) + flush 0.000mm AMS multicolor
    'SPINCADE' logo (04b) + dual speaker grilles, printed face-down on P1S AMS.
  - Ergonomic 7-deg tilted control panel (05) with R13mm bullnose wrist-rest,
    Industrias Lorenzo (IL) Eurojoystick + 6x IL PSL-L + 2x Service + LPD3806 Spinner.
  - Watertight rotating mechanics (06 Bezel, 07 7" Cradle, 08 Hollow GT2 80T Hub,
    09 NEMA 17 Bracket) aligned along the 16-deg screen axis.
  - Built-in 3D Z-buffer multi-angle PNG renderer (PREVIEW_3D_MULTIANGOLO.png).

Build Plate Targets:
  - Bambu Lab H2D (350 x 320 x 325 mm)
  - Bambu Lab P1S Combo AMS (256 x 256 x 256 mm)
"""

from __future__ import annotations

import math
import sys
import time
from pathlib import Path
from typing import Dict, List, Sequence, Tuple

import manifold3d as m3d
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import shapely.affinity as saff
import shapely.geometry as sgeom
import shapely.ops as sops
import trimesh

# =============================================================================
# GLOBAL PARAMETERS & TOLERANCES (all dimensions in mm)
# =============================================================================
OUT_DIR = Path(__file__).resolve().parent / "3d_curved_stl"

PLATE_H2D = (350.0, 320.0, 325.0)
PLATE_P1S = (256.0, 256.0, 256.0)

# Print clearances & Heat-set brass insert hole diameters
PRINT_CLEARANCE = 0.25
INSERT_M25_D = 3.5   # M2.5 brass heat-set insert hole
INSERT_M3_D = 4.2    # M3 brass heat-set insert hole
INSERT_M4_D = 5.6    # M4 brass heat-set insert hole
THRU_M3_D = 3.4      # M3 clearance hole
THRU_M4_D = 4.4      # M4 clearance hole

# Cabinet Overall Architecture (SEGA Astro City / Modern Curved Bartop)
#   X: Width   -> Inner body = 250 mm (fits P1S AMS 256mm for marquee!), Cheeks = 18 mm each -> Total 286 mm
#   Y: Depth   -> 0 (front nose of control panel) to 304 mm (curved rear)
#   Z: Height  -> 0 (base) to 346 mm (curved marquee roof)
CORE_W = 250.0          # Width of central body, control panel, and marquee
CHEEK_T = 18.0          # Thickness of each sculpted side cheek
CHEEK_EDGE_R = 9.5      # Smooth outer perimeter rounding radius on cheeks
TOTAL_W = CORE_W + 2.0 * CHEEK_T  # 286.0 mm

# Angles (degrees)
SCREEN_TILT_DEG = 16.0   # Screen tilted backward 16 deg
CP_TILT_DEG = 7.0        # Control panel tilted 7 deg toward player
MARQ_TILT_DEG = 18.0     # Marquee front face tilted 18 deg

# Screen Axis in Global (Y, Z)
SCREEN_CY = 158.0
SCREEN_CZ = 212.0
# Unit vectors for screen plane:
#   n = forward normal pointing toward player (-Y, +Z)
#   t = tangent pointing up along screen face (+Y, +Z)
_SC_RAD = math.radians(SCREEN_TILT_DEG)
SC_NX, SC_NY, SC_NZ = 0.0, -math.cos(_SC_RAD), math.sin(_SC_RAD)
SC_TY, SC_TZ = math.sin(_SC_RAD), math.cos(_SC_RAD)

# Control Panel Plane Anchor in Global (Y, Z)
# Top surface starts near (Y=14, Z=88) and rises 7 deg to rear (Y=156, Z=105.4)
CP_LEN = 160.0          # Total length along 7-deg slope (including R13 front bullnose)
CP_THICK = 22.0         # Outer structural thickness (6mm solid top deck + recessed skirt)
CP_DECK_T = 6.0         # Solid deck thickness for IL PSL-L locknuts
CP_PIVOT_Y = 82.0       # Center of control panel top surface in Global Y
CP_PIVOT_Z = 96.5       # Center of control panel top surface in Global Z

# Marquee Front Plane in Global (Y, Z)
# Overhangs forward to Y=80..96, Z=296..344!
MARQ_BOT_Y, MARQ_BOT_Z = 80.0, 296.0
MARQ_FACE_H = 50.0
_MQ_RAD = math.radians(MARQ_TILT_DEG)
MARQ_TOP_Y = MARQ_BOT_Y + MARQ_FACE_H * math.sin(_MQ_RAD)  # ~95.45 mm
MARQ_TOP_Z = MARQ_BOT_Z + MARQ_FACE_H * math.cos(_MQ_RAD)  # ~343.55 mm
LOGO_DEPTH = 0.6  # 3 layers @ 0.20mm for crisp AMS multicolor swap

# Rotating Mechanics Dimensions (proven watertight P1S parts)
BEARING_BORE_D = 42.3   # 2x 6806-2RS (30x42x7mm)
BEZEL_OD = 226.0
BEZEL_ID = 206.0
BEZEL_H = 14.0
CRADLE_OD = 204.0
CRADLE_H = 19.0
HUB_FLANGE_D = 70.0
HUB_TOTAL_H = 52.0
HUB_SHAFT_OD = 29.85
HUB_BORE_ID = 22.0
HUB_MAGNET_R = 26.0
NEMA_W = 64.0
NEMA_D = 54.0
NEMA_H = 36.0

# Shared Mounting Coordinates (exact 0.00mm mating!)
# 6x M4 bolts per side cheek into central body (Y, Z in global coords)
CHEEK_M4_YZ = [
    (46.0, 26.0),
    (160.0, 26.0),
    (264.0, 32.0),
    (272.0, 148.0),
    (256.0, 268.0),
    (168.0, 316.0),
]

# 6x M3 bolts for Control Panel (in CP local X, Y_local)
CP_M3_LOCAL = [
    (-112.0, -56.0),
    (0.0, -64.0),
    (112.0, -56.0),
    (-112.0, 62.0),
    (0.0, 64.0),
    (112.0, 62.0),
]

# 4x M3 bolts for Marquee -> Central Body roof (Global X, Y at Z=316..340)
MARQ_M3_XY = [
    (-102.0, 178.0),
    (102.0, 178.0),
    (-102.0, 152.0),
    (102.0, 152.0),
]

# NEMA 17 bracket mounting holes (4x M4 local to bracket base)
NEMA_BASE_M4_XY = [
    (-20.0, -7.0),
    (20.0, -7.0),
    (-20.0, 7.0),
    (20.0, 7.0),
]

# Front Lower Fascia START & SELECT/HOTKEY Buttons (2x IL PSL-L Ø28.4mm)
FRONT_BTN_X = (-42.0, 42.0)
FRONT_BTN_Z = 32.5          # Centered on ~66mm front fascia (Z=0..66.25), perpendicular to 8-deg taper
FRONT_BTN_TILT_DEG = 8.0

# Rear Maintenance Access Door (10_sportello_posteriore_P1S.stl)
DOOR_W = 190.0              # Window opening width in X (mm)
DOOR_H = 175.0              # Window opening height in Z (mm)
DOOR_R = 12.0               # Corner radius of window opening (mm)
DOOR_CZ = 172.0             # Center Z of rear access door (clears lower I/O at Z=26..46)
DOOR_CLEARANCE = 0.35       # Clearance per side between door and window opening (mm)
DOOR_SEAT_Y = 291.5         # Flat internal rabbet plane in Global Y (door prints flat on P1S!)
DOOR_M3_XZ = [
    (-83.0, DOOR_CZ - 75.5),  # (-83.0, 96.5)
    (83.0, DOOR_CZ - 75.5),   # (+83.0, 96.5)
    (-83.0, DOOR_CZ + 75.5),  # (-83.0, 247.5)
    (83.0, DOOR_CZ + 75.5),   # (+83.0, 247.5)
]


# =============================================================================
# GEOMETRY & BEZIER HELPERS (manifold3d + shapely)
# =============================================================================
def cubic_bezier(
    p0: Tuple[float, float],
    p1: Tuple[float, float],
    p2: Tuple[float, float],
    p3: Tuple[float, float],
    steps: int = 20,
) -> List[Tuple[float, float]]:
    """Sample a cubic Bezier curve from p0 to p3 (excluding p0 so chains concatenate cleanly)."""
    pts: List[Tuple[float, float]] = []
    for i in range(1, steps + 1):
        t = i / steps
        mt = 1.0 - t
        x = (mt**3) * p0[0] + 3 * (mt**2) * t * p1[0] + 3 * mt * (t**2) * p2[0] + (t**3) * p3[0]
        y = (mt**3) * p0[1] + 3 * (mt**2) * t * p1[1] + 3 * mt * (t**2) * p2[1] + (t**3) * p3[1]
        pts.append((x, y))
    return pts


def _rot_matrix(rx_deg: float = 0.0, ry_deg: float = 0.0, rz_deg: float = 0.0) -> np.ndarray:
    """Return 3x4 affine rotation matrix (XYZ Euler) for manifold3d.transform()."""
    rx, ry, rz = math.radians(rx_deg), math.radians(ry_deg), math.radians(rz_deg)
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], dtype=np.float64)
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], dtype=np.float64)
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]], dtype=np.float64)
    R = Rz @ Ry @ Rx
    M = np.zeros((3, 4), dtype=np.float64)
    M[:, :3] = R
    return M


def shapely_to_cross_section(geom: sgeom.base.BaseGeometry) -> m3d.CrossSection:
    """Convert a Shapely Polygon or MultiPolygon into a manifold3d CrossSection."""
    polys: List[List[Tuple[float, float]]] = []
    if geom.is_empty:
        return m3d.CrossSection()
    geoms = list(geom.geoms) if hasattr(geom, "geoms") else [geom]
    for g in geoms:
        if not isinstance(g, sgeom.Polygon) or g.is_empty:
            continue
        ext = list(g.exterior.coords)[:-1]
        if len(ext) >= 3:
            if not sgeom.LinearRing(g.exterior.coords).is_ccw:
                ext = list(reversed(ext))
            polys.append(ext)
        for interior in g.interiors:
            hole = list(interior.coords)[:-1]
            if len(hole) >= 3:
                if sgeom.LinearRing(interior.coords).is_ccw:
                    hole = list(reversed(hole))
                polys.append(hole)
    return m3d.CrossSection(polys)


def extrude_poly(poly: sgeom.base.BaseGeometry, height: float, z0: float = 0.0) -> m3d.Manifold:
    """Extrude a Shapely 2D geometry along +Z from z0 to z0 + height."""
    cs = shapely_to_cross_section(poly)
    solid = cs.extrude(height)
    if abs(z0) > 1e-9:
        solid = solid.translate([0.0, 0.0, z0])
    return solid


def extrude_yz_along_x(poly_yz: sgeom.base.BaseGeometry, width_x: float, x0: float = 0.0) -> m3d.Manifold:
    """
    Extrude a 2D profile defined in global (Y, Z) coordinates along global X from x0 to x0 + width_x.
    Mapping: local (u=Y, v=Z, w=X_extrude) -> global (X=w+x0, Y=u, Z=v).
    Affine matrix for (u, v, w) -> (w, u, v): det = +1 (preserves right-handedness!).
    """
    solid = extrude_poly(poly_yz, width_x, 0.0)
    M = np.array([
        [0.0, 0.0, 1.0, x0],
        [1.0, 0.0, 0.0, 0.0],
        [0.0, 1.0, 0.0, 0.0],
    ], dtype=np.float64)
    return solid.transform(M)


def box(dx: float, dy: float, dz: float, cx: float = 0.0, cy: float = 0.0, z0: float = 0.0) -> m3d.Manifold:
    """Axis-aligned box centered in X/Y at (cx, cy) and spanning Z in [z0, z0 + dz]."""
    return m3d.Manifold.cube([dx, dy, dz], center=True).translate([cx, cy, z0 + dz / 2.0])


def cyl(d: float, h: float, cx: float = 0.0, cy: float = 0.0, z0: float = 0.0, segs: int = 48) -> m3d.Manifold:
    """Vertical cylinder centered in X/Y at (cx, cy) and spanning Z in [z0, z0 + h]."""
    return m3d.CrossSection.circle(d / 2.0, segs).extrude(h).translate([cx, cy, z0])


def cone(d_bot: float, d_top: float, h: float, cx: float = 0.0, cy: float = 0.0, z0: float = 0.0, segs: int = 48) -> m3d.Manifold:
    """Vertical frustum/cone from d_bot at z0 to d_top at z0 + h."""
    if d_bot <= 1e-6:
        # Inverted cone: build right-side up then mirror Z
        return m3d.CrossSection.circle(d_top / 2.0, segs).extrude(h, scale_top=(0.0, 0.0)).mirror([0.0, 0.0, 1.0]).translate([cx, cy, z0 + h])
    s = max(0.0, d_top / d_bot)
    return m3d.CrossSection.circle(d_bot / 2.0, segs).extrude(h, scale_top=(s, s)).translate([cx, cy, z0])


def rounded_rect_poly(w: float, d: float, r: float, cx: float = 0.0, cy: float = 0.0, quad_segs: int = 16) -> sgeom.Polygon:
    r = min(r, w / 2.0 - 0.1, d / 2.0 - 0.1)
    inner = sgeom.box(cx - w / 2.0 + r, cy - d / 2.0 + r, cx + w / 2.0 - r, cy + d / 2.0 - r)
    return inner.buffer(r, quad_segs=quad_segs)


def stadium_poly(length: float, width: float, cx: float = 0.0, cy: float = 0.0, segs: int = 16) -> sgeom.Polygon:
    r = width / 2.0
    half_straight = max(0.0, (length - width) / 2.0)
    line = sgeom.LineString([(cx - half_straight, cy), (cx + half_straight, cy)])
    return line.buffer(r, quad_segs=segs)


def union_all(solids: Sequence[m3d.Manifold]) -> m3d.Manifold:
    solids = [s for s in solids if not s.is_empty()]
    if not solids:
        return m3d.Manifold()
    if len(solids) == 1:
        return solids[0]
    return m3d.Manifold.batch_boolean(solids, m3d.OpType.Add)


def place_on_bed(solid: m3d.Manifold, center_xy: bool = True) -> m3d.Manifold:
    bb = solid.bounding_box()
    dx = -(bb[0] + bb[3]) / 2.0 if center_xy else 0.0
    dy = -(bb[1] + bb[4]) / 2.0 if center_xy else 0.0
    dz = -bb[2]
    return solid.translate([dx, dy, dz])


def manifold_to_trimesh(solid: m3d.Manifold) -> trimesh.Trimesh:
    mesh = solid.to_mesh()
    verts = np.asarray(mesh.vert_properties[:, :3], dtype=np.float64)
    faces = np.asarray(mesh.tri_verts, dtype=np.int64)
    return trimesh.Trimesh(vertices=verts, faces=faces, process=False)


# =============================================================================
# ICONIC CONTINUOUS ARCADE SIDE SILHOUETTE (Y = depth 0..304, Z = height 0..346)
# =============================================================================
def build_arcade_cheek_profile_2d() -> sgeom.Polygon:
    """
    Continuous, sinuous SEGA Astro City / Modern Curved Bartop side profile in (Y, Z):
      - Base: flat stable footprint Y in [26, 282], Z = 0
      - Front lower: sleek backward taper rising to rounded R14mm control panel bullnose (Y=0, Z=74)
      - Control panel deck: gentle 7-deg upward slope from (12, 92) to (134, 107)
      - Monitor shroud: smooth concave curve sweeping forward & up, overhanging the
        16-deg recessed display by ~35 mm and projecting into the marquee hood!
      - Marquee brow: crisp 18-deg forward-leaning marquee face from (80, 296) to (95.5, 343.5)
      - Roof & Rear: sweeping Astro City curved crown & tapered curved spine down to base.
    Total bounds: Y in [0, 304.0], Z in [0, 346.0] -> fits H2D (350 x 320 mm)!
    """
    pts: List[Tuple[float, float]] = [(28.0, 0.0)]

    # 1. Flat bottom to rear lower corner
    pts.append((276.0, 0.0))

    # 2. Rear lower corner -> curved tapered spine (Astro City teardrop back)
    pts += cubic_bezier((276.0, 0.0), (294.0, 0.0), (298.0, 24.0), (300.0, 68.0), steps=14)
    pts += cubic_bezier((300.0, 68.0), (305.0, 145.0), (305.0, 220.0), (292.0, 282.0), steps=18)
    pts += cubic_bezier((292.0, 282.0), (282.0, 324.0), (252.0, 342.0), (200.0, 345.0), steps=18)

    # 3. Crown roof sweeping forward to marquee top edge
    pts += cubic_bezier((200.0, 345.0), (150.0, 347.0), (114.0, 346.5), (96.0, 344.0), steps=14)

    # 4. Marquee front face (tilted 18 deg, overhanging forward to Y=80!)
    pts += cubic_bezier((96.0, 344.0), (94.0, 343.5), (93.0, 341.0), (92.0, 338.0), steps=6)
    pts.append((80.5, 298.0))

    # 5. Marquee lower lip curving smoothly into overhanging monitor hood cheek
    pts += cubic_bezier((80.5, 298.0), (79.0, 292.0), (85.0, 285.0), (95.0, 280.0), steps=12)

    # 6. Monitor shroud cheek edge (recesses screen by ~35-42mm!) sweeping down into CP valley
    pts += cubic_bezier((95.0, 280.0), (108.0, 240.0), (112.0, 178.0), (120.0, 122.0), steps=18)
    pts += cubic_bezier((120.0, 122.0), (122.0, 110.0), (114.0, 104.0), (98.0, 102.0), steps=12)

    # 7. Control panel cheek rim (follows 7-deg CP slope cleanly to front bullnose!)
    pts.append((18.0, 91.5))

    # 8. Front control panel bullnose (R13mm ergonomic wrist-rest curve!)
    pts += cubic_bezier((18.0, 91.5), (3.0, 89.5), (0.0, 82.0), (0.0, 72.0), steps=14)
    pts += cubic_bezier((0.0, 72.0), (0.0, 62.0), (5.0, 52.0), (12.0, 42.0), steps=12)

    # 9. Front lower Astro City backward taper down to base
    pts += cubic_bezier((12.0, 42.0), (18.0, 32.0), (20.0, 14.0), (24.0, 4.0), steps=12)
    pts += cubic_bezier((24.0, 4.0), (25.0, 1.0), (26.5, 0.0), (28.0, 0.0), steps=6)

    poly = sgeom.Polygon(pts)
    if not poly.is_valid:
        poly = poly.buffer(0)
    return poly


def build_sculpted_cheek_solid(
    profile_yz: sgeom.Polygon,
    thickness: float = CHEEK_T,
    edge_r: float = CHEEK_EDGE_R,
    steps: int = 9,
) -> m3d.Manifold:
    """
    Build a sculpted side cheek with a continuous rounded R9.5mm outer perimeter
    using progressive 2D erosion (works cleanly on CONCAVE arcade silhouettes!).
    Built in print orientation:
      - Local X = Global Z (height 0..346 mm) -> fits H2D X=350 mm!
      - Local Y = Global Y (depth 0..304 mm)  -> fits H2D Y=320 mm!
      - Local Z = thickness 0..18 mm (flat inner mating face at Z=0, sculpted face at Z=18)
    Wait: we first build in (Y, Z_cab, T) where T in [0, thickness] is flat at T=0 and
    rounded at T=thickness, then transform to both Global and Print frames cleanly!
    """
    flat_h = thickness - edge_r
    slices: List[m3d.Manifold] = [extrude_poly(profile_yz, flat_h + 0.15, 0.0)]

    for i in range(steps):
        th0 = (math.pi / 2.0) * (i / steps)
        th1 = (math.pi / 2.0) * ((i + 1) / steps)
        z0 = flat_h + edge_r * math.sin(th0)
        z1 = flat_h + edge_r * math.sin(th1)
        # Use midpoint erosion for smooth quarter-circle profile
        th_mid = 0.5 * (th0 + th1)
        inset = edge_r * (1.0 - math.cos(th_mid))
        eroded = profile_yz.buffer(-inset, join_style=1, quad_segs=12)
        if not eroded.is_empty:
            slices.append(extrude_poly(eroded, (z1 - z0) + 0.08, z0 - 0.04))

    return union_all(slices)


# =============================================================================
# PART 01 & 02: GUANCE LATERALI SCOLPITE SX & DX (H2D: 346 x 304 x 18 mm)
# =============================================================================
def build_01_02_cheeks() -> Tuple[m3d.Manifold, m3d.Manifold, m3d.Manifold, m3d.Manifold]:
    """
    Returns (sx_print, dx_print, sx_global, dx_global):
      - Sculpted continuous S-curve arcade side cheeks (18mm thick, R9.5mm rounded outer edge)
      - 6x countersunk M4 mounting holes matching Central Body brass inserts
      - Modern angled ventilation louvers (5 parallel slots at 25 deg) on upper rear
      - DX cheek includes recessed DB15 Neo Geo Player 2 cutout (31x13mm + 2x M3 @ 33.3mm)
      - Print orientation: flat inner face on Z=0, height along X (346mm <= 350mm H2D),
        depth along Y (304mm <= 320mm H2D), thickness along Z (18mm).
    """
    profile_yz = build_arcade_cheek_profile_2d()
    base_sculpted = build_sculpted_cheek_solid(profile_yz, CHEEK_T, CHEEK_EDGE_R, steps=14)

    # Common cutouts in local (u=Y_cab, v=Z_cab, w=0..18 where w=0 is inner face, w=18 is outer face)
    common_cuts: List[m3d.Manifold] = []

    # 1. 6x M4 mounting holes with clean outer counterbore (for low-profile M4 socket cap / decorative plug)
    for my, mz in CHEEK_M4_YZ:
        common_cuts.append(cyl(THRU_M4_D, CHEEK_T + 4.0, my, mz, -2.0, segs=24))
        common_cuts.append(cyl(8.6, 8.0, my, mz, CHEEK_T - 7.5, segs=28))

    # 2. Modern angled ventilation louvers (5 sleek parallel stadium slots in upper-rear bay)
    louver_2d = sgeom.Polygon()
    for idx in range(5):
        cy_l = 248.0 - idx * 9.5
        cz_l = 186.0 + idx * 11.5
        slot = stadium_poly(44.0, 4.2, 0.0, 0.0, segs=10)
        slot = saff.rotate(slot, -28.0, origin=(0.0, 0.0))
        slot = saff.translate(slot, xoff=cy_l, yoff=cz_l)
        louver_2d = louver_2d.union(slot)
    common_cuts.append(extrude_poly(louver_2d, CHEEK_T + 4.0, -2.0))

    # 3. Subtle recessed alignment rib pocket on inner face (2.5mm deep) so Central Body self-aligns!
    sx_local = base_sculpted - union_all(common_cuts)

    # DX cheek adds the right-side DB15 Neo Geo Player 2 port at (Y=205, Z=44)
    dx_cuts: List[m3d.Manifold] = []
    db15_y, db15_z = 205.0, 44.0
    # Outer sleek recessed bezel pocket (46 x 22 mm, 5mm deep from outer face)
    db15_recess = extrude_poly(rounded_rect_poly(46.0, 22.0, 4.0, db15_y, db15_z), 7.0, CHEEK_T - 5.5)
    dx_cuts.append(db15_recess)
    # Exact DB15 connector through-slot (31.0 x 13.0 mm)
    db15_thru = extrude_poly(rounded_rect_poly(31.0, 13.0, 2.0, db15_y, db15_z), CHEEK_T + 4.0, -2.0)
    dx_cuts.append(db15_thru)
    # 2x M3 mounting holes @ 33.3 mm pitch
    for dy in (-33.3 / 2.0, 33.3 / 2.0):
        dx_cuts.append(cyl(THRU_M3_D, CHEEK_T + 4.0, db15_y + dy, db15_z, -2.0, segs=24))

    dx_local = sx_local - union_all(dx_cuts)

    # Map local (u=Y, v=Z, w=0..18) to Global Coordinates:
    #   DX cheek: inner face at X = +CORE_W/2 (+125), outer face at X = +143
    #     (u, v, w) -> (X = +125 + w, Y = u, Z = v)  [det = +1]
    M_dx_global = np.array([
        [0.0, 0.0, 1.0, CORE_W / 2.0],
        [1.0, 0.0, 0.0, 0.0],
        [0.0, 1.0, 0.0, 0.0],
    ], dtype=np.float64)
    dx_global = dx_local.transform(M_dx_global)

    #   SX cheek: mirror along w so inner face is at X = -125, outer face at X = -143!
    #     Use manifold.mirror([0, 0, 1]) first (flips winding cleanly!), then map (u, v, w) -> (-125 + w, u, v)
    sx_mirrored = sx_local.mirror([0.0, 0.0, 1.0])  # now w in [-18, 0], inner face at w=0!
    M_sx_global = np.array([
        [0.0, 0.0, 1.0, -CORE_W / 2.0],
        [1.0, 0.0, 0.0, 0.0],
        [0.0, 1.0, 0.0, 0.0],
    ], dtype=np.float64)
    sx_global = sx_mirrored.transform(M_sx_global)

    # Map to H2D Print Bed Orientation:
    #   Height (v=Z_cab, 346mm) -> Print X (<= 350mm H2D)
    #   Depth  (u=Y_cab, 304mm) -> Print Y (<= 320mm H2D)
    #   Thickness (w, 18mm)     -> Print Z (flat inner face on Z=0, sculpted R9.5mm face up!)
    #   DX print: rotate +90 deg around Z? (u, v, w) -> (-v, u, w) has det=+1 and puts v along X!
    M_print = _rot_matrix(0.0, 0.0, 90.0)
    dx_print = place_on_bed(dx_local.transform(M_print), center_xy=True)

    #   SX print: to print SX with its flat inner face on Z=0 and sculpted face UP,
    #   we mirror along X (or u) while keeping w>=0!
    #   In local coords, SX is mirror of DX along the cabinet X-axis -> which in cheek print coords
    #   is mirroring the 2D silhouette horizontally (u -> -u) while keeping w in [0, +18]!
    sx_print_raw = sx_local.mirror([1.0, 0.0, 0.0]).transform(M_print)
    sx_print = place_on_bed(sx_print_raw, center_xy=True)

    return sx_print, dx_print, sx_global, dx_global


# =============================================================================
# PART 03: CORPO CENTRALE + VANO SCHERMO INCLINATO 16° (H2D: 250 x 284 x 318 mm)
# =============================================================================
def build_core_profile_2d() -> sgeom.Polygon:
    """
    Side (Y, Z) outer silhouette of the monolithic Central Body (X in [-125, +125]):
      - Fits cleanly inside the two side cheeks!
      - Front lower apron follows the Astro City backward taper (Y=28..14, Z=0..76)
      - Open top under the Control Panel (Y=14..128, Z=76..98) so IL PSL-L buttons have 80mm depth!
      - Recessed 16-deg Screen Bulkhead plane at (Y=158, Z=212), spanning from (128, 108) to (188, 316)!
        Notice: recessed 32-42mm BEHIND the side cheek front edge!
      - Top roof ends cleanly at Z=318 (<= 325mm H2D Z-limit!) where the Marquee hood bolts on!
      - Curved tapered rear spine matches the side cheeks seamlessly!
    """
    # Screen plane points (top & bottom of recessed front face)
    sc_bot = (SCREEN_CY - 108.0 * SC_TY, SCREEN_CZ - 108.0 * SC_TZ)  # (128.2, 108.2)
    sc_top = (SCREEN_CY + 106.0 * SC_TY, SCREEN_CZ + 106.0 * SC_TZ)  # (187.2, 313.9)

    pts: List[Tuple[float, float]] = [(28.0, 0.0), (276.0, 0.0)]
    # Rear curved spine matching cheeks (slightly inset 0.5mm for clean visual reveal or flush)
    pts += cubic_bezier((276.0, 0.0), (294.0, 0.0), (298.0, 24.0), (300.0, 68.0), steps=14)
    pts += cubic_bezier((300.0, 68.0), (305.0, 145.0), (305.0, 220.0), (292.0, 282.0), steps=18)
    pts += cubic_bezier((292.0, 282.0), (285.0, 306.0), (272.0, 318.0), (248.0, 318.0), steps=12)
    # Flat top mounting deck at Z = 318.0 mm (<= 325mm H2D!) connecting to marquee rear
    pts.append((sc_top[0], 318.0))
    pts.append(sc_top)
    # 16-deg reclined recessed screen wall down to control panel rear
    pts.append(sc_bot)
    # Step down cleanly under the 7-deg tilted Control Panel
    # (CP underside sits around Z=76..92, so core front apron rises to Z=76 at Y=14)
    pts.append((126.0, 88.0))
    pts.append((14.0, 74.0))
    # Front lower Astro City taper matching cheeks
    pts += cubic_bezier((14.0, 74.0), (14.0, 56.0), (18.0, 32.0), (24.0, 4.0), steps=12)
    pts += cubic_bezier((24.0, 4.0), (25.0, 1.0), (26.5, 0.0), (28.0, 0.0), steps=6)

    poly = sgeom.Polygon(pts)
    if not poly.is_valid:
        poly = poly.buffer(0)
    return poly


def build_03_corpo_centrale() -> Tuple[m3d.Manifold, m3d.Manifold]:
    """
    Returns (core_print, core_global) — Monolithic Central Body (250 x 284 x 318 mm):
      - Hollowed structural shell (4.5mm walls, 5.0mm floor)
      - 16-deg reclined & recessed screen front wall with Ø210mm opening + 4x M3 bezel holes
      - Internal 16-deg structural bearing bulkhead (2x 6806-2RS Ø42.3mm + 2x Hall pockets)
      - Internal NEMA 17 motor shelf (4x M4 brass inserts)
      - Raspberry Pi 5 + Pimoroni NVMe Base 7mm standoffs (58x49mm M2.5 brass inserts)
      - Control panel mounting bridge & ledges (6x M3 brass inserts)
      - 6x M4 brass insert bosses on BOTH left and right sides for side cheeks
      - Rear 60mm fan grille + Pi 5 USB/LAN/SD window + IEC/DC power + rocker switch
      - Bottom ventilation slots + 4x Ø22mm rubber foot recesses
    """
    core_w = CORE_W - 0.4  # 249.6 mm (0.2mm clearance per side cheek)
    outer_poly = build_core_profile_2d()
    outer = extrude_yz_along_x(outer_poly, core_w, -core_w / 2.0)

    # Hollow interior: erode 2D profile by 5.0 mm (floor/front/rear/roof walls)
    inner_poly = outer_poly.buffer(-5.0, join_style=2)
    # Keep solid side walls of 5.0 mm (so cavity X spans [-core_w/2 + 5, +core_w/2 - 5])
    cavity = extrude_yz_along_x(inner_poly, core_w - 10.0, -(core_w - 10.0) / 2.0)

    # Open the control panel bay top so IL PSL-L buttons (65mm deep!) drop right into the base!
    cp_bay_open_2d = sgeom.Polygon([
        (22.0, 50.0), (122.0, 50.0), (122.0, 115.0), (10.0, 115.0), (10.0, 62.0),
    ])
    cp_bay_cut = extrude_yz_along_x(cp_bay_open_2d, core_w - 22.0, -(core_w - 22.0) / 2.0)

    shell = outer - union_all([cavity, cp_bay_cut])

    add_parts: List[m3d.Manifold] = [shell]
    sub_parts: List[m3d.Manifold] = []

    # Helper to place things in the 16-deg Screen Coordinate Frame:
    #   Local origin = (0, SCREEN_CY, SCREEN_CZ)
    #   Local +Z = forward normal (-0.9613 Y, +0.2756 Z) -> Rx(90 - 16) = Rx(74 deg)!
    #   Local -Z = backward along bearing axis (+0.9613 Y, -0.2756 Z)
    M_sc = _rot_matrix(90.0 - SCREEN_TILT_DEG, 0.0, 0.0)

    def to_screen_frame(m: m3d.Manifold) -> m3d.Manifold:
        return m.transform(M_sc).translate([0.0, SCREEN_CY, SCREEN_CZ])

    # 1. Internal 16-deg Bearing Bulkhead (located 34mm behind front screen face -> local Z in [-42, -34])
    #    Width = core_w - 8mm (merges cleanly into side walls), Height = 196mm
    bh_plate = box(core_w - 6.0, 196.0, 8.0, 0.0, -4.0, -42.0)
    # Bearing housing boss (Ø58mm OD, 18mm deep along local Z in [-52, -34])
    bh_boss = cyl(58.0, 18.0, 0.0, 0.0, -52.0, segs=64)
    # Radial stiffening ribs on rear of bulkhead
    bh_ribs = []
    for ang in (0.0, 45.0, 90.0, 135.0):
        rib = box(145.0, 4.5, 10.0, 0.0, 0.0, -50.0).transform(_rot_matrix(0.0, 0.0, ang))
        bh_ribs.append(rib)
    # Hall effect sensor bosses at 0° (+X) and 90° (+Y in screen frame) at R = HUB_MAGNET_R (26mm)
    hall_bosses = []
    for hx, hy in [(HUB_MAGNET_R, 0.0), (0.0, HUB_MAGNET_R)]:
        hall_bosses.append(box(10.0, 10.0, 6.0, hx, hy, -35.0))
    # Reinforcing bezel ring on rear of front screen wall (local Z in [-10, -4])
    bezel_ring = cyl(230.0, 6.0, 0.0, 0.0, -10.0, segs=72) - cyl(209.0, 10.0, 0.0, 0.0, -12.0, segs=72)

    add_parts.append(to_screen_frame(union_all([bh_plate, bh_boss, bezel_ring] + bh_ribs + hall_bosses)))

    # Screen Frame Cutouts:
    #   a) Front circular opening Ø210 mm
    sub_parts.append(to_screen_frame(cyl(210.0, 26.0, 0.0, 0.0, -16.0, segs=96)))
    #   b) 4x M3 bezel mounting holes on Ø216 mm BC (45/135/225/315 deg)
    for ang_deg in (45.0, 135.0, 225.0, 315.0):
        a = math.radians(ang_deg)
        sub_parts.append(to_screen_frame(cyl(THRU_M3_D, 24.0, 108.0 * math.cos(a), 108.0 * math.sin(a), -16.0, segs=24)))
    #   c) 2x 6806-2RS Bearing Bore (Ø42.3 mm from Z=-53 to -36) + shaft clearance Ø36mm
    sub_parts.append(to_screen_frame(cyl(BEARING_BORE_D, 17.5, 0.0, 0.0, -53.0, segs=64)))
    sub_parts.append(to_screen_frame(cyl(36.0, 34.0, 0.0, 0.0, -56.0, segs=48)))
    #   d) Hall sensor pockets (5.5 x 4.5 x 5.0 mm) + wire pass-through
    for hx, hy in [(HUB_MAGNET_R, 0.0), (0.0, HUB_MAGNET_R)]:
        sub_parts.append(to_screen_frame(box(5.5, 4.5, 5.5, hx, hy, -35.5)))
        sub_parts.append(to_screen_frame(cyl(3.2, 18.0, hx, hy, -46.0, segs=20)))
    #   e) Cable pass-through cutout at bottom of bulkhead
    sub_parts.append(to_screen_frame(box(50.0, 26.0, 18.0, -45.0, -82.0, -46.0)))

    # 2. Internal NEMA 17 Motor Shelf (right-lower rear bay, Z = 108 mm, X = +62, Y = 225)
    #    Positioned so NEMA 17 20T pulley aligns with GT2 80T pulley on bearing axis!
    nema_cx, nema_cy, nema_cz = 62.0, 225.0, 108.0
    add_parts.append(box(90.0, 74.0, 8.0, nema_cx, nema_cy, nema_cz))
    # Support gusset under motor shelf down to side wall
    add_parts.append(box(12.0, 74.0, 104.0, core_w / 2.0 - 10.0, nema_cy, 4.5))
    for dx, dy in NEMA_BASE_M4_XY:
        sub_parts.append(cyl(INSERT_M4_D, 7.5, nema_cx + dx, nema_cy + dy, nema_cz + 1.0, segs=24))

    # 3. Raspberry Pi 5 + Pimoroni NVMe Base Standoffs (58 x 49 mm pitch, 7mm tall, M2.5 inserts)
    #    Mounted on flat floor in rear-left bay: X = -58, Y = 216
    pi_cx, pi_cy = -58.0, 216.0
    for dx in (-29.0, 29.0):
        for dy in (-24.5, 24.5):
            px, py = pi_cx + dx, pi_cy + dy
            add_parts.append(cyl(9.0, 2.0, px, py, 5.0, segs=24))
            add_parts.append(cyl(6.8, 7.0, px, py, 5.0, segs=24))
            sub_parts.append(cyl(INSERT_M25_D, 6.0, px, py, 6.5, segs=24))

    # 4. Control Panel Mounting Ledges & 6x M3 Brass Insert Bosses (aligned to 7-deg CP_M3_LOCAL!)
    M_cp = _rot_matrix(CP_TILT_DEG, 0.0, 0.0)
    # Front and rear support ledges under CP
    front_ledge = box(core_w - 8.0, 18.0, 12.0, 0.0, -60.0, -CP_THICK - 11.5)
    rear_ledge = box(core_w - 8.0, 18.0, 12.0, 0.0, 62.0, -CP_THICK - 11.5)
    add_parts.append(front_ledge.transform(M_cp).translate([0.0, CP_PIVOT_Y, CP_PIVOT_Z]))
    add_parts.append(rear_ledge.transform(M_cp).translate([0.0, CP_PIVOT_Y, CP_PIVOT_Z]))
    for lx, ly in CP_M3_LOCAL:
        boss = cyl(11.0, 13.0, lx, ly, -CP_THICK - 12.5, segs=24)
        hole = cyl(INSERT_M3_D, 9.5, lx, ly, -CP_THICK - 9.0, segs=24)
        add_parts.append(boss.transform(M_cp).translate([0.0, CP_PIVOT_Y, CP_PIVOT_Z]))
        sub_parts.append(hole.transform(M_cp).translate([0.0, CP_PIVOT_Y, CP_PIVOT_Z]))

    # 5. 6x M4 Brass Insert Bosses on BOTH Left (-X) and Right (+X) outer walls for Side Cheeks
    for my, mz in CHEEK_M4_YZ:
        # Left side boss & insert hole
        add_parts.append(
            cyl(13.0, 14.0, segs=28).transform(_rot_matrix(0.0, 90.0, 0.0)).translate([-core_w / 2.0, my, mz])
        )
        sub_parts.append(
            cyl(INSERT_M4_D, 11.0, segs=24).transform(_rot_matrix(0.0, 90.0, 0.0)).translate([-core_w / 2.0 - 0.5, my, mz])
        )
        # Right side boss & insert hole
        add_parts.append(
            cyl(13.0, 14.0, segs=28).transform(_rot_matrix(0.0, -90.0, 0.0)).translate([core_w / 2.0, my, mz])
        )
        sub_parts.append(
            cyl(INSERT_M4_D, 11.0, segs=24).transform(_rot_matrix(0.0, -90.0, 0.0)).translate([core_w / 2.0 + 0.5, my, mz])
        )

    # 6. Top M3 Brass Insert Bosses on Roof (Z = 318 mm) for Marquee
    for mx, my in MARQ_M3_XY:
        if my >= 186.0:
            continue
    # Place 4x M3 insert bosses along the solid roof deck (Y in [198, 250], Z = 318)
    for mx in (-96.0, 96.0):
        for my in (202.0, 246.0):
            add_parts.append(cyl(11.0, 12.0, mx, my, 306.0, segs=24))
            sub_parts.append(cyl(INSERT_M3_D, 9.0, mx, my, 309.5, segs=24))
    # Speaker wire pass-through hole on roof deck
    sub_parts.append(cyl(18.0, 16.0, 0.0, 215.0, 306.0, segs=32))

    # 7. Side DB15 Cable Pass-Through on Right Wall matching DX Cheek DB15 (Y=205, Z=44)
    db15_pass = extrude_poly(rounded_rect_poly(36.0, 18.0, 3.0), 20.0, -10.0)
    db15_pass = db15_pass.transform(_rot_matrix(90.0, 0.0, 90.0)).translate([core_w / 2.0, 205.0, 44.0])
    sub_parts.append(db15_pass)

    # 7b. Front Lower Fascia START & SELECT/HOTKEY Buttons (2x IL PSL-L Ø28.4mm at X = ±42, Z = 32.5)
    #     Perpendicular to the 8-deg front lower Astro City taper so locknuts & bezels seat flush,
    #     with full internal depth for the 65mm IL PSL-L barrel + Cherry microswitch!
    M_front_btn = _rot_matrix(90.0 + FRONT_BTN_TILT_DEG, 0.0, 0.0)
    for fx in FRONT_BTN_X:
        btn_cut = cyl(28.4, 34.0, 0.0, 0.0, -17.0, segs=56).transform(M_front_btn).translate([fx, 18.0, FRONT_BTN_Z])
        sub_parts.append(btn_cut)

    # 8. Rear Spine Maintenance Access Window (190 x 175 mm, R12) + Internal Rabbet Flange (4x M3 inserts)
    #    Note: 60mm exhaust fan grille is now integrated into 10_sportello_posteriore_P1S.stl!
    #    a) Internal perimeter rabbet flange ("battuta perimetrale interna") at Y in [283.5, 292.5] -> 8mm thick after trim
    flange_outer_2d = rounded_rect_poly(DOOR_W + 26.0, DOOR_H + 26.0, DOOR_R + 2.0, 0.0, DOOR_CZ, quad_segs=16)
    flange_solid = extrude_poly(flange_outer_2d, 9.0, -(DOOR_SEAT_Y + 1.0)).transform(_rot_matrix(90.0, 0.0, 0.0))
    add_parts.append(flange_solid)

    #    b) Outer window opening (190 x 175 mm, R12) cut from Y = DOOR_SEAT_Y (291.5) to Y = 325.0
    win_outer_2d = rounded_rect_poly(DOOR_W, DOOR_H, DOOR_R, 0.0, DOOR_CZ, quad_segs=16)
    win_outer_cut = extrude_poly(win_outer_2d, 35.0, -(DOOR_SEAT_Y + 35.0)).transform(_rot_matrix(90.0, 0.0, 0.0))
    sub_parts.append(win_outer_cut)

    #    c) Inner clear pass-through opening inside rabbet flange (158 x 143 mm, R12) at Y in [276, 300]
    win_inner_2d = rounded_rect_poly(DOOR_W - 32.0, DOOR_H - 32.0, DOOR_R, 0.0, DOOR_CZ, quad_segs=16)
    win_inner_cut = extrude_poly(win_inner_2d, 26.0, -300.0).transform(_rot_matrix(90.0, 0.0, 0.0))
    sub_parts.append(win_inner_cut)

    #    d) 4x M3 brass heat-set insert holes (Ø4.2mm, 7.0mm deep from Y=291.5 inward to Y=284.5)
    for mx, mz in DOOR_M3_XZ:
        ins_cut = cyl(INSERT_M3_D, 7.5, mx, mz, -(DOOR_SEAT_Y + 0.5), segs=24).transform(_rot_matrix(90.0, 0.0, 0.0))
        sub_parts.append(ins_cut)

    #    e) Lower Rear I/O (Z = 26..46 mm — fixed below the door so power cables stay undisturbed!)
    rear_y = 296.0
    # Pi 5 rear access bay (X = -68)
    pi_win = extrude_poly(rounded_rect_poly(54.0, 22.0, 4.0), 26.0, -13.0)
    sub_parts.append(pi_win.transform(_rot_matrix(90.0, 0.0, 0.0)).translate([-68.0, rear_y, 32.0]))
    # DC / USB-C service port (X = -16)
    sub_parts.append(cyl(12.2, 26.0, segs=32).transform(_rot_matrix(90.0, 0.0, 0.0)).translate([-16.0, rear_y + 10.0, 36.0]))
    # Rocker power switch (19.5 x 13.0 mm) at X = +18
    sub_parts.append(box(19.5, 26.0, 13.0, 18.0, rear_y, 29.5))
    # IEC C14 / Power inlet (27.5 x 20.0 mm + 2x M3 @ 40mm) at X = +68
    sub_parts.append(box(27.5, 26.0, 20.0, 68.0, rear_y, 26.0))
    for dx in (-20.0, 20.0):
        sub_parts.append(
            cyl(THRU_M3_D, 26.0, segs=24).transform(_rot_matrix(90.0, 0.0, 0.0)).translate([68.0 + dx, rear_y + 10.0, 36.0])
        )

    # 9. Bottom Ventilation Slots + 4x Ø22mm Anti-Slip Rubber Foot Recesses
    for row in range(5):
        vy = 178.0 + row * 14.0
        sub_parts.append(extrude_poly(stadium_poly(44.0, 6.0, -58.0, vy), 9.0, -1.0))
        sub_parts.append(extrude_poly(stadium_poly(44.0, 6.0, 58.0, vy), 9.0, -1.0))
    for fx in (-98.0, 98.0):
        for fy in (54.0, 250.0):
            sub_parts.append(cyl(22.0, 2.5, fx, fy, -1.0, segs=36))

    # 10. Floor Stiffening Ribs (under joystick bay)
    for rx in (-70.0, 0.0, 70.0):
        add_parts.append(box(3.5, 110.0, 8.0, rx, 95.0, 5.0))

    # Clip everything strictly to outer_poly envelope so no internal boss ever pokes outside the curved rear!
    core_global = (union_all(add_parts) - union_all(sub_parts)) ^ outer
    core_print = place_on_bed(core_global, center_xy=True)
    return core_print, core_global


# =============================================================================
# PART 04a & 04b: MARQUEE CURVO SPORGENTE + LOGO SPINCADE AMS (P1S 250mm!)
# =============================================================================
def build_spincade_logo_2d() -> sgeom.base.BaseGeometry:
    """Crisp geometric 2D vector artwork for 'SPINCADE' + rotation-arc emblem."""
    glyphs: Dict[str, List[List[Tuple[float, float]]]] = {
        "S": [[(1.0, 1.45), (0.15, 1.45), (0.0, 1.3), (0.0, 0.85), (0.15, 0.75), (0.85, 0.75),
               (1.0, 0.65), (1.0, 0.15), (0.85, 0.0), (0.0, 0.0)]],
        "P": [[(0.0, 0.0), (0.0, 1.45), (0.85, 1.45), (1.0, 1.3), (1.0, 0.85), (0.85, 0.7), (0.0, 0.7)]],
        "I": [[(0.5, 0.0), (0.5, 1.45)], [(0.1, 1.45), (0.9, 1.45)], [(0.1, 0.0), (0.9, 0.0)]],
        "N": [[(0.0, 0.0), (0.0, 1.45), (1.0, 0.0), (1.0, 1.45)]],
        "C": [[(1.0, 1.35), (0.85, 1.45), (0.15, 1.45), (0.0, 1.3), (0.0, 0.15), (0.15, 0.0),
               (0.85, 0.0), (1.0, 0.1)]],
        "A": [[(0.0, 0.0), (0.5, 1.45), (1.0, 0.0)], [(0.2, 0.5), (0.8, 0.5)]],
        "D": [[(0.0, 0.0), (0.0, 1.45), (0.75, 1.45), (1.0, 1.15), (1.0, 0.3), (0.75, 0.0), (0.0, 0.0)]],
        "E": [[(1.0, 1.45), (0.0, 1.45), (0.0, 0.0), (1.0, 0.0)], [(0.0, 0.72), (0.78, 0.72)]],
    }

    word = "SPINCADE"
    letter_w = 10.2
    letter_h = 10.2
    spacing = 13.4
    stroke_r = 1.25

    total_text_w = (len(word) - 1) * spacing + letter_w
    start_x = -total_text_w / 2.0 + 10.0

    shapes: List[sgeom.base.BaseGeometry] = []
    for idx, ch in enumerate(word):
        ox = start_x + idx * spacing
        oy = -letter_h * 1.45 / 2.0
        for stroke in glyphs[ch]:
            pts = [(ox + x * letter_w, oy + y * letter_h) for x, y in stroke]
            shapes.append(sgeom.LineString(pts).buffer(stroke_r, cap_style=2, join_style=1, quad_segs=8))

    # Circular SpinCade rotation emblem to the left of text
    emb_x = start_x - 15.0
    for a0, a1 in [(20, 160), (200, 340)]:
        arc_pts = [
            (emb_x + 7.2 * math.cos(math.radians(a)), 7.2 * math.sin(math.radians(a)))
            for a in range(a0, a1 + 1, 10)
        ]
        shapes.append(sgeom.LineString(arc_pts).buffer(1.15, cap_style=1, quad_segs=8))
    shapes.append(sgeom.box(emb_x - 2.6, -2.6, emb_x + 2.6, 2.6))
    return sops.unary_union(shapes)


def build_04_marquee_and_logo() -> Tuple[m3d.Manifold, m3d.Manifold, m3d.Manifold, m3d.Manifold]:
    """
    Returns (marq_print, logo_print, marq_global, logo_global):
      - True overhanging arcade marquee canopy (width 249.6 mm -> fits P1S AMS 256mm!)
      - Flat 18-deg front face (Y=80..95.5, Z=296..343.5) for ZERO-SUPPORT face-down AMS printing!
      - Sweeping curved top roof seamlessly bridging the two side cheeks back to Y=256!
      - Integrated 2x Speaker grilles (Ø40mm) + flush 0.6mm 'SPINCADE' AMS multicolor logo!
    """
    marq_w = CORE_W - 0.4  # 249.6 mm

    # Side (Y, Z) profile of overhanging marquee canopy
    pts: List[Tuple[float, float]] = [
        (MARQ_BOT_Y, MARQ_BOT_Z),  # (80.0, 296.0)
        (MARQ_TOP_Y, MARQ_TOP_Z),  # (95.45, 343.55)
    ]
    # Sweeping curved crown roof matching cheeks back to Y=256, Z=318
    pts += cubic_bezier((MARQ_TOP_Y, MARQ_TOP_Z), (118.0, 346.5), (155.0, 346.5), (200.0, 344.5), steps=14)
    pts += cubic_bezier((200.0, 344.5), (235.0, 342.0), (252.0, 332.0), (256.0, 318.0), steps=12)
    # Flat mounting bottom deck sitting directly on Central Body roof (Z = 318.0 mm!)
    pts.append((188.0, 318.0))
    # Under-canopy brow sweeping forward to marquee lower lip (creates deep arcade monitor hood!)
    pts += cubic_bezier((188.0, 318.0), (150.0, 304.0), (112.0, 296.0), (MARQ_BOT_Y, MARQ_BOT_Z), steps=14)

    marq_poly_yz = sgeom.Polygon(pts)
    if not marq_poly_yz.is_valid:
        marq_poly_yz = marq_poly_yz.buffer(0)

    outer = extrude_yz_along_x(marq_poly_yz, marq_w, -marq_w / 2.0)

    # Hollow interior for speakers & wiring (leave 4.5mm front/top/bottom walls and 5mm side walls)
    inner_poly_yz = marq_poly_yz.buffer(-4.5, join_style=2)
    cavity = extrude_yz_along_x(inner_poly_yz, marq_w - 10.0, -(marq_w - 10.0) / 2.0)
    shell = outer - cavity

    # Cutouts
    cuts: List[m3d.Manifold] = []

    # 1. Bottom wire access & 4x M3 mounting holes matching Central Body roof (Z = 318)
    cuts.append(cyl(20.0, 18.0, 0.0, 215.0, 310.0, segs=32))
    for mx in (-96.0, 96.0):
        for my in (202.0, 246.0):
            cuts.append(cyl(THRU_M3_D, 16.0, mx, my, 312.0, segs=24))

    # Helper: Marquee Front Face Frame
    #   Center of front face in Global (Y, Z):
    mq_cy = 0.5 * (MARQ_BOT_Y + MARQ_TOP_Y)  # 87.725
    mq_cz = 0.5 * (MARQ_BOT_Z + MARQ_TOP_Z)  # 319.775
    #   Local +Z = outward front normal (-cos 18°, +sin 18°) -> Rx(90 - 18) = Rx(72 deg)!
    M_mq = _rot_matrix(90.0 - MARQ_TILT_DEG, 0.0, 0.0)

    def to_marq_face(m: m3d.Manifold) -> m3d.Manifold:
        return m.transform(M_mq).translate([0.0, mq_cy, mq_cz])

    # 2. Dual Speaker Grilles (Ø38mm aperture) on front face at X = ±94 mm
    spk_2d = sgeom.Polygon()
    for rz in (-12.0, -6.0, 0.0, 6.0, 12.0):
        hl = math.sqrt(max(4.0, 18.0**2 - rz**2))
        spk_2d = spk_2d.union(stadium_poly(hl * 2.0, 3.0, 0.0, rz))
    spk_cut = extrude_poly(spk_2d, 18.0, -12.0)
    for sx in (-94.0, 94.0):
        cuts.append(to_marq_face(spk_cut.translate([sx, 0.0, 0.0])))

    marq_global = shell - union_all(cuts)

    # 3. Flush 3D Logo 'SPINCADE' inlaid 0.6mm into the flat 18-deg front face (Z_local in [-0.6, +0.2])
    logo_2d = build_spincade_logo_2d()
    logo_raw = to_marq_face(extrude_poly(logo_2d, LOGO_DEPTH + 0.4, -LOGO_DEPTH))

    # Exact boolean partition: zero overlap, zero gap!
    logo_global = logo_raw ^ marq_global
    marq_global = marq_global - logo_global

    # Transform BOTH parts identically to FACE-DOWN print orientation:
    #   Front face normal is (0, -cos 18°, +sin 18°).
    #   Rotating by Rx(+90° + 18° = +108°) maps front normal to (0, 0, -1) -> flat on Z=0!
    M_facedown = _rot_matrix(90.0 + MARQ_TILT_DEG, 0.0, 0.0)
    marq_print = marq_global.transform(M_facedown)
    logo_print = logo_global.transform(M_facedown)

    # Apply the EXACT same translation to both so they share identical coordinates!
    bb = marq_print.bounding_box()
    dx = -(bb[0] + bb[3]) / 2.0
    dy = -(bb[1] + bb[4]) / 2.0
    dz = -bb[2]
    marq_print = marq_print.translate([dx, dy, dz])
    logo_print = logo_print.translate([dx, dy, dz])

    return marq_print, logo_print, marq_global, logo_global


# =============================================================================
# PART 05: PLANCIA CONTROLLI CURVA ERGONOMICA IL PSL-L (H2D: 250 x 160 x 22 mm)
# =============================================================================
def build_05_plancia_IL() -> Tuple[m3d.Manifold, m3d.Manifold]:
    """
    Returns (cp_print, cp_global) — Ergonomic 7-deg Control Panel with R11mm front bullnose:
      - Width 249.6 mm (fits seamlessly between sculpted side cheeks)
      - Depth 160.0 mm along 7-deg slope, 6.0mm solid top deck for IL PSL-L locknuts
      - ZERO holes under screen bulkhead (START/SELECT moved to front lower fascia of Part 03!)
      - Left (X=-78, Y=-9): IL Eurojoystick with VERTICAL plate (48mm X x 80mm Y M4 pitch, Ø24mm shaft)
      - Center-upper (X=-18, Y=+16): Optical Arcade Spinner LPD3806 (Ø12mm + 3x M3 on Ø30mm BC)
      - Right (X=+24..+96.5): 6x IL PSL-L concave buttons (Ø28.4mm, ergonomic 2-row Astro City curve, ~35mm pitch)
      - 6x Countersunk M3 mounting holes matching Central Body ledges
    """
    cp_w = CORE_W - 0.4  # 249.6 mm

    # Build side (Y_local, Z_local) profile of the control panel with true R11mm front bullnose!
    #   Y_local in [-80 (front nose), +80 (rear edge under screen)]
    #   Z_local in [-CP_THICK (-22), 0 (top control deck)]
    r_nose = 11.0
    cp_side_pts: List[Tuple[float, float]] = [
        (-80.0 + r_nose, 0.0),
        (80.0, 0.0),
        (80.0, -CP_THICK),
        (-80.0 + r_nose, -CP_THICK),
    ]
    # Smooth semicircular bullnose at front (Y_local = -80)
    for i in range(1, 16):
        ang = math.radians(-90.0 - i * (180.0 / 16.0))  # -90° (bottom) -> -270° (top)
        cp_side_pts.append((-80.0 + r_nose + r_nose * math.cos(ang), -r_nose + r_nose * math.sin(ang)))
    cp_side_poly = sgeom.Polygon(cp_side_pts)
    body = extrude_yz_along_x(cp_side_poly, cp_w, -cp_w / 2.0)

    # Hollow underside pocket leaving 6.0mm solid top deck + 8mm side skirt + front/rear ledges
    pocket = box(cp_w - 16.0, CP_LEN - 26.0, CP_THICK - CP_DECK_T + 2.0, 0.0, 2.0, -CP_THICK - 2.0)
    solid = body - pocket

    # Add solid bosses around the 6x M3 mounting holes + full-width transverse stiffening rib at Y_local=+46
    # (clear of all buttons, joystick plate, and spinner locknuts!)
    bosses: List[m3d.Manifold] = []
    for mx, my in CP_M3_LOCAL:
        bosses.append(cyl(11.0, CP_THICK - 0.2, mx, my, -CP_THICK, segs=24))
    bosses.append(box(cp_w - 20.0, 5.0, CP_THICK - CP_DECK_T, 0.0, 46.0, -CP_THICK))
    solid = union_all([solid] + bosses)

    # Subtract all control cutouts (from Z_local = -30 to +5)
    # Note: Screen bulkhead starts at Y_local = +45.8 mm -> every control stays strictly <= +33 mm!
    cuts: List[m3d.Manifold] = []

    # 1. IL Eurojoystick (VERTICAL plate: 48 mm in X x 80 mm in Y): Ø24mm + 4x M4 countersunk
    joy_x, joy_y = -78.0, -9.0
    cuts.append(cyl(24.0, 36.0, joy_x, joy_y, -30.0, segs=48))
    for dx in (-24.0, 24.0):
        for dy in (-40.0, 40.0):
            cuts.append(cyl(THRU_M4_D, 36.0, joy_x + dx, joy_y + dy, -30.0, segs=24))
            cuts.append(cone(THRU_M4_D, 8.6, 2.5, joy_x + dx, joy_y + dy, -2.3, segs=24))

    # 2. Optical Arcade Spinner LPD3806 (center-upper between joystick & buttons, wrist-clear):
    #    Ø12mm shaft + 3x M3 countersunk on Ø30mm BC at (-18, +16)
    sp_x, sp_y = -18.0, 16.0
    cuts.append(cyl(12.0, 36.0, sp_x, sp_y, -30.0, segs=36))
    for i in range(3):
        ang = math.radians(90.0 + i * 120.0)
        hx = sp_x + 15.0 * math.cos(ang)
        hy = sp_y + 15.0 * math.sin(ang)
        cuts.append(cyl(THRU_M3_D, 36.0, hx, hy, -30.0, segs=24))
        cuts.append(cone(THRU_M3_D, 6.4, 2.0, hx, hy, -1.8, segs=24))

    # 3. 6x IL PSL-L Concave Buttons (Ø28.4 mm, ergonomic Sega Astro City curve, ~34.5-35.2mm pitch)
    #    100% in the clean visible front zone (top-most bezel edge at Y_local=+32.5 vs bulkhead +45.8)
    btn_coords = [
        (28.0, 10.0), (62.5, 16.0), (96.5, 11.0),     # Top row (Y / L1 / R1)
        (24.0, -25.0), (58.5, -19.0), (92.5, -24.0),  # Bottom row (A / B / X)
    ]
    for bx, by in btn_coords:
        cuts.append(cyl(28.4, 36.0, bx, by, -30.0, segs=56))

    # 4. 6x Countersunk M3 mounting holes
    for mx, my in CP_M3_LOCAL:
        cuts.append(cyl(THRU_M3_D, 36.0, mx, my, -30.0, segs=24))
        cuts.append(cone(THRU_M3_D, 6.8, 2.2, mx, my, -2.0, segs=24))

    cp_local = solid - union_all(cuts)
    cp_print = place_on_bed(cp_local, center_xy=True)

    # Global assembled pose: tilted 7 deg toward player and positioned at (0, CP_PIVOT_Y, CP_PIVOT_Z)
    cp_global = cp_local.transform(_rot_matrix(CP_TILT_DEG, 0.0, 0.0)).translate([0.0, CP_PIVOT_Y, CP_PIVOT_Z])
    return cp_print, cp_global


# =============================================================================
# PARTS 06–09: WATERTIGHT ROTATING MECHANICS (P1S)
# =============================================================================
def build_06_bezel() -> m3d.Manifold:
    """Low-profile revolved circular bezel (Ø226 x 14 mm, inner Ø206 mm) flush inside recessed hood."""
    r_in, r_out, h = BEZEL_ID / 2.0, BEZEL_OD / 2.0, BEZEL_H
    pts: List[Tuple[float, float]] = [(r_in, 0.0), (r_out, 0.0), (r_out, h - 5.0)]
    for i in range(1, 10):
        a = math.radians(i * 10.0)
        pts.append((r_out - 4.5 + 4.5 * math.cos(a), h - 4.5 + 4.5 * math.sin(a)))
    for i in range(0, 10):
        a = math.radians(90.0 + i * 10.0)
        pts.append((r_in + 3.5 + 3.5 * math.cos(a), h - 3.5 + 3.5 * math.sin(a)))
    pts.append((r_in, h - 3.5))
    bezel = m3d.CrossSection([pts]).revolve(120)

    cuts = []
    for ang_deg in (45.0, 135.0, 225.0, 315.0):
        a = math.radians(ang_deg)
        cuts.append(cyl(INSERT_M3_D, 8.0, 108.0 * math.cos(a), 108.0 * math.sin(a), -0.5, segs=28))
    return place_on_bed(bezel - union_all(cuts), center_xy=True)


def build_07_culla_7pollici() -> m3d.Manifold:
    """Circular 7" IPS DSI display cradle (Ø204 x 19 mm)."""
    front_ring = cone(CRADLE_OD, CRADLE_OD - 3.0, 1.5, 0.0, 0.0, CRADLE_H - 1.5, segs=120)
    body = union_all([cyl(CRADLE_OD, CRADLE_H - 1.5, segs=120), front_ring])
    cuts: List[m3d.Manifold] = []
    cuts.append(extrude_poly(rounded_rect_poly(165.5, 102.5, 2.0, quad_segs=8), 12.0, CRADLE_H - 10.0))
    cuts.append(extrude_poly(rounded_rect_poly(62.0, 34.0, 6.0, quad_segs=12), CRADLE_H + 4.0, -2.0))
    cuts.append(cyl(26.0, CRADLE_H + 4.0, 0.0, 0.0, -2.0, segs=48))
    for dx in (-78.0, 78.0):
        for dy in (-46.0, 46.0):
            cuts.append(cyl(INSERT_M3_D, 7.0, dx, dy, CRADLE_H - 16.5, segs=24))
    for ang_deg in (45.0, 135.0, 225.0, 315.0):
        a = math.radians(ang_deg)
        hx, hy = 29.0 * math.cos(a), 29.0 * math.sin(a)
        cuts.append(cyl(THRU_M3_D, CRADLE_H + 4.0, hx, hy, -2.0, segs=24))
        cuts.append(cone(THRU_M3_D, 6.6, 2.2, hx, hy, CRADLE_H - 12.0, segs=24))
    for ang_deg in (90.0, 270.0):
        a = math.radians(ang_deg)
        cuts.append(cyl(28.0, 12.0, 76.0 * math.cos(a), 76.0 * math.sin(a), -1.0, segs=36))
    return place_on_bed(body - union_all(cuts), center_xy=True)


def build_gt2_pulley_2d(num_teeth: int = 80, pitch: float = 2.0) -> sgeom.Polygon:
    pitch_d = (num_teeth * pitch) / math.pi
    r_outer = (pitch_d - 0.508) / 2.0
    tooth_depth = 0.76
    pts: List[Tuple[float, float]] = []
    samples = 6
    total = num_teeth * samples
    for i in range(total):
        phase = (i % samples) / samples
        ang = 2.0 * math.pi * (i / total)
        if phase < 0.35:
            r = r_outer
        elif phase < 0.50:
            t = (phase - 0.35) / 0.15
            r = r_outer - tooth_depth * (0.5 - 0.5 * math.cos(math.pi * t))
        elif phase < 0.85:
            r = r_outer - tooth_depth
        else:
            t = (phase - 0.85) / 0.15
            r = (r_outer - tooth_depth) + tooth_depth * (0.5 - 0.5 * math.cos(math.pi * t))
        pts.append((r * math.cos(ang), r * math.sin(ang)))
    return sgeom.Polygon(pts)


def build_08_mozzo_cavo_GT2() -> m3d.Manifold:
    """Hollow bearing shaft + integrated GT2 80T pulley (Ø70 x 52 mm)."""
    parts = [
        cyl(HUB_FLANGE_D, 8.0, 0.0, 0.0, 0.0, segs=96),
        cone(36.0, HUB_SHAFT_OD, 3.0, 0.0, 0.0, 8.0, segs=72),
        cyl(HUB_SHAFT_OD, 30.0, 0.0, 0.0, 8.0, segs=96),
        cone(HUB_SHAFT_OD, 55.5, 2.0, 0.0, 0.0, 36.0, segs=96),
        cyl(55.5, 1.5, 0.0, 0.0, 38.0, segs=96),
        extrude_poly(build_gt2_pulley_2d(80, 2.0), 10.5, 39.0),
        cyl(55.5, 2.5, 0.0, 0.0, 49.5, segs=96),
    ]
    body = union_all(parts)
    cuts = [
        cyl(HUB_BORE_ID, HUB_TOTAL_H + 4.0, 0.0, 0.0, -2.0, segs=72),
        cone(HUB_BORE_ID + 3.0, HUB_BORE_ID, 2.0, 0.0, 0.0, -0.2, segs=72),
        cone(HUB_BORE_ID, HUB_BORE_ID + 3.0, 2.0, 0.0, 0.0, HUB_TOTAL_H - 1.8, segs=72),
        cyl(6.2, 2.6, HUB_MAGNET_R, 0.0, 5.8, segs=32),
    ]
    for ang_deg in (45.0, 135.0, 225.0, 315.0):
        a = math.radians(ang_deg)
        cuts.append(cyl(INSERT_M3_D, 7.0, 29.0 * math.cos(a), 29.0 * math.sin(a), -0.5, segs=24))
    return place_on_bed(body - union_all(cuts), center_xy=True)


def build_09_staffa_nema17() -> m3d.Manifold:
    """Ribbed L-bracket for NEMA 17 pancake stepper (64 x 54 x 36 mm)."""
    wall = 6.0
    parts = [
        extrude_poly(rounded_rect_poly(NEMA_W, NEMA_D, 4.0, quad_segs=12), wall, 0.0),
        box(NEMA_W, wall, NEMA_H, 0.0, -NEMA_D / 2.0 + wall / 2.0, 0.0),
    ]
    gusset_2d = sgeom.Polygon([
        (-NEMA_D / 2.0 + wall - 0.5, wall - 0.5),
        (NEMA_D / 2.0 - 4.0, wall - 0.5),
        (-NEMA_D / 2.0 + wall - 0.5, NEMA_H - 2.0),
    ])
    gusset = extrude_poly(gusset_2d, 5.0, -2.5).transform(_rot_matrix(90.0, 0.0, 90.0))
    for gx in (-NEMA_W / 2.0 + 2.5, NEMA_W / 2.0 - 2.5):
        parts.append(gusset.translate([gx, 0.0, 0.0]))
    body = union_all(parts)

    mc_y = 4.0
    cuts = [extrude_poly(stadium_poly(30.4, 22.4, 0.0, mc_y, segs=24), wall + 4.0, -2.0)]
    for dx in (-15.5, 15.5):
        for dy in (-15.5, 15.5):
            cuts.append(extrude_poly(stadium_poly(THRU_M3_D + 8.0, THRU_M3_D, dx, mc_y + dy, segs=12), wall + 4.0, -2.0))
    for bx in (-20.0, 20.0):
        for bz in (14.0, 28.0):
            cuts.append(
                cyl(THRU_M4_D, 16.0, segs=24).transform(_rot_matrix(90.0, 0.0, 0.0)).translate([bx, -NEMA_D / 2.0 + 4.0, bz])
            )
    return place_on_bed(body - union_all(cuts), center_xy=True)


def build_10_sportello_posteriore() -> Tuple[m3d.Manifold, m3d.Manifold]:
    """
    Returns (door_print, door_global) — Flush Curved Rear Maintenance Access Door (P1S: 189.3 x 174.3 x ~12.1 mm):
      - Matches the exact Astro City curved rear spine of Part 03 with 0.35 mm radial clearance per side
      - Flat internal face at Global Y = DOOR_SEAT_Y (291.5 mm) so it seats squarely on the internal
        rabbet flange AND prints 100% flat on the Bambu Lab P1S build plate with ZERO supports!
      - Integrated 60mm exhaust fan grille (50 x 50 mm M4 mounting holes + concentric circular slots)
      - 4x countersunk M3 corner holes matching the 4x M3 brass inserts in Part 03's rabbet flange
    """
    core_w = CORE_W - 0.4  # 249.6 mm
    outer_poly = build_core_profile_2d()
    outer = extrude_yz_along_x(outer_poly, core_w, -core_w / 2.0)

    # Door outer boundary in (X, Z) with 0.35mm clearance per side
    door_w = DOOR_W - 2.0 * DOOR_CLEARANCE
    door_h = DOOR_H - 2.0 * DOOR_CLEARANCE
    door_r = DOOR_R - DOOR_CLEARANCE
    door_2d = rounded_rect_poly(door_w, door_h, door_r, 0.0, DOOR_CZ, quad_segs=16)

    # Intersect exact curved rear shell with door prism spanning Y in [DOOR_SEAT_Y, 325.0]
    door_prism = extrude_poly(door_2d, 35.0, -(DOOR_SEAT_Y + 35.0)).transform(_rot_matrix(90.0, 0.0, 0.0))
    body = outer ^ door_prism

    cuts: List[m3d.Manifold] = []

    # 1. Integrated 60mm Exhaust Fan Grille centered at (X=0, Z=DOOR_CZ)
    for dx in (-25.0, 25.0):
        for dz in (-25.0, 25.0):
            cuts.append(
                cyl(THRU_M4_D, 40.0, dx, DOOR_CZ + dz, -(DOOR_SEAT_Y + 35.0), segs=24).transform(_rot_matrix(90.0, 0.0, 0.0))
            )
    fan_slots_2d = sgeom.Polygon()
    for r_in, r_out in [(10.0, 15.0), (19.0, 24.0), (28.0, 32.0)]:
        ring = sgeom.Point(0.0, DOOR_CZ).buffer(r_out, quad_segs=24).difference(
            sgeom.Point(0.0, DOOR_CZ).buffer(r_in, quad_segs=24)
        )
        fan_slots_2d = fan_slots_2d.union(ring)
    spokes = (
        sgeom.box(-35.0, DOOR_CZ - 2.2, 35.0, DOOR_CZ + 2.2)
        .union(sgeom.box(-2.2, DOOR_CZ - 35.0, 2.2, DOOR_CZ + 35.0))
    )
    fan_slots_2d = fan_slots_2d.difference(spokes)
    cuts.append(extrude_poly(fan_slots_2d, 40.0, -(DOOR_SEAT_Y + 35.0)).transform(_rot_matrix(90.0, 0.0, 0.0)))

    # 2. 4x Countersunk M3 mounting holes matching Part 03 internal rabbet inserts
    for mx, mz in DOOR_M3_XZ:
        # Through-hole Ø3.4 mm
        cuts.append(
            cyl(THRU_M3_D, 40.0, mx, mz, -(DOOR_SEAT_Y + 35.0), segs=24).transform(_rot_matrix(90.0, 0.0, 0.0))
        )
        # Compute exact curved outer Y coordinate at Z = mz for flush countersink depth
        ray = sgeom.LineString([(250.0, mz), (320.0, mz)])
        inter = outer_poly.boundary.intersection(ray)
        y_out = inter.bounds[2] if not inter.is_empty else 300.0
        # Cone wide end (Ø7.0mm) at outer surface Y = y_out + 0.4, tapering to THRU_M3_D at Y = y_out - 2.1
        csink = cone(7.0, THRU_M3_D, 2.5, mx, mz, -(y_out + 0.4), segs=24).transform(_rot_matrix(90.0, 0.0, 0.0))
        cuts.append(csink)

    door_global = body - union_all(cuts)
    # Print orientation: flat inner face (Y = DOOR_SEAT_Y) on Z=0, curved Astro City outer face UP!
    door_print = place_on_bed(door_global.transform(_rot_matrix(90.0, 0.0, 0.0)), center_xy=True)
    return door_print, door_global


# =============================================================================
# PART 00: FULL ASSEMBLED PREVIEW + COLORED PARTS LIST FOR 3D RENDERER
# =============================================================================
def build_00_full_assembly(
    sx_glob: m3d.Manifold,
    dx_glob: m3d.Manifold,
    core_glob: m3d.Manifold,
    marq_glob: m3d.Manifold,
    logo_glob: m3d.Manifold,
    cp_glob: m3d.Manifold,
    m06_bezel: m3d.Manifold,
    m07_cradle: m3d.Manifold,
    m08_hub: m3d.Manifold,
    m09_nema: m3d.Manifold,
    door_glob: m3d.Manifold,
) -> Tuple[trimesh.Trimesh, List[Tuple[str, trimesh.Trimesh, Tuple[int, int, int]]]]:
    """
    Assemble all 11 components into their exact global poses (screen @ 16°, CP @ 7°, Marquee @ 18°, Rear Door flush).
    Returns (combined_trimesh, [(label, mesh, rgb_color), ...]) for both STL export and PNG render.
    """
    M_sc = _rot_matrix(90.0 - SCREEN_TILT_DEG, 0.0, 0.0)
    M_sc_back = _rot_matrix(-90.0 - SCREEN_TILT_DEG, 0.0, 0.0)

    def place_on_sc(m: m3d.Manifold, d_forward: float, mat: np.ndarray = M_sc) -> m3d.Manifold:
        return m.transform(mat).translate([
            0.0,
            SCREEN_CY + d_forward * SC_NY,
            SCREEN_CZ + d_forward * SC_NZ,
        ])

    # Bezel sits recessed flush onto the 16-deg screen wall (only 6mm rim proud inside the 38mm hood!)
    bezel_asm = place_on_sc(m06_bezel, -8.0, M_sc)
    # 7" Display Cradle sits inside opening behind bezel
    cradle_asm = place_on_sc(m07_cradle, -24.0, M_sc)
    # Hollow Hub GT2 80T behind cradle, passing through 16-deg bulkhead bearings
    hub_asm = place_on_sc(m08_hub, -25.0, M_sc_back)
    # NEMA 17 bracket on internal motor shelf
    nema_asm = m09_nema.transform(_rot_matrix(90.0, 0.0, 0.0)).translate([62.0, 225.0, 143.0])

    # Slight visual offset (-0.25mm forward along marquee normal) on logo ONLY for preview legibility
    mq_nx, mq_ny, mq_nz = 0.0, -math.cos(math.radians(MARQ_TILT_DEG)), math.sin(math.radians(MARQ_TILT_DEG))
    logo_vis = logo_glob.translate([0.0, 0.25 * mq_ny, 0.25 * mq_nz])

    colored_parts: List[Tuple[str, m3d.Manifold, Tuple[int, int, int]]] = [
        ("Cheek SX", sx_glob, (236, 238, 242)),      # SEGA Astro City Pearl White
        ("Cheek DX", dx_glob, (236, 238, 242)),      # SEGA Astro City Pearl White
        ("Core Body", core_glob, (48, 53, 62)),      # Dark Graphite / Charcoal
        ("Rear Door", door_glob, (82, 124, 168)),    # Cool Metallic Blue-Grey Maintenance Door
        ("Marquee", marq_glob, (242, 244, 248)),     # Gloss White Marquee Canopy
        ("Logo SPINCADE", logo_vis, (235, 58, 42)),  # Classic Arcade Red-Orange AMS Logo
        ("Control Panel", cp_glob, (36, 72, 128)),   # Astro City Deep Arcade Blue CP
        ("Bezel", bezel_asm, (28, 30, 35)),          # Matte Black Bezel
        ("7in Cradle", cradle_asm, (22, 92, 118)),   # Dark Glass/Teal Display Accent
        ("GT2 Hub", hub_asm, (225, 165, 35)),        # Mechanical Amber
        ("NEMA Bracket", nema_asm, (225, 165, 35)),  # Mechanical Amber
    ]

    meshes_with_color: List[Tuple[str, trimesh.Trimesh, Tuple[int, int, int]]] = []
    all_tm: List[trimesh.Trimesh] = []
    for name, solid, rgb in colored_parts:
        tm = manifold_to_trimesh(solid)
        meshes_with_color.append((name, tm, rgb))
        all_tm.append(tm)

    combined = trimesh.util.concatenate(all_tm)
    bounds = combined.bounds
    cx = (bounds[0][0] + bounds[1][0]) / 2.0
    cy = (bounds[0][1] + bounds[1][1]) / 2.0
    cz = bounds[0][2]
    combined.apply_translation([-cx, -cy, -cz])

    # Apply same centering to colored meshes for rendering
    for _, tm, _ in meshes_with_color:
        tm.apply_translation([-cx, -cy, -cz])

    return combined, meshes_with_color


# =============================================================================
# BUILT-IN SOFTWARE 3D Z-BUFFER MULTI-ANGLE RENDERER (numpy + PIL)
# =============================================================================
def _render_view(
    meshes: List[Tuple[str, trimesh.Trimesh, Tuple[int, int, int]]],
    cam_pos: np.ndarray,
    target: np.ndarray,
    width: int = 620,
    height: int = 640,
    fov_deg: float = 34.0,
) -> Image.Image:
    """Fast vectorized triangle rasterizer with Z-buffer & 2-light Lambert + Rim shading."""
    # Camera basis
    fwd = target - cam_pos
    fwd /= np.linalg.norm(fwd)
    up_world = np.array([0.0, 0.0, 1.0])
    right = np.cross(fwd, up_world)
    right /= np.linalg.norm(right)
    up = np.cross(right, fwd)

    # Studio gradient background
    bg = np.zeros((height, width, 3), dtype=np.uint8)
    grad = np.linspace(26, 44, height, dtype=np.float32)[:, None]
    bg[:, :, 0] = grad.astype(np.uint8)
    bg[:, :, 1] = (grad * 1.06).astype(np.uint8)
    bg[:, :, 2] = (grad * 1.22).astype(np.uint8)

    zbuf = np.full((height, width), np.inf, dtype=np.float32)

    # Key light (from camera-right-top) + Fill light (camera-left)
    l_key = (0.55 * right + 0.65 * up - 0.52 * fwd)
    l_key /= np.linalg.norm(l_key)
    l_fill = (-0.65 * right + 0.25 * up - 0.72 * fwd)
    l_fill /= np.linalg.norm(l_fill)

    focal = (height * 0.5) / math.tan(math.radians(fov_deg * 0.5))
    cx_img, cy_img = width * 0.5, height * 0.52

    for _, tm, rgb in meshes:
        verts = np.asarray(tm.vertices, dtype=np.float32)
        faces = np.asarray(tm.faces, dtype=np.int32)
        if len(faces) == 0:
            continue

        # Transform vertices to camera space
        rel = verts - cam_pos.astype(np.float32)
        vx = rel @ right.astype(np.float32)
        vy = rel @ up.astype(np.float32)
        vz = rel @ fwd.astype(np.float32)

        # Face vertices
        f0, f1, f2 = faces[:, 0], faces[:, 1], faces[:, 2]
        z0, z1, z2 = vz[f0], vz[f1], vz[f2]
        valid = (z0 > 10.0) & (z1 > 10.0) & (z2 > 10.0)
        if not np.any(valid):
            continue
        f0, f1, f2 = f0[valid], f1[valid], f2[valid]
        z0, z1, z2 = z0[valid], z1[valid], z2[valid]

        # Project to screen
        sx0 = cx_img + (vx[f0] / z0) * focal
        sy0 = cy_img - (vy[f0] / z0) * focal
        sx1 = cx_img + (vx[f1] / z1) * focal
        sy1 = cy_img - (vy[f1] / z1) * focal
        sx2 = cx_img + (vx[f2] / z2) * focal
        sy2 = cy_img - (vy[f2] / z2) * focal

        # Backface culling in screen space (signed area)
        area = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0)
        front = area < -0.05  # CCW in 3D maps to negative area with flipped Y
        if not np.any(front):
            continue
        f0, f1, f2 = f0[front], f1[front], f2[front]
        sx0, sy0, z0 = sx0[front], sy0[front], z0[front]
        sx1, sy1, z1 = sx1[front], sy1[front], z1[front]
        sx2, sy2, z2 = sx2[front], sy2[front], z2[front]
        area = area[front]

        # World-space face normals for crisp flat/studio shading
        v0w, v1w, v2w = verts[f0], verts[f1], verts[f2]
        n = np.cross(v1w - v0w, v2w - v0w)
        n_len = np.linalg.norm(n, axis=1, keepdims=True) + 1e-8
        n /= n_len

        nd_key = np.clip(n @ l_key.astype(np.float32), 0.0, 1.0)
        nd_fill = np.clip(n @ l_fill.astype(np.float32), 0.0, 1.0)
        nd_view = np.clip(n @ (-fwd.astype(np.float32)), 0.0, 1.0)
        rim = (1.0 - nd_view) ** 3 * 0.18
        intensity = np.clip(0.24 + 0.64 * nd_key + 0.22 * nd_fill + rim, 0.0, 1.0)

        base_rgb = np.array(rgb, dtype=np.float32)
        face_cols = np.clip(intensity[:, None] * base_rgb[None, :], 0, 255).astype(np.uint8)

        # Bounding boxes per triangle
        min_x = np.maximum(0, np.floor(np.minimum(np.minimum(sx0, sx1), sx2)).astype(np.int32))
        max_x = np.minimum(width - 1, np.ceil(np.maximum(np.maximum(sx0, sx1), sx2)).astype(np.int32))
        min_y = np.maximum(0, np.floor(np.minimum(np.minimum(sy0, sy1), sy2)).astype(np.int32))
        max_y = np.minimum(height - 1, np.ceil(np.maximum(np.maximum(sy0, sy1), sy2)).astype(np.int32))

        inv_area = 1.0 / area
        # Rasterize triangles (fast numpy per-triangle bbox slice)
        for i in range(len(f0)):
            x_lo, x_hi = min_x[i], max_x[i]
            y_lo, y_hi = min_y[i], max_y[i]
            if x_hi < x_lo or y_hi < y_lo:
                continue
            xs = np.arange(x_lo, x_hi + 1, dtype=np.float32)[None, :] + 0.5
            ys = np.arange(y_lo, y_hi + 1, dtype=np.float32)[:, None] + 0.5

            ax, ay = sx0[i], sy0[i]
            bx, by = sx1[i], sy1[i]
            cx_t, cy_t = sx2[i], sy2[i]

            w0 = ((bx - xs) * (cy_t - ys) - (cx_t - xs) * (by - ys)) * inv_area[i]
            w1 = ((cx_t - xs) * (ay - ys) - (ax - xs) * (cy_t - ys)) * inv_area[i]
            w2 = 1.0 - w0 - w1

            mask = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
            if not np.any(mask):
                continue
            depth = w0 * z0[i] + w1 * z1[i] + w2 * z2[i]
            z_slice = zbuf[y_lo : y_hi + 1, x_lo : x_hi + 1]
            closer = mask & (depth < z_slice)
            if np.any(closer):
                z_slice[closer] = depth[closer]
                bg[y_lo : y_hi + 1, x_lo : x_hi + 1][closer] = face_cols[i]

    return Image.fromarray(bg, mode="RGB")


def render_multiangle_preview(
    meshes: List[Tuple[str, trimesh.Trimesh, Tuple[int, int, int]]],
    out_png: Path,
) -> None:
    """Render 3 studio views (3/4 Front, Right Side Profile, 3/4 Rear) into a single high-res PNG."""
    target = np.array([0.0, 0.0, 172.0], dtype=np.float64)
    views = [
        ("1. VISTA 3/4 FRONTALE (Plancia Pulita + START/SELECT Frontali)", np.array([-470.0, -610.0, 290.0])),
        ("2. PROFILO LATERALE DX (Silhouette S-Curve + DB15)", np.array([840.0, 0.0, 172.0])),
        ("3. VISTA 3/4 POSTERIORE (Sportello Manutenzione + Ventola 60mm)", np.array([480.0, 610.0, 285.0])),
    ]

    vw, vh = 620, 640
    header_h = 56
    footer_h = 34
    canvas = Image.new("RGB", (vw * 3, vh + header_h + footer_h), (18, 22, 30))
    draw = ImageDraw.Draw(canvas)

    try:
        font_title = ImageFont.truetype("arialbd.ttf", 20)
        font_sub = ImageFont.truetype("arial.ttf", 14)
    except Exception:
        font_title = ImageFont.load_default()
        font_sub = ImageFont.load_default()

    draw.text(
        (24, 16),
        "SPINCADE v0.4.0 — MODERN CURVED ARCADE BARTOP (SEGA ASTRO CITY STYLE)  |  286 x 304 x 346 mm  |  H2D + P1S AMS",
        fill=(240, 244, 250),
        font=font_title,
    )

    for idx, (label, cam) in enumerate(views):
        img = _render_view(meshes, cam, target, width=vw, height=vh, fov_deg=34.0)
        x0 = idx * vw
        canvas.paste(img, (x0, header_h))
        # Subtle divider & view label
        if idx > 0:
            draw.line([(x0, header_h), (x0, header_h + vh)], fill=(55, 65, 82), width=2)
        draw.rectangle([(x0 + 12, header_h + 10), (x0 + vw - 12, header_h + 36)], fill=(18, 22, 30))
        draw.text((x0 + 22, header_h + 15), label, fill=(130, 210, 255), font=font_sub)

    draw.text(
        (24, header_h + vh + 9),
        "Legenda:  [Bianco] Guance R9.5mm & Marquee 18°  |  [Rosso] Logo AMS 0.000mm  |  [Blu] Plancia IL Vert.+Spinner+6xPSL-L  |  [Grafite] Corpo+START/SELECT  |  [Azzurro-Grigio] Sportello Retro P1S",
        fill=(190, 200, 215),
        font=font_sub,
    )
    canvas.save(str(out_png), format="PNG", optimize=True)


# =============================================================================
# EXPORT & AUTOMATED VERIFICATION ENGINE
# =============================================================================
def export_and_verify(
    filename: str,
    solid: m3d.Manifold | trimesh.Trimesh,
    plate_name: str,
    plate_limit: Tuple[float, float, float] | None,
) -> Dict[str, object]:
    out_path = OUT_DIR / filename
    tm = solid if isinstance(solid, trimesh.Trimesh) else manifold_to_trimesh(solid)
    tm.export(str(out_path), file_type="stl")

    reloaded = trimesh.load_mesh(str(out_path), force="mesh", process=True)
    ext = reloaded.extents
    size_kb = out_path.stat().st_size / 1024.0
    is_wt = bool(reloaded.is_watertight)
    vol_cm3 = float(reloaded.volume) / 1000.0
    n_tris = int(len(reloaded.faces))

    fits_plate = True
    if plate_limit is not None:
        fits_direct = (ext[0] <= plate_limit[0] + 0.05 and ext[1] <= plate_limit[1] + 0.05 and ext[2] <= plate_limit[2] + 0.05)
        fits_rot = (ext[1] <= plate_limit[0] + 0.05 and ext[0] <= plate_limit[1] + 0.05 and ext[2] <= plate_limit[2] + 0.05)
        fits_plate = fits_direct or fits_rot

    status = "OK" if (is_wt and vol_cm3 > 0 and fits_plate) else "FAIL"
    print(
        f"[{status}] {filename:<34s} | {plate_name:<8s} | "
        f"{ext[0]:6.2f} x {ext[1]:6.2f} x {ext[2]:6.2f} mm | "
        f"WT={str(is_wt):<5s} | Vol={vol_cm3:7.1f} cm3 | Tris={n_tris:7d} | {size_kb:7.1f} KB"
    )
    return {
        "file": filename,
        "plate": plate_name,
        "extents": tuple(round(float(v), 2) for v in ext),
        "watertight": is_wt,
        "volume_cm3": round(vol_cm3, 2),
        "triangles": n_tris,
        "size_kb": round(size_kb, 1),
        "fits_plate": fits_plate,
        "status": status,
    }


def main() -> int:
    t0 = time.time()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # Clean old STL files before generating the new design
    for old_stl in OUT_DIR.glob("*.stl"):
        old_stl.unlink()

    print("=" * 120)
    print("SpinCade v0.4.0 — Modern Curved Arcade Bartop Generator (SEGA Astro City Style | H2D & P1S Combo AMS)")
    print(f"Output directory: {OUT_DIR}")
    print("=" * 120)

    sx_print, dx_print, sx_glob, dx_glob = build_01_02_cheeks()
    core_print, core_glob = build_03_corpo_centrale()
    marq_print, logo_print, marq_glob, logo_glob = build_04_marquee_and_logo()
    cp_print, cp_glob = build_05_plancia_IL()
    m06_bezel = build_06_bezel()
    m07_cradle = build_07_culla_7pollici()
    m08_hub = build_08_mozzo_cavo_GT2()
    m09_nema = build_09_staffa_nema17()
    door_print, door_glob = build_10_sportello_posteriore()

    m00_combined, colored_meshes = build_00_full_assembly(
        sx_glob, dx_glob, core_glob, marq_glob, logo_glob, cp_glob,
        m06_bezel, m07_cradle, m08_hub, m09_nema, door_glob,
    )

    bb_a = marq_print.bounding_box()
    bb_b = logo_print.bounding_box()
    print(
        f"AMS Alignment Check -> 04a Z=[{bb_a[2]:.3f}, {bb_a[5]:.3f}], "
        f"04b Z=[{bb_b[2]:.3f}, {bb_b[5]:.3f}] (flush delta={abs(bb_a[2]-bb_b[2]):.4f} mm)"
    )
    print("-" * 120)

    results = [
        export_and_verify("01_fianco_SX_H2D.stl", sx_print, "H2D", PLATE_H2D),
        export_and_verify("02_fianco_DX_H2D.stl", dx_print, "H2D", PLATE_H2D),
        export_and_verify("03_corpo_centrale_H2D.stl", core_print, "H2D", PLATE_H2D),
        export_and_verify("04a_marquee_AMS_P1S.stl", marq_print, "P1S AMS", PLATE_P1S),
        export_and_verify("04b_logo_spincade_AMS_P1S.stl", logo_print, "P1S AMS", PLATE_P1S),
        export_and_verify("05_plancia_IL_PSL-L_H2D.stl", cp_print, "H2D", PLATE_H2D),
        export_and_verify("06_bezel_P1S.stl", m06_bezel, "P1S", PLATE_P1S),
        export_and_verify("07_culla_7pollici_P1S.stl", m07_cradle, "P1S", PLATE_P1S),
        export_and_verify("08_mozzo_cavo_GT2_80T_P1S.stl", m08_hub, "P1S", PLATE_P1S),
        export_and_verify("09_staffa_nema17_P1S.stl", m09_nema, "P1S", PLATE_P1S),
        export_and_verify("10_sportello_posteriore_P1S.stl", door_print, "P1S", PLATE_P1S),
        export_and_verify("00_ASSIEME_COMPLETO_PREVIEW.stl", m00_combined, "PREVIEW", None),
    ]

    preview_png = OUT_DIR / "PREVIEW_3D_MULTIANGOLO.png"
    print("-" * 120)
    print(f"Rendering 3-view studio preview -> {preview_png} ...")
    render_multiangle_preview(colored_meshes, preview_png)
    print(f"Preview saved: {preview_png.stat().st_size / 1024.0:.1f} KB")

    print("=" * 120)
    failed = [r for r in results if r["status"] != "OK"]
    elapsed = time.time() - t0
    if failed:
        print(f"ERROR: {len(failed)} file(s) failed verification! ({elapsed:.2f}s)")
        return 1
    print(f"SUCCESS: All {len(results)} STL files are 100% WATERTIGHT & within H2D/P1S limits! ({elapsed:.2f}s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
