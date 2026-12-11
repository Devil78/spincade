// ============================================================================
// RetroLab / SpinCade 7" Tabletop Arcade — Modello CAD Parametrico OpenSCAD
// ============================================================================
// Progetto:   RetroLab Arcade Tabletop (Raspberry Pi 5 + Display 7" DSI 0°↔90°)
// Autore:     Lead Industrial & Mechanical CAD Engineer — RetroLab
// Produzione: Ibrida — Taglio Laser 40W (Bambu H2D) + Stampa 3D (P1S / H2D)
// Unità:      Millimetri (mm)
// ============================================================================
// ISTRUZIONI D'USO:
// 1. Selezionare la parte desiderata tramite la variabile `PART` qui sotto.
// 2. Per esportare STL (parti 3D): F6 (Render) -> File -> Export -> STL.
// 3. Per esportare SVG/DXF (parti 2D Laser): selezionare "control_deck_2d" o
//    "side_panel_2d", premere F6 -> File -> Export -> SVG / DXF.
// 4. Aggiornare le 8 misure rilevate col calibro nella sezione PARAMETRI.
// ============================================================================

/* [Selezione Parte e Anteprima] */
// Seleziona: "assembly", "display_cradle", "hollow_shaft_hub",
//            "nema17_bracket", "pi5_nvme_tray", "control_deck_2d", "side_panel_2d"
PART = "assembly";

// Angolo rotazione display nell'assieme (0 = Landscape, 90 = Vertical TATE)
preview_angle = 0; // [0:1:90]

// Mostra taglio porta DB15 Player 2 sul fianco 2D (true = Fianco DX, false = Fianco SX)
side_panel_db15 = true;

// Risoluzione curve (48 = veloce, 96 = export alta precisione)
$fn = 64;

/* [1. Display 7" IPS DSI 800x480] */
display_w        = 165.0; // Larghezza esterna pannello (mm)
display_h        = 102.0; // Altezza esterna pannello (mm)
display_d        = 12.3;  // Spessore totale pannello + PCB (mm)
display_active_w = 154.0; // Larghezza area attiva pixel (mm)
display_active_h = 86.0;  // Altezza area attiva pixel (mm)
display_mount_x  = 156.0; // Interasse fori M3 posteriori X (da verificare col calibro)
display_mount_y  = 92.0;  // Interasse fori M3 posteriori Y (da verificare col calibro)

/* [2. Scocca Cabinato & Pannelli Laser 40W] */
panel_thick       = 6.0;   // Spessore compensato betulla / MDF (mm)
acrylic_top_thick = 3.0;   // Spessore opzionale acrilico nero top plancia (mm)
laser_kerf        = 0.15;  // Kerf totale taglio laser 40W (mm)
tol_3d            = 0.25;  // Tolleranza accoppiamenti stampa 3D (mm)

cab_w             = 304.0; // Larghezza esterna cabinato (mm)
cab_d             = 300.0; // Profondità esterna cabinato (mm)
cab_h             = 355.0; // Altezza esterna cabinato (mm)
deck_front_h      = 92.0;  // Altezza frontale plancia (luce interna >= 80mm per bottoni 65mm)
deck_depth        = 175.0; // Profondità utile plancia controlli (mm)
deck_angle        = 7.0;   // Inclinazione ergonomica plancia (gradi)
screen_angle      = 12.0;  // Inclinazione schermo indietro (gradi)

/* [3. Plancia Controlli — OmiRetro + Pulsanti 28mm + Spinner LPD3806] */
button_hole_d     = 28.8;  // Diametro foro pulsanti americani concavi 28mm (calibro!)
button_pitch      = 36.0;  // Interasse centro-centro tra pulsanti (mm)
service_btn_d     = 24.2;  // Diametro foro pulsanti Start / Select / Hotkey (mm)

// Joystick Bat-Top OmiRetro
joy_shaft_d       = 24.0;  // Foro passaggio asta joystick (mm)
joy_hole_x        = 80.0;  // Interasse fori fissaggio piastra joystick X (mm)
joy_hole_y        = 48.0;  // Interasse fori fissaggio piastra joystick Y (mm)
joy_screw_d       = 4.2;   // Fori viti M4 piastra joystick (mm)

// Spinner Ottico LPD3806
spinner_shaft_d   = 12.0;  // Foro centrale passaggio albero/colletto spinner (mm)
spinner_mount_bcd = 30.0;  // Diametro circonferenza 3x fori M3 fissaggio LPD3806 (mm)
spinner_screw_d   = 3.4;   // Diametro fori M3 fissaggio spinner (mm)

