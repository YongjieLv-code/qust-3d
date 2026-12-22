# 青岛科技大学崂山校区 · 实景地形版

在项目根目录使用 `npm start` 启动[三校区实景相册服务](../docs/三校区实景相册.md)，从[崂山校区](http://127.0.0.1:3310/laoshan)进入「实景」投稿，或打开[统一审核后台](http://127.0.0.1:3310/admin)。离线 HTML 不加载访客照片。

双击「青岛科技大学崂山校区.html」，用开启 WebGL 2 的 Chrome 或 Edge 离线打开。HTML 自带代码、模型、贴图和地图，不需要运行服务器。

[孔子圣像](http://127.0.0.1:3310/laoshan#confucius)位于场景菜单第 14 项，支持近景缩放、地图定位和步行观察。人物拱手、衣纹、发髻、石座与竖排题字依据学校的正面照近似建模，体量、侧面和背面均为估算。

推荐第一段：选择「松岭路东门」，按 P 进入步行，按住 W，从花坛北侧通过，登图书馆北侧台阶，经玻璃连廊下方步入明德楼内院。Shift 加速，M 打开地图，R 回到当前起点，P 返回航拍。手机使用摇杆移动并滑屏转向。

- 17 个航拍视角，16 个室外地图落点。还可用左键平移、右键旋转、滚轮定点缩放和方向键换景，空格切换自动导览，F 全屏。步行时 B 切换视角起伏、V 开关脚步声、数字 1/2/3 切换晴昼、黄昏、夜景。
- 本版使用 shared 目录中的天空、树冠、校徽和操控界面。软件 WebGL 自动切换轻量显示，不改位置或碰撞单位。

## 参考与近似

- 东门、图书馆外部与弘毅楼架空门厅参考[学校 2026 年照片](https://www.qust.edu.cn/info/2380/32907.htm)、[学校地图](https://www.qust.edu.cn/xxgk/kddt_.htm)和[校园相册](https://www.qust.edu.cn/info/2123/14013.htm)。未复刻临时迎新装饰，不代表实际通行安排。
- [图书馆一角](https://www.qust.edu.cn/info/1018/1009.htm)、[明德楼](https://www.qust.edu.cn/info/1018/1026.htm)、[孔子圣像](https://www.qust.edu.cn/info/1018/1010.htm)和[综合服务楼](https://jjc.qust.edu.cn/images/19/03/06/5gwl0ffl0q/xzl1.jpg)参考学校照片；[Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)用于位置目视比对。实景照片和卫星瓦片不嵌入 HTML。
- [OpenStreetMap 校界及地图数据](https://www.openstreetmap.org/way/372416289) © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，原始数据与 plan.json 按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。坐标原点为东经 120.47425°、北纬 36.121°，X 向东，Z 向南，每单位约一米。35 个 OSM 建筑轮廓是建模输入，不等于实际楼栋总数。
- 地形使用 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 的两套公开高程，用于校园局部与外围山形。高程网格的重采样步长并非实测精度；建筑高度、地基、部分绿化、局部立面和附属设施有近似。本版仅供浏览，不用于测绘、施工或现场导航。
- 沿用上级项目的 [Poly Haven 天空](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) 和[学校校徽](https://gmxq.qust.edu.cn/)。Three.js 许可已内嵌。

## 重建与测试

在项目根目录运行 `node laoshan/build.mjs`（沿用仓库现有 npm 依赖）。`node laoshan/verify.mjs` 检查 17 个视角、昼夜、自动导览、键鼠和模拟触屏；`node laoshan/route.mjs` 复查实际步行，`node laoshan/inspect.mjs` 检查碰撞及从模型直接导出静帧。生成文件和截图均留在 laoshan 内。
[逐栋外观考据与参数](考据与参数.md)列出 35 个轮廓的证据范围、模型层数、层高和开间。
