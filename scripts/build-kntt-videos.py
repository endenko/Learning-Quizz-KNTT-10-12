"""Render the app's original recap slides to short, silent MP4 lessons."""

from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from imageio_ffmpeg import get_ffmpeg_exe
from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "learning" / "videos"
FFMPEG = get_ffmpeg_exe()
SIZE = (640, 360)


def font(size, bold=False):
    app_font = ROOT / "public" / "fonts" / f"BeVietnamPro-{'Bold' if bold else 'Regular'}.woff"
    try:
        return ImageFont.truetype(str(app_font), size)
    except OSError:
        file = "arialbd.ttf" if bold else "arial.ttf"
        fallback = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts" / file
        return ImageFont.truetype(str(fallback if fallback.exists() else file), size)


def wrap(draw, text, face, target):
    lines, line = [], ""
    for word in text.split():
        proposed = (line + " " + word).strip()
        if line and draw.textlength(proposed, font=face) > target:
            lines.append(line)
            line = word
        else:
            line = proposed
    return "\n".join([*lines, line])


def paint(file, lesson, section, title, text, step, total):
    img = Image.new("RGB", SIZE, "#eef4fd")
    draw = ImageDraw.Draw(img)
    draw.rectangle((0, 0, 640, 62), fill="#142840")
    draw.text((27, 17), "Learning Quizz", font=font(21, True), fill="#ffffff")
    draw.text((432, 22), f"Tin học {lesson['grade']}  /  Bài {lesson['number']}", font=font(15), fill="#c6dcf9")
    draw.rounded_rectangle((22, 78, 618, 315), radius=16, fill="#ffffff", outline="#cfdded", width=2)
    draw.text((44, 97), section, font=font(15, True), fill="#145bae")
    title_face = font(24, True)
    heading = wrap(draw, title, title_face, 550)
    title_box = draw.multiline_textbbox((44, 125), heading, font=title_face, spacing=4)
    draw.multiline_text((44, 125), heading, font=title_face, spacing=4, fill="#142840")
    body_face = font(20)
    draw.multiline_text((44, title_box[3]+13), wrap(draw, text, body_face, 550), font=body_face, spacing=5, fill="#294460")
    draw.rounded_rectangle((24, 337, 538, 342), radius=2, fill="#d0dcec")
    draw.rounded_rectangle((24, 337, 24+(514*step)//total, 342), radius=2, fill="#276cce")
    draw.text((570, 330), f"{step} / {total}", font=font(12, True), fill="#284568")
    img.save(file)


def render(row):
    lesson, facts, question = row
    output = OUTPUT / f"{lesson['id']}.mp4"
    with TemporaryDirectory() as scratch:
        temp = Path(scratch)
        slides = [("Bắt đầu", lesson["title"], "Đối chiếu SGK trang "+lesson["pages"]+".", 4)]
        slides += [("Ý chính", f["term"], f["def"], 7) for f in facts[:3]]
        if question:
            slides += [("Thử trả lời", "Vận dụng", question["question"], 9),
                       ("Đối chiếu", "Đáp án", question["options"][question["answer"]], 6)]
        manifest = []
        for i, (section, title, text, duration) in enumerate(slides, 1):
            name = f"s{i}.png"
            paint(temp / name, lesson, section, title, text, i, len(slides))
            manifest.extend([f"file '{name}'", f"duration {duration}"])
        manifest.append(f"file 's{len(slides)}.png'")
        (temp / "slides.txt").write_text("\n".join(manifest)+"\n", encoding="utf-8")
        subprocess.run([FFMPEG, "-v", "error", "-y", "-f", "concat", "-safe", "1", "-i", "slides.txt",
                        "-r", "5", "-c:v", "libx264", "-threads", "1", "-preset", "fast", "-crf", "25",
                        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(output)], cwd=temp, check=True)


def main():
    code = """
const G=require('./lib/grade-course'),{deckFor}=require('./lib/kntt-bank');
const rows=[10,11,12].flatMap(grade=>{
  const theory=new Map(G.theoryFor(grade).lessons.map(l=>[l.id,l]));
  return G.lessonsFor(grade).map(l=>[l,theory.get(l.id).terms.map(f=>({term:f.term.replaceAll('**',''),def:f.def.replaceAll('**','')})),
    deckFor(grade,l.id).mc.find(q=>q.level==='VD')]);
});
process.stdout.write(JSON.stringify(rows));
"""
    rows = json.loads(subprocess.check_output(["node", "-e", code], cwd=ROOT, encoding="utf-8"))
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=6) as workers:
        for _ in workers.map(render, rows):
            pass
    print(f"Rendered {len(rows)} lesson videos.")


if __name__ == "__main__":
    main()
