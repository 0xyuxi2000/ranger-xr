# RANGER XR

[打开 WebXR 播放器](https://ranger-xr.vercel.app/) · [原作 RANGER 2](https://interstellar.lovegpt.me/)

面向 PICO 浏览器与 Apple Vision Pro Safari 的非官方全景播放器。它按每只眼睛的投影矩阵还原原片的拼接画面，支持转头环顾。素材为单目 360°，没有双目景深和位置视差。清晰度指视频纹理尺寸，并非单眼分辨率。

## 体验

正式入口：[PICO](https://ranger-xr.vercel.app/pico) · [Apple Vision Pro](https://ranger-xr.vercel.app/vision-pro)。两个入口固定渲染配置，均不启用诊断流程。根地址保留自动选择。独立部署时用 vercel.json 的两条重写规则，或直接使用根地址。

1. 在头显浏览器中直接打开上方 HTTPS 链接。建议先选 4K H.264，面朝正前方点「进入 VR」并允许沉浸式访问。Vision Pro 建议使用 visionOS 2 或更新版本。无法使用沉浸模式时可点「全景预览」拖动观看。
2. 低头约 45° 停留一秒唤出菜单。转头将白点对准按钮，停留 1.5 秒触发暂停、继续、跳转或水平校准，返回首页需 2 秒。移开取消，抬头收起。使用头部方向，无须眼动权限。也可以在画面上捏合或扣扳机唤出浮空面板，点进度条跳转，点空白或等待 8 秒收起。这个模式不自动触发凝视倒计时。Vision Pro 使用捏合开始时的指向，PICO 入口请求可选的 WebXR hand-tracking。裸手模式下，先张开拇指与食指再捏合，转头用白点瞄准，再次捏合确认。手柄仍使用选择射线。若系统未提供关节数据，则依赖浏览器的选择事件或低头凝视。握把键仍可校准。
3. 优先使用 hls.js，缺少可用的媒体源支持时回退到原生 HLS。5.7K 和 8K 依赖 HEVC Main 10 解码能力及网络。黑屏或卡顿时请退回 4K 或 2K。重新加载页面会清除进度。

若有声音但黑屏，先在「全景预览」确认画面，再从控制栏进入 VR。可用 [2K 兼容模式](https://ranger-xr.vercel.app/?compat=1) 通过中间画布上传视频帧，或[单独测试原生 HLS](https://ranger-xr.vercel.app/?native=1)。中间画布会增加复制开销。

## 运行与部署

直接部署 web/ 目录内的四个静态文件，无需构建、密钥或后端。Vercel 导入项目时选择 Other，仓库根目录下的 vercel.json 指定输出目录。也可把 web/ 的内容放到 HTTPS 站点的 /xr/，保留末尾斜杠。需要 WebGL 2 和 WebXR immersive-vr。不要在限制空间追踪的 iframe 内打开。

本地运行 Python 3 命令 `python server.py --desktop`，打开 http://127.0.0.1:8765/ 。如需 USB 测试，安装 Android Platform Tools 并将 adb 加入 PATH，仅连接一台已授权的 PICO，执行 `python server.py` 或双击 Start_PICO.cmd。使用公开链接无需 USB。

## 验证

安装测试依赖后，在本地服务运行期间执行以下命令。可设置 XR_URL 为其他测试地址。

```sh
python -m pip install playwright
python -m playwright install chromium
python test.py
python test_xr.py
```

桌面测试使用真实 4K HLS，WebXR 测试用模拟头部姿态验证双眼绘制、暂停、凝视退出与进度保留。模拟测试不能验证真机的解码、延迟、音频和交互舒适度。欢迎报告设备、系统版本、浏览器、清晰度和复现步骤。

## 来源及依赖

- [原站](https://interstellar.lovegpt.me/)提供封面、镜头参数、视频及音频。web/atlas.frag 基于原站 [project.mjs](https://interstellar.lovegpt.me/project.mjs) 的拼接算法适配。原站及其内容权利归相应权利人所有。本仓库仅包含适配工程，不含影片、原站后台或制作工程。
- 浏览器从原站直接获取 card.jpg、lenses.mjs、[hls.js](https://github.com/video-dev/hls.js) 和 /media/ 下的 HLS 播放列表与分片。原站需保持可用并允许跨域读取。hls.js 使用 SHA-384 完整性校验，原站更新该文件后需要核对新版本并同步更新 index.html 的校验值。镜头参数作为 JSON 解析。
- [WebKit 对 visionOS WebXR 的说明](https://webkit.org/blog/15443/news-from-wwdc24-webkit-in-safari-18-beta/) · [PICO WebXR 文档](https://developer.picoxr.com/document/web/webxr/overview/)