// Porta DB15 Player 2 (Fianco Destro)
db15_cut_w        = 31.0;  // Larghezza taglio D-Sub 15 pin (mm)
db15_cut_h        = 13.0;  // Altezza taglio D-Sub 15 pin (mm)
db15_hole_pitch   = 33.3;  // Interasse fori viti fissaggio DB15 (mm)

/* [4. Cinematica Rotazione — Cuscinetto + Albero Cavo + GT2 + NEMA 17] */
// Default: 6806-2RS (30x42x7). Alternativa compatta: 6805-2RS (25x37x7)
bearing_id        = 30.0;  // Diametro interno cuscinetto (mm)
bearing_od        = 42.0;  // Diametro esterno cuscinetto (mm)
bearing_w         = 7.0;   // Spessore singolo cuscinetto (mm)
bearing_spacing   = 16.0;  // Distanza tra i 2 cuscinetti (anti-beccheggio)
hollow_bore_d     = 22.0;  // Foro passacavo centrale libero (mm)

// Trasmissione GT2 (passo 2.0 mm, cinghia larga 6 mm)
gt2_pitch         = 2.0;   // Passo GT2 (mm)
gt2_teeth_small   = 20;    // Denti puleggia motrice alluminio su NEMA 17
gt2_teeth_big     = 80;    // Denti puleggia integrata sul mozzo (80T = 4:1, 60T = 3:1)
gt2_belt_w        = 6.5;   // Larghezza gola cinghia GT2 (mm, +0.5 mm margine)

// Motore NEMA 17 Pancake
nema17_w          = 42.3;  // Larghezza corpo NEMA 17 (mm)
nema17_len        = 23.0;  // Lunghezza corpo NEMA 17 pancake (mm)
nema17_hole_pitch = 31.0;  // Interasse fori M3 NEMA 17 (mm)
nema17_pilot_d    = 22.5;  // Foro centraggio bossolo NEMA 17 (mm)
nema17_slot_len   = 8.0;   // Corsa asole tensionamento cinghia (±4 mm)

/* [5. Elettronica — Raspberry Pi 5 + Pimoroni NVMe Base] */
pi5_w             = 85.0;  // Larghezza scheda Pi 5 / NVMe Base (mm)
pi5_d             = 56.0;  // Profondità scheda Pi 5 / NVMe Base (mm)
pi5_hole_x        = 58.0;  // Interasse fori M2.5 X (mm)
pi5_hole_y        = 49.0;  // Interasse fori M2.5 Y (mm)
pi5_standoff_h    = 7.0;   // Altezza distanziali per Pimoroni NVMe Base (mm)
pi5_screw_d       = 2.6;   // Foro vite M2.5 (o 3.2 per inserto)

/* [Parametri Calcolati Automaticamente] */
cab_inner_w       = cab_w - 2 * panel_thick;
display_diag      = sqrt(display_w * display_w + display_h * display_h); // ~194 mm
cradle_od         = ceil(display_diag + 10.0);  // >= 204 mm
baffle_hole_d     = cradle_od + 6.0;            // >= 210 mm (+3 mm luce radiale)
bezel_od          = baffle_hole_d + 14.0;       // >= 224 mm
gt2_pitch_d_big   = (gt2_teeth_big * gt2_pitch) / PI;
gt2_outer_d_big   = gt2_pitch_d_big - 0.508;    // Diametro esterno nominale GT2
hub_shaft_len     = 2 * bearing_w + bearing_spacing + 6.0; // Lunghezza utile albero


// ============================================================================
// SELETTORE PRINCIPALE
// ============================================================================
if (PART == "assembly") {
    spincade_assembly();
} else if (PART == "display_cradle") {
    display_cradle_3d();
} else if (PART == "hollow_shaft_hub") {
    hollow_shaft_hub_3d();
} else if (PART == "nema17_bracket") {
    nema17_bracket_3d();
} else if (PART == "pi5_nvme_tray") {
    pi5_nvme_tray_3d();
} else if (PART == "control_deck_2d") {
    control_deck_2d();
} else if (PART == "side_panel_2d") {
    side_panel_2d(with_db15 = side_panel_db15);
} else {
    echo("ERRORE: PART non riconosciuta. Usa: assembly, display_cradle, hollow_shaft_hub, nema17_bracket, pi5_nvme_tray, control_deck_2d, side_panel_2d");
}


