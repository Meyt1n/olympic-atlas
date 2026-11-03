from pathlib import Path
import subprocess
import imageio_ffmpeg

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'artifacts'
exe=imageio_ffmpeg.get_ffmpeg_exe()
subprocess.run([exe,'-hide_banner','-loglevel','error','-y','-i',str(OUT/'演示视频_无旁白初稿.webm'),
 '-c:v','libx264','-preset','fast','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart','-an',str(OUT/'演示视频_无旁白初稿.mp4')],check=True)
for second in [45,85]:
    subprocess.run([exe,'-hide_banner','-loglevel','error','-y','-ss',str(second),'-i',str(OUT/'演示视频_无旁白初稿.mp4'),'-frames:v','1',str(OUT/f'qa/video-frame{second}.png')],check=True)
print('MP4 converted and sample frames extracted')
