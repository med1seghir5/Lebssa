# -*- coding: utf-8 -*-
"""Generate the LABSSA workflow diagram (SVG + standalone HTML).

V2 : 3 couloirs (User fusionné guest + authentifié, System, Super Admin),
mise en page aérée et routage des flèches par corridors.
"""
import os

W, H = 2480, 1620
OUT_DIR = os.path.dirname(os.path.abspath(__file__))

CAT = {
    "user":   dict(color="#a78bfa", c1="#1e1a44", c2="#141130"),
    "system": dict(color="#34d399", c1="#0e302e", c2="#092123"),
    "admin":  dict(color="#fbbf24", c1="#2e2210", c2="#20180a"),
    "end":    dict(color="#34d399", c1="#10b981", c2="#0d9488"),
}

ICONS = {
    "user": '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    "search": '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    "cart": '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
    "sliders": '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    "pin": '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    "check": '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    "mail": '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
    "truck": '<rect x="1" y="3" width="15" height="13" rx="1"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    "clock": '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    "server": '<rect x="2" y="2" width="20" height="8" rx="2"/><rect x="2" y="14" width="20" height="8" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/>',
    "shield": '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/>',
    "database": '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    "package": '<line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
    "layers": '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    "chart": '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    "refresh": '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    "key": '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    "userplus": '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/>',
    "usercheck": '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/>',
    "users": '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    "login": '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/>',
    "list": '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    "edit": '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    "activity": '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    "lock": '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    "info": '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    "globe": '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
}

LANES = [
    dict(key="user",   num="01", name=["USER"],           sub=["guest &", "authentifié"],   y=150,  h=550),
    dict(key="system", num="02", name=["SYSTEM"],         sub=["backend", "monolithique"],  y=760,  h=350),
    dict(key="admin",  num="03", name=["SUPER", "ADMIN"], sub=["tous les", "privilèges"],  y=1170, h=370),
]

# ----------------------------------------------------------------------------
# Nodes
# ----------------------------------------------------------------------------
def card(id, x, y, w, h, title, sub=None, cat="user", icon="user", dashed=False, note=False):
    return dict(id=id, kind="card", x=x, y=y, w=w, h=h, title=title, sub=sub or [],
                cat=cat, icon=icon, dashed=dashed, note=note)

def pill(id, x, y, w, h, title, sub=None, cat="user", icon=None, kind="pill"):
    return dict(id=id, kind=kind, x=x, y=y, w=w, h=h, title=title, sub=sub or [],
                cat=cat, icon=icon)

