---
title: 说好的 Comfortable 呢——从0开始部署ComfyUI
description: 在 Windows 上从零折腾 ComfyUI：官方便携版解压即用，手动下载 Anima 二次元模型和 AnimaTool 插件，跑通文生图与图片超分，顺路记下选错模型、插件偷偷下权重、权重格式不兼容这些坑。
date: 2026-11-29 23:39:26
category: AI
readtime: 5
author: ttwe77
tags: ComfyUI, AI绘画, Anima, 文生图, 超分, 踩坑
license: CC BY-NC 4.0
license_url: https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans
updated: 2026-11-29 23:39:26
---

# 说好的 Comfortable 呢——从0开始部署ComfyUI

## 起因：我只是想画个二次元

最近想来研究一下AI生成图片。其实我之前就想折腾了，但是我看到网上的教程，也太繁琐了。所以呢我那时候就没有做。现在正好没啥事情干（其实是项目懒得做推掉了，来折腾点新奇的玩意），来看看AI生成图片是个什么流程。

我之前就在B站上看过类似的搭建视频，怎么说呢感觉还挺复杂的。罢了来试试吧。

我看到视频中推荐用**<span class="hover-hint">ComfyUI<span class="hover-hint__tooltip"><span class="hint-title">ComfyUI</span>基于节点连线的 Stable Diffusion 图形前端：加载模型、写提示词、采样、保存图片都被拆成一个个节点，拖线连起来就是一条工作流。比 WebUI 那种表单式界面灵活得多，也劝退得多。</span></span>**，我就去了解了一下。又去看了它跟**<span class="hover-hint">Stable Diffusion<span class="hover-hint__tooltip"><span class="hint-title">Stable Diffusion（潜在扩散文生图模型）</span>Stability AI 开源的一类文生图模型，在压缩后的潜空间里做扩散去噪，再由 VAE 还原成像素图。严格说它是「模型」，ComfyUI 是围着这类模型搭的「操作界面」，两者不是同类替代品。</span></span>**的对比，感觉都挺复杂的，那我还是用**ComfyUI**吧，毕竟**Comfortable**点。

## 安装

首先是安装，我先问了下DeepSeek，它说有这些安装方法：

- **方式一：官方便携版**：最灵活，适合想用“纯净”原版。**解压即用**，但需要自己手动安装插件和下载模型。
- **方式二：<span class="hover-hint">秋叶整合包<span class="hover-hint__tooltip"><span class="hint-title">秋叶整合包</span>国内社区作者「秋叶aaaki」打包的一键整合包，内置 Python、PyTorch、常用插件和图形化启动器，解压就能用。代价是环境版本被固定住，想自己换版本、查依赖会比较别扭。</span></span>**：**最推荐新手**。内置了 Python、PyTorch、常用插件和图形化启动器，**完全解压即用**，无需任何命令行操作。
- **方式三：手动安装**：适合熟悉 Python 环境、希望深入管理的**进阶用户**。步骤最繁琐，但可控性最强。

哦**方式二**还**内置环境**，那我更该用**方式一**了。

