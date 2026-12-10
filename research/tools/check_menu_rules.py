"""Compare Excel-based predictions with live Tripleseat alt descriptions.

Excel model: total = guests * portion; pounds = total_oz / 16 (oz items) or pieces;
trays L = amount / H (Full-tray capacity). Candidate tray-mix rule:
whole Full Trays, then the remainder r: r<=s -> 1 Small, r<=m -> 1 Medium, else 1 more Full.
"""
import math

# name, guests, portion, unit, H (per Full Tray / per QT), K (meat lb per FT) or None,
# container ('FT' or 'QT'), live description, live pieces (or None)
OBS = [
    ("Mini Punjabi Samosa (row 76)", 30, 1.2, "pc", 90, None, "FT", "1 Medium Tray 60 Pc", 60),
    ("Chicken Mini Afghani Kabab (row 162)", 30, 2.4, "pc", 90, 10, "FT", "1 Medium Tray (6 Lb) 30 X 3 Pc", 90),
    ("Green Peas Pilaf (row 441)", 30, 6, "oz", 12.5, None, "FT", "1 Full Tray", None),
    ("Palak Paneer (row 485)", 30, 2.8, "oz", 10, None, "FT", "1 Full Tray + 1 QT Paneer", None),
    ("Mutton White Karahi (row 528)", 30, 4.2, "oz", 13, 9, "FT", "1 Full Tray (9 Lbs)", None),
    ("Raita (row 731)", 30, 0.96, "oz", 2, None, "QT", "1 QT", None),
    ("Garnish item, e.g. Ginger (row 736)", 30, 0.32, "oz", 2, None, "QT", "16 Oz", None),
    ("Gajar Ka Halwa (row 1285)", 30, 2.4, "oz", 10, None, "FT", "1 Medium Tray", None),
    ("Gulab Jamun (row 1290)", 30, 1.8, "pc", 90, None, "FT", "1 Medium Tray 60 Pcs", 60),
    ("Vegetable Spring Roll (Display row 418)", 300, 1.5, "pc", 90, None, "FT", "4 Full & 1 Medium Tray 450 Pcs", 450),
    ("Sweet Chili Sauce w/ spring roll (row 245)", 300, 0.32, "oz", 2, None, "QT", "3 QT", None),
    ("Chicken Puff Pastry (row 38)", 300, 1.8, "pc", 45, 6, "FT", "7 Full Trays 320 Pc", 320),
    ("Chicken Malai Boti Shashlik (row 28)", 300, 2.4, "pc", 50, 5, "FT", "8 Full & 1 Medium Tray (52 Lb) 430 Pcs", 430),
    ("Cilantro Chatnee (row 733)", 300, 0.64, "oz", 2, None, "QT", "2 QT", None),
    ("Tamarind Chatnee (row 743)", 300, 0.64, "oz", 2, None, "QT", "2 QT", None),
]


def tray_mix(L, s=0.3, m=0.6):
    full = math.floor(L + 1e-9)
    r = L - full
    small = medium = 0
    if r > 1e-9:
        if r <= s:
            small = 1
        elif r <= m:
            medium = 1
        else:
            full += 1
    parts = []
    if full:
        parts.append(f"{full} Full")
    if medium:
        parts.append(f"{medium} Medium")
    if small:
        parts.append(f"{small} Small")
    return " & ".join(parts) + " Tray"


def predict(guests, portion, unit, H, K, container, pieces_override=None):
    total = guests * portion if pieces_override is None else pieces_override
    if unit == "oz":
        amount = total / 16  # lb
    else:
        amount = total  # pieces
    L = amount / H
    if container == "QT":
        oz = total
        if oz <= 8:
            return f"8 Oz  (need {oz:.1f} oz)", L
        if oz <= 16:
            return f"16 Oz  (need {oz:.1f} oz)", L
        return f"{math.ceil(L - 1e-9)} QT  (L={L:.2f})", L
    text = tray_mix(L)
    if K:
        text += f" ({K * L:.0f} Lb)"
    if unit == "pc":
        text += f" {total:.0f} Pcs"
    return f"{text}  (L={L:.3f})", L


print(f"{'item':44} | {'Excel portion -> prediction':48} | {'live pieces -> prediction':44} | live")
for name, g, d, u, H, K, c, live, live_pcs in OBS:
    p1, _ = predict(g, d, u, H, K, c)
    p2 = predict(g, d, u, H, K, c, live_pcs)[0] if live_pcs else "-"
    print(f"{name:44} | {p1:48} | {p2:44} | {live}")
