"""개념도와 직접 그린 32×32 픽셀 예시를 다시 만듭니다."""
from pathlib import Path
from math import sin, exp
import numpy as np

out = Path(__file__).resolve().parents[1] / 'public/images/deep'
out.mkdir(parents=True, exist_ok=True)
blue, orange, green = '#2860c8', '#c54b05', '#087766'
parts = []


def save(name, h):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 {h}" font-family="Pretendard,sans-serif" font-size="23" fill="#213349" text-anchor="middle">\n<rect width="660" height="{h}" fill="#f5f8fc"/>\n'
    (out / (name+'.svg')).write_text(svg + '\n'.join(parts) + '\n</svg>\n')
    parts.clear()


def text(x, y, s):
    parts.append(f'<text x="{x}" y="{y}">{s}</text>')


def path(points, color, width=3):
    coords = ' '.join(f'{x:.2f},{y:.2f}' for x, y in points)
    parts.append(f'<polyline points="{coords}" fill="none" stroke="{color}" stroke-width="{width}"/>')


def dot(x, y, r, color):
    parts.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>')


for i, rate in enumerate([.02, .3, 1.05]):
    y = 47+i*73
    text(90, y+6, ['작게 0.02','알맞게 0.3','크게 1.05'][i])
    path([(170,y),(633,y)], '#bdccdc')
    path([(400,y-24),(400,y+24)],green)
    w = -5
    for j in range(5):
        x = 400+(w-3)*19
        dot(x,y,8-j,blue if j<4 else orange)
        w -= rate*2*(w-3)
text(330,254,'파랑 출발 · 초록 최소점 · 주황 네 번 갱신한 위치')
save('steps',278)
for x in [100,250,400]:
    for a in range(4):
        for b in range(4):
            if (x,a) not in [(250,1),(400,2)] and (x+150,b) not in [(250,1),(400,2)]:
                path([(x,40+a*52),(x+150,40+b*52)],'#a7bdce',2)
for x in [100,250,400,550]:
    for a in range(4):
        y = 40+52*a
        sleep = (x,a) in [(250,1),(400,2)]
        dot(x,y,15,'#eae4df' if sleep else blue if x in (250,400) else green)
        if sleep:
            for k in [-1,1]:
                path([(x-9,y-9*k),(x+9,y+9*k)],orange)
text(330,250,'× 표시한 뉴런은 이번 갱신에서 쉽니다')
save('dropout',278)
for i in range(2):
    x0 = 28+i*324
    def boundary(x):
        return 112+35*sin(x/42)
    path([(x+x0,boundary(x)-i*67*exp(-((x-120)/12)**2)) for x in range(276)],green,4)
    for x in range(10,270,23):
        for k in [-1,1]:
            dot(x0+x,int(boundary(x)+k*(28+x%17)),7,blue if k<0 else orange)
    dot(x0+120,int(boundary(120)-18),7,orange)
    text(x0+138,241,['매끄러운 경계','한 점까지 맞춘 경계'][i])
save('boundaries',270)

# 하늘, 바다, 해, 돛과 선체
image = np.empty((32,32,3), dtype=np.uint8)
image[:] = [130,208,241]
image[23:] = [35,111,176]
y,x = np.indices((32,32))
image[(x-25)**2+(y-6)**2<=12] = [255,194,57]
image[5:23,13] = [39,49,69]
for j in range(7,21):
    image[j,12-(j-7)*2//3:13] = [249,92,49]
    image[j,14:15+(j-7)*3//4] = [255,252,215]
for j in range(4):
    image[22+j,2+j:28-j] = [62,48,68]
image[27,4:14] = image[29,17:26] = [128,212,232]


def pixel_panel(img, label, center):
    parts.append(f'<g transform="translate({center-72} 18) scale(4.5)" shape-rendering="crispEdges">')
    for j,row in enumerate(img):
        left = 0
        for right in range(1,33):
            if right==32 or not np.array_equal(row[left],row[right]):
                color = '#%02x%02x%02x' % tuple(row[left])
                parts.append(f'<rect x="{left}" y="{j}" width="{right-left}" height="1" fill="{color}"/>')
                left = right
    parts.append('</g>')
    text(center,197,label)


pixel_panel(image,'원본',84)
for i,label in enumerate(['빨강 R','초록 G','파랑 B']):
    channel = np.zeros_like(image)
    channel[:,:,i] = image[:,:,i]
    pixel_panel(channel,label,248+164*i)
save('rgb',218)
crop = np.pad(image,((4,4),(4,4),(0,0)))[1:33,7:39]
for i,(img,label) in enumerate([(image,'원본'),(crop,'자르기'),(crop[:,::-1],'좌우 뒤집기')]):
    pixel_panel(img,label,110+i*220)
save('crop',218)
for i,c in enumerate([3,32,64,128]):
    n = 32//2**i
    side = n*3
    x = 85+163*i
    for z in reversed(range(min(6,c))):
        parts.append(f'<rect x="{x-side/2+4*z}" y="{95-side/2-5*z}" width="{side}" height="{side}" fill="#d8e8ff" stroke="{blue}" stroke-width="2"/>')
    text(x,187,f'({c}, {n}, {n})')
    if i<3:
        text(x+84,101,'→')
text(330,236,'채널 수 · 높이 · 너비')
save('blocks',260)
