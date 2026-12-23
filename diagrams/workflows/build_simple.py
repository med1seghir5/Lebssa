# -*- coding: utf-8 -*-
"""LABSSA — simplified, easy-to-read workflow diagram (SVG + HTML)."""
import os

W, H = 2400, 1400
OUT_DIR = os.path.dirname(os.path.abspath(__file__))

COL = {
    "user":   dict(color="#a78bfa", fill1="#1c1746", fill2="#131030"),
    "system": dict(color="#34d399", fill1="#0c2d2c", fill2="#071e1f"),
    "admin":  dict(color="#fbbf24", fill1="#30240f", fill2="#1f180a"),
    "end":    dict(color="#34d399", fill1="#0f3a30", fill2="#0a2823"),
}

ICONS = {
    "globe": '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    "search": '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    "cart": '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
    "lock": '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    "check": '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    "truck": '<rect x="1" y="3" width="15" height="13" rx="1"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    "package": '<line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
    "layers": '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    "mail": '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
    "chart": '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    "refresh": '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    "login": '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/>',
    "list": '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    "edit": '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    "key": '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    "db": '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
    "layers2": '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
    "sliders": '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
}

# grid: 5 columns
X0, CW, GAP = 97, 417, 30
COLS = [X0 + i * (CW + GAP) for i in range(5)]
CENTERS = [x + CW / 2 for x in COLS]

BAND_Y = {"user": 150, "system": 544, "admin": 938}
BAND_H = 320
CARD_DY = 92
CARD_H = 196

def card_col(i):
    return COLS[i]

def center_col(i):
    return CENTERS[i]

BANDS = [
    dict(key="user", num="1", name="L'UTILISATEUR", color="#a78bfa",
         subtitle="Il parcourt la boutique, commande, puis reçoit sa commande et en suit le statut.",
         note=""),
    dict(key="system", num="2", name="LE SYSTÈME", color="#34d399",
         subtitle="Automatique — dès que la commande est confirmée, le backend exécute ces étapes tout seul.",
         note="Chaque action : requête API → vérifier permissions → valider → logique métier → base de données",
         sub_dx=334),
    dict(key="admin", num="3", name="L'ADMIN / SUPER ADMIN", color="#fbbf24",
         subtitle="Tous les privilèges : il pilote le magasin depuis le Dashboard.",
         note="Indicateurs, commandes, articles, stock, comptes, rôles & permissions"),
]

CARDS = [
    # ---- BAND 1 : USER (steps 1-5)
    dict(band="user", num="1", icon="search", title="Accéder & parcourir",
         sub=["Visiteur (guest) : accès à LABSSA sans compte",
              "Recherche, filtres par catégorie, détails article"]),
    dict(band="user", num="2", icon="cart", title="Remplir le panier",
         sub=["Ajouter un article, choisir la quantité",
              "Modifier les quantités, supprimer un article"]),
    dict(band="user", num="3", icon="lock", title="Checkout",
         sub=["Créer un compte ou se connecter (obligatoire)",
              "Informations personnelles + adresse de livraison"]),
    dict(band="user", num="4", icon="check", title="Confirmer la commande",
         sub=["La commande est envoyée au système,",
              "qui l'enregistre et la traite automatiquement"]),
    dict(band="user", num="5", icon="truck", title="Recevoir & suivre",
         sub=["E-mail de confirmation · livraison sous 2 jours",
              "Le livreur appelle et remet le colis (collier)",
              "Historique & statut consultables à tout moment"]),
    # ---- BAND 2 : SYSTEM (steps 6-10)
    dict(band="system", num="6", icon="package", title="Enregistrer la commande",
         sub=["La commande est écrite dans la base",
              "de données (LABSSA Database)"]),
    dict(band="system", num="7", icon="layers", title="Mettre à jour le stock",
         sub=["Quantités restantes mises à jour",
              "Signale les articles en rupture de stock"]),
    dict(band="system", num="8", icon="mail", title="Envoyer l'e-mail de confirmation",
         sub=["E-mail automatique (Email Service)",
              "Annonce une livraison sous 2 jours"]),
    dict(band="system", num="9", icon="chart", title="Actualiser le Dashboard",
         sub=["Revenus totaux & revenus du jour",
              "Stock, articles disponibles, ruptures"]),
    dict(band="system", num="10", icon="refresh", title="Mettre à jour le statut",
         sub=["Après la remise du colis par le livreur",
              "L'utilisateur peut suivre sa commande"]),
    # ---- BAND 3 : ADMIN (steps 11-15)
    dict(band="admin", num="11", icon="login", title="Se connecter au Dashboard",
         sub=["Accès réservé à l'Admin (Super Admin)",
              "Tous les privilèges"]),
    dict(band="admin", num="12", icon="chart", title="Consulter les indicateurs",
         sub=["Total des articles disponibles · quantités restantes",
              "Ruptures de stock · revenus totaux & du jour"]),
    dict(band="admin", num="13", icon="list", title="Consulter les commandes",
         sub=["Commandes des clients",
              "État de chaque commande"]),
    dict(band="admin", num="14", icon="edit", title="Gérer les articles",
         sub=["Modifier les informations des produits",
              "Mettre à jour quantités · images (Cloudinary)"]),
    dict(band="admin", num="15", icon="key", title="Gérer les accès",
         sub=["Créer des comptes, attribuer des rôles",
              "Gérer les permissions"]),
]

