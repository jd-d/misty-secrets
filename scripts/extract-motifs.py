"""Extract transparent WebP motif cutouts from _local/motif-raw/*.png (gitignored)."""

from collections import deque
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = REPO_ROOT / "_local" / "motif-raw"
OUT_DIR = REPO_ROOT / "dist" / "art" / "motifs"
QA_PATH = REPO_ROOT / "_local" / "motif-qa.png"

SPECS = [
    ("blackcurrant", "Dewy Blackcurrant Cluster.png", "blackcurrant-cluster.webp", "white"),
    ("raspberry", "Glowing Ruby Raspberry Macro.png", "raspberry.webp", "white"),
    ("strawberry", "Glossy Dew-Covered Strawberry.png", "strawberry.webp", "white"),
    ("blueberry", "Dewy Blueberries on White.png", "blueberry-pair.webp", "white"),
    ("mint", "Dewy Serrated Mint Leaves.png", "mint-leaves.webp", "white"),
    ("star-anise", "Hyperrealistic Star Anise Macro.png", "star-anise.webp", "white"),
    ("ice", "Glacial Ice Shard in Macro Detail.png", "ice-shard.webp", "black-ice"),
    ("lemon", "Gl_istening Lemon Halves on White.png", "lemon-half.webp", "white"),
    ("lime", "Dewy Lime Slice Macro.png", "lime-slice.webp", "white"),
    ("mango", "Glossy Golden Mango Hedgehog Cubes.png", "mango-cheek.webp", "white"),
    ("pineapple", "Glistening Golden Pineapple Wedge.png", "pineapple-wedge.webp", "white"),
    ("watermelon", "Juicy Watermelon Slice Close-Up.png", "watermelon-wedge.webp", "white"),
    ("peach", "Juicy Peach Duo with Dewdrops.png", "peach-half.webp", "white"),
    ("cherry", "Dewy Glossy Cherry Pair.png", "cherry-pair.webp", "white"),
    ("banana-candy", "Sugar-Dusted Banana Gummy Cluster.png", "banana-candies.webp", "white"),
    ("banana-flambe", "Glossy Caramelised Banana Slices.png", "banana-flambe.webp", "white"),
    # Large glossy specular highlights must not be punched out as enclosed background gaps.
    ("caramel", "Glossy Caramel Candy Stack.png", "caramel-cubes.webp", "white", {"holes": False}),
    ("bubblegum", "Glossy Pink and Blue Gumball Cluster.png", "bubblegum-balls.webp", "white", {"holes": False}),
    # Wispy pale fibres blend into the white background: wider soft rim plus a small choke.
    ("candy-floss", "Pink and Purple Cotton Candy Cloud.png", "candy-floss.webp", "white", {"rim": 7, "rim_min": 150, "choke": 2}),
    ("violet", "Sugared Violet Blossom Cluster.png", "violet-blossoms.webp", "white"),
    ("chilli", "Glossy Water-Dappled Red Chilli Pepper.png", "red-chilli.webp", "white"),
    ("tobacco", "Dried Golden Tobacco Leaf Macro.png", "tobacco-leaf.webp", "white"),
]

MAX_DIM = 560
PAD_PX = 8


def border_flood_fill(mask: np.ndarray) -> np.ndarray:
    """Return boolean mask of pixels in `mask` reachable from image borders (4-connected)."""
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    def seed(y: int, x: int) -> None:
        if mask[y, x] and not visited[y, x]:
            visited[y, x] = True
            q.append((y, x))

    for x in range(w):
        seed(0, x)
        seed(h - 1, x)
    for y in range(1, h - 1):
        seed(y, 0)
        seed(y, w - 1)

    while q:
        y, x = q.popleft()
        if y > 0 and mask[y - 1, x] and not visited[y - 1, x]:
            visited[y - 1, x] = True
            q.append((y - 1, x))
        if y + 1 < h and mask[y + 1, x] and not visited[y + 1, x]:
            visited[y + 1, x] = True
            q.append((y + 1, x))
        if x > 0 and mask[y, x - 1] and not visited[y, x - 1]:
            visited[y, x - 1] = True
            q.append((y, x - 1))
        if x + 1 < w and mask[y, x + 1] and not visited[y, x + 1]:
            visited[y, x + 1] = True
            q.append((y, x + 1))

    return visited


def dilate(mask: np.ndarray, radius: int) -> np.ndarray:
    """Fast box dilation using shifted slices (8-connected per step)."""
    out = mask.copy()
    for _ in range(radius):
        padded = np.pad(out, 1, mode="constant", constant_values=False)
        out = (
            padded[:-2, :-2]
            | padded[:-2, 1:-1]
            | padded[:-2, 2:]
            | padded[1:-1, :-2]
            | padded[1:-1, 1:-1]
            | padded[1:-1, 2:]
            | padded[2:, :-2]
            | padded[2:, 1:-1]
            | padded[2:, 2:]
        )
    return out


def erode(mask: np.ndarray, radius: int) -> np.ndarray:
    """Fast box erosion."""
    return ~dilate(~mask, radius)


