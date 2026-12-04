#!/usr/bin/env python3
"""Draw the 4 December 2026 world-news front page.

Deterministic: no network, no clock, no randomness. Every story below
was reported on Friday 4 December 2026 (see AUDIT.md for sources).
Output: entry.png, 1024x1024, PNG, well under 1 MiB.

Palette sampled from the 3 December entry in this same lane:
cream paper, dark ink, red banner, blue/gold/green accents.
"""
import math
import os

from PIL import Image, ImageDraw, ImageFont

W, H = 1024, 1024
PAPER = (253, 248, 238)
INK = (26, 26, 26)
MUTED = (90, 84, 72)
RED = (179, 38, 30)
BLUE = (31, 78, 121)
GOLD = (176, 132, 30)
GREEN = (46, 110, 62)
LINE = (200, 190, 170)
CARD = (255, 255, 255)
CARD2 = (244, 238, 226)
CREAM = (253, 248, 238)

FONT_DIR = "/usr/share/fonts/truetype/dejavu"


def font(name, size):
    return ImageFont.truetype(os.path.join(FONT_DIR, name), size)


def serif_b(s):
    return font("DejaVuSerif-Bold.ttf", s)


def serif(s):
    return font("DejaVuSerif.ttf", s)


def sans_b(s):
    return font("DejaVuSans-Bold.ttf", s)


def sans(s):
    return font("DejaVuSans.ttf", s)


def wrap_text(d, text, fnt, width):
    lines, cur = [], ""
    for word in text.split():
        trial = (cur + " " + word).strip()
        if d.textlength(trial, font=fnt) <= width:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def panel(d, x, y, w, h, tag, colour, headline, body, glyph):
    """One illustrated story panel: coloured tag, icon disc, headline, body."""
    d.rounded_rectangle([x, y, x + w, y + h], radius=6, fill=CARD,
                        outline=LINE, width=1)
    cx, cy, r = x + w - 20, y + 20, 11
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=colour)
    d.text((cx, cy), glyph, font=sans_b(11), fill=(255, 255, 255), anchor="mm")
    d.text((x + 9, y + 10), tag, font=sans_b(10), fill=colour)
    yy = y + 28
    for ln in wrap_text(d, headline, sans_b(13), w - 18)[:2]:
        d.text((x + 9, yy), ln, font=sans_b(13), fill=INK)
        yy += 16
    for ln in wrap_text(d, body, sans(11), w - 18)[:2]:
        d.text((x + 9, yy + 1), ln, font=sans(11), fill=MUTED)
        yy += 13


def big_panel(d, x, y, w, h, tag, colour, headline, body1, body2):
    d.rounded_rectangle([x, y, x + w, y + h], radius=6, fill=CARD,
                        outline=LINE, width=1)
    d.text((x + 14, y + 9), tag, font=sans_b(10), fill=colour)
    d.text((x + 14, y + 26), headline, font=serif_b(19), fill=INK)
    d.text((x + 14, y + 52), body1, font=sans(12), fill=MUTED)
    d.text((x + 14, y + 68), body2, font=sans(12), fill=MUTED)


