# 사진으로 찍은 수채화를 자연광에서 보는 듯 맑게 보정 (종이 흰색 기준 화이트밸런스, 레벨, 중간톤, 채도, 선명도)
# 사용: python3 tools/watercolor-daylight.py 원본.jpeg assets/작가/결과.jpeg
import sys, numpy as np
from PIL import Image, ImageFilter
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
im = im.resize((1200, round(im.height*1200/im.width)), Image.LANCZOS)
a = np.asarray(im, dtype=np.float32)
L = a.mean(2); s = a.max(2)-a.min(2)
# 1) white balance from the paper: bright, low-saturation pixels; 80% toward neutral
m = (L > np.percentile(L, 96)) & (s < np.percentile(s[L > np.percentile(L, 96)], 60))
hi = a[m].mean(0)
gain = hi.mean()/hi
gain = 1 + 0.8*(gain-1)
a = a*gain
# 2) levels: paper to near white, deepest darks to near black
L = a.mean(2)
bp, wp = np.percentile(L, 0.3), np.percentile(L, 99.6)
a = (a-bp)/(wp-bp)*(250-8)+8
a = np.clip(a, 0, 255)/255
# 3) gentle midtone lift (daylight airiness)
a = a**0.93
# 4) vibrance: boost low-saturation colours more than strong ones
mx, mn = a.max(2, keepdims=True), a.min(2, keepdims=True)
sat = mx-mn
lum = (a*[0.299,0.587,0.114]).sum(2, keepdims=True)
k = 1 + 0.22*(1-sat)
a = lum + (a-lum)*k
out = Image.fromarray((np.clip(a,0,1)*255+0.5).astype(np.uint8))
# 5) light clarity to lift the haze
out = out.filter(ImageFilter.UnsharpMask(radius=3, percent=35, threshold=2))
out.save(dst, quality=88, optimize=False, progressive=True)
print(dst, out.size, 'gain', gain.round(3), 'bp/wp', round(bp), round(wp))
