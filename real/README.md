# 高密校区 · 实景比例版

双击「高密校区·实景比例版.html」即可离线浏览。请使用启用 WebGL 2 的 Chrome 或 Edge。所有渲染依赖、地图数据、天空、树木和地面纹理都打包在 HTML 中。联网仅用于用户主动访问资料链接。

左键拖动旋转，右键平移，滚轮缩放。也可以用单指旋转、双指缩放和平移。右侧地图按钮打开楼栋索引。放大后可以拖动，点击楼号可以定位。场景菜单中有 13 个预设视角，建议从「明镜湖畔」「湖岸平视」和「校园全景」开始。空格键控制自动导览，M 切换标注，R 复位。

## 第一人称步行

点击底部「步行漫游」或按 P，从当前景点附近进入地面视角。默认从明镜湖西岸步道出发。按 P 返回航拍。

| 操作 | 功能 |
| --- | --- |
| W / S / A / D | 前进、后退、左移、右移 |
| Shift + 移动 | 跑步 |
| 移动鼠标 | 左右转身和抬头低头。Esc 释放指针，单击画面重新锁定。不能锁定时可拖动或用方向键环视。 |
| M | 打开地图，蓝色箭头标示当前位置和朝向。点选标记可前往附近室外落点。 |
| R | 回到当前起点 |
| B / V | 分别切换步行起伏和合成脚步声。声音默认关闭。 |
| 1 / 2 / 3 | 晴昼、黄昏、夜景 |
| F | 切换全屏 |

触屏使用左下角摇杆移动，滑动画面环视，按住右侧跑步按钮加速。点小地图切换地点。桌面浏览器若有快捷键冲突，可先按 Esc 释放鼠标，再使用画面按钮。

模拟视高 1.64 米，步行约 1.72 米/秒，跑步约 4.65 米/秒。步行起伏默认遵循系统减少动态效果偏好。校界、建筑、湖岸、树干及部分设施设有碰撞，范围以校园室外为主。台阶、植被、标牌、座椅等经过简化或补绘，路牌为辅助辨认地点而增设。脚步声由网页合成。

## 比例依据与局限

- 以东、南、上为水平 X、水平 Z 和垂直 Y 的正方向，场景中 1 单位对应约 1 米。将 OpenStreetMap 经纬度按高密当地纬度作小范围平面近似，原点在图书馆穹顶附近。平面图与三维模型读取同一份 plan.json。
- 公开地图中明镜湖东西跨度约 99 米，南北跨度约 166 米，平面多边形面积约 1.21 万平方米。地图标注的校界多边形面积约 51.38 万平方米，折合约 771 亩，与校方简介的 800 亩相差约 3.7%。本版保留公开地图的距离和相对位置，未对整张图进行拉伸。差异原因未经核实。
- 底图含 49 个带层数的建筑多边形，包括图书馆的多个分体和部分住宅。楼栋索引含 33 处带名称或楼号的建筑，另有图书馆、明镜湖、田径场及西门。校内田径场位于图书馆东北侧。西南方向相邻学校的场地不计入校园。
- 复杂楼体按轮廓拉伸，常规矩形楼栋按主轴和外接矩形生成。单层高度按楼宇类型估计，总高、幕墙弧度、窗框、校门、道路宽度、灯光、树木及校外背景为近似建模。未取得完整竣工图、测绘高程或无人机点云，模型未还原建筑内部，不能作为施工或导航依据。
- 参考影像与地图的采集时间不同，局部可能与当前校况不一致。水面矩形框按公开影像与地图轮廓表现，未假设其工作状态。

## 资料

- [青岛科技大学高密校区简介](https://gmxq.qust.edu.cn/xqjj/xqjj.htm)
- [学校校园美景](https://www.qust.edu.cn/info/2123/14012.htm) 与 [招生简章第 4 页航拍](https://cic.qust.edu.cn/__local/0/5D/E9/986173452DA1250035F959915F6_44843AD2_1534DBA.pdf#page=4)，用于立面和相对位置对照。
- [学校规划图](https://www.qust.edu.cn/xxgk/kddt_.htm)、[二期田径场](https://gmxq.qust.edu.cn/info/1064/10717.htm) 和 [北苑 1–4 号学生宿舍](https://gmxq.qust.edu.cn/info/1064/9794.htm)。
- 地图数据 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。[校界](https://www.openstreetmap.org/way/1429643981) / [明镜湖](https://www.openstreetmap.org/way/1429644092)。本目录中的衍生地图数据库 [plan.json](plan.json) 按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。坐标字段 p 储存以米为单位的 [x,z]。way 142964xxxx 的键以末四位表示。原始 OSM 数据查询与坐标换算见 study/read.py 与 study/export.py。
- [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) 用于目视对照，网页未嵌入卫星瓦片。
- [Poly Haven · Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) 提供开放天空素材。校徽取自[高密校区官网](https://gmxq.qust.edu.cn/)，归原权利人所有。Three.js 许可文本已嵌入 HTML。

## 构建与测试

本目录复用上级目录的 Node 依赖和校徽文件。若缺依赖，在上级目录运行 npm ci。在本目录执行 node build.mjs 即可从各 .part 文件和纹理重建单文件页面。campus.js 是构建中间产物。如修改地图或种植分布，请依次执行 node build.mjs、node bake-ground.mjs、node build.mjs 刷新地面纹理。

使用本机的 Chrome，运行 node verify.mjs 导出预设视角，node controls.mjs 验证离线交互及竖屏布局，node bench.mjs 抽样本机浏览器动画帧率。手机尺寸仅使用桌面浏览器模拟。

步行模式由 walk.part、navigation.part、street.part 和 walk-ui.html 实现。运行 node walk-test.mjs 验证第一人称键鼠、离线和模拟触摸交互，运行 node walk-inspect.mjs 检查室外落点和行走范围。原航拍文件备份在 archive/航拍版.html。