NODES = [
    # ---------------- USER (guest + utilisateur authentifié) ----------------
    pill("U1", 230, 190, 280, 92, ["Accès à LABSSA"], ["application web · guest"], "user", "globe", kind="start"),
    card("U2", 570, 190, 370, 92, ["Parcourir la boutique"],
         ["articles · recherche · filtres", "par catégorie · détails article"], "user", "search"),
    dict(id="U3", kind="diamond", cx=1150, cy=236, hw=96, hh=54, title=["Lancer une", "commande ?"], cat="user"),
    card("U4", 1300, 190, 290, 92, ["Créer un compte /", "Se connecter"],
         ["obligatoire avant de commander"], "user", "lock"),
    card("N1", 1630, 190, 730, 92, ["Accès visiteur"],
         ["Un guest peut consulter le magasin sans compte ; la création de compte",
          "(ou la connexion) est obligatoire au lancement d'une commande."], "user", "info", dashed=True, note=True),

    card("U5", 230, 364, 290, 96, ["Ajouter au panier"], ["choisir la quantité"], "user", "cart"),
    card("U6", 580, 364, 370, 96, ["Modifier les quantités /", "Supprimer un article"], [], "user", "sliders"),
    card("U7", 1010, 364, 450, 96, ["Checkout — informations", "personnelles & adresse de livraison"], [], "user", "pin"),
    card("U8", 1520, 364, 470, 96, ["Confirmer la commande"], [], "user", "check"),

    pill("FIN", 230, 542, 260, 96, ["FIN"], [], "end", "check", kind="end"),
    card("U11", 540, 542, 360, 96, ["Consulter l'historique", "& suivre le statut"], [], "user", "clock"),
    card("U10", 1000, 542, 440, 96, ["Le livreur appelle le client", "& remet le colis (collier)"], [], "user", "truck"),
    card("U9", 1500, 542, 470, 96, ["Recevoir l'e-mail de confirmation"],
         ["commande enregistrée · livraison sous 2 jours"], "user", "mail"),

    # ---------------- SYSTEM ----------------
    card("S1", 230, 800, 300, 104, ["Requête API"], ["frontend → backend", "à chaque action"], "system", "server"),
    card("S2", 580, 800, 390, 104, ["Vérifier les permissions, valider", "& exécuter la logique métier"], [], "system", "shield"),
    card("S3", 1000, 800, 320, 104, ["Base de données"], ["lire / écrire"], "system", "database"),
    card("N2", 1380, 800, 690, 104, ["Architecture monolithique"],
         ["Frontend, backend & logique métier dans une seule application.",
          "Chaque action : requête API → permissions → validation → logique métier → base de données."],
         "system", "layers", dashed=True, note=True),

    card("T1", 230, 960, 310, 104, ["Enregistrer la commande"], ["dans la base de données"], "system", "package"),
    card("T2", 590, 960, 310, 104, ["Mettre à jour le stock"], ["quantités restantes · ruptures"], "system", "layers"),
    card("T3", 950, 960, 330, 104, ["Envoyer automatiquement", "l'e-mail de confirmation"], ["délai de livraison : 2 jours"], "system", "mail"),
    card("T4", 1330, 960, 340, 104, ["Actualiser les statistiques", "du Dashboard"], ["revenus totaux & du jour · stock"], "system", "chart"),
    card("T5", 1720, 960, 350, 104, ["Mettre à jour le statut", "de la commande"], ["après la livraison"], "system", "refresh"),

    # ---------------- SUPER ADMIN ----------------
    card("SA1", 230, 1212, 340, 96, ["Super Admin : gérer", "tous les accès & les rôles"], [], "admin", "key"),
    card("SA2", 630, 1212, 350, 96, ["Créer un compte employé"], [], "admin", "userplus"),
    card("SA3", 1040, 1212, 350, 96, ["Attribuer le rôle", "Super Admin"], [], "admin", "usercheck"),
    card("SA4", 1450, 1212, 470, 96, ["Superviser les comptes & gérer", "leurs permissions"], [], "admin", "shield"),
    card("N3", 1980, 1212, 400, 96, ["Tous les privilèges"],
         ["accès, rôles, comptes, permissions,", "indicateurs, commandes, articles, stock"],
         "admin", "key", dashed=True, note=True),

    card("AD5", 230, 1378, 380, 104, ["Suivre l'état", "des commandes"], [], "admin", "activity"),
    card("AD4", 650, 1378, 420, 104, ["Gérer les articles"], ["modifier infos produit", "mettre à jour les quantités"], "admin", "edit"),
    card("AD3", 1110, 1378, 390, 104, ["Consulter les commandes", "des clients"], [], "admin", "list"),
    card("AD2", 1540, 1378, 440, 104, ["Consulter les indicateurs"],
         ["total articles disponibles · quantités restantes", "ruptures de stock · revenus totaux & du jour"], "admin", "chart"),
    card("AD1", 2020, 1378, 360, 104, ["Super Admin : se connecter", "au Dashboard"], [], "admin", "login"),
]

# ----------------------------------------------------------------------------
# Edges
# ----------------------------------------------------------------------------
def L(text, cx, cy, w=None):
    if w is None:
        w = int(len(text) * 6.3 + 26)
    return dict(text=text, cx=cx, cy=cy, w=w)

