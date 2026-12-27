"""Verify Kadam's web fonts from the project root. Use --write to regenerate.
Requires isolated FontTools 4.69.1 and Brotli 1.2.1, only for asset maintenance.
"""
import argparse
from io import BytesIO
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

# Match the unicode-range declarations in app/layout.tsx, including characters
# outside today's translations. Keep full Latin coverage for user input.
RANGES = {
    "notosansdevanagari": [(0x900, 0x97F), (0xA8E0, 0xA8FF)],
    "notosanskannada": [(0xC80, 0xCFF)],
    "notosansbengali": [(0x980, 0x9FF)],
}


def build(path):
    font = TTFont(path, recalcTimestamp=False)
    ranges = RANGES.get(path.stem, [(0, 0x10FFFF)])
    required = {cp for cp in font.getBestCmap() if any(a <= cp <= b for a, b in ranges)}
    axes = {a.axisTag: a.defaultValue for a in font["fvar"].axes
            if a.axisTag not in ("wght", "opsz")}
    if path.stem in RANGES:
        options = subset.Options()
        options.layout_features = ["*"]
        options.hinting = True
        sub = subset.Subsetter(options=options)
        sub.populate(unicodes=required | {0x200C, 0x200D, 32, 0x25CC})
        sub.subset(font)
    if axes:
        instantiateVariableFont(font, axes, inplace=True)
    font.flavor = "woff2"
    buf = BytesIO()
    font.save(buf)
    result = TTFont(BytesIO(buf.getvalue()))
    if required - set(result.getBestCmap()):
        raise ValueError(f"Missing characters in {path}")
    if not {"GSUB", "GPOS", "fvar"} <= set(result.keys()):
        raise ValueError(f"Missing shaping or variation tables in {path}")
    print(path.name, len(required), "characters verified")
    return buf.getvalue()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    outputs = {}
    for name in ["dmsans", "fraunces", *RANGES]:
        source = Path("app/fonts") / (name + ".ttf")
        outputs[source.with_suffix(".woff2")] = build(source)
    if sum(map(len, outputs.values())) >= 500_000:
        raise ValueError("Font budget exceeded")
    for target, data in outputs.items():
        if args.write:
            target.write_bytes(data)
        elif target.read_bytes() != data:
            raise ValueError(f"Unexpected web font contents in {target}")

