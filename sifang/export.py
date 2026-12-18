import xml.etree.ElementTree as ET, math, json, sys
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')
base = Path(__file__).resolve().parent
r = ET.parse(base / 'study/local.osm').getroot()

LON, LAT = 120.38393, 36.14936
MX, MZ = 89980, 111000
ANG = -0.4408  # Campus grid alignment parallel to Zhengzhou Road

def tags(w):
 return {n.get('k'): n.get('v') for n in w.findall('tag')}

def project(n):
 return [round(MX * (float(n.get('lon')) - LON), 1), round(MZ * (LAT - float(n.get('lat'))), 1)]

nodes = {n.get('id'): project(n) for n in r.findall('node')}
ways = {int(w.get('id')): (tags(w), [nodes[n.get('ref')] for n in w.findall('nd') if n.get('ref') in nodes]) for w in r.findall('way')}

def rect_poly(cx, cz, w, d, a=ANG):
 ca, sa = math.cos(a), math.sin(a)
 pts = []
 for u, v in [(-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1)]:
  x = cx + ca * (u * w / 2) + sa * (v * d / 2)
  z = cz - sa * (u * w / 2) + ca * (v * d / 2)
  pts.append([round(x, 1), round(z, 1)])
 return pts

def u_poly(cx, cz, w, d, wing, court_d, open_dir='s', a=ANG):
 # Local coords before rotation; +v is SSW (towards Zhengzhou Rd)
 hw, hd = w / 2, d / 2
 if open_dir == 's':
  local = [(-hw, -hd), (hw, -hd), (hw, hd), (hw - wing, hd), (hw - wing, hd - court_d), (-hw + wing, hd - court_d), (-hw + wing, hd), (-hw, hd), (-hw, -hd)]
 else:
  local = [(-hw, -hd), (-hw + wing, -hd), (-hw + wing, -hd + court_d), (hw - wing, -hd + court_d), (hw - wing, -hd), (hw, -hd), (hw, hd), (-hw, hd), (-hw, -hd)]
 ca, sa = math.cos(a), math.sin(a)
 return [[round(cx + ca * u + sa * v, 1), round(cz - sa * u + ca * v, 1)] for u, v in local]

out = {}
def add_osm(k, kind, name='', h=0, **kwargs):
 t, p = ways[k]
 out[str(k)] = dict(kind=kind, name=name, h=h, p=p, **kwargs)

def add_custom(cid, kind, p, name='', h=0, **kwargs):
 out[str(cid)] = dict(kind=kind, name=name, h=h, p=p, **kwargs)

# 1. Campus boundary & major plazas / sports areas from OSM
add_osm(544273716, 'boundary', '青岛科技大学（四方校区）')
add_osm(1147371259, 'plaza', '小五四广场')
add_osm(1147371277, 'tennis', '网球场')
add_osm(1457700633, 'basketball', '西区篮球场')
add_osm(1518359977, 'football', '东区田径场')
add_osm(1569911368, 'grounds', '田径跑道外圈')

for k in range(1569911352, 1569911358):
 add_osm(k, 'court_b', '')
for k in range(1569911358, 1569911362):
 add_osm(k, 'court_t', '')
for k in range(1569911370, 1569911380):
 add_osm(k, 'court_b', '')

# 2. Surrounding city avenues from OSM
for k in [1188208979, 1455256827, 1457700634, 1481067233, 381223487, 1177211538, 1177211539, 1177262413, 1494119090, 1188208978, 1188208980, 381218238]:
 if k in ways:
  add_osm(k, 'outer', ways[k][0].get('name', ''))
# Add Zhengzhou Rd & East perimeter road continuations for seamless urban context
add_custom(9001, 'outer', [[-515, 72], [-120, 260], [-52, 307], [250, 450]], '郑州路')
add_custom(9002, 'outer', [[238, 272], [342, 125], [492, -172], [535, -260]], '科大支路')

# 3. Internal campus roads (OSM + official campus road grid)
for k, w in [(1147371267, 8.5), (1147371268, 8.0), (1147371271, 7.5), (1147371272, 8.0), (1147371278, 8.5), (1147371279, 9.5),
             (1593934245, 8.0), (1593934246, 8.5), (1593934247, 7.5), (1593934248, 8.0), (1593934249, 8.0), (1593934250, 7.0), (1593934251, 6.5)]:
 if k in ways:
  add_osm(k, 'service', ways[k][0].get('name', ''), w=w)

# Key campus roads connecting West, Central, East, and North zones
add_custom(9010, 'service', [[-380, -82], [-255, -24], [-92, 54], [-62, -10], [88, 56]], '成才路', w=8.0)
add_custom(9011, 'service', [[-185, 178], [-152, 108], [-118, 36], [-92, -18]], '团结路', w=6.0)
add_custom(9012, 'service', [[-42, 176], [58, 122], [176, 178]], '创新南路', w=7.0)
add_custom(9013, 'service', [[98, 58], [156, -46], [216, -172]], '开拓路', w=8.0)
add_custom(9014, 'service', [[188, 126], [250, -6], [316, -142]], '发展路', w=8.0)
add_custom(9015, 'footway', [[-258, 72], [-224, 56], [-192, 40]], '爱心亭步道', w=3.2)
add_custom(9016, 'footway', [[-302, 165], [-288, 136]], '南一门步道', w=11.0)
add_custom(9017, 'footway', [[-106, 254], [-95, 228]], '南二门广场入口', w=14.0)