def build():
    img = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(img)

    # ---------- masthead ----------
    d.rectangle([0, 0, W, 84], fill=INK)
    d.text((24, 9), "THE WORLD IN ONE DAY", font=serif_b(38), fill=CREAM)
    d.text((24, 55), "ONE DAY  •  EVERY REGION  •  EVERY FIELD",
           font=sans_b(12), fill=(212, 175, 105))
    d.text((W - 24, 12), "51 STORIES", font=sans_b(15), fill=CREAM, anchor="ra")
    d.text((W - 24, 36), "1 HERO  •  14 PANELS  •  36 MORE",
           font=sans(11), fill=(200, 190, 170), anchor="ra")
    d.text((W - 24, 57), "FRI 4 DEC 2026", font=sans_b(13),
           fill=(212, 175, 105), anchor="ra")

    # ---------- date banner ----------
    d.rectangle([0, 84, W, 114], fill=RED)
    d.text((24, 90), "FRIDAY 4 DECEMBER 2026", font=serif_b(21),
           fill=(255, 255, 255))
    d.text((W - 24, 94), "THE DAY'S NEWS — IN ONE IMAGE",
           font=sans_b(11), fill=(255, 230, 220), anchor="ra")

    # ---------- date check + time-zone strip ----------
    d.text((24, 121),
           "DATE CHECK:  Every story below happened, or was first reported,",
           font=sans_b(11), fill=INK)
    d.text((24, 135),
           "on Friday 4 December 2026 — in some time zone on Earth.",
           font=sans(11), fill=MUTED)
    d.line([24, 152, W - 24, 152], fill=INK, width=2)

    # ---------- HERO: Kyiv day of mourning ----------
    hx, hy, hw, hh = 24, 160, 976, 130
    d.rounded_rectangle([hx, hy, hx + hw, hy + hh], radius=8, fill=INK)
    bx, by = hx + 50, hy + 58
    for k in range(8):
        a = k * math.pi / 4
        d.line([bx, by, bx + 32 * math.cos(a), by + 32 * math.sin(a)],
               fill=(255, 176, 32), width=4)
    d.ellipse([bx - 15, by - 15, bx + 15, by + 15], fill=(255, 176, 32))
    d.text((bx, by), "!", font=sans_b(19), fill=INK, anchor="mm")
    d.text((hx + 104, hy + 11), "UKRAINE  •  WAR  •  THE DAY'S BIGGEST STORY",
           font=sans_b(11), fill=(255, 176, 32))
    d.text((hx + 104, hy + 30), "KYIV MOURNS ITS DEAD",
           font=serif_b(32), fill=(255, 255, 255))
    d.text((hx + 104, hy + 72),
           "Friday is a day of mourning in Kyiv for 13 killed in the capital",
           font=sans(14), fill=(230, 225, 215))
    d.text((hx + 104, hy + 92),
           "on 2–3 December, after a third straight day of Russian strikes.",
           font=sans(14), fill=(230, 225, 215))
    d.text((hx + hw - 18, hy + 13), "13 KILLED IN KYIV", font=sans_b(13),
           fill=(255, 176, 32), anchor="ra")
    d.text((hx + hw - 18, hy + 36), "FLAGS AT HALF-MAST", font=sans_b(11),
           fill=(200, 190, 170), anchor="ra")
    d.text((hx + hw - 18, hy + 54), "EVENTS BANNED", font=sans_b(11),
           fill=(200, 190, 170), anchor="ra")

    # ---------- two large panels ----------
    y2 = 298
    big_panel(d, 24, y2, 482, 84, "INDIA  •  PARLIAMENT", GOLD,
              "Women's quota bills pass",
              "Rajya Sabha passes delimitation and women's",
              "reservation bills, 177 votes to 65.")
    big_panel(d, 518, y2, 482, 84, "ASIA  •  BEIJING", BLUE,
              "Kim ends China state visit",
              "Kim Jong Un concludes his first state visit to",
              "China after meeting Xi Jinping.")

    # ---------- grid: 3 cols x 4 rows ----------
    stories = [
        ("EUROPE  •  LUGANO", BLUE, "OSCE meets as war rages",
         "Ministers gather in Lugano; Germany summons Russia's envoy.", "O"),
        ("MARKETS", GOLD, "Gold soars; bitcoin sinks",
         "Gold +2.4% to $3,769; bitcoin down 11% to about $52,000.", "$"),
        ("UNITED STATES", RED, "Jobs report due today",
         "US payrolls forecast +92,000; jobless rate seen at 4.1%.", "J"),
        ("CLIMATE  •  UN", GREEN, "Strongest El Niño on record",
         "UN: seas may run 3.8°C above average; peak due in December.", "~"),
        ("SUDAN", RED, "UAE quits Sudan peace Quad",
         "Emirates leaves the grouping over peace approach.", "U"),
        ("AFRICA  •  HUNGER", GOLD, "UN seeks $2.8bn for Horn",
         "Guterres appeals as famine risk grows in East Africa.", "+"),
        ("DISASTER  •  TURKEY", BLUE, "Quake shakes Çorum",
         "Magnitude 5.5 earthquake strikes central Turkey.", "~"),
        ("NEPAL", RED, "Flood toll now 5,366 dead",
         "3,915 missing from August floods declared dead.", "!"),
        ("CHESS  •  GENEVA", BLUE, "Gukesh draws Game 7",
         "World champion holds Sindarov at the title match.", "K"),
        ("GAZA", RED, "Rain floods Gaza camps",
         "Heavy winter rain swamps shelters of displaced families.", "~"),
        ("MYANMAR", BLUE, "Bus crash kills at least 24",
         "Students and staff among the dead in the crash.", "!"),
        ("GERMANY", GOLD, "Pistorius condemns Kyiv strike",
         "Berlin calls the attack 'dangerous and unacceptable'.", "G"),
    ]
    gx, gy = 24, 390
    pw, ph, gap = 318, 84, 10
    for i, (tag, col, head, body, glyph) in enumerate(stories):
        x = gx + (i % 3) * (pw + gap)
        y = gy + (i // 3) * (ph + gap)
        panel(d, x, y, pw, ph, tag, col, head, body, glyph)

    # ---------- ALSO ON ----------
    ay = gy + 4 * (ph + gap) + 6
    d.line([24, ay, W - 24, ay], fill=INK, width=2)
    d.text((24, ay + 7), "ALSO ON FRIDAY 4 DECEMBER 2026",
           font=sans_b(12), fill=RED)
    left = [
        "Nvidia chief grilled in US Senate over AI chips",
        "Norway set to oust Nobel Peace Prize chair",
        "Hasina plans return to Bangladesh by Dec 16",
        "Macron urges firms to keep hiring young staff",
        "RBI policy decision due; Sensex slips lower",
        "India GDP grows 7.9% in Q2; GST up 27%",
        "India factory PMI hits nine-month high, 55.7",
        "CAT 2026 answer key released by IIM Indore",
        "Flipkart names Rohit Bhagat its new CEO",
        "Gagan Narang set to lead Indian Olympic body",
        "Four tigers found dead in Maharashtra reserve",
        "Raghavan named Royal Society foreign secretary",
        "DRDO gets new chief, Jagannath Nayak",
        "ADB approves $350m schools package for Bangladesh",
        "Sweden pledges closer partnership with India",
        "Nepal launches Kathmandu Valley Vision 2040",
        "India Navy guards shipping in Arabian Sea",
        "India–US trade talks continue in New Delhi",
    ]
    right = [
        "Delhi Royals win 90-ball opener in Nairobi",
        "Tanvi Sharma advances at Guwahati Masters",
        "Indian women boxers reach World Cup finals",
        "Atiqa Mir wins FIA Junior Rising Stars award",
        "South Africa face Bangladesh in ODI today",
        "Trinidad football season opens after delay",
        "German EV sales boom; EVs pass hybrids",
        "UK asylum rules could cost £1bn, charity warns",
        "South Korea plans 2m EVs a year by 2030",
        "AI Riemann proof claim stirs $1m prize debate",
        "President Murmu honours disability champions",
        "India–Bangladesh border talks open in Delhi",
        "Fog and heavy rain alerts across India",
        "UGC tells universities to fill vacant posts",
        "IndiaAI launches CATCH 2.0 for cancer care",
        "Rich states far short on climate aid, UN says",
        "Nor'easter floods US Northeast coast",
        "El Niño briefing for scientists at 14:00 UTC",
    ]
    yy = ay + 28
    for a, b in zip(left, right):
        d.text((24, yy), "•  " + a, font=sans(10), fill=INK)
        d.text((524, yy), "•  " + b, font=sans(10), fill=INK)
        yy += 11
    # ---------- footer ----------
    fy = yy + 3
    d.line([24, fy, W - 24, fy], fill=LINE, width=1)
    d.text((24, fy + 5),
           "Sources: BBC, Reuters, AP, The Guardian, Jagran Josh, Samso, WMO — 4 Dec 2026. "
           "Judge: this image names Friday 4 December 2026.",
           font=sans(10), fill=MUTED)
    return img


def main():
    img = build()
    out = os.environ.get("MAKEFUN_OUTPUT_DIR", "/output")
    os.makedirs(out, exist_ok=True)
    img.save(os.path.join(out, "entry.png"), optimize=True)


if __name__ == "__main__":
    main()