// ============================================================================
// UTILITY GEOMETRICHE
// ============================================================================

// Rettangolo 2D con angoli arrotondati centrato nell'origine
module rounded_rect_2d(w, h, r) {
    offset(r = r)
        square([w - 2 * r, h - 2 * r], center = true);
}

// Asola 2D (slot) centrata nell'origine lungo l'asse X
module slot_2d(len, d) {
    hull() {
        translate([-len / 2, 0]) circle(d = d);
        translate([ len / 2, 0]) circle(d = d);
    }
}

// Profilo 2D approssimato puleggia GT2 (passo 2 mm)
module gt2_pulley_profile_2d(teeth) {
    pitch_d = (teeth * gt2_pitch) / PI;
    outer_d = pitch_d - 0.508;
    tooth_r = 0.555; // Raggio gola GT2
    difference() {
        circle(d = outer_d, $fn = max(72, teeth * 2));
        for (i = [0 : teeth - 1]) {
            rotate([0, 0, i * 360 / teeth])
                translate([outer_d / 2 + 0.15, 0])
                    circle(r = tooth_r, $fn = 14);
        }
    }
}

// ============================================================================
// 1. CULLA ROTANTE DISPLAY 7" (Stampa 3D — PETG / PETG-CF)
// ============================================================================
module display_cradle_3d() {
    wall        = 4.0;
    back_thick  = 5.0;
    cavity_w    = display_w + 2 * tol_3d;
    cavity_h    = display_h + 2 * tol_3d;
    cavity_d    = display_d + 1.0;
    cradle_h    = back_thick + cavity_d;
    flange_bcd  = bearing_od + 16.0; // Circonferenza 4x M3 fissaggio mozzo

    difference() {
        union() {
            // Anello esterno circolare di rotazione (Ø >= 204 mm)
            cylinder(d = cradle_od, h = back_thick);

            // Pareti perimetrali di contenimento del pannello 7"
            translate([0, 0, back_thick])
                linear_extrude(height = cavity_d)
                    difference() {
                        rounded_rect_2d(cavity_w + 2 * wall, cavity_h + 2 * wall, 4.0);
                        square([cavity_w, cavity_h], center = true);
                    }

            // Rinforzi radiali posteriori per rigidità zero-flex
            for (ang = [0, 90, 180, 270]) {
                rotate([0, 0, ang])
                    translate([0, 0, back_thick / 2])
                        cube([cradle_od - 6, 6.0, back_thick], center = true);
            }
        }

        // Foro centrale passaggio albero cavo / cavo video FPC-HDMI
        translate([0, 0, -1])
            cylinder(d = hollow_bore_d + 4.0, h = back_thick + 2);

        // Scarico rettangolare per adattatore DSI->HDMI sul retro del display
        translate([0, 0, 2.0])
            cube([62.0, 34.0, back_thick + 1], center = true);

        // 4x fori M3 passanti per fissaggio sulla flangia del mozzo cavo
        for (ang = [45, 135, 225, 315]) {
            rotate([0, 0, ang])
                translate([flange_bcd / 2, 0, -1])
                    cylinder(d = 3.4, h = back_thick + 2);
        }

        // 4x fori posteriori M3 per fissaggio PCB display 7"
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * display_mount_x / 2, sy * display_mount_y / 2, -1])
                cylinder(d = 3.4, h = back_thick + 2);
        }

        // Feritoie alleggerimento e dissipazione calore retro display
        for (sx = [-1, 1]) {
            translate([sx * 55, 0, -1])
                linear_extrude(height = back_thick + 2)
                    rounded_rect_2d(26, 48, 4);
        }
    }
}


// ============================================================================
// 2. MOZZO ALBERO CAVO + PULEGGIA GT2 INTEGRATA (Stampa 3D — ASA / PETG-CF)
// ============================================================================
module hollow_shaft_hub_3d() {
    flange_d     = bearing_od + 28.0; // Flangia anteriore accoppiamento culla
    flange_bcd   = bearing_od + 16.0;
    flange_thick = 5.0;
    pulley_flange_d = gt2_outer_d_big + 5.0;
    pulley_flange_h = 1.8;
    shaft_od     = bearing_id - 0.10; // Accoppiamento calibrato su ID cuscinetto

