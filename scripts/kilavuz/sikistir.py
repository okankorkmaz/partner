"""PDF içindeki ekran görüntülerini JPEG olarak yeniden sıkıştırır (Chrome görselleri ham gömer). Gerekli: pypdf, Pillow."""
import sys
from pypdf import PdfWriter

kaynak = sys.argv[1]
w = PdfWriter(clone_from=kaynak)
for sayfa in w.pages:
    for gorsel in sayfa.images:
        im = gorsel.image
        if im.mode not in ("RGB", "L"):
            im = im.convert("RGB")
        gorsel.replace(im, quality=82)
w.compress_identical_objects(remove_duplicates=True, remove_unreferenced=True)
w.write(kaynak)