def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

def orth_path(pts, r=14):
    d = f"M {pts[0][0]:.1f} {pts[0][1]:.1f}"
    for i in range(1, len(pts) - 1):
        p0, p1, p2 = pts[i - 1], pts[i], pts[i + 1]
        v1 = (p1[0] - p0[0], p1[1] - p0[1]); v2 = (p2[0] - p1[0], p2[1] - p1[1])
        l1 = max((v1[0] ** 2 + v1[1] ** 2) ** 0.5, 0.001); l2 = max((v2[0] ** 2 + v2[1] ** 2) ** 0.5, 0.001)
        rr = min(r, l1 / 2, l2 / 2)
        u1 = (v1[0] / l1, v1[1] / l1); u2 = (v2[0] / l2, v2[1] / l2)
        a = (p1[0] - u1[0] * rr, p1[1] - u1[1] * rr); b = (p1[0] + u2[0] * rr, p1[1] + u2[1] * rr)
        d += f" L {a[0]:.1f} {a[1]:.1f} Q {p1[0]:.1f} {p1[1]:.1f} {b[0]:.1f} {b[1]:.1f}"
    d += f" L {pts[-1][0]:.1f} {pts[-1][1]:.1f}"
    return d

def icon(name, cx, cy, size, color):
    x, y = cx - size / 2, cy - size / 2
    return (f'<svg x="{x:.1f}" y="{y:.1f}" width="{size}" height="{size}" viewBox="0 0 24 24" '
            f'fill="none" stroke="{color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</svg>')

def band_svg(b):
    y = BAND_Y[b["key"]]; c = COL[b["key"]]["color"]
    out = [f'<rect x="64" y="{y}" width="2272" height="{BAND_H}" rx="26" fill="{c}" fill-opacity="0.045" stroke="{c}" stroke-opacity="0.35" stroke-width="1.5"/>']
    # header
    out.append(f'<circle cx="110" cy="{y+46}" r="21" fill="{c}"/>')
    out.append(f'<text x="110" y="{y+54}" text-anchor="middle" font-size="23" font-weight="800" fill="#08101c">{b["num"]}</text>')
    out.append(f'<text x="146" y="{y+54}" font-size="25" font-weight="800" letter-spacing="0.6" fill="{c}">{esc(b["name"])}</text>')
    out.append(f'<text x="{b.get("sub_dx", 146)}" y="{y+80}" font-size="15" fill="#94a6be">{esc(b["subtitle"])}</text>')
    if b["note"]:
        out.append(f'<text x="2304" y="{y+54}" text-anchor="end" font-size="14" fill="#8296b0">{esc(b["note"])}</text>')
    out.append(f'<line x1="88" y1="{y+92}" x2="2312" y2="{y+92}" stroke="{c}" stroke-opacity="0.16" stroke-width="1"/>')
    return "\n".join(out)

def card_svg(c, x, y):
    col = COL[c["band"]]["color"]
    g = f'g_{c["band"]}'
    out = [f'<g filter="url(#shadow)">',
           f'<rect x="{x}" y="{y}" width="{CW}" height="{CARD_H}" rx="20" fill="url(#{g})" stroke="{col}" stroke-opacity="0.42" stroke-width="1.7"/>',
           f'<circle cx="{x+45}" cy="{y+44}" r="23" fill="{col}"/>',
           f'<text x="{x+45}" y="{y+52}" text-anchor="middle" font-size="22" font-weight="800" fill="#08101c">{c["num"]}</text>',
           icon(c["icon"], x + CW - 46, y + 44, 34, col),
           f'<text x="{x+24}" y="{y+104}" class="ctitle" fill="#f3f7fc">{esc(c["title"])}</text>']
    for i, line in enumerate(c["sub"]):
        out.append(f'<text x="{x+24}" y="{y+131 + i*21:.0f}" class="csub" fill="#a9b9cd">{esc(line)}</text>')
    out.append('</g>')
    return "\n".join(out)

