# 전시 둘러보기(corridor/)의 마루 그림을 만듭니다: 원근이 들어간 넓은 오크 널마루.
# 저장소 맨 위에서 python3 tools/corridor-floor.py (numpy, Pillow 필요)
import numpy as np
from PIL import Image
W, H, SS = 2560, 560, 2
F, H0 = 755.0, 484.0          # 그림 속 초점거리(px), 맨 윗줄(벽 밑, 2.5m)에서 지평선까지(px)
PW = 19.0                     # 널 폭(cm)
rng = np.random.default_rng(7)
w, h = W*SS, H*SS
u = (np.arange(w) + 0.5) / SS - W/2
v = (np.arange(h) + 0.5) / SS
Z = 160*F / (H0 + v)          # 깊이(cm)
X = u[None, :] * Z[:, None] / F   # 가로(cm)
Zg = np.broadcast_to(Z[:, None], X.shape)
col = np.floor(X / PW).astype(np.int64)
lx = X - col*PW
# 널 길이와 엇갈린 이음
NC = 4096
off = rng.uniform(0, 400, NC); Ls = rng.uniform(160, 320, NC)
ci = col % NC
zz = Zg + off[ci]
row = np.floor(zz / Ls[ci]).astype(np.int64)
lz = zz - row*Ls[ci]
hsh = ((ci*73856093) ^ (row*19349663)) % 1000003
tone = (hsh % 1000) / 1000.0
tone2 = ((hsh // 1000) % 1000) / 1000.0
# 나뭇결: 널 길이 방향으로 흐르는 가는 결. 널마다 결의 굵기와 흐름이 다릅니다.
def vnoise(t, seed, n=4096):
    r = np.random.default_rng(seed).standard_normal(n).astype(np.float32)
    i = np.floor(t).astype(np.int64); f = (t - i).astype(np.float32); f = f*f*(3-2*f)
    return r[i % n]*(1-f) + r[(i+1) % n]*f
warp = vnoise(zz*0.012 + tone*977, 1)*2.5 + vnoise(zz*0.05 + tone2*311, 2)*0.6
fq = 0.9 + 1.4*tone2
lines = np.sin((lx*fq + warp + tone*40) * 2*np.pi / 2.2)
fine = vnoise(lx*9 + np.floor(zz*0.004)*131 + tone*5000, 3) * 0.5
warp2 = vnoise(zz*0.03 + tone*123, 4)*1.2
stripes = vnoise((lx + warp*1.1 + warp2) * 1.6 + tone*3000, 5)     # 고르지 않은 결 줄
stripes2 = vnoise((lx + warp*1.1) * 5.0 + tone2*7000, 6)
grain = 0.5 + 0.20*stripes + 0.08*stripes2 + 0.05*lines + 0.06*fine
# 색: 차분한 오크(꿀빛~갈색), 널마다 조금씩만 다르게
base = np.array([0.58, 0.43, 0.30])
dark = np.array([0.40, 0.29, 0.19])
mix = (0.35 + 0.30*tone + 0.55*(grain-0.5)).clip(0, 1)
img = base[None, None, :]*(1-mix[..., None]) + dark[None, None, :]*mix[..., None]
img *= (0.96 + 0.08*tone2)[..., None]
# 널 사이 틈과 이음
seam = np.minimum(lx, PW - lx)
gap = (seam < 0.18) | (np.minimum(lz, Ls[ci] - lz) < 0.25)
img[gap] *= 0.62
edge = (seam < 0.6) & ~gap
img[edge] *= 0.95
# 멀수록 천창빛이 비쳐 살짝 밝게(바닥 광택)
sheen = (1 - v/h*SS/H*1.0)
img = img * (1 + 0.10*np.clip(1 - v[:, None]/(h*0.9), 0, 1)[..., None])
out = Image.fromarray((img.clip(0, 1)*255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
out.save('corridor/floor-oak.jpg', quality=84, optimize=False)
print(out.size)
