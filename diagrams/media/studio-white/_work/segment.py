import sys
from pathlib import Path
import numpy as np
from PIL import Image
from rembg import new_session, remove

src_dir, out_dir, model = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
only = {int(x) for x in sys.argv[4:]}
out_dir.mkdir(parents=True, exist_ok=True)
session = new_session(model)
for p in sorted(src_dir.glob("*.jpg"), key=lambda q: int(q.stem)):
    if only and int(p.stem) not in only:
        continue
    im = Image.open(p).convert("RGB")
    cut = remove(im, session=session, post_process_mask=True)
    cut.save(out_dir / f"cut-{int(p.stem):02d}.png")
    a = np.asarray(cut)[..., 3]
    ys, xs = np.where(a > 16)
    print(p.name, im.size, "bbox", (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())), "cover %.3f" % (float((a > 128).mean())), flush=True)