def edge_svg(pts, dashed=False, color="#8ea1be", arrow=True):
    d = orth_path(pts)
    dash = ' stroke-dasharray="7 6"' if dashed else ''
    out = [f'<path d="{d}" fill="none" stroke="#060b16" stroke-opacity="0.8" stroke-width="5.5" stroke-linecap="round"/>',
           f'<path d="{d}" fill="none" stroke="{color}" stroke-width="2.2" stroke-linecap="round"{dash}' + (' marker-end="url(#arrow)"' if arrow else '') + '/>']
    return "\n".join(out)

def label_svg(text, cx, cy, w):
    h = 24
    return (f'<g><rect x="{cx-w/2:.1f}" y="{cy-h/2:.1f}" width="{w}" height="{h}" rx="12" fill="#0a1424" stroke="#3a4b68" stroke-width="1"/>'
            f'<text x="{cx}" y="{cy+4.5}" text-anchor="middle" class="ltxt" fill="#cbd5e1">{esc(text)}</text></g>')

def build_svg():
    parts = []
    parts.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="\'Segoe UI\', \'Inter\', system-ui, -apple-system, sans-serif">')
    parts.append('''<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#070d1a"/><stop offset="0.55" stop-color="#091120"/><stop offset="1" stop-color="#060b15"/></linearGradient>
  <radialGradient id="g1" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#7c3aed" stop-opacity="0.2"/><stop offset="1" stop-color="#7c3aed" stop-opacity="0"/></radialGradient>
  <radialGradient id="g2" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#0ea5e9" stop-opacity="0.13"/><stop offset="1" stop-color="#0ea5e9" stop-opacity="0"/></radialGradient>
  <radialGradient id="g3" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#10b981" stop-opacity="0.12"/><stop offset="1" stop-color="#10b981" stop-opacity="0"/></radialGradient>
  <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#334155" fill-opacity="0.42"/></pattern>
  <linearGradient id="g_user" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1848"/><stop offset="1" stop-color="#131030"/></linearGradient>
  <linearGradient id="g_system" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d2f2d"/><stop offset="1" stop-color="#071e1f"/></linearGradient>
  <linearGradient id="g_admin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#31250f"/><stop offset="1" stop-color="#1f180a"/></linearGradient>
  <linearGradient id="logoGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#38bdf8"/></linearGradient>
  <linearGradient id="titleGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c4b5fd"/><stop offset="1" stop-color="#7dd3fc"/></linearGradient>
  <filter id="shadow" x="-10%" y="-10%" width="120%" height="140%"><feDropShadow dx="0" dy="5" stdDeviation="7" flood-color="#000" flood-opacity="0.38"/></filter>
  <marker id="arrow" viewBox="0 0 10 10" refX="8.2" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M 0 0.6 L 10 5 L 0 9.4 z" fill="#8ea1be"/></marker>
  <style>
    .ctitle { font-size: 21px; font-weight: 700; letter-spacing: .1px; }
    .csub { font-size: 14.6px; font-weight: 450; }
    .ltxt { font-size: 12.5px; font-weight: 600; letter-spacing: .2px; }
  </style>
</defs>''')
    # background
    parts.append(f'<rect x="0" y="0" width="{W}" height="{H}" fill="url(#bg)"/>')
    parts.append(f'<rect x="0" y="0" width="{W}" height="{H}" fill="url(#dots)"/>')
    parts.append(f'<ellipse cx="240" cy="220" rx="600" ry="360" fill="url(#g1)"/>')
    parts.append(f'<ellipse cx="2200" cy="380" rx="560" ry="340" fill="url(#g2)"/>')
    parts.append(f'<ellipse cx="1200" cy="1180" rx="820" ry="340" fill="url(#g3)"/>')

    # header
    parts.append(f'''<g>
  <rect x="64" y="34" width="60" height="60" rx="18" fill="url(#logoGrad)"/>
  <text x="94" y="76" text-anchor="middle" font-size="31" font-weight="800" fill="#fff">L</text>
  <text x="142" y="68" font-size="36" font-weight="800"><tspan fill="url(#titleGrad)">LABSSA</tspan><tspan fill="#f8fafc" font-weight="650"> — Le workflow, simplement</tspan></text>
  <text x="142" y="98" font-size="15.5" fill="#94a3b8">15 étapes en 3 bandes : l'utilisateur, le système (automatique), l'admin — suivez simplement les numéros 1 → 15</text>
  <g>
    <rect x="1898" y="40" width="438" height="46" rx="23" fill="#0c2a26" stroke="#34d399" stroke-opacity="0.45"/>
    <circle cx="1926" cy="63" r="5" fill="#34d399"/>
    <text x="1944" y="68" font-size="14.5" font-weight="600" fill="#a7f3d0">Lecture : de haut en bas, numéros 1 → 15</text>
  </g>
</g>''')

    # bands
    for b in BANDS:
        parts.append(band_svg(b))

    # in-band arrows
    edge_parts = []
    for band, idxs in (("user", range(5)), ("system", range(5, 10)), ("admin", range(10, 15))):
        ymid = BAND_Y[band] + CARD_DY + CARD_H / 2
        ids = list(idxs)
        for a, b in zip(ids, ids[1:]):
            x1 = COLS[a - ids[0]] + CW
            x2 = COLS[b - ids[0]]
            edge_parts.append(edge_svg([(x1, ymid), (x2, ymid)], color=COL[band]["color"]))

    # cross-band connectors
    y_b1_card_bottom = BAND_Y["user"] + CARD_DY + CARD_H       # 438
    y_b2_card_top = BAND_Y["system"] + CARD_DY                 # 636
    y_b2_card_bottom = BAND_Y["system"] + CARD_DY + CARD_H     # 832
    y_b3_card_top = BAND_Y["admin"] + CARD_DY                  # 1030
    # U4 confirm -> S6 enregistrer (elbow in gutter 1)
    edge_parts.append(edge_svg([(CENTERS[3], y_b1_card_bottom), (CENTERS[3], 520), (CENTERS[0], 520), (CENTERS[0], y_b2_card_top)]))
    # S8 email -> U5 recevoir (dashed, upper gutter 1)
    edge_parts.append(edge_svg([(CENTERS[2], y_b2_card_top), (CENTERS[2], 490), (CENTERS[4], 490), (CENTERS[4], y_b1_card_bottom)], dashed=True))
    # S9 dashboard -> A12 indicateurs (gutter 2)
    edge_parts.append(edge_svg([(CENTERS[3], y_b2_card_bottom), (CENTERS[3], 892), (CENTERS[1], 892), (CENTERS[1], y_b3_card_top)]))
    parts.append('<g id="edges">' + "\n".join(edge_parts) + '</g>')

    # cards
    for i, c in enumerate(CARDS):
        band = c["band"]
        col_i = i % 5
        x = COLS[col_i]
        y = BAND_Y[band] + CARD_DY
        parts.append(card_svg(c, x, y))

    # labels
    labs = [
        label_svg("déclenche le traitement automatique", 900, 520, 250),
        label_svg("e-mail automatique", 1410, 490, 145),
        label_svg("données du Dashboard", 1150, 892, 175),
    ]
    parts.append('<g id="labels">' + "\n".join(labs) + '</g>')

    # footer
    parts.append(f'''<g>
  <line x1="64" y1="1288" x2="2336" y2="1288" stroke="#334155" stroke-opacity="0.5"/>
  <circle cx="80" cy="1320" r="7" fill="#a78bfa"/><text x="96" y="1325" font-size="14.5" fill="#cbd5e1"><tspan font-weight="700">Utilisateur</tspan><tspan fill="#8fa3bd"> (guest ou connecté)</tspan></text>
  <circle cx="370" cy="1320" r="7" fill="#34d399"/><text x="386" y="1325" font-size="14.5" fill="#cbd5e1"><tspan font-weight="700">Système</tspan><tspan fill="#8fa3bd"> (backend monolithique, automatique)</tspan></text>
  <circle cx="760" cy="1320" r="7" fill="#fbbf24"/><text x="776" y="1325" font-size="14.5" fill="#cbd5e1"><tspan font-weight="700">Admin / Super Admin</tspan><tspan fill="#8fa3bd"> (tous les privilèges)</tspan></text>
  <text x="64" y="1358" font-size="14" fill="#7f93ad">Acteurs & services externes : <tspan fill="#cbd5e1">Livreur</tspan> (appelle le client et remet le collier) · <tspan fill="#cbd5e1">Email Service</tspan> (e-mails de confirmation) · <tspan fill="#cbd5e1">Cloudinary</tspan> (images produits) — le tout dans une seule application web monolithique.</text>
  <text x="2336" y="1358" text-anchor="end" font-size="13.5" fill="#64748b">LABSSA · E-commerce Workflow — version simplifiée</text>
</g>''')
    parts.append('</svg>')
    return "\n".join(parts)

def build_html(svg):
    return f'''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>LABSSA — Le workflow, simplement</title>
<style>
  html, body {{ margin: 0; padding: 0; background: #060b15; }}
  .wrap {{ width: 100%; line-height: 0; }}
  .wrap svg {{ display: block; width: 100%; height: auto; }}
</style>
</head>
<body><div class="wrap">
{svg}
</div></body>
</html>'''

if __name__ == "__main__":
    svg = build_svg()
    open(os.path.join(OUT_DIR, "labssa-workflow-simple.svg"), "w", encoding="utf-8").write(svg)
    open(os.path.join(OUT_DIR, "labssa-workflow-simple.html"), "w", encoding="utf-8").write(build_html(svg))
    print("OK", len(svg))