def find_large_white_holes(rgb: np.ndarray, bg_mask: np.ndarray, min_area: int = 60) -> np.ndarray:
    """Find enclosed pure-white components (e.g. between stems) while ignoring tiny wet highlights."""
    mn = rgb.min(axis=2)
    mx = rgb.max(axis=2)
    chroma = mx - mn
    cand = (mn >= 250) & (chroma <= 5) & (~bg_mask)
    h, w = cand.shape
    visited = np.zeros((h, w), dtype=bool)
    holes = np.zeros((h, w), dtype=bool)

    ys, xs = np.where(cand)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if visited[sy, sx]:
            continue
        comp: list[tuple[int, int]] = []
        q = deque([(sy, sx)])
        visited[sy, sx] = True
        while q:
            y, x = q.popleft()
            comp.append((y, x))
            if y > 0 and cand[y - 1, x] and not visited[y - 1, x]:
                visited[y - 1, x] = True
                q.append((y - 1, x))
            if y + 1 < h and cand[y + 1, x] and not visited[y + 1, x]:
                visited[y + 1, x] = True
                q.append((y + 1, x))
            if x > 0 and cand[y, x - 1] and not visited[y, x - 1]:
                visited[y, x - 1] = True
                q.append((y, x - 1))
            if x + 1 < w and cand[y, x + 1] and not visited[y, x + 1]:
                visited[y, x + 1] = True
                q.append((y, x + 1))
        if len(comp) >= min_area:
            cy, cx = zip(*comp)
            holes[cy, cx] = True

    return holes


def fill_low_alpha_rgb(rgb: np.ndarray, alpha: np.ndarray, low_mask: np.ndarray, solid_mask: np.ndarray) -> np.ndarray:
    """Replace very low-alpha pixel RGB with mean of nearby solid foreground pixels."""
    out = rgb.copy()
    h, w = alpha.shape
    # Iteratively propagate nearest solid RGB outward so no pure white survives on rim
    cur_valid = solid_mask.copy()
    cur_rgb = out.copy()
    for _ in range(5):
        need = low_mask & (~cur_valid)
        if not np.any(need):
            break
        acc = np.zeros((h, w, 3), dtype=np.float32)
        cnt = np.zeros((h, w), dtype=np.float32)
        p_rgb = np.pad(cur_rgb, ((1, 1), (1, 1), (0, 0)), mode="edge")
        p_val = np.pad(cur_valid.astype(np.float32), 1, mode="constant", constant_values=0.0)
        for dy in (0, 1, 2):
            for dx in (0, 1, 2):
                if dy == 1 and dx == 1:
                    continue
                v = p_val[dy : dy + h, dx : dx + w]
                acc += p_rgb[dy : dy + h, dx : dx + w] * v[:, :, None]
                cnt += v
        fillable = need & (cnt > 0)
        if not np.any(fillable):
            break
        cur_rgb[fillable] = acc[fillable] / cnt[fillable, None]
        cur_valid[fillable] = True
    out[low_mask] = cur_rgb[low_mask]
    return out


def matte_white(img: Image.Image, holes: bool = True, rim: int = 3, rim_min: float = 185.0, choke: int = 0) -> Image.Image:
    rgb = np.asarray(img.convert("RGB"), dtype=np.float32)
    mn = rgb.min(axis=2)
    mx = rgb.max(axis=2)
    chroma = mx - mn

    bg_seed = (mn >= 242) & (chroma <= 14)
    bg = border_flood_fill(bg_seed)
    if holes:
        bg = bg | find_large_white_holes(rgb, bg, min_area=60)
    if choke:
        bg = bg | (dilate(bg, choke) & (mn > rim_min))

    fg = ~bg
    alpha = np.where(fg, 1.0, 0.0).astype(np.float32)

    # Rim zone: foreground pixels within 3px of background
    rim_zone = fg & dilate(bg, rim)
    dist = np.sqrt(np.sum((255.0 - rgb) ** 2, axis=2))
    soft_rim = rim_zone & (mn > rim_min) & (dist < 72)

    a_rim = np.clip((dist - 10.0) / 56.0, 0.0, 1.0)
    alpha[soft_rim] = a_rim[soft_rim]

    # Un-blend white background contribution on soft rim pixels
    decontam = np.clip((rgb - (1.0 - alpha[:, :, None]) * 255.0) / np.maximum(alpha[:, :, None], 0.12), 0.0, 255.0)
    rgb[soft_rim] = decontam[soft_rim]

    # Replace very low-alpha RGB with nearby opaque foreground colour to prevent chalk halo on dark themes
    low_alpha = rim_zone & (alpha > 0.0) & (alpha < 0.25)
    solid_fg = fg & (alpha > 0.9) & (~rim_zone)
    rgb = fill_low_alpha_rgb(rgb, alpha, low_alpha, solid_fg)

    rgba = np.dstack([np.clip(rgb, 0, 255), np.clip(alpha * 255.0, 0, 255)]).astype(np.uint8)
    return Image.fromarray(rgba, mode="RGBA")