    difference() {
        union() {
            // Flangia anteriore di accoppiamento alla culla display
            cylinder(d = flange_d, h = flange_thick);

            // Albero cavo cilindrico (scorre dentro i 2 cuscinetti 6806-2RS)
            translate([0, 0, flange_thick])
                cylinder(d = shaft_od, h = hub_shaft_len);

            // Puleggia GT2 integrata sul lato posteriore dell'albero
            translate([0, 0, flange_thick + hub_shaft_len]) {
                // Flangia contenimento cinghia (lato cuscinetto)
                cylinder(d = pulley_flange_d, h = pulley_flange_h);
                // Corpo dentato GT2
                translate([0, 0, pulley_flange_h])
                    linear_extrude(height = gt2_belt_w)
                        gt2_pulley_profile_2d(gt2_teeth_big);
                // Flangia contenimento cinghia (lato posteriore + sede magnete Hall)
                translate([0, 0, pulley_flange_h + gt2_belt_w])
                    cylinder(d = pulley_flange_d + 4.0, h = 3.0);
            }
        }

        // Foro centrale passacavo (cavo HDMI ultra-thin / FPC senza torsione)
        translate([0, 0, -1])
            cylinder(d = hollow_bore_d, h = flange_thick + hub_shaft_len + gt2_belt_w + 10);

        // Smusso ingresso/uscita cavo per evitare sfregamenti
        translate([0, 0, -0.5])
            cylinder(d1 = hollow_bore_d + 3.0, d2 = hollow_bore_d, h = 2.0);
        translate([0, 0, flange_thick + hub_shaft_len + pulley_flange_h + gt2_belt_w + 1.5])
            cylinder(d1 = hollow_bore_d, d2 = hollow_bore_d + 3.0, h = 2.0);

        // 4x sedi per inserti a caldo M3 (Ø 4.0 mm) sulla flangia anteriore
        for (ang = [45, 135, 225, 315]) {
            rotate([0, 0, ang])
                translate([flange_bcd / 2, 0, -0.5])
                    cylinder(d = 4.0, h = flange_thick + 2);
        }

        // Sede magnete neodimio Ø 6x2 mm per sensori finecorsa Hall (0° / 90°)
        translate([pulley_flange_d / 2 - 1.5, 0, flange_thick + hub_shaft_len + pulley_flange_h + gt2_belt_w + 0.8])
            cylinder(d = 6.2, h = 2.5);
    }
}


// ============================================================================
// 3. STAFFA MOTORE NEMA 17 TENSIONABILE (Stampa 3D — ASA / PETG-CF)
// ============================================================================
module nema17_bracket_3d() {
    plate_thick  = 5.0;
    base_w       = nema17_w + 22.0; // Larghezza piastra con asole di tensionamento
    base_d       = 36.0;            // Profondità base di fissaggio su paratia
    face_h       = nema17_w + 12.0; // Altezza piastra verticale porta-motore

    difference() {
        union() {
            // Base orizzontale (fissaggio sulla paratia o sul telaio)
            translate([-base_w / 2, 0, 0])
                cube([base_w, base_d, plate_thick]);

            // Piastra verticale porta-motore NEMA 17
            translate([-base_w / 2, 0, 0])
                cube([base_w, plate_thick, face_h]);

            // Nervature laterali di irrigidimento (zero flex sotto tensione cinghia)
            for (sx = [-1, 1]) {
                translate([sx * (base_w / 2 - plate_thick / 2), plate_thick, plate_thick])
                    rotate([90, 0, -90])
                        linear_extrude(height = plate_thick, center = true)
                            polygon([[0, 0], [base_d - plate_thick, 0], [0, face_h - plate_thick - 4]]);
            }
        }

        // Foro asolato centrale per bossolo centraggio NEMA 17 (scorrimento ±4 mm)
        translate([0, -1, face_h - nema17_w / 2 - 4])
            rotate([-90, 0, 0])
                linear_extrude(height = plate_thick + 2)
                    slot_2d(nema17_slot_len, nema17_pilot_d);

        // 4x asole M3 per fissaggio e tensionamento motore NEMA 17
        for (sx = [-1, 1], sz = [-1, 1]) {
            translate([sx * nema17_hole_pitch / 2, -1, face_h - nema17_w / 2 - 4 + sz * nema17_hole_pitch / 2])
                rotate([-90, 0, 0])
                    linear_extrude(height = plate_thick + 2)
                        slot_2d(nema17_slot_len, 3.4);
        }

        // 4x asole M4 sulla base per registrazione/fissaggio su paratia
        for (sx = [-1, 1], py = [13, 27]) {
            translate([sx * (base_w / 2 - 12), py, -1])
                linear_extrude(height = plate_thick + 2)
                    slot_2d(6.0, 4.4);
        }
    }
}


