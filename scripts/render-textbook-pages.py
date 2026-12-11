"""Render only the curriculum pages from the five supplied textbook PDFs."""
from concurrent.futures import ProcessPoolExecutor
from functools import partial
from pathlib import Path
import json
import subprocess
import sys

import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BOOKS = {
    '10-core': 'SGK TIN HOC 10 - KNTT.pdf',
    '11-ict': 'SGK TIN HOC 11 ICT - KNTT.pdf',
    '11-cs': 'SGK TIN HOC 11 CS - KNTT.pdf',
    '12-ict': 'SGK TIN HỌC 12 ICT - KNTT.pdf',
    '12-cs': 'SGK TIN HỌC 12 CS - KNTT.pdf',
}
CATALOG = """
const G=require('./lib/grade-course');
const entries=[10,11,12].flatMap(grade=>G.editionsFor(grade).map(track=>[grade+'-'+track,
  G.lessonsFor(grade,track).map(row=>row.books.find(book=>book.track===track))]));
console.log(JSON.stringify(Object.fromEntries(entries)));
"""


def render(item, source, target):
    key, lessons = item
    out = target / key
    out.mkdir(parents=True, exist_ok=True)
    with pymupdf.open(source / BOOKS[key]) as doc:
        for book in lessons:
            first, *last = map(int, book['pages'].split('–'))
            for printed in range(first, (last or [first])[0] + 1):
                file = out / f'{printed}.webp'
                if file.exists():
                    continue
                page = doc[book['pdfPage']-1+printed-first]
                rect = page.rect
                # Trim the scan's outer edges and keep the running footer and page number.
                clip = pymupdf.Rect(rect.x0+rect.width*.012,rect.y0+rect.height*.008,
                                    rect.x1-rect.width*.012,rect.y1-rect.height*.006)
                scale = 1120 / clip.width
                bitmap = page.get_pixmap(matrix=pymupdf.Matrix(scale,scale), clip=clip)
                image = Image.frombytes('RGB',(bitmap.width,bitmap.height),bitmap.samples)
                image.save(file,format='WEBP',quality=77,method=4)
    return key,len(list(out.glob('*.webp')))


if __name__ == '__main__':
    source,target = map(Path,sys.argv[1:3])
    rows = json.loads(subprocess.check_output(['node','-e',CATALOG],cwd=ROOT,encoding='utf8'))
    with ProcessPoolExecutor(max_workers=5) as workers:
        for key,total in workers.map(partial(render,source=source,target=target), rows.items()):
            print(key,total,flush=True)