# 4. OSM Mapped Campus Buildings
add_osm(1147371260, 'historic', '一号楼', 4)
add_osm(1147371281, 'historic', '二号楼（环境与安全工程学院）', 4)
add_osm(1583188663, 'dorm_old', '3号学生宿舍', 4)
add_osm(1583188664, 'dorm_old', '4号学生宿舍', 4)
add_osm(1583188665, 'dorm_old', '5号学生宿舍', 4)
add_osm(1583188666, 'library', '图书馆', 5)
add_osm(1583188667, 'hall', '讲学厅（尚舜报告厅）', 3)
add_osm(1518359972, 'gym', '体育馆', 3)
add_osm(1518359973, 'study', '第三教学楼', 4)
add_osm(1518359970, 'tower', '化学化工实验楼', 13)
add_osm(1518359971, 'tower', '北区2号实验楼', 13)
add_osm(1518359976, 'study', '基础化学实验中心', 5)
add_osm(1518359979, 'dorm', '21号学生宿舍', 6)
add_osm(1518359980, 'tower_dorm', '慧园甲学生宿舍北楼', 13)

# 5. Official Campus Map Buildings registered to satellite imagery
# West Zone (Red-roofed historic & teaching blocks)
add_custom(8001, 'study', rect_poly(-374, 24, 74, 26), '第二教学楼', 5)
add_custom(8002, 'hall', rect_poly(-352, -46, 62, 32), '大学生活动中心', 3)
add_custom(8003, 'historic', rect_poly(-312, -122, 56, 18), '十一号楼', 4)
add_custom(8004, 'historic', rect_poly(-254, -98, 38, 16), '十号楼', 3)
add_custom(8005, 'study', rect_poly(-194, -84, 42, 16), '校医院', 3)
add_custom(8006, 'historic', rect_poly(-206, -54, 68, 19), '高分子科学与工程学院', 5)
add_custom(8007, 'food', rect_poly(-272, -18, 32, 26), '耕读苑餐厅', 3)
add_custom(8008, 'food', u_poly(-164, 78, 32, 44, 10, 24, 's'), '雅苑餐厅', 2)
add_custom(8009, 'food', rect_poly(-146, 30, 30, 14), '文苑餐厅', 2)
add_custom(8010, 'historic', rect_poly(-118, -28, 46, 16), '七号楼', 4)
add_custom(8011, 'dorm_old', u_poly(-406, 86, 64, 42, 16, 24, 'n'), '高校香澜宾馆', 5)

# Central Academic Spine (East of Wusi Square / Chuangxin Rd)
add_custom(8020, 'main_study', u_poly(32, 42, 82, 38, 18, 19, 's'), '第一教学楼 · 化工学院', 6)
add_custom(8021, 'study', rect_poly(6, 98, 84, 23), '生态化工国家重点实验室（化学与分子工程学院）', 6)
add_custom(8022, 'study', rect_poly(-22, 152, 78, 21), '材料与自动化学院大楼', 6)

# East Living & Engineering Zone
add_custom(8030, 'dorm', u_poly(138, 144, 60, 40, 14, 22, 'n'), '慧园乙学生宿舍', 7)
add_custom(8031, 'dorm', u_poly(222, 174, 56, 36, 14, 20, 's'), '慧园甲学生宿舍南楼', 7)
add_custom(8032, 'dorm', rect_poly(212, 222, 50, 15), '慧园丙学生宿舍', 7)
add_custom(8033, 'food', rect_poly(112, 8, 28, 42), '学苑餐厅', 3)
add_custom(8034, 'food', rect_poly(144, -84, 32, 48), '博苑餐厅', 3)
add_custom(8035, 'dorm', rect_poly(184, 28, 64, 18), '22号学生宿舍', 6)
add_custom(8036, 'dorm', rect_poly(208, -22, 66, 18), '23号学生宿舍', 6)
add_custom(8037, 'workshop', rect_poly(302, 38, 72, 26), '机械工程训练中心', 3)
add_custom(8038, 'study', u_poly(266, 84, 52, 30, 13, 15, 'n'), '化工学院实验中心', 5)
add_custom(8039, 'dorm', rect_poly(358, 32, 16, 48), '25号学生宿舍', 6)
add_custom(8040, 'study', rect_poly(428, -222, 56, 22), '橡塑材料与工程教育部重点实验室', 6)

# Green wooded groves & lawns
add_custom(9100, 'wood', rect_poly(-228, 56, 56, 58), '爱心亭林荫园')
add_custom(9101, 'grass', rect_poly(-284, 134, 96, 24), '一号楼南草坪')
add_custom(9102, 'grass', rect_poly(188, 138, 34, 34), '慧园中心绿地')

(base / 'plan.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
print('Plan:', len(out), 'geometries;', sum(o['h'] > 0 for o in out.values()), 'buildings')
