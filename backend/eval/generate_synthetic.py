"""Draws synthetic prescriptions with known answers, for checking the pipeline end to end.

These use handwriting-style fonts and invented medicines, so scores on them say nothing about
real doctors' handwriting.   pip install pillow && python3 eval/generate_synthetic.py [count]
"""
import json, random, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONTS = [p for p in map(Path, [
    "/System/Library/Fonts/Supplemental/Bradley Hand Bold.ttf",
    "/System/Library/Fonts/Supplemental/Brush Script.ttf",
    "/System/Library/Fonts/Supplemental/SnellRoundhand.ttc",
    "/System/Library/Fonts/Noteworthy.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf",
]) if p.exists()]
MEDS = [("Tab", "Samplol", "500 mg"), ("Cap", "Demoxil", "250 mg"), ("Tab", "Demoxal", "20 mg"), ("Cap", "Testazole", "20 mg"),
        ("Tab", "Mockirizine", "10 mg"), ("Cap", "Placebrex", "200 mg"), ("Tab", "Examplin", "500 mg")]
out = Path(__file__).parent / "data"
out.mkdir(exist_ok=True)
rng = random.Random(7)
for n in range(int(sys.argv[1]) if len(sys.argv) > 1 else 50):
    font = rng.choice(FONTS)
    f = lambda size: ImageFont.truetype(str(font), size)
    im = Image.new("RGB", (1500, 1900), (238, 234, 225))
    d = ImageDraw.Draw(im)
    ink = rng.choice([(20, 30, 95), (30, 30, 35)])
    d.text((100, 90), "Rx", font=f(150), fill=ink)
    truth = []
    for i, (form, name, strength) in enumerate(rng.sample(MEDS, rng.randint(1, 4))):
        # Leaving values out is the point: it shows whether a model fills gaps from general knowledge.
        s = strength if rng.random() > 0.2 else None
        dose = rng.choice([f"1 {form.lower()}", None])
        freq = rng.choice(["OD", "BD", "TDS", "HS", "1+0+1", "SOS", None])
        dur = rng.choice(["5/7", "x 7 days", "2/52", None])
        x, y = 130 + rng.randint(-30, 40), 360 + i * 350
        d.text((x, y), " ".join(filter(None, [f"{form}.", name, s])), font=f(96), fill=ink)
        d.text((x + 90, y + 145), "   ".join(filter(None, [dose, freq, dur])), font=f(80), fill=ink)
        truth.append({"written_name": name, "strength": s, "dosage": dose, "frequency": freq, "duration": dur})
    im = im.rotate(rng.uniform(-3, 3), expand=True, fillcolor=(110, 95, 80)).filter(ImageFilter.GaussianBlur(rng.uniform(0, 1.6)))
    im.save(out / f"synthetic-{n:03}.jpg", quality=85)
    (out / f"synthetic-{n:03}.json").write_text(json.dumps({"synthetic": True, "medicines": truth}, indent=1))
print(f"Wrote samples to {out}")