EDGES = [
    # user lane (guest -> utilisateur authentifié -> fin, sans séparation)
    dict(pts=[(510, 236), (570, 236)]),
    dict(pts=[(940, 236), (1054, 236)]),
    dict(pts=[(1246, 236), (1300, 236)], label=L("Oui", 1273, 204, 44)),
    dict(pts=[(1150, 290), (1150, 320), (755, 320), (755, 282)],
         label=L("Non · continuer à parcourir", 950, 320)),
    dict(pts=[(1445, 282), (1445, 344), (375, 344), (375, 364)],
         label=L("devient utilisateur authentifié", 660, 344)),
    dict(pts=[(520, 412), (580, 412)], bidir=True),
    dict(pts=[(950, 412), (1010, 412)]),
    dict(pts=[(1460, 412), (1520, 412)]),
    dict(pts=[(1500, 590), (1440, 590)]),
    dict(pts=[(1000, 590), (900, 590)]),
    dict(pts=[(540, 590), (490, 590)]),

    # cross-lane
    dict(pts=[(1520, 440), (1475, 440), (1475, 730), (555, 730), (555, 930), (385, 930), (385, 960)],
         label=L("déclenche", 1080, 730)),
    dict(pts=[(1115, 960), (1115, 954), (1350, 954), (1350, 750), (1735, 750), (1735, 638)],
         label=L("e-mail automatique", 1540, 750)),
    dict(pts=[(1220, 638), (1220, 712), (2150, 712), (2150, 932), (1950, 932), (1950, 960)],
         label=L("livré", 2050, 932)),
    dict(pts=[(1800, 960), (1800, 948), (985, 948), (985, 668), (720, 668), (720, 638)],
         label=L("statut visible", 1550, 948)),
    dict(pts=[(1500, 1064), (1500, 1130), (1420, 1130), (1420, 1340), (1760, 1340), (1760, 1378)],
         label=L("données Dashboard", 1580, 1340)),
    dict(pts=[(1895, 1064), (1895, 1140), (600, 1140), (600, 1355), (420, 1355), (420, 1378)],
         label=L("statut", 1080, 1140)),
    dict(pts=[(860, 1378), (860, 1340), (1010, 1340), (1010, 1160), (925, 1160), (925, 942), (1150, 942), (1150, 904)],
         label=L("MAJ articles · quantités", 935, 1340)),
    dict(pts=[(1300, 1308), (1300, 1322), (2200, 1322), (2200, 1378)],
         label=L("Super Admin créé", 2200, 1352)),

    # system lane
    dict(pts=[(530, 852), (580, 852)]),
    dict(pts=[(970, 852), (1000, 852)]),
    dict(pts=[(540, 1012), (590, 1012)]),
    dict(pts=[(900, 1012), (950, 1012)]),
    dict(pts=[(1280, 1012), (1330, 1012)]),
    dict(pts=[(1670, 1012), (1720, 1012)]),

    # super admin lane
    dict(pts=[(570, 1260), (630, 1260)]),
    dict(pts=[(980, 1260), (1040, 1260)]),
    dict(pts=[(1390, 1260), (1450, 1260)]),
    dict(pts=[(2020, 1430), (1980, 1430)]),
    dict(pts=[(1540, 1430), (1500, 1430)]),
    dict(pts=[(1110, 1430), (1070, 1430)]),
    dict(pts=[(650, 1430), (610, 1430)]),
]

# ----------------------------------------------------------------------------
# SVG helpers
# ----------------------------------------------------------------------------
def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def orth_path(pts, r=12):
    """Rounded orthogonal path through pts."""
    if len(pts) < 2:
        return ""
    d = f"M {pts[0][0]:.1f} {pts[0][1]:.1f}"
    for i in range(1, len(pts) - 1):
        p0, p1, p2 = pts[i - 1], pts[i], pts[i + 1]
        v1 = (p1[0] - p0[0], p1[1] - p0[1])
        v2 = (p2[0] - p1[0], p2[1] - p1[1])
        l1 = max((v1[0] ** 2 + v1[1] ** 2) ** 0.5, 0.001)
        l2 = max((v2[0] ** 2 + v2[1] ** 2) ** 0.5, 0.001)
        rr = min(r, l1 / 2, l2 / 2)
        u1 = (v1[0] / l1, v1[1] / l1)
        u2 = (v2[0] / l2, v2[1] / l2)
        a = (p1[0] - u1[0] * rr, p1[1] - u1[1] * rr)
        b = (p1[0] + u2[0] * rr, p1[1] + u2[1] * rr)
        d += f" L {a[0]:.1f} {a[1]:.1f} Q {p1[0]:.1f} {p1[1]:.1f} {b[0]:.1f} {b[1]:.1f}"
    d += f" L {pts[-1][0]:.1f} {pts[-1][1]:.1f}"
    return d


def icon_svg(name, cx, cy, size, color, sw=2.0):
    if not name:
        return ""
    x, y = cx - size / 2, cy - size / 2
    return (f'<svg x="{x:.1f}" y="{y:.1f}" width="{size}" height="{size}" viewBox="0 0 24 24" '
            f'fill="none" stroke="{color}" stroke-width="{sw}" stroke-linecap="round" '
            f'stroke-linejoin="round">{ICONS[name]}</svg>')


