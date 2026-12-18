# 青岛科技大学高密校区 · 3D 校园漫游

直接使用 Chrome 或 Edge 打开「青岛科技大学高密校区.html」。页面依赖已内嵌，支持离线运行，需要启用 WebGL 2。点击右上角问号可以查看操作说明和参考资料。

- 按住鼠标左键旋转，右键平移，滚轮缩放。触屏支持单指旋转和双指缩放、平移。
- 点击场景列表、地标或按左右方向键切换视角。按空格键启停自动导览，R 复位，M 切换标注，F 全屏。
- 非官方艺术模型。以明镜湖和图书馆为中心，教学区、公寓区、运动场及校门等参照公开影像和规划图绘制。位置、尺寸、楼栋数量及部分外观作了近似处理。水鸟、喷泉、光影和校外街景属于艺术化表现。请以现场标识为准。

## 参考资料

- [校区简介](https://gmxq.qust.edu.cn/xqjj/xqjj.htm)
- [科大地图中的高密校区规划图](https://www.qust.edu.cn/xxgk/kddt_.htm)
- [高密校区校园美景相册](https://www.qust.edu.cn/info/2123/14012.htm)
- [招生简章第 4 页中的校园航拍](https://cic.qust.edu.cn/__local/0/5D/E9/986173452DA1250035F959915F6_44843AD2_1534DBA.pdf#page=4)
- [明镜湖畔](https://gmxq.qust.edu.cn/info/1071/9353.htm)
- [高密校区官网](https://gmxq.qust.edu.cn/) 的页眉图像用于显示校徽，校徽归原权利人所有。

## 维护

修改 campus.js、template.html 或 style.css 后，在项目根目录使用 npm ci 和 npm run build:classic 重新打包。构建需要保留 shared/logo.png。Three.js 的许可文本已包含在 HTML 文件中。

Windows 本机装有 Chrome 时，运行 node verify.mjs 检查八个场景并保存截图，node controls.mjs 检查断网交互，node bench.mjs 可用于本机短时帧率抽样。