// ============================================================================
// 4. SLITTA RASPBERRY PI 5 + PIMORONI NVME BASE (Stampa 3D — PETG / ABS)
// ============================================================================
module pi5_nvme_tray_3d() {
    base_thick   = 3.0;
    tray_w       = pi5_w + 10.0;
    tray_d       = pi5_d + 10.0;
    ear_w        = 12.0;
    // Offset standard fori Raspberry Pi 5 (3.5 mm dal bordo sinistro/inferiore)
    hole_x0      = -pi5_w / 2 + 3.5;
    hole_y0      = -pi5_d / 2 + 3.5;

    difference() {
        union() {
            // Base slitta con angoli arrotondati
            linear_extrude(height = base_thick)
                rounded_rect_2d(tray_w, tray_d, 4.0);

            // 4x alette esterne di fissaggio M3 sul fondo del cabinato
            for (sx = [-1, 1], sy = [-1, 1]) {
                translate([sx * (tray_w / 2 + ear_w / 2 - 2), sy * (tray_d / 2 - 10), 0])
                    linear_extrude(height = base_thick)
                        rounded_rect_2d(ear_w + 4, 14, 3.0);
            }

            // 4x distanziali integrati 7 mm per Pimoroni NVMe Base + Pi 5
            for (ix = [0, 1], iy = [0, 1]) {
                translate([hole_x0 + ix * pi5_hole_x, hole_y0 + iy * pi5_hole_y, base_thick])
                    cylinder(d1 = 7.5, d2 = 6.0, h = pi5_standoff_h);
            }
        }

        // 4x fori M2.5 passanti nei distanziali
        for (ix = [0, 1], iy = [0, 1]) {
            translate([hole_x0 + ix * pi5_hole_x, hole_y0 + iy * pi5_hole_y, -1])
                cylinder(d = pi5_screw_d, h = base_thick + pi5_standoff_h + 2);
        }

        // 4x fori M3 sulle alette di fissaggio al pannello base
        for (sx = [-1, 1], sy = [-1, 1]) {
            translate([sx * (tray_w / 2 + ear_w / 2), sy * (tray_d / 2 - 10), -1])
                cylinder(d = 3.4, h = base_thick + 2);
        }

        // Feritoie ventilazione inferiore per SSD NVMe M.2
        for (vx = [-24 : 12 : 24]) {
            translate([vx, 0, -1])
                linear_extrude(height = base_thick + 2)
                    rounded_rect_2d(6.0, pi5_d - 16.0, 2.5);
        }
    }
}


// ============================================================================
// 5. PLANCIA CONTROLLI 2D (Export SVG/DXF — Taglio Laser 40W Bambu H2D)
// ============================================================================
// Origine (0,0) = angolo anteriore-sinistro della luce interna plancia
module control_deck_2d() {
    w = cab_inner_w; // 292 mm utili
    d = deck_depth;  // 175 mm utili
    tab_l = 24.0;

    // Coordinate ergonomiche pulsanti 28mm (layout curvo 2x3 Vewlix/American)
    btn_coords = [
        [146,  66], [182,  74], [218,  70], // Fila inferiore
        [146, 102], [182, 110], [218, 106]  // Fila superiore
    ];

    // Coordinate pulsanti di servizio (Start / Select / Coin-Hotkey)
    srv_coords = [
        [115, 150], [147, 150], [179, 150]
    ];

    // Coordinate joystick OmiRetro e Spinner LPD3806
    joy_pos     = [64, 86];
    spinner_pos = [260, 128];