然后我马上就找到了它的[官方仓库](https://github.com/Comfy-Org/ComfyUI)，去Releases里面安装了最新的v0.46.0版本，下了支持<span class="hover-hint">CUDA13<span class="hover-hint__tooltip"><span class="hint-title">CUDA（Compute Unified Device Architecture）</span>NVIDIA 的 GPU 并行计算平台，PyTorch 和 ComfyUI 都跑在它上面。CUDA 版本要和显卡驱动匹配，标着 CUDA 13 的包在老驱动上跑不起来。</span></span>的[ComfyUI_windows_portable_nvidia.7z](https://github.com/Comfy-Org/ComfyUI/releases/download/v0.46.0/ComfyUI_windows_portable_nvidia.7z)。

**13MB/s**，这个速度难得啊。

到后面速度降到1.5MB/s，*彳亍吧那我等。*

下下来，7z压缩包占了快2GB。解压之后4个多GB，*不愧是7zip*。

趁解压的时候看看里面的README.txt，使用方法写得很直白：

> HOW TO RUN:
>
> **if you have a NVIDIA gpu:**
>
> **run_nvidia_gpu.bat**
>
> if you want to enable the fast fp16 accumulation (faster for fp16 models with slightly less quality):
>
> run_nvidia_gpu_fast_fp16_accumulation.bat
>
>
> To run it in slow CPU mode:
>
> run_cpu.bat

结果我发现这个README是假的，解压之后只有 `run_nvidia_gpu.bat`

*嗯不是你这脚本，就一行真正干活的*

```bat
.\python_embeded\python.exe -s ComfyUI\main.py --windows-standalone-build
```

那我这还不如用我自己的Python环境呢。

我看了下里面的Python版本：

>\>python -V
>Python 3.13.14

嗯比我的先进一个版本，没事我看看直接运行：

> \>python.exe -s ComfyUI\main.py --windows-standalone-build
> [WARNING] On windows we are currently forcing single GPU mode in ComfyUI due to a Nvidia related issue, if you want to disable this use: --cuda-device all
> Traceback (most recent call last):
>   File "E:\Windows11\0Tools\ComfyUI_windows_portable\ComfyUI\main.py", line 79, in <module>
>     import comfy_aimdo.control
> ModuleNotFoundError: **No module named 'comfy_aimdo'**

好吧直接就报错了，罢了就用内置的Python吧。

运行成功，给位跳转到了http://127.0.0.1:8188/。以上来就给我看了几个模板案例。

我随便点了个<span class="hover-hint">文生图<span class="hover-hint__tooltip"><span class="hint-title">文生图（Text-to-Image）</span>给模型一段文字描述（提示词），它直接生成对应的图片。相对的还有图生图：拿一张图当底，按提示词改风格或补细节。</span></span>的模型，发现需要额外下载模型。

嗯那我得考虑下我要装个啥模型了。

## Anima模型下载

我打算生成二次元为主的图，我刚刚又去B站上看了几个教程，我最终决定用<span class="hover-hint">Anima<span class="hover-hint__tooltip"><span class="hint-title">Anima</span>CircleStone Labs 与 Comfy Org 合作的 20 亿参数文生图模型，专攻二次元角色和插画，原生适配 ComfyUI。实际要下三个文件：主模型、Qwen3-0.6B 文本编码器和 Qwen-Image VAE。</span></span>模型。但是这模型应该有量化的吧？以我用LLM的经验来说的话。我还是再去了解一下吧......

> @DeepSeek *我是新手。现正在用ComfyUI部署本地文生图模型。我希望使用Anima模型。我可以怎么做*

*嗯这默认的深色模式看着有点不舒服，我先去设置里面改成浅色模式先。*

我在WebUI里面找了半天都没找到模型管理在哪，但我想到了我之前用模板提示缺少模型的报错。我去模板里面搜索Anima，还真给我搜到了。要下5GB的模型文件，而且给的链接是<span class="hover-hint">Hugging Face<span class="hover-hint__tooltip"><span class="hint-title">Hugging Face</span>全球最大的开源模型和数据集托管平台，绝大多数模型权重都发在这里。国内直连速度感人，通常改用 hf-mirror 这类镜像站下载。</span></span>的，在国内访问很慢。

那我还是手动下载、手动安装吧。在DeepSeek的提示下，我找到了这个仓库[ComfyUI-AnimaTool](https://github.com/Moeblack/ComfyUI-AnimaTool)。看着还挺高级的，我先Star一手。

然后我就开始了手动安装（在<span class="hover-hint">ComfyUI\custom_nodes<span class="hover-hint__tooltip"><span class="hint-title">custom_nodes（自定义节点目录）</span>ComfyUI 放第三方插件的地方，节点包 clone 到这个目录里，重启 ComfyUI 后才会出现在节点菜单中。本文装的 AnimaTool 和 imgutils 都塞在这里。</span></span>）：

```cmd
git clone https://github.com/Moeblack/ComfyUI-AnimaTool.git
pip install -r ComfyUI-AnimaTool/requirements.txt
```

同时也给内置的Python安装上了依赖。

## 坑1：到底哪个模型

然后就是下载模型了，我去了Hugging Face的镜像站[HF-Mirror](https://hf-mirror.com/)下载模型。

| 文件名                          | 大小    | 标记 | 操作/说明                                                    | 时间          |
| ------------------------------- | ------- | ---- | ------------------------------------------------------------ | ------------- |
| anima-preview.safetensors       | 4.18 GB | xet  | Rename anima-preview.safetensors to split_files/diffusion_models/anima-preview.safetensors | 10 months ago |
| anima-preview2.safetensors      | 4.18 GB | xet  | Upload anima-preview2.safetensors                            | 9 months ago  |
| anima-preview3-base.safetensors | 4.18 GB | xet  | Upload anima-preview3-base.safetensors                       | 8 months ago  |

不是哥们，这啥意思啊，还带重命名的？？

问了下DeepSeek，它说：

> 如果你只是想体验或测试，**直接选用 `anima-preview3-base.safetensors` 就好**，它是预览阶段中训练最充分、效果最成熟的版本。初代和 Preview 2 主要是历史迭代记录，除非有特别的对比需求，否则不必再使用它们。

行，那我下。

## 文生图

等了约20分钟，终于下好了。

| 文件                        | 大小    |
| --------------------------- | ------- |
| anima-preview.safetensors   | 3.89 GB |
| qwen_3_06b_base.safetensors | 1.10 GB |
| qwen_image_vae.safetensors  | 242 MB  |

OK现在重启ComfyUI，然后我在模板中搜索了“anima”，点击了第一个“Anima Anime 文生图生成”。然后我也是啥也没关就直接运行。OK啊成功了，图片渲染出来了。

我想试试将这段<span class="hover-hint">Prompt<span class="hover-hint__tooltip"><span class="hint-title">Prompt（提示词）</span>喂给文生图模型的文字描述，写清主体、风格、构图和画质词，模型就按这段文字出图。同一张图换个写法，效果能差出一条街。</span></span>直接发给豆包生成，看看是什么效果。嗯感觉相差不大。

然后我跟着视频教程，模仿UP的手法边写边改Prompt，弄了一个比较满意的Prompt：

```text
masterpiece, best quality, score_7, score_9, safe,
@banned artist,
1girl, solo, white hair, long hair, red eyes, ahoge, white school uniform, blue miniskirt, white socks, loli, black leather shoes,
sitting on chair, classroom, sunshine, window, dsek,
view from above, looking at viewer,
```

## 图片超分辨率

然后就是<span class="hover-hint">超分<span class="hover-hint__tooltip"><span class="hint-title">超分（Super-Resolution，超分辨率）</span>用模型把低分辨率图放大并补出细节。常见两条路：ESRGAN 这类纯放大模型，或者 UltimateSDUpscale 那种分块重绘、边放大边让扩散模型补纹理。</span></span>图片。之前我做过类似的研究，用的是[SnowLeopard Vision](https://github.com/SnowLeopard-Elysia/SnowLeopard-Vision)附带的[Real-ESRGAN ncnn Vulkan](https://github.com/xinntao/Real-ESRGAN-ncnn-vulkan)进行超分。而在ComfyUI中，按照视频推荐我用的是[ComfyUI_UltimateSDUpscale](https://github.com/ssitu/ComfyUI_UltimateSDUpscale)。

我先在文本转图片的子图中将里面用到的模型提取出来，拉了model,positive,negative,<span class="hover-hint">vae,clip<span class="hover-hint__tooltip"><span class="hint-title">VAE / CLIP</span>生成一张图要几个部件配合：扩散模型出潜空间的噪声图，CLIP（这里实际是文本编码器）把提示词编码成条件，VAE 再把潜空间结果解码成看得见的像素图。</span></span>

### 坑2：搜不到、下错、白下

然后就是下模型了，我让DeepSeek给我推荐模型。它推荐了<span class="hover-hint">Imgutils CDC<span class="hover-hint__tooltip"><span class="hint-title">Imgutils CDC</span>imgutils（deepghs 项目）里的动漫向超分模型，CNN 结构、ESRGAN 系，线条和色块处理得干净但速度很慢。权重是 ONNX 格式，由插件在首次运行时自己从 Hugging Face 下载。</span></span>，然后我就去Hugging Face上搜索，没搜到。我又问，它说：

> 在 Hugging Face 上直接搜不到这几个模型，是因为它们的命名和托管方式各有不同，并非简单的“模型名 = 仓库名”。它们的权重、代码和 ComfyUI 集成往往分散在不同的地方。

嗯好吧，按照它给的仓库名搜索。终于搜到了，下下来然后运行。结果喜提报错。

原因是我下的模型不是 ComfyUI 原生 <span class="hover-hint">UpscaleModelLoader<span class="hover-hint__tooltip"><span class="hint-title">UpscaleModelLoader</span>ComfyUI 的原生节点，负责从模型目录读取 ESRGAN 这类超分权重。它只认 ComfyUI 那套格式，喂 ONNX 或别的框架权重就会直接报错。</span></span> 节点所能直接识别的模型格式。还得额外下节点。

那我下：

```cmd
git clone https://github.com/xiaden/comfyui-imgutils.git
```

然后重启，发现Imgutils Upscale (CDC) 居然没有加载模型选项。

> **首次执行时**，插件会**自动从 Hugging Face Hub 下载 CDC 模型权重**，并缓存到本地。

靠，白下了。

然后我就去下了原生支持的模型：

- danhtran2mind/Real-ESRGAN-Anime-finetuning
- ai-forever/Real-ESRGAN

## 成功，撤离

欸成功了。好的现在是23:24，明天6:50要到田径场升旗。不写了待会早点睡。