def render_node(n):
    k = n["kind"]
    cat = CAT[n["cat"]]
    col = cat["color"]
    if k == "diamond":
        cx, cy, hw, hh = n["cx"], n["cy"], n["hw"], n["hh"]
        pts = f"{cx},{cy-hh} {cx+hw},{cy} {cx},{cy+hh} {cx-hw},{cy}"
        out = ['<g class="nd" filter="url(#shadow)">',
               f'<polygon points="{pts}" fill="{cat["c1"]}" stroke="{col}" stroke-opacity="0.8" stroke-width="2"/>',
               f'<polygon points="{cx},{cy-hh+9} {cx+hw-13},{cy} {cx},{cy+hh-9} {cx-hw+13},{cy}" fill="none" stroke="{col}" stroke-opacity="0.22" stroke-width="1.5"/>']
        lines = n["title"]
        if len(lines) == 1:
            out.append(f'<text x="{cx}" y="{cy+5}" text-anchor="middle" class="dtxt" fill="#f5f3ff">{esc(lines[0])}</text>')
        else:
            out.append(f'<text x="{cx}" y="{cy-3}" text-anchor="middle" class="dtxt" fill="#f5f3ff">{esc(lines[0])}</text>')
            out.append(f'<text x="{cx}" y="{cy+15}" text-anchor="middle" class="dtxt" fill="#f5f3ff">{esc(lines[1])}</text>')
        out.append('</g>')
        return "\n".join(out)

    x, y, w, h = n["x"], n["y"], n["w"], n["h"]
    title, sub = n["title"], n["sub"]
    if k in ("start", "end"):
        rx = h / 2
        grad = "url(#gradStart)" if k == "start" else "url(#gradEnd)"
        out = ['<g class="nd" filter="url(#shadow)">',
               f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{grad}" stroke="{col}" stroke-opacity="0.9" stroke-width="2"/>']
        if n.get("icon"):
            out.append(f'<circle cx="{x+44}" cy="{y+h/2}" r="23" fill="#ffffff" fill-opacity="0.16" stroke="#ffffff" stroke-opacity="0.3"/>')
            out.append(icon_svg(n["icon"], x + 44, y + h / 2, 22, "#ffffff", 2.1))
            tx = x + 80
        else:
            tx = x + w / 2
        anchor = "start" if n.get("icon") else "middle"
        if title and sub:
            out.append(f'<text x="{tx}" y="{y+h/2-6}" text-anchor="{anchor}" class="ntxt" fill="#ffffff">{esc(title[0])}</text>')
            for i, s in enumerate(sub):
                out.append(f'<text x="{tx}" y="{y+h/2+15+i*15}" text-anchor="{anchor}" class="stxt" fill="#ede9fe" fill-opacity="0.95">{esc(s)}</text>')
        elif title:
            out.append(f'<text x="{tx}" y="{y+h/2+6}" text-anchor="{anchor}" class="ntxt" fill="#ffffff">{esc(title[0])}</text>')
            for i, s in enumerate(sub):
                out.append(f'<text x="{tx}" y="{y+h/2+24+i*15}" text-anchor="{anchor}" class="stxt" fill="#ede9fe" fill-opacity="0.95">{esc(s)}</text>')
        out.append('</g>')
        return "\n".join(out)

    # card / note
    if n.get("dashed"):
        fill = "url(#noteFill)"
        stroke = col
        stroke_op = 0.55
        dash = ' stroke-dasharray="7 6"'
    else:
        fill = f"url(#grad_{n['cat']})"
        stroke = col
        stroke_op = 0.45
        dash = ""
    out = ['<g class="nd" filter="url(#shadow)">',
           f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="18" fill="{fill}" stroke="{stroke}" stroke-opacity="{stroke_op}" stroke-width="1.6"{dash}/>']
    if not n.get("dashed"):
        out.append(f'<path d="M {x+20} {y+1.6} H {x+w-20}" stroke="#ffffff" stroke-opacity="0.10" stroke-width="1.4" stroke-linecap="round"/>')

    has_icon = bool(n.get("icon"))
    if has_icon:
        out.append(f'<circle cx="{x+46}" cy="{y+h/2}" r="24" fill="{col}" fill-opacity="0.16" stroke="{col}" stroke-opacity="0.5" stroke-width="1.3"/>')
        out.append(icon_svg(n["icon"], x + 46, y + h / 2, 22, col, 2.0))
        tx = x + 84
    else:
        tx = x + 24

    nT = len(title)
    nS = len(sub)
    lhT, lhS, gap = 21, 17, 7
    total = nT * lhT + (gap if (nT and nS) else 0) + nS * lhS
    top = y + (h - total) / 2
    base = top + 15.5
    for i, line in enumerate(title):
        cls = "ntxtnote" if n.get("dashed") else "ntxt"
        fill = col if n.get("dashed") else "#f1f5f9"
        out.append(f'<text x="{tx}" y="{base + i*lhT:.1f}" class="{cls}" fill="{fill}">{esc(line)}</text>')
    sy = top + nT * lhT + (gap if (nT and nS) else 0) + 12.5
    for i, line in enumerate(sub):
        fill = "#93a7c1" if not n.get("dashed") else "#8fa3bd"
        out.append(f'<text x="{tx}" y="{sy + i*lhS:.1f}" class="stxt" fill="{fill}">{esc(line)}</text>')
    out.append('</g>')
    return "\n".join(out)


def render_label(lb):
    cx, cy, w = lb["cx"], lb["cy"], lb["w"]
    h = 22
    x = cx - w / 2
    y = cy - h / 2
    return (f'<g><rect x="{x:.1f}" y="{y:.1f}" width="{w}" height="{h}" rx="11" fill="#0b1526" '
            f'stroke="#3a4b68" stroke-width="1"/>'
            f'<text x="{cx}" y="{cy+4.3}" text-anchor="middle" class="ltxt" fill="#cbd5e1">{esc(lb["text"])}</text></g>')


def render_edge(e):
    pts = e["pts"]
    d = orth_path(pts, r=12)
    col = e.get("color", "#8ea1be")
    extra = ' marker-start="url(#arrowStart)"' if e.get("bidir") else ""
    return "\n".join([
        f'<path d="{d}" fill="none" stroke="#060b16" stroke-opacity="0.78" stroke-width="5.5" stroke-linecap="round"/>',
        f'<path d="{d}" fill="none" stroke="{col}" stroke-width="2.1" stroke-linecap="round" marker-end="url(#arrow)"{extra}/>',
    ])


def render_lane_header(ln, col):
    y0, hh = ln["y"], ln["h"]
    cy = y0 + hh / 2
    names, subs = ln["name"], ln["sub"]
    block = 20 + 10 + 24 * len(names) + ((4 + 16 * len(subs)) if subs else 0)
    y = cy - block / 2
    out = [f'<rect x="102" y="{y:.1f}" width="38" height="20" rx="10" fill="{col}" fill-opacity="0.16" stroke="{col}" stroke-opacity="0.4"/>',
           f'<text x="121" y="{y+14.2:.1f}" text-anchor="middle" font-size="11.5" font-weight="700" letter-spacing="1" fill="{col}">{ln["num"]}</text>']
    y += 20 + 10
    for nm in names:
        out.append(f'<text x="102" y="{y+17:.1f}" font-size="18.5" font-weight="800" letter-spacing="1.8" fill="{col}">{esc(nm)}</text>')
        y += 24
    if subs:
        y += 4
        for s in subs:
            out.append(f'<text x="102" y="{y+11.5:.1f}" font-size="11.5" font-weight="500" fill="#94a3b8">{esc(s)}</text>')
            y += 16
    return "\n".join(out)


def render_footer():
    base_y = 1596
    out = [f'<text x="64" y="{base_y}" font-size="13" font-weight="600" fill="#64748b">LABSSA · E-commerce Workflow</text>']
    items = [
        ("dot", "#a78bfa", "User — guest & utilisateur authentifié"),
        ("dot", "#34d399", "Système — backend monolithique"),
        ("dot", "#fbbf24", "Super Admin — tous les privilèges"),
        ("note", None, "note / repère"),
        ("arrow", None, "enchaînement des étapes"),
    ]
    x = 480
    for kind, color, text in items:
        if kind == "dot":
            out.append(f'<circle cx="{x+6}" cy="{base_y-4.5}" r="5" fill="{color}"/>')
            tx = x + 18
        elif kind == "note":
            out.append(f'<rect x="{x}" y="{base_y-15}" width="24" height="15" rx="4" fill="#0b1626" stroke="#64748b" stroke-width="1.4" stroke-dasharray="3 3"/>')
            tx = x + 32
        else:
            out.append(f'<line x1="{x}" y1="{base_y-4.5}" x2="{x+28}" y2="{base_y-4.5}" stroke="#8ea1be" stroke-width="2" marker-end="url(#arrow)"/>')
            tx = x + 36
        out.append(f'<text x="{tx}" y="{base_y}" font-size="12.5" fill="#94a3b8">{esc(text)}</text>')
        x = tx + int(len(text) * 6.4) + 36
    out.append(f'<text x="2416" y="{base_y}" text-anchor="end" font-size="13" fill="#64748b">Lecture : haut → bas par acteur, gauche → droite</text>')
    return "\n".join(out)


# ----------------------------------------------------------------------------
# Assemble SVG
# ----------------------------------------------------------------------------
def build_svg():
    parts = []
    parts.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="\'Segoe UI\', \'Inter\', system-ui, -apple-system, sans-serif">')
    parts.append('''<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#070d1a"/><stop offset="0.55" stop-color="#091120"/><stop offset="1" stop-color="#060b15"/>
  </linearGradient>
  <radialGradient id="glow1" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#7c3aed" stop-opacity="0.22"/><stop offset="1" stop-color="#7c3aed" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="glow2" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#0ea5e9" stop-opacity="0.16"/><stop offset="1" stop-color="#0ea5e9" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="glow3" cx="0.5" cy="0.5" r="0.5">
    <stop offset="0" stop-color="#10b981" stop-opacity="0.13"/><stop offset="1" stop-color="#10b981" stop-opacity="0"/>
  </radialGradient>
  <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse">
    <circle cx="2" cy="2" r="1.1" fill="#334155" fill-opacity="0.45"/>
  </pattern>
  <linearGradient id="gradStart" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#4f46e5"/>
  </linearGradient>
  <linearGradient id="gradEnd" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#10b981"/><stop offset="1" stop-color="#0d9488"/>
  </linearGradient>
  <linearGradient id="grad_user" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1e1a44"/><stop offset="1" stop-color="#141130"/>
  </linearGradient>
  <linearGradient id="grad_system" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0e302e"/><stop offset="1" stop-color="#092123"/>
  </linearGradient>
  <linearGradient id="grad_admin" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2e2210"/><stop offset="1" stop-color="#20180a"/>
  </linearGradient>
  <linearGradient id="noteFill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0d1728"/><stop offset="1" stop-color="#0a1322"/>
  </linearGradient>
  <linearGradient id="lane_user" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#a78bfa" stop-opacity="0.10"/><stop offset="0.5" stop-color="#a78bfa" stop-opacity="0.035"/><stop offset="1" stop-color="#a78bfa" stop-opacity="0.025"/>
  </linearGradient>
  <linearGradient id="lane_system" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#34d399" stop-opacity="0.10"/><stop offset="0.5" stop-color="#34d399" stop-opacity="0.035"/><stop offset="1" stop-color="#34d399" stop-opacity="0.025"/>
  </linearGradient>
  <linearGradient id="lane_admin" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#fbbf24" stop-opacity="0.10"/><stop offset="0.5" stop-color="#fbbf24" stop-opacity="0.035"/><stop offset="1" stop-color="#fbbf24" stop-opacity="0.025"/>
  </linearGradient>
  <linearGradient id="logoGrad" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#38bdf8"/>
  </linearGradient>
  <linearGradient id="titleGrad" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#c4b5fd"/><stop offset="1" stop-color="#7dd3fc"/>
  </linearGradient>
  <filter id="shadow" x="-10%" y="-10%" width="120%" height="140%">
    <feDropShadow dx="0" dy="5" stdDeviation="7" flood-color="#000000" flood-opacity="0.38"/>
  </filter>
  <marker id="arrow" viewBox="0 0 10 10" refX="8.4" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
    <path d="M 0 0.6 L 10 5 L 0 9.4 z" fill="#8ea1be"/>
  </marker>
  <marker id="arrowStart" viewBox="0 0 10 10" refX="1.6" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
    <path d="M 10 0.6 L 0 5 L 10 9.4 z" fill="#8ea1be"/>
  </marker>
  <style>
    .ntxt { font-size: 16.5px; font-weight: 650; letter-spacing: 0.1px; }
    .ntxtnote { font-size: 15px; font-weight: 700; letter-spacing: 0.3px; }
    .stxt { font-size: 12.6px; font-weight: 450; }
    .dtxt { font-size: 15.5px; font-weight: 650; }
    .ltxt { font-size: 12px; font-weight: 600; letter-spacing: 0.2px; }
    .nd { transition: filter 0.18s ease; }
    .nd:hover { filter: brightness(1.16) drop-shadow(0 0 10px rgba(148,163,184,0.18)); }
  </style>
</defs>''')

    # background
    parts.append(f'<rect x="0" y="0" width="{W}" height="{H}" fill="url(#bg)"/>')
    parts.append(f'<rect x="0" y="0" width="{W}" height="{H}" fill="url(#dots)"/>')
    parts.append(f'<ellipse cx="300" cy="260" rx="620" ry="380" fill="url(#glow1)"/>')
    parts.append(f'<ellipse cx="2150" cy="420" rx="600" ry="360" fill="url(#glow2)"/>')
    parts.append(f'<ellipse cx="1300" cy="1450" rx="820" ry="380" fill="url(#glow3)"/>')

    # header
    parts.append('''<g>
  <rect x="64" y="42" width="62" height="62" rx="18" fill="url(#logoGrad)"/>
  <text x="95" y="84" text-anchor="middle" font-size="32" font-weight="800" fill="#ffffff">L</text>
  <text x="146" y="76" font-size="36" font-weight="800" letter-spacing="0.2"><tspan fill="url(#titleGrad)">LABSSA</tspan><tspan fill="#f8fafc" font-weight="650"> — Workflow E-commerce</tspan></text>
  <text x="146" y="106" font-size="15.5" fill="#94a3b8">Parcours complet : Utilisateur (guest &amp; authentifié) → Système monolithique → Super Admin (tous les privilèges)</text>
  <g>
    <rect x="2058" y="52" width="358" height="44" rx="22" fill="#0c2a26" stroke="#34d399" stroke-opacity="0.45"/>
    <circle cx="2084" cy="74" r="5" fill="#34d399"/>
    <text x="2100" y="79" font-size="14" font-weight="600" fill="#a7f3d0">Architecture monolithique · Web App</text>
  </g>
</g>''')

    # lanes
    lane_svg = []
    for ln in LANES:
        col = CAT[ln["key"]]["color"]
        y, h = ln["y"], ln["h"]
        lane_svg.append('<g>')
        lane_svg.append(f'<rect x="64" y="{y}" width="2352" height="{h}" rx="26" fill="url(#lane_{ln["key"]})" stroke="#334155" stroke-opacity="0.55" stroke-width="1.3"/>')
        lane_svg.append(f'<rect x="82" y="{y+20}" width="6" height="{h-40}" rx="8" fill="{col}" fill-opacity="0.9"/>')
        lane_svg.append(f'<line x1="196" y1="{y+18}" x2="196" y2="{y+h-18}" stroke="#334155" stroke-opacity="0.5" stroke-width="1" stroke-dasharray="4 6"/>')
        lane_svg.append(render_lane_header(ln, col))
        lane_svg.append('</g>')
    parts.append("\n".join(lane_svg))

    # edges (under nodes)
    edge_svg = [render_edge(e) for e in EDGES]
    parts.append('<g id="edges">' + "\n".join(edge_svg) + '</g>')

    # nodes
    node_svg = [render_node(n) for n in NODES]
    parts.append('<g id="nodes">' + "\n".join(node_svg) + '</g>')

    # labels above nodes
    lab_svg = [render_label(e["label"]) for e in EDGES if e.get("label")]
    parts.append('<g id="labels">' + "\n".join(lab_svg) + '</g>')

    # footer / legend
    parts.append('<g id="footer">' + render_footer() + '</g>')

    parts.append('</svg>')
    return "\n".join(parts)


def build_html(svg):
    return f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<meta name="theme-color" content="#060b15"/>
<title>LABSSA — Workflow E-commerce</title>
<style>
  html, body {{ margin: 0; padding: 0; background: #060b15; }}
  .wrap {{ width: 100%; line-height: 0; }}
  .wrap svg {{ display: block; width: 100%; height: auto; }}
  @media print {{ html, body {{ background: #060b15; }} }}
</style>
</head>
<body>
<div class="wrap">
{svg}
</div>
</body>
</html>'''


if __name__ == "__main__":
    svg = build_svg()
    html = build_html(svg)
    with open(os.path.join(OUT_DIR, "labssa-workflow.svg"), "w", encoding="utf-8") as f:
        f.write(svg)
    with open(os.path.join(OUT_DIR, "labssa-workflow.html"), "w", encoding="utf-8") as f:
        f.write(html)
    print("OK", len(svg), len(html))
