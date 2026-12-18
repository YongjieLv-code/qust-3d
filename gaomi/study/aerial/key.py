import sys,imageio_ffmpeg as ff, subprocess
for n in sys.argv[2:]:
 subprocess.run([ff.get_ffmpeg_exe(),'-loglevel','error','-ss',n,'-i','study/aerial/'+sys.argv[1]+'.mp4','-frames:v','1','-vf','scale=950:-1','-q:v','2','-y','study/aerial/'+sys.argv[1]+'k'+n+'.jpg'])
