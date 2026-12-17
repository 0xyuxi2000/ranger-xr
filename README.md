# RANGER XR · 星际穿越 360°

**简体中文** · [English](README.en.md)

在 PICO 或 Apple Vision Pro 里坐进驾驶舱，转头看向舷窗、仪表盘和身后。约 5 分钟的全景旅程，打开头显浏览器就能观看，无需安装应用或连接电脑。

**[PICO 直接观看](https://ranger-xr.vercel.app/pico)**　·　**[Vision Pro 直接观看](https://ranger-xr.vercel.app/vision-pro)**　·　[电脑 / 手机全景预览](https://ranger-xr.vercel.app/)

**English**　[Play on PICO](https://ranger-xr.vercel.app/pico?lang=en) · [Play on Vision Pro](https://ranger-xr.vercel.app/vision-pro?lang=en) · [360° preview](https://ranger-xr.vercel.app/?lang=en)

Use the language button in the upper right to switch between English and Chinese. Your choice is saved on this device. The language setting applies to the player and VR controls, not the soundtrack.

本项目是 [RANGER 2](https://interstellar.lovegpt.me/) 的非官方 WebXR 适配。

## 第一次观看

1. 用 PICO 浏览器或 Vision Pro 的 Safari 打开对应链接。建议先选 **4K · H.264**。
2. 坐稳，面向希望设为正前方的方向，点「进入 VR」，按浏览器提示允许沉浸式访问。PICO 裸手操作还需开启系统手部追踪，并在出现提示时允许网页访问。
3. 转头即可环顾四周。想先确认画面，点「全景预览」，再从底部控制栏进入 VR。

影片是**单目 360° 全景**。两眼使用同一份画面，转头可改变视角，探身不会看到物体背后。2K、4K、5.7K 和 8K 指整张拼接视频的分辨率，单眼只看到其中一部分。

## 如何在 VR 里操作

| 输入方式 | 唤出浮空控制栏 | 选择按钮或进度 |
| --- | --- | --- |
| PICO 裸手 | 将手放在头显看得见的位置，拇指和食指先张开，再捏合一次 | 松开手指，转头用白点瞄准，再捏合确认 |
| Vision Pro | 拇指和食指轻捏一次 | 看向目标再捏合，以捏合开始时的指向为准 |
| PICO 手柄 | 扣一下扳机 | 用射线指向目标，再扣扳机。握把键可重置朝向 |
| 只用头部 | 低头约 45°，保持 1 秒 | 白点对准按钮停留 1.5 秒，返回首页需 2 秒。移开即可取消 |

**第一次捏合只打开菜单，影片继续播放。** 点按进度条可以直接跳转，也可以暂停、继续、前后跳 10 秒或重置正前方。点空白处或等待 8 秒收起菜单。低头唤出的菜单使用停留倒计时，抬头即可收起。

「返回首页」会暂停视频、退出 VR 并回到清晰度选择页。可以换档后继续看，也可以选「回到开头」。刷新或关闭页面会清除进度。

## 常见问题

| 现象 | 可以尝试 |
| --- | --- |
| PICO 捏合没反应 | 确认打开的是 [PICO 入口](https://ranger-xr.vercel.app/pico)，检查系统手部追踪和浏览器授权。若浏览器未提供手部关节或选择事件，仍可低头操作 |
| 有声音但没有画面 | 先在全景预览中确认画面，再进入 VR。仍黑屏时试 [2K 兼容模式](https://ranger-xr.vercel.app/?compat=1) 或 [原生 HLS](https://ranger-xr.vercel.app/?native=1) |
| 5.7K 或 8K 卡顿、无法播放 | 高分辨率片源使用 HEVC Main 10，需要浏览器支持解码和足够的网络带宽。先切回 4K 或 2K H.264 |
| 「进入 VR」不可用 | 在头显浏览器中直接打开 HTTPS 链接，避免应用内嵌浏览器。需要 WebGL 2 和 WebXR 的 `immersive-vr` 支持 |
| 出现蓝底白十字，几秒后自动退出 | 这是诊断流程。请使用页面顶部的正式入口 |

<details>
<summary>Vision Pro 黑屏诊断与反馈</summary>

打开 [画面诊断页](https://ranger-xr.vercel.app/?diagnose=1)，先播放全景预览，再进入 VR。依次观察蓝底白十字、预览静帧和实时视频。约 12 秒后会自动返回，显示帧数、姿态、纹理上传和 GL 错误等信息。

[提交问题](https://github.com/0xyuxi2000/ranger-xr/issues/new) 时请附上头显型号、系统和浏览器版本、入口、清晰度、复现步骤，以及能看到哪些阶段。若有诊断结果，可以附上截图。

</details>

## 本地运行

只需 Python 3 和互联网连接。无需安装前端依赖或配置密钥。

```sh
git clone https://github.com/0xyuxi2000/ranger-xr.git
cd ranger-xr
python server.py --desktop
```

打开 [本地预览](http://127.0.0.1:8765/)。本地服务器只监听回环地址，使用根路径 `/`，不处理 Vercel 的专用路由。

**PICO USB 调试**　安装 Android Platform Tools，将 `adb` 加入 PATH，仅连接一台已授权调试的 PICO。运行 `python server.py`，Windows 也可双击 [Start_PICO.cmd](Start_PICO.cmd)。脚本通过 `adb reverse` 转发 8765 端口并打开头显浏览器。调试期间保持连接。

## 静态部署

在 Vercel 导入仓库，项目根目录保留为仓库根目录，框架选 **Other**，无需构建命令。[vercel.json](vercel.json) 已指定输出目录 `web`，并将 `/pico` 和 `/vision-pro` 内部重写到 `/index.html`。两个入口使用不同的渲染配置，根路径自动选择。

其他静态托管服务只需发布 [web/](web/) 中的四个文件，启用 HTTPS，并保留上述重写规则。应保留浏览器地址栏里的设备路径，直接重定向到首页会丢失设备选择。

| 文件 | 职责 |
| --- | --- |
| [index.html](web/index.html) | 入口、清晰度选择和全景预览控件 |
| [player.js](web/player.js) | HLS 播放、镜头时间线、WebXR 会话、双眼渲染和 PICO 手部识别 |
| [controls.js](web/controls.js) | 浮空控制栏、指向判断和停留倒计时 |
| [atlas.frag](web/atlas.frag) | 将正前方画面、地平线和上下极区还原为连续全景 |

### 媒体与外部依赖

浏览器直接从[原站](https://interstellar.lovegpt.me/)读取封面、镜头数据、[hls.js](https://github.com/video-dev/hls.js)、HLS 播放列表和音视频分片。部署端只提供播放器静态文件，不代理视频。原站需要保持可访问并允许跨域读取，因此本地运行也需要联网。

- 播放器优先使用 hls.js，浏览器支持时可回退到原生 HLS。原站更新 `hls.js` 后，如果浏览器报完整性校验错误，请先核对新版本，再更新 `index.html` 中的 SHA-384 校验值。
- 着色器基于原站 [project.mjs](https://interstellar.lovegpt.me/project.mjs) 的拼接算法适配，与对应的画面布局和镜头数据配套。更换普通全景视频时也需要调整投影逻辑。
- 仓库仅包含播放器适配工程，未打包影片、原站后台或制作工程。原作及相关素材的权利归各自权利人所有。

## 测试

保持本地服务运行，在另一个终端执行以下命令。

```sh
python -m pip install playwright
python -m playwright install chromium
python test.py
python test_xr.py
```

[test.py](test.py) 播放真实视频，输出播放时间、分辨率和预览截图。[test_xr.py](test_xr.py) 模拟 WebXR 姿态与输入，检查播放、跳转、退出和重新进入。要覆盖两个正式入口，可使用下面的 PowerShell 命令。

```powershell
$env:XR_URL = 'https://ranger-xr.vercel.app/pico'
python test_xr.py
$env:XR_URL = 'https://ranger-xr.vercel.app/vision-pro'
$env:XR_WARM = '1'
python test_xr.py
Remove-Item Env:XR_URL, Env:XR_WARM
```

PICO 路径会额外模拟指尖捏合与重复选择事件。`XR_WARM=1` 会先启动全景预览，再进入 VR。模拟测试无法验证真机的手部识别、解码性能、音画同步或佩戴体验。

[WebKit 自然输入说明](https://webkit.org/blog/15162/introducing-natural-input-for-webxr-in-apple-vision-pro/) · [PICO WebXR 文档](https://developer.picoxr.com/document/web/webxr/overview/)

## 致谢

感谢 [paulwei（@coolish）](https://x.com/coolish) 创作 [RANGER 2](https://interstellar.lovegpt.me/)，让我们能从库珀的第一人称视角环顾驾驶舱，体验穿越黑洞的五分钟。RANGER XR 在原作的全景素材和投影算法基础上，加入了头显播放、头部追踪和手势控制。

[阅读作者在 X 上发布的原帖（2026 年 12 月 17 日）](https://x.com/coolish/status/2133449115992506742)