    difference() {
        union() {
            // Corpo principale rettangolare plancia
            square([w, d]);

            // Linguette finger-joint sui fianchi SX e DX (compenso kerf applicabile in CAM)
            for (ty = [30, 88, 145]) {
                translate([-panel_thick, ty - tab_l / 2])
                    square([panel_thick + 0.1, tab_l - laser_kerf]);
                translate([w - 0.1, ty - tab_l / 2])
                    square([panel_thick + 0.1, tab_l - laser_kerf]);
            }
        }

        // Joystick OmiRetro: foro asta centrale + 4x fori M4 piastra
        translate(joy_pos) {
            circle(d = joy_shaft_d);
            for (sx = [-1, 1], sy = [-1, 1]) {
                translate([sx * joy_hole_x / 2, sy * joy_hole_y / 2])
                    circle(d = joy_screw_d);
            }
        }

        // 6x Pulsanti Americani Concavi 28 mm
        for (p = btn_coords) {
            translate(p)
                circle(d = button_hole_d);
        }

        // 3x Pulsanti Servizio (Start / Select / Hotkey)
        for (p = srv_coords) {
            translate(p)
                circle(d = service_btn_d);
        }

        // Spinner Ottico LPD3806: foro albero + 3x fori M3 a 120° su BCD 30 mm
        translate(spinner_pos) {
            circle(d = spinner_shaft_d);
            for (ang = [0, 120, 240]) {
                rotate([0, 0, ang])
                    translate([spinner_mount_bcd / 2, 0])
                        circle(d = spinner_screw_d);
            }
        }
    }
}


// ============================================================================
// 6. FIANCO LATERALE 2D (Export SVG/DXF — Taglio Laser 40W Bambu H2D)
// ============================================================================
// Profilo classico arcade tabletop:
// X = 0 (fronte plancia) -> X = cab_d (retro)
// Y = 0 (base) -> Y = cab_h (cima marquee)
module side_panel_2d(with_db15 = true) {
    // Vertici profilo esterno del fianco
    deck_rear_x  = deck_depth * cos(deck_angle);
    deck_rear_y  = deck_front_h + deck_depth * sin(deck_angle);
    baffle_top_x = deck_rear_x + 218 * sin(screen_angle);
    baffle_top_y = deck_rear_y + 218 * cos(screen_angle);

    profile_pts = [
        [0, 0],                             // Base anteriore
        [cab_d, 0],                         // Base posteriore
        [cab_d, cab_h],                     // Top posteriore
        [baffle_top_x - 36, cab_h],         // Visiera superiore marquee
        [baffle_top_x - 42, cab_h - 42],    // Bordo inferiore marquee
        [baffle_top_x, baffle_top_y - 12],  // Raccordo paratia schermo
        [deck_rear_x, deck_rear_y],         // Incontro schermo / plancia
        [0, deck_front_h]                   // Bordo anteriore plancia
    ];

    difference() {
        // Sagoma esterna con leggero arrotondamento degli spigoli
        offset(r = 3) offset(r = -3)
            polygon(points = profile_pts);

        // Sedi finger-joint per pannello base (Y = 0..panel_thick)
        for (bx = [40, 120, 200, 260]) {
            translate([bx, panel_thick / 2])
                square([24.0 + laser_kerf, panel_thick + laser_kerf], center = true);
        }

        // Sedi finger-joint per pannello posteriore I/O (X = cab_d - panel_thick)
        for (by = [50, 140, 230, 310]) {
            translate([cab_d - panel_thick / 2, by])
                square([panel_thick + laser_kerf, 24.0 + laser_kerf], center = true);
        }

        // Sedi finger-joint per plancia controlli (inclinata deck_angle)
        translate([0, deck_front_h])
            rotate([0, 0, deck_angle])
                for (ty = [30, 88, 145]) {
                    translate([ty, -panel_thick / 2])
                        square([24.0 + laser_kerf, panel_thick + laser_kerf], center = true);
                }

        // Sedi finger-joint per paratia display (inclinata screen_angle)
        translate([deck_rear_x, deck_rear_y])
            rotate([0, 0, -screen_angle])
                for (sy = [35, 110, 185]) {
                    translate([panel_thick / 2, sy])
                        square([panel_thick + laser_kerf, 24.0 + laser_kerf], center = true);
                }

        // Taglio porta DB15 femmina Player 2 (solo sul fianco destro)
        if (with_db15) {
            translate([95, 48]) {
                rounded_rect_2d(db15_cut_w, db15_cut_h, 2.0);
                translate([-db15_hole_pitch / 2, 0]) circle(d = 3.2);
                translate([ db15_hole_pitch / 2, 0]) circle(d = 3.2);
            }
        }
    }
}


// ============================================================================
// 7. ASSIEME 3D COMPLETO (Verifica Collisioni 0° ↔ 90° e Proporzioni)
// ============================================================================
module spincade_assembly() {
    deck_rear_x = deck_depth * cos(deck_angle);
    deck_rear_y = deck_front_h + deck_depth * sin(deck_angle);
    screen_center_dist = 112.0; // Distanza centro schermo lungo la paratia