def matte_black_ice(img: Image.Image) -> Image.Image:
    rgb = np.asarray(img.convert("RGB"), dtype=np.float32)
    mx = rgb.max(axis=2)

    outside_seed = mx <= 12
    outside = border_flood_fill(outside_seed)
    inside = ~outside

    # Glassy translucency mapped from pixel luminance inside silhouette
    alpha = np.zeros_like(mx, dtype=np.float32)
    alpha[inside] = np.clip(0.16 + 0.84 * (mx[inside] / 225.0) ** 0.70, 0.0, 1.0)

    # Softly feather outer 1.5px silhouette edge
    inner_core = erode(inside, 2)
    edge1 = inside & (~erode(inside, 1))
    edge2 = inside & (~inner_core) & (~edge1)
    alpha[edge1] *= 0.45
    alpha[edge2] *= 0.78

    # Un-premultiply against black and lift dark facets toward cool glacial blue-white
    a_safe = np.maximum(alpha[:, :, None], 0.16)
    unpre = np.clip(rgb / a_safe, 0.0, 255.0)
    cool_tint = np.array([200.0, 226.0, 246.0], dtype=np.float32)
    dark_t = np.clip((80.0 - mx) / 80.0, 0.0, 1.0)[:, :, None] * 0.72
    lifted = unpre * (1.0 - dark_t) + cool_tint * dark_t
    rgb_out = np.where(inside[:, :, None], np.clip(lifted, 0.0, 255.0), 215.0)

    rgba = np.dstack([rgb_out, np.clip(alpha * 255.0, 0, 255)]).astype(np.uint8)
    return Image.fromarray(rgba, mode="RGBA")


def trim_and_scale(rgba: Image.Image) -> Image.Image:
    arr = np.asarray(rgba)
    mask = arr[:, :, 3] > 6
    ys, xs = np.where(mask)
    y0 = max(0, int(ys.min()) - PAD_PX)
    y1 = min(arr.shape[0], int(ys.max()) + 1 + PAD_PX)
    x0 = max(0, int(xs.min()) - PAD_PX)
    x1 = min(arr.shape[1], int(xs.max()) + 1 + PAD_PX)
    cropped = rgba.crop((x0, y0, x1, y1))

    cw, ch = cropped.size
    scale = min(1.0, MAX_DIM / max(cw, ch))
    if scale < 1.0:
        nw = max(1, round(cw * scale))
        nh = max(1, round(ch * scale))
        cropped = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    return cropped


def build_qa_sheet(items: list[tuple[str, Image.Image]]) -> None:
    cell = 210
    pad = 16
    cols = len(items)
    w = cols * cell + pad * 2
    h = cell * 2 + pad * 3 + 48
    sheet = Image.new("RGB", (w, h), (225, 223, 232))
    draw = ImageDraw.Draw(sheet)

    # Light strip and dark strip matching site surfaces
    draw.rectangle([0, 0, w, cell + pad + 24], fill=(247, 246, 252))
    draw.rectangle([0, cell + pad + 24, w, h], fill=(20, 20, 42))

    for idx, (motif_id, im) in enumerate(items):
        thumb = im.copy()
        thumb.thumbnail((cell - 24, cell - 24), Image.Resampling.LANCZOS)
        cx = pad + idx * cell + (cell - thumb.width) // 2

        # Light row
        cy_light = pad + 18 + (cell - thumb.height) // 2
        sheet.paste(thumb, (cx, cy_light), thumb)
        draw.text((pad + idx * cell + 8, 6), motif_id, fill=(35, 35, 55))

        # Dark row
        cy_dark = cell + pad * 2 + 24 + (cell - thumb.height) // 2
        sheet.paste(thumb, (cx, cy_dark), thumb)

    QA_PATH.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(QA_PATH)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, dict[str, object]] = {}
    qa_items: list[tuple[str, Image.Image]] = []

    for motif_id, raw_name, out_name, mode, *extra in SPECS:
        opts = extra[0] if extra else {}
        src = RAW_DIR / raw_name
        if not src.exists():
            raise FileNotFoundError(f"Missing raw motif: {src}")
        with Image.open(src) as im:
            rgba = matte_white(im, **opts) if mode == "white" else matte_black_ice(im)
        trimmed = trim_and_scale(rgba)
        out_path = OUT_DIR / out_name
        quality = 92 if mode == "black-ice" else 90
        trimmed.save(out_path, format="WEBP", quality=quality, method=6)
        w, h = trimmed.size
        manifest[motif_id] = {
            "file": out_name,
            "width": w,
            "height": h,
            "aspect": round(w / h, 4),
        }
        qa_items.append((motif_id, trimmed))
        print(f"{motif_id:13s} -> {out_name:26s} {w}x{h} ({out_path.stat().st_size} bytes)")

    (OUT_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    build_qa_sheet(qa_items)
    print(f"QA sheet written to {QA_PATH}")


if __name__ == "__main__":
    main()
