---
title: 我用 64 个w作为密码，结果被打脸了
description: 把 ComfyUI 映射到公网时随手试了个密码强度检测器，输进 64 个 w 竟被评为高强度。于是翻查各家工具、研究 Dropbox 的 zxcvbn，再用 RTX 5070 跑 hashcat 实测离线哈希速度，结果比页面假设还高一个数量级。
date: 2026-12-02 00:20:11
category: 安全
readtime: 4
author: ttwe77
tags: 密码安全,zxcvbn,hashcat,GPU算力,离线破解
license: CC BY-NC 4.0
license_url: https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans
updated: 2026-12-02 00:20:11
---
# 我用 64 个w作为密码，结果被打脸了
## 开头
今天一时兴起用[樱花FRP](https://www.natfrp.com/)将我本地的<span class="hover-hint">ComfyUI<span class="hover-hint__tooltip"><span class="hint-title">ComfyUI</span>开源节点式 AI 绘图前端，用连线搭工作流来跑 Stable Diffusion 等模型，常被作为本地文生图、图生图的工作台。</span></span>本地文生图服务映射到了公网供我远程访问。然后在我配置访问密码的时候，我去网上找了几个随机生成Token的网站，生成了一个<span class="hover-hint">高熵Token<span class="hover-hint__tooltip"><span class="hint-title">高熵Token（entropy / access token）</span>熵是衡量随机性的量，熵越高越难猜；Token 是一串用于证明「你有访问权限」的凭证，常见于接口调用和临时授权。合起来指用随机生成的高熵字符串当口令。</span></span>作为访问密码。然后我顺手滑了几下，发现了个密码强度检测器。里面的检测器看起来还像个样子。我就来试了试，嗯我连续输入了64个“w”。嗯很好，被判为高强度的密码。
## 从FRP看到密码
然后我就好奇了其他网站的密码安全检测做得怎么样。于是我又打开几个类似的网站，把那一串 w 复制进去验证。结果有的显示中等强度，有的甚至直接判定为弱密码。然后我就输入了超过100位的密码进那些网页工具，结果它们有的仍然评为弱密码。我就纳闷了为什么这么长的密码还是弱呢，理论上来说从 0 位开始猜，到 100 位，组合空间早已大到足以让<span class="hover-hint">暴力破解<span class="hover-hint__tooltip"><span class="hint-title">暴力破解（brute force）</span>不猜规律，直接把所有可能的字符组合逐个试一遍。耗时取决于两件事：口令的可能组合数，以及每秒能试多少次。</span></span>望而却步。那些网站仍然将我之前那串字符判定为弱密码，即使我换成qwqwqwqwqwqw.....这种重复组合也是。尽管熵很低，哪怕字符排列再单调，只要长度足够，暴力破解的成本依然高得离谱。我觉得这些工具评判得有些片面了，或许它们只是单纯地忽略了长度因素，只盯着字符的重复率不放。毕竟对于普通用户而言，记住一百个 w 确实比记住一个复杂的随机字符串要困难得多。我想如果攻击者知道密码是由重复字符构成的，那攻击者会怎么做呢？在知道你用重复密码的前提下，攻击者可以直接搜索这种结构对应的<span class="hover-hint">子空间<span class="hover-hint__tooltip"><span class="hint-title">子空间（搜索空间子集）</span>所有可能口令构成一个大集合，一旦攻击者知道你的口令是「某个短片段重复若干次」，就只需在这个受限的小集合里穷举，工作量比起全量搜索直接降了几个数量级。</span></span>。
## 调研
我借助AI工具研究了一下密码强度是怎么算出来的。在调研的时候我学到了一些东西，我希望在之后自己做一个属于自己的密码强度检测工具。毕竟，如果连长度这个最基础的维度都被忽略，那所谓的高强度可能只是数字游戏里的自欺欺人罢了。

在我调研的过程中，发现了一个挺有意思的开源项目：来自Dropbox的[zxcvbn](https://github.com/dropbox/zxcvbn)
这个库通过模式匹配来识别密码中的常见弱点，从而给出更贴近真实破解风险的评分和反馈
> 传统检测器试图计算密码有多少种可能，zxcvbn 则试图模拟攻击者会怎样猜这个密码。

它甚至不需要真正运行一次密码破解，就可以通过模式匹配和搜索算法，估算一个有经验的攻击者可能需要尝试多少次。

我很喜欢它的设计，一个优秀的密码强度检测器，不应该只看：
- 密码有多少位。
- 包含多少种字符。
- 是否包含大小写、数字和特殊字符。
它还应该考虑：
- 是否存在重复字符。
- 是否存在重复片段。
- 是否符合键盘排列规律。
- 是否属于常见密码。
- 是否存在明显的生成模式。

就是有个问题，这个仓库最后一次更新在10年前。这让我有些犹豫，毕竟十年未更新的代码，在安全要求日益严格的当下，是否还具备足够的可靠性与时效性，值得进一步考量。

所以我就想自己弄一个基于<span class="hover-hint">zxcvbn<span class="hover-hint__tooltip"><span class="hint-title">zxcvbn</span>Dropbox 开源的密码强度估算库，也是 USENIX Security '16 论文的产物。它不数「字符种类」，而是用模式匹配模拟攻击者的猜测顺序：先试常见密码、词典词、键盘串、重复和日期，再算出一个口令大约要被猜多少次。</span></span>的密码强度检测器。
## 密码强度检测器
在编写代码之前，我先去看了下zxcvbn的[演示demo](https://lowe.github.io/tryzxcvbn/)。它给出了更多指标，也去测试了下一些密码。我尝试往里面输入64个w，结果被判断为弱密码。哎呀居然被打脸了。
罢了，我开始让AI编写代码，制作一个HTML页面用来测试密码强度。我让AI将zxcvbn能显示的都显示了出来。页面加载完成后，我立刻输入了之前那串重复的w进行测试，结果依然被判定为极弱密码。这次就有详细的理由说明为什么被评为极弱了。接着我又试了几个常见的长密码，发现只要带点规律，分数照样低得离谱。看来这玩意儿确实不只是随便糊弄的，而是真在模拟黑客脑子里怎么猜的。
之后我又让AI添加了更多显示的内容，比如熵、长度和字符词。
然后我就被<span class="hover-hint">离线快哈希<span class="hover-hint__tooltip"><span class="hint-title">离线快哈希（fast hash）</span>指 MD5、SHA-1、SHA-256 这类为「快」而设计的摘要算法。拿到泄露的哈希文件后，攻击者可以离线、无速率限制地拿 GPU 疯狂尝试，一秒几百亿次；bcrypt、argon2 这类慢哈希则故意拖慢每次计算。</span></span>的数字给震惊到了，为什么我用了16位随机大小写+数字+特殊符号，显示只需要12天就能破解，明明看着是十六位随机组合，怎么算起来却像是一串随手敲出的弱口令？？于是我就让AI使用<span class="hover-hint">hashcat<span class="hover-hint__tooltip"><span class="hint-title">hashcat</span>开源的多平台密码恢复工具，支持 CPU、GPU（OpenCL / CUDA）加速，附带大量哈希模式。安全审计里常拿它跑 -b 基准测试，看某块显卡每秒能算多少次哈希。</span></span>让AI用我的RTX5070对哈希值开始了真实的暴力破解测试，想亲眼看看它究竟需要多久才能被攻破。实测结果比页面假设高了一个数量级——<span class="hover-hint">MD5<span class="hover-hint__tooltip"><span class="hint-title">MD5（Message Digest 5）</span>1992 年发布的 128 位摘要算法，早已被证明不适合存储密码：既抗不住碰撞，又算得极快，单张 RTX 5070 实测约 5.8×10¹⁰ 次/秒。</span></span> 在 GPU 上竟能跑到每秒近 600 亿次哈希。为了直观对比，我直接嵌入了 RTX 5070 的实测曲线（见下方图表）

<svg xmlns="http://www.w3.org/2000/svg"width="900"height="420"viewBox="0 0 900 420"role="img"aria-label="对数刻度横向柱状图：MD5 GPU 5.86e10，SHA1 GPU 2.07e10，页面假设 1e10，SHA256 GPU 7.52e9，MD5 CPU 8.24e6，bcrypt GPU 7.65e4 次每秒"font-family="'Segoe UI', 'Helvetica Neue', Helvetica, Arial, sans-serif"><!--背景--><rect width="900"height="420"fill="#ffffff"/><!--图例--><g font-size="12"fill="#555"><rect x="207"y="20"width="12"height="12"rx="2"fill="#378ADD"/><text x="225"y="30">RTX 5070实测(hashcat)</text><rect x="395"y="20"width="12"height="12"rx="2"fill="#D85A30"/><text x="413"y="30">页面假设1e10/s</text><rect x="527"y="20"width="12"height="12"rx="2"fill="#888780"/><text x="545"y="30">CPU实测(openssl)</text></g><!--纵向网格线--><g stroke="#ebebeb"stroke-width="1"><line x1="382.9"y1="70"x2="382.9"y2="360"/><line x1="565.7"y1="70"x2="565.7"y2="360"/><line x1="657.1"y1="70"x2="657.1"y2="360"/><line x1="748.6"y1="70"x2="748.6"y2="360"/><line x1="840"y1="70"x2="840"y2="360"/></g><!--横轴--><line x1="200"y1="360"x2="840"y2="360"stroke="#cfcfcf"stroke-width="1"/><!--横轴刻度标签--><g font-size="11"fill="#777"text-anchor="middle"><text x="200"y="380">10⁴</text><text x="382.9"y="380">10⁶</text><text x="565.7"y="380">10⁸</text><text x="657.1"y="380">10⁹</text><text x="748.6"y="380">10¹⁰</text><text x="840"y="380">10¹¹</text></g><!--横轴标题--><text x="520"y="403"font-size="12"fill="#666"text-anchor="middle">哈希次数/秒（对数刻度）</text><!--纵轴标签--><g font-size="13"fill="#333"text-anchor="end"><text x="190"y="98.7">MD5·GPU<tspan fill="#8a8a8a">5.86×10¹⁰</tspan></text><text x="190"y="147">SHA1·GPU<tspan fill="#8a8a8a">2.07×10¹⁰</tspan></text><text x="190"y="195.3">页面假设<tspan fill="#8a8a8a">1×10¹⁰</tspan></text><text x="190"y="243.7">SHA256·GPU<tspan fill="#8a8a8a">7.52×10⁹</tspan></text><text x="190"y="292">MD5·CPU<tspan fill="#8a8a8a">8.24×10⁶</tspan></text><text x="190"y="340.3">bcrypt·GPU<tspan fill="#8a8a8a">7.65×10⁴</tspan></text></g><!--柱条--><g><rect x="200"y="79.2"width="618.8"height="30"rx="4"fill="#378ADD"/><rect x="200"y="127.5"width="577.5"height="30"rx="4"fill="#378ADD"/><rect x="200"y="175.8"width="548.6"height="30"rx="4"fill="#D85A30"/><rect x="200"y="224.2"width="537.3"height="30"rx="4"fill="#378ADD"/><rect x="200"y="272.5"width="266.6"height="30"rx="4"fill="#888780"/><rect x="200"y="320.8"width="80.8"height="30"rx="4"fill="#378ADD"/></g></svg>

这个数据给我吓哭了，原来这个数字还是太保守了吗？于是我就让AI在下方单独放一张卡片，避免误解了离线快哈希的速度。

页面我已经写好并放出来了，点击[链接](https://www.ttwe77.cn/tools/app/passwd/)就可以访问了。