    // --- Fianco Sinistro (Legno 6 mm) ---
    color([0.82, 0.68, 0.50, 0.85])
        rotate([90, 0, 0])
            translate([0, 0, -panel_thick])
                linear_extrude(height = panel_thick)
                    side_panel_2d(with_db15 = false);

    // --- Fianco Destro (Legno 6 mm con porta DB15) ---
    color([0.82, 0.68, 0.50, 0.45]) // Semi-trasparente per ispezione interna!
        rotate([90, 0, 0])
            translate([0, 0, -(cab_w)])
                linear_extrude(height = panel_thick)
                    side_panel_2d(with_db15 = true);

    // --- Pannello Base ---
    color([0.76, 0.62, 0.44])
        translate([0, panel_thick, 0])
            cube([cab_d, cab_inner_w, panel_thick]);

    // --- Pannello Posteriore I/O ---
    color([0.22, 0.22, 0.24])
        translate([cab_d - panel_thick, panel_thick, panel_thick])
            cube([panel_thick, cab_inner_w, cab_h - panel_thick]);

    // --- Pannello Frontale Sotto-Plancia ---
    color([0.20, 0.20, 0.22])
        translate([0, panel_thick, panel_thick])
            cube([panel_thick, cab_inner_w, deck_front_h - panel_thick]);

    // --- Plancia Controlli (inclinata 7°) ---
    color([0.14, 0.14, 0.16])
        translate([0, panel_thick, deck_front_h])
            rotate([0, -deck_angle, 0])
                translate([0, 0, -panel_thick])
                    mirror([1, 0, 0])
                        rotate([0, 0, 90])
                            linear_extrude(height = panel_thick)
                                control_deck_2d();

    // --- Paratia Display + Gruppo Rotante 7" (inclinati 12°) ---
    translate([deck_rear_x, cab_w / 2, deck_rear_y])
        rotate([0, screen_angle, 0]) {
            // Paratia fissa 6 mm con foro circolare Ø 210 mm
            color([0.25, 0.25, 0.28])
                translate([0, 0, screen_center_dist])
                    rotate([0, 90, 0])
                        linear_extrude(height = panel_thick)
                            difference() {
                                square([218, cab_inner_w], center = true);
                                circle(d = baffle_hole_d);
                            }

            // Gruppo Rotante (ruota di `preview_angle`: 0° Landscape <-> 90° TATE)
            translate([panel_thick, 0, screen_center_dist])
                rotate([0, -90, 0])
                    rotate([0, 0, preview_angle]) {
                        // Culla 3D Display 7"
                        color([0.15, 0.45, 0.80])
                            translate([0, 0, 2])
                                display_cradle_3d();

                        // Display 7" DSI (800x480)
                        color([0.08, 0.08, 0.10])
                            translate([0, 0, 7 + display_d / 2])
                                cube([display_w, display_h, display_d], center = true);

                        // Area attiva luminosa (verde/ciano in anteprima)
                        color([0.10, 0.85, 0.65])
                            translate([0, 0, 7 + display_d + 0.3])
                                cube([display_active_w, display_active_h, 0.5], center = true);

                        // Mozzo Albero Cavo + Puleggia GT2 80T (lato posteriore)
                        color([0.90, 0.35, 0.15])
                            rotate([180, 0, 0])
                                translate([0, 0, -2])
                                    hollow_shaft_hub_3d();
                    }

            // Staffa NEMA 17 posizionata sotto-retro rispetto al mozzo
            color([0.85, 0.65, 0.10])
                translate([panel_thick + 32, -62, screen_center_dist - 48])
                    rotate([0, -90, 0])
                        nema17_bracket_3d();
        }

    // --- Slitta Raspberry Pi 5 + Pimoroni NVMe Base (fissa sul fondo posteriore) ---
    color([0.20, 0.65, 0.30])
        translate([cab_d - 75, cab_w / 2, panel_thick])
            rotate([0, 0, 90])
                pi5_nvme_tray_3d();

    // --- Marquee Opalino Retroilluminato ---
    color([0.95, 0.95, 1.0, 0.85])
        translate([deck_rear_x + 12, panel_thick, cab_h - 42])
            rotate([0, -15, 0])
                cube([3.0, cab_inner_w, 42.0]);
}
