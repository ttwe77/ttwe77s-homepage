---
title: 校园网到底有没有 AP 隔离？ARP、tcpdump、nginx 三件套实测
description: 从发现校园网AP隔离，到无聊拿一堆设备实测。拿了一堆设备来测试校园网。
date: 2026-12-07 20:52:13
category: 运维
readtime: 12
author: ttwe77
tags: ARP,AP隔离,tcpdump,ICMP,抓包,网络排错
license: CC BY-NC 4.0
license_url: https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans
updated: 2026-12-07 22:50:11
---

# 校园网到底有没有 AP 隔离？ARP、tcpdump、nginx 三件套实测

我刚进大学，来注册的时候就看到好多人在签到处和宿舍门口推销校园卡了。我寻思着我主要是在PC上工作的，想弄一个有线网。于是我就去问推销校园卡的学长，他们说宽带是和校园卡捆绑销售的，月租59。每个月流量有几百GB，宽带下行速度是500Mbps。这个套餐我觉得还是太贵了，在我多方面打听（被忽悠）下就只能确认我们的宿舍只能拉某一家运营商的宽带。

之后我就办了一张校园卡，然后去售后群里叫人来拉网线。来拉网线的人也是外包的学长。我跟他聊了会，听他说干这份兼职赚的挺多，但远不如他们哪些推销校园卡的。

之后我就来测试一下互连。我在我的Windows上开了<span class="hover-hint">Nginx<span class="hover-hint__tooltip"><span class="hint-title">Nginx</span>高性能的开源 HTTP 服务器兼反向代理。本文把它当静态文件服务器用：桌面机上跑一个，别的设备用浏览器访问本机文件，用来验证端口级连通性。</span></span>和<span class="hover-hint">SMB<span class="hover-hint__tooltip"><span class="hint-title">SMB（Server Message Block）</span>Windows 共享文件夹用的协议，默认走 TCP 445 端口。开启后同一网段的其他设备可以像访问本地磁盘一样读写共享目录，本文用它传大文件。</span></span>服务，然后我尝试使用我的手机连接。我的手机连接校园网带WLAN的光猫，然后电脑插上网线。之后我不理解的一点来了，为什么我手机访问不了电脑呢？

在我跟鲸鱼娘（DeepSeek）交流了几轮后，确定了我们校园网有 **<span class="hover-hint">AP隔离<span class="hover-hint__tooltip"><span class="hint-title">AP 隔离（Client Isolation / P2P Block）</span>同一台 AP 下的终端之间禁止直接通信，但仍能各自到达网关和外网，常见于校园网、酒店这类公共 Wi-Fi。关键在于它丢弃的是终端之间的单播帧，网关方向的流量不受影响——本文所有判据都建立在这条定义上。</span></span>**。

然后我就想如果我要设备互联的话，该怎么办呢？不如用 **<span class="hover-hint">Tailscale<span class="hover-hint__tooltip"><span class="hint-title">Tailscale</span>基于 WireGuard 的虚拟组网工具：给每台设备分配固定的 100.x 内网地址，优先在两台设备之间直接打洞；打不通才退回 DERP 中继（全程端到端加密）。控制服务器只负责发公钥和地址，不转发流量。本文用它绕开校园网做手机与 PC 直连。</span></span>** 吧，它<span class="hover-hint">打洞<span class="hover-hint__tooltip"><span class="hint-title">打洞（NAT 穿透 / hole punching）</span>两台设备都躲在 NAT 后面，谁也无法主动连入对方。双方同时向对方 NAT 后估测出的公网地址发包，各自在路由器上留下一条出站记录，隧道于是被打通。对称型 NAT（hard NAT）很难穿过，只能退回中继。</span></span>能力最强。

然后我在我手机和电脑上运行了 **Tailscale** ，用SMB传输大文件。结果欸，打洞成功了，速度很快。

---

之后呢，我就有点好奇。想更深入地研究一下我们校园网的 **AP隔离** 到底是真的还是假的。所以我借助AI工具开始了几小时的调查。

## 结论先放这

**我们的校园网没有启用AP隔离（客户端隔离）。** 同 AP 下的 2.4G 与 5G 客户端之间、无线客户端与有线主机之间，<span class="hover-hint">二层与三层<span class="hover-hint__tooltip"><span class="hint-title">二层 / 三层（数据链路层 / 网络层）</span>OSI 模型的第 2 层管同一广播域内按 MAC 地址转发，ARP 属于这一层；第 3 层管跨网段按 IP 路由，ICMP 属于这一层。二层通不代表三层通，反之亦然，所以要分开验证。</span></span>双向互通，<span class="hover-hint">ICMP<span class="hover-hint__tooltip"><span class="hint-title">ICMP（Internet Control Message Protocol）</span>IP 的配套控制协议，ping 用的就是它的 echo request / echo reply。主机防火墙常把它单独放行或单独拒绝，所以 ICMP 通不等于端口通，ICMP 不通也不等于链路断。</span></span> 丢包 0%，<span class="hover-hint">ARP<span class="hover-hint__tooltip"><span class="hint-title">ARP（Address Resolution Protocol）</span>把 IP 地址解析成 MAC 地址的协议。请求是广播帧（目的地址 ff:ff:ff:ff:ff:ff，发给整个广播域），应答是单播帧（只发给提问的人）。正因为应答是单播，收到应答就可以直接排除客户端隔离。</span></span> 应答全部返回。

我觉得真正值钱的部分不是这个结论，而是**怎么排除假象**。

因为在这套环境里，至少有五种现象会让你误判成"有隔离"。

## 一、先分清三种"隔离"

| 类型                                      | 实现位置              | 表现                      |
| --------------------------------------- | ----------------- | ----------------------- |
| **客户端隔离**（Client Isolation / P2P Block） | AP 丢弃客户端之间的单播帧    | 同 AP 终端互不可达，但网关照常可达     |
| **广播/组播抑制**                             | AP 限制广播洪泛         | 看不到邻居的 ARP / ND，但单播可能正常 |
| **段间隔离**                                | 交换机 VLAN / 网关 ACL | 跨网段不通，同网段正常             |

只有第一种才是通常说的"AP 隔离"。第二、三种如果被当成 AP 隔离，结论会完全跑偏。

<svg xmlns="http://www.w3.org/2000/svg" width="960" height="462" viewBox="0 0 960 462" font-family="'Segoe UI','Microsoft YaHei',system-ui,sans-serif"><rect width="960" height="462" fill="#FFFFFF"/><text x="40" y="32" font-size="15" fill="#2C2C2A" font-weight="500">三种「隔离」各自发生在哪一层</text><text x="40" y="54" font-size="11.5" fill="#5F5E5A">①②标的是「如果开启会断在哪」，不表示当前状态；实测两道都通</text><rect x="40" y="130" width="130" height="112" rx="8" fill="#E6F1FB" stroke="#185FA5" stroke-width="0.7"/><text x="105" y="181" font-size="12.5" fill="#0C447C" font-weight="500" text-anchor="middle">终端 A</text><text x="105" y="198" font-size="9.5" fill="#185FA5" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">10.0.62.197</text><rect x="790" y="130" width="130" height="112" rx="8" fill="#E6F1FB" stroke="#185FA5" stroke-width="0.7"/><text x="855" y="181" font-size="12.5" fill="#0C447C" font-weight="500" text-anchor="middle">终端 B</text><text x="855" y="198" font-size="9.5" fill="#185FA5" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">10.0.3.215</text><line x1="170" y1="154" x2="331.625" y2="154" stroke="#639922" stroke-width="1.6" stroke-linecap="round"/><path d="M338.0,154.0 L331.2,157.1 L331.2,150.9 Z" fill="#639922"/><line x1="602" y1="154" x2="781.625" y2="154" stroke="#639922" stroke-width="1.6" stroke-linecap="round"/><path d="M788.0,154.0 L781.2,157.1 L781.2,150.9 Z" fill="#639922"/><line x1="170" y1="222" x2="331.625" y2="222" stroke="#639922" stroke-width="1.6" stroke-linecap="round"/><path d="M338.0,222.0 L331.2,225.1 L331.2,218.9 Z" fill="#639922"/><line x1="602" y1="222" x2="781.625" y2="222" stroke="#639922" stroke-width="1.6" stroke-linecap="round"/><path d="M788.0,222.0 L781.2,225.1 L781.2,218.9 Z" fill="#639922"/><text x="254" y="142" font-size="10.5" fill="#5F5E5A" text-anchor="middle">单播（ARP 应答）</text><text x="254" y="210" font-size="10.5" fill="#5F5E5A" text-anchor="middle">广播（ARP 请求）</text><rect x="340" y="104" width="260" height="150" rx="10" fill="#EEEDFE" stroke="#534AB7" stroke-width="0.7"/><text x="470" y="128" font-size="12.5" fill="#3C3489" font-weight="500" text-anchor="middle">同一台双频 AP</text><text x="470" y="145" font-size="9" fill="#534AB7" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">00:11:22:66:0d:a4 / :a0</text><text x="470" y="180" font-size="10.5" fill="#534AB7" text-anchor="middle">二层桥接转发</text><text x="470" y="196" font-size="10.5" fill="#534AB7" text-anchor="middle">不做路由，也不做过滤</text><circle cx="632" cy="154" r="10" fill="#FFFFFF" stroke="#A32D2D" stroke-width="1.4"/><text x="632" y="157.8" font-size="10.5" fill="#791F1F" font-weight="700" text-anchor="middle">1</text><text x="650" y="108" font-size="11" fill="#791F1F" font-weight="600">客户端隔离</text><text x="650" y="131" font-size="9.5" fill="#A32D2D">单播帧在这里被丢</text><circle cx="632" cy="222" r="10" fill="#FFFFFF" stroke="#BA7517" stroke-width="1.4"/><text x="632" y="225.8" font-size="10.5" fill="#854F0B" font-weight="700" text-anchor="middle">2</text><text x="650" y="178" font-size="11" fill="#854F0B" font-weight="600">广播 / 组播抑制</text><text x="650" y="200" font-size="9.5" fill="#BA7517">不泛洪，邻居凭空消失</text><line x1="470" y1="254" x2="470" y2="294" stroke="#534AB7" stroke-width="1.3"/><rect x="390" y="294" width="160" height="54" rx="8" fill="#FAFAF7" stroke="#D3D1C7" stroke-width="0.8"/><text x="470" y="316" font-size="11.5" fill="#2C2C2A" font-weight="500" text-anchor="middle">交换机 / 网关</text><text x="470" y="334" font-size="10" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">10.0.0.1</text><line x1="550" y1="321" x2="686" y2="321" stroke="#D3D1C7" stroke-width="1.3"/><line x1="690" y1="290" x2="690" y2="352" stroke="#A32D2D" stroke-width="2" stroke-dasharray="5 3"/><circle cx="690" cy="321" r="10" fill="#FFFFFF" stroke="#A32D2D" stroke-width="1.4"/><text x="690" y="324.8" font-size="10.5" fill="#791F1F" font-weight="700" text-anchor="middle">3</text><text x="706" y="311" font-size="11" fill="#791F1F" font-weight="600">段间隔离</text><text x="706" y="325" font-size="9.5" fill="#A32D2D" font-family="ui-monospace,Consolas,monospace">VLAN / ACL</text><rect x="790" y="294" width="130" height="54" rx="8" fill="#FAFAF7" stroke="#D3D1C7" stroke-width="0.8"/><text x="855" y="316" font-size="11.5" fill="#5F5E5A" font-weight="500" text-anchor="middle">另一个网段</text><text x="855" y="334" font-size="9.5" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">10.131.x.x</text><rect x="40" y="376" width="880" height="66" rx="10" fill="#EAF3DE" stroke="#3B6D11" stroke-width="0.7" stroke-dasharray="4 3"/><text x="58" y="400" font-size="11" fill="#27500A" font-weight="500">本机实测：两条道都通（arping 4/4、ICMP 0% 丢包），①②都不存在；③ 不适用 —— 全部在同一 /18 内。</text><text x="58" y="422" font-size="10.5" fill="#3B6D11">只有 ① 是通常说的「AP 隔离」。把 ② 或 ③ 的现场当成 ①，就是这篇反复掉进去的坑。</text></svg>

## 二、测试环境

要测试的话，首先需要搭建测试环境。思路就是在校园网下放很多设备，让它们互相访问。这样就能看出来网络是否有 **AP隔离** 了。

我看了看附近我有的设备。嗯一台装有 **<span class="hover-hint">Kali<span class="hover-hint__tooltip"><span class="hint-title">Kali Linux</span>基于 Debian 的渗透测试发行版，预装 arping、tcpdump、nmap 等网络工具。本文拿它当测试笔记本，有线网卡和无线网卡同时挂在校园网里。</span></span>** 系统的笔记本电脑，我正在用的 **Windows11** 台式电脑和一台装有 **<span class="hover-hint">OpenWRT<span class="hover-hint__tooltip"><span class="hint-title">OpenWrt</span>面向路由器的开源 Linux 发行版，用 opkg 装包、用 uci 改配置，可以刷在 x86 小主机或家用路由器上。默认的 SSH 服务端是 dropbear，不是 OpenSSH。</span></span>** 系统的<span class="hover-hint">软路由<span class="hover-hint__tooltip"><span class="hint-title">软路由</span>拿普通 x86 小主机或开发板跑路由系统（OpenWrt、RouterOS 等），靠软件转发代替专用硬件路由器。好处是性能可换、插件随便装，本文这台就是 OpenWrt。</span></span>。

嗯我还是希望设备能够再多一点，所以我就把我舍友的手机给“**借**”过来了。

> *读书人的事，能算偷么？*
>
> ——《孔乙己》@鲁迅

这是我搭建的测试环境的网络拓扑图：

<svg xmlns="http://www.w3.org/2000/svg"width="960"height="520"viewBox="0 0 960 520"font-family="'Segoe UI','Microsoft YaHei',system-ui,sans-serif"><rect width="960"height="520"fill="#FFFFFF"/><text x="40"y="30"font-size="15"font-weight="500"fill="#2C2C2A">校园网AP隔离测试拓扑·2026-12-01</text><rect x="40"y="46"width="880"height="314"rx="16"fill="#F8FBFE"stroke="#B5D4F4"stroke-width="0.8"/><text x="60"y="70"font-size="13"font-weight="500"fill="#185FA5">校园网10.0.0.0/18</text><rect x="380"y="150"width="180"height="88"rx="8"fill="#EEEDFE"stroke="#534AB7"stroke-width="0.6"/><text x="470"y="172"text-anchor="middle"font-size="13"font-weight="500"fill="#3C3489">无线AP（双频）</text><text x="470"y="196"text-anchor="middle"font-size="11.5"fill="#534AB7"font-family="ui-monospace,Consolas,monospace">AP-01·2.4G·ch11</text><text x="470"y="218"text-anchor="middle"font-size="11.5"fill="#534AB7"font-family="ui-monospace,Consolas,monospace">AP-01_5G·5G</text><rect x="380"y="280"width="180"height="58"rx="8"fill="#E6F1FB"stroke="#185FA5"stroke-width="0.6"/><text x="470"y="302"text-anchor="middle"font-size="13"font-weight="500"fill="#0C447C">校园网网关</text><text x="470"y="322"text-anchor="middle"font-size="12"fill="#185FA5"font-family="ui-monospace,Consolas,monospace">10.0.0.1</text><line x1="470"y1="238"x2="470"y2="278"stroke="#534AB7"stroke-width="1.6"/><rect x="70"y="140"width="180"height="74"rx="8"fill="#EAF3DE"stroke="#3B6D11"stroke-width="0.6"/><text x="160"y="160"text-anchor="middle"font-size="13"font-weight="500"fill="#27500A">Android测试机</text><text x="160"y="180"text-anchor="middle"font-size="12"fill="#3B6D11"font-family="ui-monospace,Consolas,monospace">10.0.3.215</text><text x="160"y="200"text-anchor="middle"font-size="11"fill="#5F5E5A">2.4G客户端（随机MAC）</text><line x1="250"y1="177"x2="378"y2="180"stroke="#639922"stroke-width="1.8"/><text x="314"y="168"text-anchor="middle"font-size="11"fill="#3B6D11">4/4·6–144ms</text><rect x="70"y="250"width="180"height="74"rx="8"fill="#E6F1FB"stroke="#185FA5"stroke-width="0.6"/><text x="160"y="270"text-anchor="middle"font-size="13"font-weight="500"fill="#0C447C">本机WLAN</text><text x="160"y="290"text-anchor="middle"font-size="12"fill="#185FA5"font-family="ui-monospace,Consolas,monospace">10.0.27.180</text><text x="160"y="310"text-anchor="middle"font-size="11"fill="#5F5E5A">5G客户端</text><line x1="250"y1="287"x2="378"y2="222"stroke="#639922"stroke-width="1.8"/><text x="300"y="243"text-anchor="middle"font-size="11"fill="#3B6D11">4/4·4–45ms</text><rect x="690"y="140"width="180"height="74"rx="8"fill="#EAF3DE"stroke="#3B6D11"stroke-width="0.6"/><text x="780"y="160"text-anchor="middle"font-size="13"font-weight="500"fill="#27500A">Kali wlan0</text><text x="780"y="180"text-anchor="middle"font-size="12"fill="#3B6D11"font-family="ui-monospace,Consolas,monospace">10.0.62.197</text><text x="780"y="200"text-anchor="middle"font-size="11"fill="#5F5E5A">5G客户端</text><line x1="688"y1="177"x2="562"y2="180"stroke="#639922"stroke-width="1.8"/><text x="625"y="168"text-anchor="middle"font-size="11"fill="#3B6D11">10/10·4.7–87ms</text><rect x="690"y="250"width="180"height="74"rx="8"fill="#EAF3DE"stroke="#3B6D11"stroke-width="0.6"/><text x="780"y="270"text-anchor="middle"font-size="13"font-weight="500"fill="#27500A">Kali eth0</text><text x="780"y="290"text-anchor="middle"font-size="12"fill="#3B6D11"font-family="ui-monospace,Consolas,monospace">10.0.4.159</text><text x="780"y="310"text-anchor="middle"font-size="11"fill="#5F5E5A">有线·1G</text><line x1="688"y1="287"x2="562"y2="305"stroke="#639922"stroke-width="1.8"/><text x="625"y="322"text-anchor="middle"font-size="11"fill="#3B6D11">5/5·5–102ms</text><rect x="80"y="378"width="540"height="112"rx="14"fill="#FAFAF7"stroke="#D3D1C7"stroke-width="0.6"stroke-dasharray="5 3"/><text x="98"y="400"font-size="12"fill="#5F5E5A">实验LAN 10.1.0.0/24</text><rect x="120"y="412"width="180"height="66"rx="8"fill="#E6F1FB"stroke="#185FA5"stroke-width="0.6"/><text x="210"y="432"text-anchor="middle"font-size="12.5"font-weight="500"fill="#0C447C">本机以太网</text><text x="210"y="451"text-anchor="middle"font-size="12"fill="#185FA5"font-family="ui-monospace,Consolas,monospace">10.1.0.44</text><text x="210"y="468"text-anchor="middle"font-size="11"fill="#5F5E5A">板载 2.5G 网卡</text><rect x="380"y="412"width="180"height="66"rx="8"fill="#E1F5EE"stroke="#0F6E56"stroke-width="0.6"/><text x="470"y="432"text-anchor="middle"font-size="12.5"font-weight="500"fill="#085041">OpenWrt软路由</text><text x="470"y="451"text-anchor="middle"font-size="11.5"fill="#0F6E56"font-family="ui-monospace,Consolas,monospace">br-lan 10.1.0.10</text><text x="470"y="468"text-anchor="middle"font-size="11.5"fill="#0F6E56"font-family="ui-monospace,Consolas,monospace">eth1 10.0.63.193</text><line x1="302"y1="445"x2="378"y2="445"stroke="#639922"stroke-width="1.8"/><line x1="470"y1="412"x2="470"y2="340"stroke="#888780"stroke-width="1.6"stroke-dasharray="4 3"/><text x="480"y="372"font-size="11"fill="#5F5E5A">WAN上行</text><rect x="660"y="386"width="240"height="100"rx="10"fill="#FFFFFF"stroke="#D3D1C7"stroke-width="0.6"/><line x1="676"y1="410"x2="714"y2="410"stroke="#639922"stroke-width="1.8"/><text x="724"y="414"font-size="11.5"fill="#2C2C2A">实测双向互通</text><line x1="676"y1="440"x2="714"y2="440"stroke="#888780"stroke-width="1.6"stroke-dasharray="4 3"/><text x="724"y="444"font-size="11.5"fill="#2C2C2A">经路由/上行，非直连</text><text x="676"y="470"font-size="11"fill="#5F5E5A">TTL=64表示未经过路由器</text><text x="80"y="510"font-size="11"fill="#888780">注：10.0.34.229（F0:11:22:BA:06:39）测试期间处于休眠，ARP 1/4、ICMP 0/10，未纳入判定。</text></svg>

| 设备            | 接口    | 地址                 | 说明                       |
| ------------- | ----- | ------------------ | ------------------------ |
| 本机 Windows 11 | 以太网   | `10.1.0.44/24`   | 网关 `10.1.0.10`（另一台软路由） |
| 本机 Windows 11 | WLAN  | `10.0.27.180/18` | SSID `AP-01_5G`          |
| Kali          | eth0  | `10.0.4.159/18`  | 有线 1000M                 |
| Kali          | wlan0 | `10.0.62.197/18` | SSID `AP-01_5G`          |
| Android测试机  | wlan0 | `10.0.3.215/18`  | SSID `AP-01`，2.4G，ch11   |

AP 的两套射频：

```
5G    SSID AP-01_5G   BSSID 00:11:22:66:0d:a4   5240 MHz
2.4G  SSID AP-01      BSSID 00:11:22:66:0d:a0   2462 MHz / ch11
```

两个 <span class="hover-hint">BSSID<span class="hover-hint__tooltip"><span class="hint-title">BSSID（Basic Service Set Identifier）</span>一个 Wi-Fi 射频（SSID + 频段）的 MAC 地址。同一个 SSID 的 2.4G 和 5G 各有一个 BSSID，所以两个只差最后一两位的 BSSID，基本可判定是同一台双频 AP。</span></span> 只差最后一位，判定为同一台双频 AP。

> *啊我才知道网络拓补的拓补其实是不规范的写法，正确的是网络拓扑*
>
> *我记得我那本《计算机网络》里面是这么写的啊？？*

## 三、分步骤实测

### 步骤 0：开权限，让远端机器接受我

后面所有测试都要在我这台Windows和远端机器上跑：**先有控制权限，才谈得上调试**。

一台 Kali、一台软路由，我以为五分钟能解决，实际耗掉一个小时，而且错得很有教育意义。

#### 0.1 先确认路通不通

```bash
ssh -o BatchMode=yes -o ConnectTimeout=6 kali-laptop 'echo OK'
```

```text
user@kali-laptop: Permission denied (publickey,password).
```

嗯，别名解析正常、22 端口可达、sshd 活着。剩下的只是凭据问题。

#### 0.2 Kali：OpenSSH，一次就通

生成一把临时测试密钥，不碰我已有的密钥：

```bash
ssh-keygen -t ed25519 -f .ssh_tmp/id_ed25519_tmp -N "" -C "temp-access" -q
```

服务端追加这一行，带来源限制和过期时间：

```text
from="100.88.11.22",expiry-time="20261205",no-agent-forwarding,no-port-forwarding,no-X11-forwarding ssh-ed25519 AAAAC3... temp-access
```

OK，一次通过。

`expiry-time` 是 OpenSSH 8.2 之后支持的扩展，写进 `authorized_keys` 就到期自动失效，不用靠人记。

**但这里埋了个雷。** 我打命令的时候手滑加了个 **sudo**，`~` 已经从 `/home/user` 变成 `/root`，钥匙落进了 `/root/.ssh/authorized_keys`。等价的代价是：顺手把自己的权限从普通用户提到了 **root**。

#### 0.3 软路由：dropbear 是另一套逻辑

同一把钥匙、同样的写法，到软路由上就死活不通：

```text
root@10.1.0.10: Permission denied (publickey,password).
```

我列了三个假设，验证下来没一个说到点上：

| 假设 | 怎么验证 | 结果 |
| --- | --- | --- |
| `expiry-time` 不被支持 | 查 dropbear 版本特性 | 确实不支持，但不是这次的原因 |
| ed25519 密钥版本太老 | `dropbear -V` 得到 `v2024.86` | 错，2019.78 之后都支持 |
| `from=` 里的 IP 写错 | 服务端日志打印来源 | 错，来源就是 `10.1.0.44` |

中间我还专门换了一把 RSA 算法的密钥备用，理由是"老 dropbear 只认 RSA"。纯猜测，换完照样不通。

#### 0.4 一句日志解决全部问题

然后我就去看了下日志：

```bash
logread | grep -i dropbear | tail
```

```text
dropbear[21429]: Child connection from 10.1.0.44:28304
dropbear[21429]: Bad public key options at /etc/dropbear/authorized_keys:1
```

结果两件事：

1. **它读的是 `/etc/dropbear/authorized_keys`**，不是 `~/.ssh/authorized_keys`。前面所有写进 `~/.ssh` 的操作，它压根没打开过。
2. 报的是 **`Bad public key options`**，不是 `key not found`。意思是"这行我看懂了，但选项解析失败"，于是整行被当作无效跳过。

之前在 OpenSSH 上完全合法，但现在在 <span class="hover-hint">dropbear<span class="hover-hint__tooltip"><span class="hint-title">dropbear</span>路由器上常见的轻量 SSH 服务端，静态链接后只有一百多 KB，OpenWrt 默认就用它。功能集比 OpenSSH 小，配置走 UCI 而不是 sshd_config，公钥读的是 /etc/dropbear/authorized_keys。本文的坑就在于它不认 OpenSSH 那套 authorized_keys 选项写法。</span></span> 上解析不了。**通与不通之间，差的只是那个选项。**

#### 0.5 用第二个实例做对照

为确认不是二进制本身的问题，我另起一个 dropbear：

```bash
/usr/sbin/dropbear -E -F -p 2299 -P /tmp/dbg.pid > /tmp/dbg.log 2>&1 &
```

同一个文件、同一个二进制，2299 上两种密钥都能过：

```text
$ ssh -p 2299 -i id_ed25519_tmp root@10.1.0.10 'echo OK'
OK
```

回到 22 端口，把选项全去掉，只留裸公钥：

```text
ssh-ed25519 AAAAC3... temp-ed
ssh-rsa AAAAB3... temp-rsa
```

```text
PORT22_OK
PORT22_RSA_OK
```

结论：不是版本、不是算法、不是来源 IP，就是那一行选项。

<svg xmlns="http://www.w3.org/2000/svg" width="960" height="500" viewBox="0 0 960 500" font-family="'Segoe UI','Microsoft YaHei',system-ui,sans-serif"><rect width="960" height="500" fill="#FFFFFF"/><text x="40" y="32" font-size="15" fill="#2C2C2A" font-weight="500">同一把 ed25519 密钥，两个 sshd 读的不是同一个文件</text><text x="40" y="54" font-size="11.5" fill="#5F5E5A">Kali 一次通过、软路由怎么都不通：差别不在密钥，在「去哪个路径找钥匙」和「认不认选项」</text><rect x="360" y="76" width="240" height="64" rx="10" fill="#FAFAF7" stroke="#D3D1C7" stroke-width="0.9"/><text x="480" y="99" font-size="12.5" fill="#2C2C2A" font-weight="500" text-anchor="middle">本机 Windows</text><text x="480" y="118" font-size="9.5" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">ssh -i .ssh_tmp/id_ed25519_tmp</text><text x="480" y="133" font-size="9" fill="#888780" text-anchor="middle">同一把私钥</text><line x1="400" y1="140" x2="256.117" y2="182.206" stroke="#639922" stroke-width="1.5" stroke-linecap="round"/><path d="M250.0,184.0 L255.7,179.1 L257.4,185.0 Z" fill="#639922"/><rect x="40" y="184" width="420" height="224" rx="10" fill="#FBFDF9" stroke="#3B6D11" stroke-width="0.8"/><text x="60" y="210" font-size="13" fill="#27500A" font-weight="600">Kali · OpenSSH</text><rect x="334" y="196" width="106" height="22" rx="11.0" fill="#EAF3DE" stroke="#3B6D11" stroke-width="0.8"/><text x="387" y="210.6" font-size="10" fill="#27500A" font-weight="500" text-anchor="middle">认这套写法</text><text x="60" y="238" font-size="9.5" fill="#888780">读取路径</text><text x="112" y="238" font-size="10.5" fill="#27500A" font-weight="500" font-family="ui-monospace,Consolas,monospace">/root/.ssh/authorized_keys</text><text x="60" y="258" font-size="9.5" fill="#5F5E5A">为什么会落到 /root：当时 sudo su 之后才粘命令，~ 已经不是 /home/user。</text><rect x="60" y="280" width="380" height="58" rx="7" fill="#FFFFFF" stroke="#D3D1C7" stroke-width="0.7"/><text x="72" y="300" font-size="9.2" fill="#2C2C2A" font-family="ui-monospace,Consolas,monospace">from="100.88.11.22",expiry-time="20261205",</text><text x="72" y="315" font-size="9.2" fill="#2C2C2A" font-family="ui-monospace,Consolas,monospace">no-agent-forwarding,no-port-forwarding,...</text><text x="72" y="330" font-size="9.2" fill="#2C2C2A" font-family="ui-monospace,Consolas,monospace">ssh-ed25519 AAAAC3... temp-access</text><path d="M61.0,351.5 L65.0,355.8 L71.0,348.0" fill="none" stroke="#3B6D11" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><text x="78" y="356" font-size="10.5" fill="#27500A" font-weight="500">ssh 'echo OK' → OK，一次就通</text><text x="60" y="376" font-size="9.5" fill="#5F5E5A">代价：为了图省事，权限从普通用户顺手提成了 root；好在 expiry-time 真生效，七天后</text><text x="60" y="390" font-size="9.5" fill="#5F5E5A">自动失效。</text><line x1="560" y1="140" x2="703.883" y2="182.206" stroke="#BA7517" stroke-width="1.5" stroke-linecap="round"/><path d="M710.0,184.0 L702.6,185.0 L704.3,179.1 Z" fill="#BA7517"/><rect x="500" y="184" width="420" height="224" rx="10" fill="#FFFDF8" stroke="#BA7517" stroke-width="0.8"/><text x="520" y="210" font-size="13" fill="#854F0B" font-weight="600">软路由 · dropbear</text><rect x="804" y="196" width="96" height="22" rx="11.0" fill="#FAEEDA" stroke="#BA7517" stroke-width="0.8"/><text x="852" y="210.6" font-size="10" fill="#854F0B" font-weight="500" text-anchor="middle">解析失败</text><text x="520" y="238" font-size="9.5" fill="#888780">读取路径</text><text x="572" y="238" font-size="10.5" fill="#854F0B" font-weight="500" font-family="ui-monospace,Consolas,monospace">/etc/dropbear/authorized_keys</text><text x="520" y="258" font-size="9.5" fill="#5F5E5A">钥匙写进了 ~/.ssh/authorized_keys —— 它从头到尾没打开过那个文件。</text><rect x="520" y="280" width="380" height="46" rx="7" fill="#FFFFFF" stroke="#D3D1C7" stroke-width="0.7"/><text x="532" y="300" font-size="9.2" fill="#2C2C2A" font-family="ui-monospace,Consolas,monospace">dropbear[21429]: Child connection from</text><text x="532" y="316" font-size="9.2" fill="#791F1F" font-family="ui-monospace,Consolas,monospace">Bad public key options at ...:1</text><line x1="521" y1="339" x2="531" y2="349" stroke="#A32D2D" stroke-width="2" stroke-linecap="round"/><line x1="521" y1="349" x2="531" y2="339" stroke="#A32D2D" stroke-width="2" stroke-linecap="round"/><text x="538" y="348" font-size="10" fill="#791F1F" font-weight="500">整行被判无效跳过，不是 key not found</text><text x="520" y="368" font-size="9.5" fill="#5F5E5A">from= 后面再跟一串 no-*-forwarding，OpenSSH 合法，dropbear 解析不了。</text><text x="520" y="400" font-size="9.5" fill="#5F5E5A">去掉选项只留裸公钥，22 端口立刻通。</text><rect x="40" y="428" width="880" height="58" rx="8" fill="#FAFAF7" stroke="#D3D1C7" stroke-width="0.7" stroke-dasharray="4 3"/><text x="58" y="450" font-size="10" fill="#2C2C2A">同一个 from= 字段，两种失败：OpenSSH 是「读懂了，但来源不符」；dropbear 是「连选项都解析不了」，整行作废。</text><text x="58" y="470" font-size="10" fill="#5F5E5A">客户端看到的却是同一句 Permission denied —— 所以只能看服务端日志，猜是没有用的。</text></svg>

#### 0.6 回退

主打一个搜打撤，打完之后还得撤：

```bash
# OpenSSH：有 expiry-time 兜底，但最好还是手动删
sed -i '/temp-access/d' /root/.ssh/authorized_keys

# dropbear：没有过期机制，只能手动
sed -i '/temp-/d' /etc/dropbear/authorized_keys
```

dropbear 不认 `expiry-time`，所以那串字符写在 `authorized_keys` 里既不报错也不生效。

然后就有了一把"以为七天失效、实际永久有效"的 root 密钥。

*这好吗？这不好*

___

OK啊，权限打通了。接下来是真正的测试。

第一件要做的事，是搞清楚本机到底从哪个口出去。

### 步骤 1：先确认本机从哪个口出去

这一步最容易被跳过，也最容易埋雷。因为我的 Windows11 台式机是**双栈**的（有线接在软路由后面，WiFi 又直连校园网）。

```powershell
Get-NetRoute -AddressFamily IPv4 |
  Where-Object { $_.DestinationPrefix -like "10.0*" -or $_.DestinationPrefix -eq "0.0.0.0/0" } |
  Select-Object DestinationPrefix, NextHop, InterfaceAlias, RouteMetric
```

输出：

```text
DestinationPrefix  NextHop     InterfaceAlias  RouteMetric
10.0.63.255/32     0.0.0.0     WLAN            256
10.0.27.180/32     0.0.0.0     WLAN            256
10.0.0.0/18        0.0.0.0     WLAN            256
0.0.0.0/0          10.0.0.1    WLAN            0
0.0.0.0/0          10.1.0.10   以太网          0
```

`10.0.0.0/18` 是 WLAN 的**直连路由**，优先级高于两条默认路由。

就是说：**只要 WiFi 连着，访问 `10.0.x` 就完全绕过那台软路由**。

我最初测的时候 WiFi 没连，走的是软路由，`TTL=63`；WiFi 连上之后同一个目标变成 `TTL=64`、1 跳。同一个命令两个结果，不是网络变了，是我自己的路由变了。

<svg xmlns="http://www.w3.org/2000/svg" width="960" height="416" viewBox="0 0 960 416" font-family="'Segoe UI','Microsoft YaHei',system-ui,sans-serif"><rect width="960" height="416" fill="#FFFFFF"/><text x="40" y="32" font-size="15" fill="#2C2C2A" font-weight="500">同一个 10.0.x 目标，两条路径、两个 TTL</text><text x="40" y="54" font-size="11.5" fill="#5F5E5A">WiFi 连不连，决定走直连路由还是绕软路由 —— 结论的适用范围也跟着变</text><rect x="40" y="70" width="880" height="138" rx="10" fill="#FAFAF7" stroke="#D3D1C7" stroke-width="0.8"/><text x="58" y="92" font-size="9.5" fill="#888780">Get-NetRoute 输出（节选）</text><text x="64" y="112" font-size="8.2" fill="#888780" font-family="ui-monospace,Consolas,monospace">DestinationPrefix</text><text x="214" y="112" font-size="8.2" fill="#888780" font-family="ui-monospace,Consolas,monospace">NextHop</text><text x="360" y="112" font-size="8.2" fill="#888780" font-family="ui-monospace,Consolas,monospace">InterfaceAlias</text><text x="470" y="112" font-size="8.2" fill="#888780" font-family="ui-monospace,Consolas,monospace">Metric</text><rect x="54" y="119" width="852" height="24" rx="5" fill="#E6F1FB"/><text x="64" y="134" font-size="10.5" fill="#0C447C" font-weight="500" font-family="ui-monospace,Consolas,monospace">10.0.0.0/18</text><text x="214" y="134" font-size="10.5" fill="#0C447C" font-family="ui-monospace,Consolas,monospace">0.0.0.0</text><text x="364" y="134" font-size="10.5" fill="#0C447C">WLAN</text><text x="470" y="134" font-size="10.5" fill="#0C447C" font-family="ui-monospace,Consolas,monospace">256</text><text x="640" y="134" font-size="10" fill="#0C447C" font-weight="500">← 直连路由，最长前缀优先，压过两条默认路由</text><text x="64" y="162" font-size="10.5" fill="#5F5E5A" font-weight="500" font-family="ui-monospace,Consolas,monospace">0.0.0.0/0</text><text x="214" y="162" font-size="10.5" fill="#5F5E5A" font-family="ui-monospace,Consolas,monospace">10.0.0.1</text><text x="364" y="162" font-size="10.5" fill="#5F5E5A">WLAN</text><text x="470" y="162" font-size="10.5" fill="#5F5E5A" font-family="ui-monospace,Consolas,monospace">0</text><text x="64" y="190" font-size="10.5" fill="#5F5E5A" font-weight="500" font-family="ui-monospace,Consolas,monospace">0.0.0.0/0</text><text x="214" y="190" font-size="10.5" fill="#5F5E5A" font-family="ui-monospace,Consolas,monospace">10.1.0.10</text><text x="364" y="190" font-size="10.5" fill="#5F5E5A">以太网</text><text x="470" y="190" font-size="10.5" fill="#5F5E5A" font-family="ui-monospace,Consolas,monospace">0</text><text x="40" y="246" font-size="11" fill="#854F0B" font-weight="600">WiFi 未连</text><text x="40" y="262" font-size="9.5" fill="#5F5E5A">只能走默认路由</text><rect x="170" y="228" width="190" height="46" rx="8" fill="#FFFDF8" stroke="#BA7517" stroke-width="0.7"/><text x="265" y="248" font-size="10.5" fill="#854F0B" font-weight="500" text-anchor="middle">本机 以太网 10.1.0.44</text><text x="265" y="264" font-size="9" fill="#5F5E5A" text-anchor="middle">板载 2.5G 网卡</text><line x1="360" y1="251" x2="401.625" y2="251" stroke="#BA7517" stroke-width="1.4" stroke-linecap="round"/><path d="M408.0,251.0 L401.2,254.1 L401.2,247.9 Z" fill="#BA7517"/><rect x="410" y="228" width="190" height="46" rx="8" fill="#FAEEDA" stroke="#BA7517" stroke-width="0.7"/><text x="505" y="248" font-size="10.5" fill="#854F0B" font-weight="500" text-anchor="middle">OpenWrt 软路由</text><text x="505" y="264" font-size="8.8" fill="#BA7517" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">10.1.0.10 → 10.0.63.193</text><line x1="600" y1="251" x2="641.625" y2="251" stroke="#BA7517" stroke-width="1.4" stroke-linecap="round"/><path d="M648.0,251.0 L641.2,254.1 L641.2,247.9 Z" fill="#BA7517"/><rect x="650" y="228" width="190" height="46" rx="8" fill="#E6F1FB" stroke="#185FA5" stroke-width="0.7"/><text x="745" y="248" font-size="10.5" fill="#0C447C" font-weight="500" text-anchor="middle">目标 10.0.3.215</text><text x="745" y="264" font-size="9" fill="#5F5E5A" text-anchor="middle">手机 · 2.4G</text><rect x="852" y="237" width="68" height="28" rx="14.0" fill="#FAEEDA" stroke="#BA7517" stroke-width="0.8"/><text x="886" y="254.6" font-size="10" fill="#854F0B" font-weight="500" text-anchor="middle">TTL 63</text><text x="40" y="326" font-size="11" fill="#27500A" font-weight="600">WiFi 已连</text><text x="40" y="342" font-size="9.5" fill="#5F5E5A">直连路由优先</text><rect x="170" y="308" width="190" height="46" rx="8" fill="#EAF3DE" stroke="#3B6D11" stroke-width="0.7"/><text x="265" y="328" font-size="10.5" fill="#27500A" font-weight="500" text-anchor="middle">本机 WLAN 10.0.27.180</text><text x="265" y="344" font-size="9" fill="#5F5E5A" text-anchor="middle">SSID AP-01_5G</text><line x1="360" y1="331" x2="401.625" y2="331" stroke="#639922" stroke-width="1.4" stroke-linecap="round"/><path d="M408.0,331.0 L401.2,334.1 L401.2,327.9 Z" fill="#639922"/><rect x="410" y="308" width="190" height="46" rx="8" fill="#EEEDFE" stroke="#534AB7" stroke-width="0.7"/><text x="505" y="328" font-size="10.5" fill="#3C3489" font-weight="500" text-anchor="middle">AP 00:11:22:66:0d:a4</text><text x="505" y="344" font-size="9" fill="#534AB7" text-anchor="middle">二层桥接，不做路由</text><line x1="600" y1="331" x2="641.625" y2="331" stroke="#639922" stroke-width="1.4" stroke-linecap="round"/><path d="M648.0,331.0 L641.2,334.1 L641.2,327.9 Z" fill="#639922"/><rect x="650" y="308" width="190" height="46" rx="8" fill="#E6F1FB" stroke="#185FA5" stroke-width="0.7"/><text x="745" y="328" font-size="10.5" fill="#0C447C" font-weight="500" text-anchor="middle">目标 10.0.3.215</text><text x="745" y="344" font-size="9" fill="#5F5E5A" text-anchor="middle">手机 · 2.4G</text><rect x="852" y="317" width="68" height="28" rx="14.0" fill="#EAF3DE" stroke="#3B6D11" stroke-width="0.8"/><text x="886" y="334.6" font-size="10" fill="#27500A" font-weight="500" text-anchor="middle">TTL 64</text><text x="40" y="398" font-size="10.5" fill="#5F5E5A">两条路径都通，但 TTL 差 1、跳数差 1。同一个目标两次测出不同数字时，先查自己的路由表，再怀疑网络。</text></svg>

### 步骤 2：确认两端到底在哪个 AP、哪个频段

Windows：

```powershell
netsh wlan show interfaces | Select-String "SSID|BSSID"
```

```text
SSID      : AP-01_5G
AP BSSID  : 00:11:22:66:0d:a4
```

Kali：

```bash
iw dev wlan0 link
```

```text
Connected to 00:11:22:66:0d:a4 (on wlan0)
	signal: -42 dBm
	rx bitrate: 2041.6 MBit/s 160MHz HE-MCS 11 HE-NSS 2
	tx bitrate: 1.0 MBit/s
```

手机（走 <span class="hover-hint">adb<span class="hover-hint__tooltip"><span class="hint-title">adb（Android Debug Bridge）</span>安卓官方调试工具。手机用 USB 连上电脑并打开 USB 调试后，可以在电脑上执行 adb shell 里的命令，查 IP、看 Wi-Fi 状态都不用装额外 App。</span></span>，不需要装任何 App）：

```bash
adb shell cmd wifi status | grep -iE "SSID|BSSID"
```

```text
SSID: "AP-01", BSSID: 00:**:**:**:0d:a0, Wi-Fi standard: 6,
RSSI: -54, Link speed: 286Mbps, Frequency: 2462MHz
```

到这里确认：**手机在 2.4G 频段，Kali 和本机在 5G 频段，是同一台 AP**。跨频段互访是比同频互访更硬的证据——如果 AP 做了隔离，跨频段通常也会被一起挡掉。

### 步骤 3：用 ARP 做第一道判定

这是整篇文章的核心判据，值得单独说明。

看过 **计网** 的都知道：ARP 请求是**广播**帧，ARP 应答是**单播**帧。如果 AP 开了客户端隔离，广播可能照常转发，但**应答的单播会被丢弃**。所以只要收到 ARP 回复，就可以直接排除客户端隔离。

这比 ping 干净得多，因为它一般不会被防火墙干掉。

<svg xmlns="http://www.w3.org/2000/svg" width="960" height="468" viewBox="0 0 960 468" font-family="'Segoe UI','Microsoft YaHei',system-ui,sans-serif"><rect width="960" height="468" fill="#FFFFFF"/><text x="40" y="32" font-size="15" fill="#2C2C2A" font-weight="500">ARP 判据：请求是广播，应答是单播</text><text x="40" y="54" font-size="11.5" fill="#5F5E5A">客户端隔离的定义是「丢弃客户端之间的单播帧」，所以会被丢掉的一定是第二跳</text><rect x="40" y="74" width="440" height="348" rx="10" fill="#FBFDF9" stroke="#3B6D11" stroke-width="0.8"/><text x="60" y="100" font-size="12.5" fill="#27500A" font-weight="600">没开隔离：应答穿过去了</text><rect x="358" y="84" width="102" height="22" rx="11.0" fill="#EAF3DE" stroke="#3B6D11" stroke-width="0.8"/><text x="409" y="98.6" font-size="10" fill="#27500A" font-weight="500" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">4/4</text><text x="120" y="128" font-size="10.5" fill="#2C2C2A" font-weight="500" text-anchor="middle">Kali（有线 / 无线）</text><line x1="120" y1="138" x2="120" y2="396" stroke="#D3D1C7" stroke-width="1.0" stroke-dasharray="4 4"/><text x="270" y="128" font-size="10.5" fill="#3C3489" font-weight="500" text-anchor="middle">AP（桥接）</text><line x1="270" y1="138" x2="270" y2="396" stroke="#D3D1C7" stroke-width="1.0" stroke-dasharray="4 4"/><text x="420" y="128" font-size="10.5" fill="#2C2C2A" font-weight="500" text-anchor="middle">手机</text><line x1="420" y1="138" x2="420" y2="396" stroke="#D3D1C7" stroke-width="1.0" stroke-dasharray="4 4"/><line x1="120" y1="172" x2="263.625" y2="172" stroke="#7A7A72" stroke-width="1.5" stroke-linecap="round"/><path d="M270.0,172.0 L263.2,175.1 L263.2,168.9 Z" fill="#7A7A72"/><text x="195" y="164" font-size="10.5" fill="#7A7A72" font-weight="500" text-anchor="middle">ARP Request（广播）</text><text x="195" y="186" font-size="9" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">dst ff:ff:ff:ff:ff:ff</text><line x1="270" y1="214" x2="413.625" y2="214" stroke="#7A7A72" stroke-width="1.5" stroke-linecap="round"/><path d="M420.0,214.0 L413.2,217.1 L413.2,210.9 Z" fill="#7A7A72"/><text x="345" y="206" font-size="10.5" fill="#7A7A72" font-weight="500" text-anchor="middle">同一广播域内泛洪</text><text x="345" y="228" font-size="9" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">AP 转发广播帧</text><line x1="420" y1="270" x2="276.375" y2="270" stroke="#3B6D11" stroke-width="1.5" stroke-linecap="round"/><path d="M270.0,270.0 L276.8,266.9 L276.8,273.1 Z" fill="#3B6D11"/><text x="345" y="262" font-size="10.5" fill="#3B6D11" font-weight="500" text-anchor="middle">ARP Reply（单播）</text><text x="345" y="284" font-size="9" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">src → 请求方 MAC</text><line x1="270" y1="310" x2="126.375" y2="310" stroke="#3B6D11" stroke-width="1.5" stroke-linecap="round"/><path d="M120.0,310.0 L126.8,306.9 L126.8,313.1 Z" fill="#3B6D11"/><text x="195" y="302" font-size="10.5" fill="#3B6D11" font-weight="500" text-anchor="middle">单播转发</text><text x="195" y="324" font-size="9" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">客户端间单播放行</text><rect x="70" y="340" width="380" height="58" rx="8" fill="#EAF3DE" stroke="#3B6D11" stroke-width="0.7"/><path d="M81.0,359.5 L85.0,363.8 L91.0,356.0" fill="none" stroke="#3B6D11" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><text x="98" y="365" font-size="10" fill="#27500A" font-weight="500">4 transmitted, 4 received, 0% unanswered</text><text x="86" y="386" font-size="9.5" fill="#3B6D11">收到应答 = 客户端隔离直接排除</text><rect x="480" y="74" width="440" height="348" rx="10" fill="#FEFBFA" stroke="#A32D2D" stroke-width="0.8"/><text x="500" y="100" font-size="12.5" fill="#791F1F" font-weight="600">如果开了隔离：应答会消失在这里</text><rect x="798" y="84" width="102" height="22" rx="11.0" fill="#FCEBEB" stroke="#A32D2D" stroke-width="0.8"/><text x="849" y="98.6" font-size="10" fill="#791F1F" font-weight="500" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">0/4</text><text x="560" y="128" font-size="10.5" fill="#2C2C2A" font-weight="500" text-anchor="middle">Kali（有线 / 无线）</text><line x1="560" y1="138" x2="560" y2="396" stroke="#D3D1C7" stroke-width="1.0" stroke-dasharray="4 4"/><text x="710" y="128" font-size="10.5" fill="#3C3489" font-weight="500" text-anchor="middle">AP（桥接）</text><line x1="710" y1="138" x2="710" y2="396" stroke="#D3D1C7" stroke-width="1.0" stroke-dasharray="4 4"/><text x="860" y="128" font-size="10.5" fill="#2C2C2A" font-weight="500" text-anchor="middle">手机</text><line x1="860" y1="138" x2="860" y2="396" stroke="#D3D1C7" stroke-width="1.0" stroke-dasharray="4 4"/><line x1="560" y1="172" x2="703.625" y2="172" stroke="#7A7A72" stroke-width="1.5" stroke-linecap="round"/><path d="M710.0,172.0 L703.2,175.1 L703.2,168.9 Z" fill="#7A7A72"/><text x="635" y="164" font-size="10.5" fill="#7A7A72" font-weight="500" text-anchor="middle">ARP Request（广播）</text><text x="635" y="186" font-size="9" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">dst ff:ff:ff:ff:ff:ff</text><line x1="710" y1="214" x2="853.625" y2="214" stroke="#7A7A72" stroke-width="1.5" stroke-linecap="round"/><path d="M860.0,214.0 L853.2,217.1 L853.2,210.9 Z" fill="#7A7A72"/><text x="785" y="206" font-size="10.5" fill="#7A7A72" font-weight="500" text-anchor="middle">同一广播域内泛洪</text><text x="785" y="228" font-size="9" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">AP 转发广播帧</text><line x1="860" y1="270" x2="716.375" y2="270" stroke="#A32D2D" stroke-width="1.5" stroke-linecap="round"/><path d="M710.0,270.0 L716.8,266.9 L716.8,273.1 Z" fill="#A32D2D"/><text x="785" y="262" font-size="10.5" fill="#A32D2D" font-weight="500" text-anchor="middle">ARP Reply（单播）</text><text x="785" y="284" font-size="9" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">src → 请求方 MAC</text><line x1="860" y1="270" x2="719" y2="270" stroke="#A32D2D" stroke-width="1.5"/><line x1="703" y1="263" x2="717" y2="277" stroke="#A32D2D" stroke-width="2.2" stroke-linecap="round"/><line x1="703" y1="277" x2="717" y2="263" stroke="#A32D2D" stroke-width="2.2" stroke-linecap="round"/><rect x="654" y="280" width="112" height="15" fill="#FEFBFA"/><text x="710" y="292" font-size="9" fill="#791F1F" font-weight="500" text-anchor="middle">单播帧在这里被丢</text><rect x="510" y="340" width="380" height="58" rx="8" fill="#FCEBEB" stroke="#A32D2D" stroke-width="0.7"/><text x="526" y="364" font-size="10" fill="#791F1F" font-weight="500">ARP 请求照常广播，应答回不来</text><text x="526" y="384" font-size="9.5" fill="#A32D2D">0% received — 这才叫疑似客户端隔离</text><text x="40" y="450" font-size="10.5" fill="#5F5E5A">为什么不先 ping：ICMP 回不回取决于目标自己的防火墙，ARP 应答没有这层策略 —— 收到应答就能排除隔离。</text></svg>

从 Kali 打到手机：

```bash
arping -c 4 -I wlan0 10.0.3.215
```

```text
--- 10.0.3.215 statistics ---
4 packets transmitted, 4 packets received,   0% unanswered (0 extra)
rtt min/avg/max/std-dev = 39.854/75.858/104.080/26.420 ms
```

4/4，一层单播穿过去了。

反向也测一次，从有线口打无线客户端：

```bash
arping -c 4 -I eth0 10.0.3.215
```



```text
4 packets transmitted, 4 packets received,   0% unanswered (0 extra)
rtt min/avg/max/std-dev = 46.453/72.312/101.319 ms
```

有线口能 ARP 到无线客户端，说明这两段在**同一个<span class="hover-hint">广播域<span class="hover-hint__tooltip"><span class="hint-title">广播域</span>一个广播帧能被送达的范围：同一个 VLAN、或同一个桥接域里的所有主机。跨广播域收不到对方的 ARP 请求，也就无法二层直连。</span></span>**里，中间没有 <span class="hover-hint">VLAN<span class="hover-hint__tooltip"><span class="hint-title">VLAN（Virtual LAN）</span>在一台交换机上逻辑切分出多个独立广播域，彼此默认不通，要靠三层设备转发。如果 AP 的上联口把无线和有线划进了不同 VLAN，就会出现“同网段但互不可达”的假象。</span></span> 隔断。

### 步骤 4：双向 ICMP 交叉验证

ARP 通只证明二层通，还得确认三层真的能往返。两端各打一次：

Kali → 手机：

```bash
ping -c 10 -i 0.3 -W 2 -I wlan0 10.0.3.215
```

```text
10 packets transmitted, 10 received, 0% packet loss, time 2708ms
rtt min/avg/max/mdev = 4.661/36.944/87.004/28.778 ms
```

手机 → Kali（两个地址都打）：

```bash
adb shell ping -c 4 -W 2 10.0.62.197   # Kali 无线
adb shell ping -c 4 -W 2 10.0.4.159    # Kali 有线
```

```text
4 packets transmitted, 4 received, 0% packet loss
rtt min/avg/max/mdev = 6.166/50.321/144.092 ms

4 packets transmitted, 4 received, 0% packet loss
rtt min/avg/max/mdev = 6.289/12.277/25.256 ms
```

双向 0% 丢包。到这一步，客户端隔离基本可以判死了。

### 步骤 5：被动嗅探，看广播域有多大

主动探测只能证明"我和你能通"，嗅探能证明"这个域里还有谁"。

跑一次 20 秒的全帧抓包，按源 MAC 聚合：

```bash
timeout 20 tcpdump -l -i wlan0 -n -e -c 300 \
  | awk '/ethertype/ {print $2}' | sort | uniq -c | sort -rn | head
```

无线侧：

```text
     15 ee:11:22:35:72:f2
      2 58:11:22:72:4c:88
      1 00:11:22:66:0d:90
      1 c8:11:22:0d:61:55
```

有线侧同样跑一遍：

```text
    163 08:11:22:26:28:d8
     81 da:11:22:c2:10:ca
     24 58:11:22:72:4c:88
     19 1e:11:22:da:7f:f9
     10 ee:11:22:35:72:f2
```

两个关键点：

1. `ee:11:22:35:72:f2` 首字节 `0xEE`（二进制 `11101110`）的次低位为 1，即本地管理位置位，是随机 MAC，典型手机。
2. **这个 MAC 同时出现在无线和有线两个接口**——AP 把无线客户端桥进了与有线段相同的广播域，广播没有被过滤。

<svg xmlns="http://www.w3.org/2000/svg" width="960" height="456" viewBox="0 0 960 456" font-family="'Segoe UI','Microsoft YaHei',system-ui,sans-serif"><rect width="960" height="456" fill="#FFFFFF"/><text x="40" y="32" font-size="15" fill="#2C2C2A" font-weight="500">两个接口抓到同一批 MAC：无线被桥进了有线广播域</text><text x="40" y="54" font-size="11.5" fill="#5F5E5A">tcpdump 各跑 20 秒，按源 MAC 聚合。同一个 MAC 在两侧同时出现 = 中间没有过滤</text><rect x="40" y="68" width="880" height="196" rx="14" fill="#F8FBFE" stroke="#185FA5" stroke-width="0.8" stroke-dasharray="5 3"/><text x="58" y="92" font-size="10.5" fill="#185FA5" font-weight="500">同一个广播域（AP 桥接，未做广播过滤）</text><rect x="70" y="118" width="140" height="54" rx="8" fill="#EAF3DE" stroke="#3B6D11" stroke-width="0.7"/><text x="140" y="140" font-size="12" fill="#27500A" font-weight="500" text-anchor="middle">手机</text><text x="140" y="158" font-size="9.5" fill="#3B6D11" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">10.0.3.215</text><line x1="210" y1="145" x2="331.625" y2="145" stroke="#639922" stroke-width="1.5" stroke-linecap="round"/><path d="M338.0,145.0 L331.2,148.1 L331.2,141.9 Z" fill="#639922"/><text x="274" y="136" font-size="9.5" fill="#5F5E5A" text-anchor="middle">无线</text><text x="274" y="162" font-size="9" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">802.11</text><rect x="340" y="116" width="180" height="60" rx="8" fill="#EEEDFE" stroke="#534AB7" stroke-width="0.8"/><text x="430" y="139" font-size="12.5" fill="#3C3489" font-weight="500" text-anchor="middle">AP 桥接</text><text x="430" y="158" font-size="9" fill="#534AB7" text-anchor="middle">两个 BSSID 同一台</text><line x1="520" y1="145" x2="641.625" y2="145" stroke="#639922" stroke-width="1.5" stroke-linecap="round"/><path d="M648.0,145.0 L641.2,148.1 L641.2,141.9 Z" fill="#639922"/><text x="584" y="136" font-size="9.5" fill="#5F5E5A" text-anchor="middle">以太网</text><text x="584" y="162" font-size="9" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">802.3</text><rect x="650" y="118" width="150" height="54" rx="8" fill="#E6F1FB" stroke="#185FA5" stroke-width="0.7"/><text x="725" y="140" font-size="12" fill="#0C447C" font-weight="500" text-anchor="middle">Kali eth0</text><text x="725" y="158" font-size="9.5" fill="#185FA5" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">10.0.4.159</text><line x1="430" y1="176" x2="430" y2="200" stroke="#534AB7" stroke-width="1.2"/><rect x="355" y="200" width="150" height="44" rx="8" fill="#FAFAF7" stroke="#D3D1C7" stroke-width="0.7"/><text x="430" y="218" font-size="10" fill="#5F5E5A" font-weight="500" text-anchor="middle">网关 10.0.0.1</text><text x="430" y="232" font-size="9" fill="#888780" text-anchor="middle">同一 /18</text><rect x="40" y="286" width="880" height="46" rx="8" fill="#FAFAF7" stroke="#D3D1C7" stroke-width="0.7"/><text x="54" y="313" font-size="10" fill="#5F5E5A" font-weight="500" font-family="ui-monospace,Consolas,monospace">wlan0</text><text x="54" y="327" font-size="8.5" fill="#888780">无线侧</text><rect x="108" y="296" width="176" height="26" rx="6" fill="#FAEEDA" stroke="#BA7517" stroke-width="0.7"/><text x="118" y="313" font-size="9.2" fill="#854F0B" font-weight="500" font-family="ui-monospace,Consolas,monospace">ee:11:22:35:72:f2</text><text x="274" y="313" font-size="9.2" fill="#854F0B" font-weight="600" text-anchor="end" font-family="ui-monospace,Consolas,monospace">×15</text><rect x="298" y="296" width="176" height="26" rx="6" fill="#FAEEDA" stroke="#BA7517" stroke-width="0.7"/><text x="308" y="313" font-size="9.2" fill="#854F0B" font-weight="500" font-family="ui-monospace,Consolas,monospace">58:11:22:72:4c:88</text><text x="464" y="313" font-size="9.2" fill="#854F0B" font-weight="600" text-anchor="end" font-family="ui-monospace,Consolas,monospace">×2</text><rect x="488" y="296" width="176" height="26" rx="6" fill="#FFFFFF" stroke="#D3D1C7" stroke-width="0.7"/><text x="498" y="313" font-size="9.2" fill="#5F5E5A" font-weight="500" font-family="ui-monospace,Consolas,monospace">00:11:22:66:0d:90</text><text x="654" y="313" font-size="9.2" fill="#5F5E5A" font-weight="600" text-anchor="end" font-family="ui-monospace,Consolas,monospace">×1</text><rect x="678" y="296" width="176" height="26" rx="6" fill="#FFFFFF" stroke="#D3D1C7" stroke-width="0.7"/><text x="688" y="313" font-size="9.2" fill="#5F5E5A" font-weight="500" font-family="ui-monospace,Consolas,monospace">c8:11:22:0d:61:55</text><text x="844" y="313" font-size="9.2" fill="#5F5E5A" font-weight="600" text-anchor="end" font-family="ui-monospace,Consolas,monospace">×1</text><rect x="40" y="342" width="880" height="46" rx="8" fill="#FAFAF7" stroke="#D3D1C7" stroke-width="0.7"/><text x="54" y="369" font-size="10" fill="#5F5E5A" font-weight="500" font-family="ui-monospace,Consolas,monospace">eth0</text><text x="54" y="383" font-size="8.5" fill="#888780">有线侧</text><rect x="108" y="352" width="148" height="26" rx="6" fill="#FFFFFF" stroke="#D3D1C7" stroke-width="0.7"/><text x="118" y="369" font-size="9.2" fill="#5F5E5A" font-weight="500" font-family="ui-monospace,Consolas,monospace">08:11:22:26:28:d8</text><text x="246" y="369" font-size="9.2" fill="#5F5E5A" font-weight="600" text-anchor="end" font-family="ui-monospace,Consolas,monospace">×163</text><rect x="268" y="352" width="148" height="26" rx="6" fill="#FFFFFF" stroke="#D3D1C7" stroke-width="0.7"/><text x="278" y="369" font-size="9.2" fill="#5F5E5A" font-weight="500" font-family="ui-monospace,Consolas,monospace">da:11:22:c2:10:ca</text><text x="406" y="369" font-size="9.2" fill="#5F5E5A" font-weight="600" text-anchor="end" font-family="ui-monospace,Consolas,monospace">×81</text><rect x="428" y="352" width="148" height="26" rx="6" fill="#FAEEDA" stroke="#BA7517" stroke-width="0.7"/><text x="438" y="369" font-size="9.2" fill="#854F0B" font-weight="500" font-family="ui-monospace,Consolas,monospace">58:11:22:72:4c:88</text><text x="566" y="369" font-size="9.2" fill="#854F0B" font-weight="600" text-anchor="end" font-family="ui-monospace,Consolas,monospace">×24</text><rect x="588" y="352" width="148" height="26" rx="6" fill="#FAEEDA" stroke="#BA7517" stroke-width="0.7"/><text x="598" y="369" font-size="9.2" fill="#854F0B" font-weight="500" font-family="ui-monospace,Consolas,monospace">ee:11:22:35:72:f2</text><text x="726" y="369" font-size="9.2" fill="#854F0B" font-weight="600" text-anchor="end" font-family="ui-monospace,Consolas,monospace">×10</text><rect x="748" y="352" width="148" height="26" rx="6" fill="#FFFFFF" stroke="#D3D1C7" stroke-width="0.7"/><text x="758" y="369" font-size="9.2" fill="#5F5E5A" font-weight="500" font-family="ui-monospace,Consolas,monospace">1e:11:22:da:7f:f9</text><text x="886" y="369" font-size="9.2" fill="#5F5E5A" font-weight="600" text-anchor="end" font-family="ui-monospace,Consolas,monospace">×19</text><text x="40" y="410" font-size="10" fill="#5F5E5A">黄色两个 MAC 在两侧同时出现。ee:ac:1f 首字节 0xEE 的次低位为 1（本地管理位），是随机 MAC，典型手机。</text><text x="40" y="442" font-size="10" fill="#5F5E5A">说明 AP 把无线客户端桥进了与有线相同的广播域，广播压根没被拦。</text></svg>

### 步骤 6：搭个 HTTP 服务，补端口级验证

ICMP 通不等于所有端口通。理论上存在"只放行 ICMP、其余全丢"的策略型隔离，要排除它只能真的发一次 TCP 连接。

Kali 上本来就有 nginx：

```bash
which nginx && nginx -v
ss -lntp | grep ":80 "
```

```text
/usr/sbin/nginx
nginx version: nginx/1.30.4
LISTEN 0  511  0.0.0.0:80  0.0.0.0:*  users:(("nginx",pid=36128,fd=5),...)
```

放一个探针文件，确保测到的是这台服务器而不是缓存：

```bash
printf "wb-probe kali-eth0 10.0.4.159 %s\n" "$(date -Is)" > /var/www/html/wb-probe.txt
```

三端分别用 curl 打：

```bash
# Kali 本机
curl -s -o /dev/null -w "http_code=%{http_code} time=%{time_total}s\n" http://127.0.0.1/wb-probe.txt

# 本机 Windows（两个地址）
curl -s --noproxy "*" -m 5 -w "http_code=%{http_code} time=%{time_total}s\n" http://10.0.4.159/wb-probe.txt
curl -s --noproxy "*" -m 5 -w "http_code=%{http_code} time=%{time_total}s\n" http://10.0.62.197/wb-probe.txt

# 手机
adb shell "curl -s -m 5 -w 'http_code=%{http_code} time=%{time_total}s\n' http://10.0.4.159/wb-probe.txt"
```

第一次的结果里有一条不正常：

```text
# Kali 本机
http_code=200 time=0.000742s

# 本机 -> 10.0.4.159
http_code=000 time=5.015906s     ← 超时

# 本机 -> 10.0.62.197
http_code=200 time=1.562497s

# 手机 -> 两个地址
http_code=200 time=0.014160s
http_code=200 time=0.008756s
```

本机打 Kali 的有线地址超时了，但打无线地址是 200。差点又写一条"有线端口被挡"的错误结论。

在服务器上抓包，看 SYN 到底来没来：

```bash
tcpdump -i any -n "host 10.0.27.180 and tcp port 80"
```

```text
09:27:43.592551 eth0 In  IP 10.0.27.180.41415 > 10.0.4.159.80: Flags [S]
09:27:43.592614 eth0 Out IP 10.0.4.159.80 > 10.0.27.180.41415: Flags [S.]
09:27:43.594138 eth0 In  IP 10.0.27.180.41415 > 10.0.4.159.80: Flags [.]
09:27:43.594307 eth0 In  IP 10.0.27.180.41415 > 10.0.4.159.80: HTTP: GET /wb-probe.txt HTTP/1.1
09:27:43.594534 eth0 Out IP 10.0.4.159.80 > 10.0.27.180.41415: HTTP: HTTP/1.1 200 OK
```

完整三次握手 + GET + 200 OK，全程不到 2 毫秒（抓包时间戳 43.592551 → 43.594534）。**链路根本没问题，是首次连接的冷启动延迟超过了 5 秒超时。**

重复三次就能看出规律：

```text
本机 -> 10.0.4.159    connect=2.152656s / 0.418703s / 0.383660s
本机 -> 10.0.62.197   connect=0.358867s / 0.314153s / 0.320542s
手机 -> 10.0.4.159    connect=0.005146s / 0.009408s / 0.004347s
```

手机 5 毫秒，Windows 300～2000 毫秒。同一台 AP、同一个目标，差距全在**无线客户端的省电策略**上：Windows 的 WLAN 网卡在空闲后会进入低功耗，新建连接要先把它唤醒。

<svg xmlns="http://www.w3.org/2000/svg" width="960" height="522" viewBox="0 0 960 522" font-family="'Segoe UI','Microsoft YaHei',system-ui,sans-serif"><rect width="960" height="522" fill="#FFFFFF"/><text x="40" y="32" font-size="15" fill="#2C2C2A" font-weight="500">抓包 2 毫秒，建连 2 秒 —— 慢的不是链路</text><text x="40" y="54" font-size="11.5" fill="#5F5E5A">上：服务器侧 tcpdump 的五个报文；下：同一目标重复三次的建连耗时（对数轴）</text><rect x="40" y="70" width="880" height="236" rx="10" fill="#FAFAF7" stroke="#D3D1C7" stroke-width="0.8"/><text x="210" y="96" font-size="10" fill="#0C447C" font-weight="500" text-anchor="middle">本机 10.0.27.180:41415</text><text x="810" y="96" font-size="10" fill="#085041" font-weight="500" text-anchor="middle">Kali 10.0.4.159:80</text><line x1="210" y1="108" x2="210" y2="288" stroke="#185FA5" stroke-width="1.0" stroke-dasharray="4 4"/><line x1="810" y1="108" x2="810" y2="288" stroke="#0F6E56" stroke-width="1.0" stroke-dasharray="4 4"/><line x1="210" y1="140" x2="803.625" y2="140" stroke="#185FA5" stroke-width="1.4" stroke-linecap="round"/><path d="M810.0,140.0 L803.2,143.1 L803.2,136.9 Z" fill="#185FA5"/><text x="510" y="133" font-size="9.8" fill="#185FA5" font-weight="500" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">SYN</text><text x="510" y="152" font-size="8.8" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">0.000 ms</text><line x1="810" y1="176" x2="216.375" y2="176" stroke="#0F6E56" stroke-width="1.4" stroke-linecap="round"/><path d="M210.0,176.0 L216.8,172.9 L216.8,179.1 Z" fill="#0F6E56"/><text x="510" y="169" font-size="9.8" fill="#0F6E56" font-weight="500" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">SYN-ACK</text><text x="510" y="188" font-size="8.8" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">0.063 ms</text><line x1="210" y1="216" x2="803.625" y2="216" stroke="#185FA5" stroke-width="1.4" stroke-linecap="round"/><path d="M810.0,216.0 L803.2,219.1 L803.2,212.9 Z" fill="#185FA5"/><text x="510" y="209" font-size="9.8" fill="#185FA5" font-weight="500" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">ACK</text><text x="510" y="228" font-size="8.8" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">1.587 ms</text><line x1="210" y1="246" x2="803.625" y2="246" stroke="#185FA5" stroke-width="1.4" stroke-linecap="round"/><path d="M810.0,246.0 L803.2,249.1 L803.2,242.9 Z" fill="#185FA5"/><text x="510" y="239" font-size="9.8" fill="#185FA5" font-weight="500" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">GET /wb-probe.txt</text><text x="510" y="258" font-size="8.8" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">1.756 ms</text><line x1="810" y1="276" x2="216.375" y2="276" stroke="#0F6E56" stroke-width="1.4" stroke-linecap="round"/><path d="M210.0,276.0 L216.8,272.9 L216.8,279.1 Z" fill="#0F6E56"/><text x="510" y="269" font-size="9.8" fill="#0F6E56" font-weight="500" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">200 OK</text><text x="510" y="288" font-size="8.8" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">1.983 ms</text><rect x="56" y="246" width="126" height="26" rx="13.0" fill="#EAF3DE" stroke="#3B6D11" stroke-width="0.8"/><text x="119" y="262.6" font-size="10" fill="#27500A" font-weight="500" text-anchor="middle">整轮 ≈2 ms</text><text x="56" y="292" font-size="8.5" fill="#888780" font-family="ui-monospace,Consolas,monospace">tcpdump: 43.592551 → 43.594534</text><text x="40" y="336" font-size="10.5" fill="#5F5E5A" font-weight="500">建连耗时（ms，对数轴；每个点是一次 curl 的 time_connect）</text><rect x="681.7" y="350" width="178.3" height="112" rx="6" fill="#FDF9F2"/><line x1="240" y1="350" x2="240" y2="462" stroke="#D3D1C7" stroke-width="0.8"/><text x="240" y="478" font-size="8.5" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">1</text><line x1="418.308" y1="350" x2="418.308" y2="462" stroke="#D3D1C7" stroke-width="0.8"/><text x="418.308" y="478" font-size="8.5" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">10</text><line x1="596.617" y1="350" x2="596.617" y2="462" stroke="#D3D1C7" stroke-width="0.8"/><text x="596.617" y="478" font-size="8.5" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">100</text><line x1="774.925" y1="350" x2="774.925" y2="462" stroke="#D3D1C7" stroke-width="0.8"/><text x="774.925" y="478" font-size="8.5" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">1000</text><line x1="860" y1="350" x2="860" y2="462" stroke="#D3D1C7" stroke-width="0.8"/><text x="860" y="478" font-size="8.5" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">3000</text><text x="854" y="364" font-size="8.5" fill="#BA7517" font-weight="500" text-anchor="end">≥300 ms 省电唤醒区</text><text x="56" y="386" font-size="10" fill="#2C2C2A" font-weight="500">手机 → Kali 有线</text><circle cx="353.8" cy="382" r="3.4" fill="#0F6E56" opacity="0.55"/><circle cx="366.9" cy="382" r="3.4" fill="#0F6E56" opacity="0.55"/><circle cx="413.6" cy="382" r="3.4" fill="#0F6E56" opacity="0.55"/><text x="422.583" y="385.5" font-size="8.8" fill="#0F6E56" font-weight="500" font-family="ui-monospace,Consolas,monospace">9 ms</text><text x="56" y="420" font-size="10" fill="#2C2C2A" font-weight="500">本机 → Kali 无线</text><circle cx="685.3" cy="416" r="3.4" fill="#185FA5" opacity="0.55"/><circle cx="686.8" cy="416" r="3.4" fill="#185FA5" opacity="0.55"/><circle cx="695.6" cy="416" r="3.4" fill="#185FA5" opacity="0.55"/><text x="704.566" y="419.5" font-size="8.8" fill="#185FA5" font-weight="500" font-family="ui-monospace,Consolas,monospace">359 ms</text><text x="56" y="454" font-size="10" fill="#2C2C2A" font-weight="500">本机 → Kali 有线</text><circle cx="700.7" cy="450" r="3.4" fill="#185FA5" opacity="0.55"/><circle cx="707.5" cy="450" r="3.4" fill="#185FA5" opacity="0.55"/><circle cx="834.3" cy="450" r="3.4" fill="#185FA5" opacity="0.55"/><text x="843.297" y="453.5" font-size="8.8" fill="#185FA5" font-weight="500" font-family="ui-monospace,Consolas,monospace">2153 ms</text><text x="40" y="506" font-size="10" fill="#5F5E5A">同一台 AP、同一个目标：手机 5 ms，Windows 300～2000 ms。差的不是链路，是无线网卡空闲后进低功耗，新建连接得先把它叫醒。</text></svg>

### 步骤 7：顺手测个吞吐

放一个 10MB 文件，四组下载：

```text
本机 -> Kali 无线    3.089s   3,394,113 B/s   ≈ 27 Mbps
本机 -> Kali 有线    6.437s   1,628,937 B/s   ≈ 13 Mbps
手机 -> Kali 有线    1.134s   9,245,112 B/s   ≈ 74 Mbps
手机 -> Kali 无线    1.491s   7,032,037 B/s   ≈ 56 Mbps
```

手机能跑到 74 Mbps（9.25MB/s），Windows 只有 13～27 Mbps（平均2.5MB/s）。带宽本身是够的，瓶颈在 Windows 这一端的无线链路，和上面建连延迟的结论一致。

<svg xmlns="http://www.w3.org/2000/svg" width="960" height="462" viewBox="0 0 960 462" font-family="'Segoe UI','Microsoft YaHei',system-ui,sans-serif"><rect width="960" height="462" fill="#FFFFFF"/><text x="40" y="32" font-size="15" fill="#2C2C2A" font-weight="500">带宽够，瓶颈在 Windows 这一端的无线链路</text><text x="40" y="54" font-size="11.5" fill="#5F5E5A">10 MB 文件四组下载：同一台 AP、同一个 nginx，手机 74 Mbps，本机只有 13～27 Mbps</text><line x1="300" y1="96" x2="300" y2="336" stroke="#D3D1C7" stroke-width="0.8" stroke-dasharray="3 3"/><text x="300" y="352" font-size="8.8" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">0</text><line x1="430" y1="96" x2="430" y2="336" stroke="#D3D1C7" stroke-width="0.8" stroke-dasharray="3 3"/><text x="430" y="352" font-size="8.8" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">20</text><line x1="560" y1="96" x2="560" y2="336" stroke="#D3D1C7" stroke-width="0.8" stroke-dasharray="3 3"/><text x="560" y="352" font-size="8.8" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">40</text><line x1="690" y1="96" x2="690" y2="336" stroke="#D3D1C7" stroke-width="0.8" stroke-dasharray="3 3"/><text x="690" y="352" font-size="8.8" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">60</text><line x1="820" y1="96" x2="820" y2="336" stroke="#D3D1C7" stroke-width="0.8" stroke-dasharray="3 3"/><text x="820" y="352" font-size="8.8" fill="#888780" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">80</text><text x="560" y="370" font-size="8.8" fill="#888780" text-anchor="middle">Mbps</text><text x="56" y="136" font-size="10.5" fill="#2C2C2A" font-weight="500">手机 → Kali 有线</text><text x="56" y="151" font-size="8.8" fill="#888780" font-family="ui-monospace,Consolas,monospace">1.134 s · 9,245,112 B/s</text><rect x="300" y="120" width="481" height="26" rx="4" fill="#E1F5EE" stroke="#0F6E56" stroke-width="0.7"/><text x="791" y="138" font-size="11.5" fill="#085041" font-weight="600" font-family="ui-monospace,Consolas,monospace">74</text><text x="56" y="188" font-size="10.5" fill="#2C2C2A" font-weight="500">手机 → Kali 无线</text><text x="56" y="203" font-size="8.8" fill="#888780" font-family="ui-monospace,Consolas,monospace">1.491 s · 7,032,037 B/s</text><rect x="300" y="172" width="364" height="26" rx="4" fill="#E1F5EE" stroke="#0F6E56" stroke-width="0.7"/><text x="674" y="190" font-size="11.5" fill="#085041" font-weight="600" font-family="ui-monospace,Consolas,monospace">56</text><text x="56" y="240" font-size="10.5" fill="#2C2C2A" font-weight="500">本机 → Kali 无线</text><text x="56" y="255" font-size="8.8" fill="#888780" font-family="ui-monospace,Consolas,monospace">3.089 s · 3,394,113 B/s</text><rect x="300" y="224" width="175.5" height="26" rx="4" fill="#E6F1FB" stroke="#185FA5" stroke-width="0.7"/><text x="485.5" y="242" font-size="11.5" fill="#0C447C" font-weight="600" font-family="ui-monospace,Consolas,monospace">27</text><text x="56" y="292" font-size="10.5" fill="#2C2C2A" font-weight="500">本机 → Kali 有线</text><text x="56" y="307" font-size="8.8" fill="#888780" font-family="ui-monospace,Consolas,monospace">6.437 s · 1,628,937 B/s</text><rect x="300" y="276" width="84.5" height="26" rx="4" fill="#E6F1FB" stroke="#185FA5" stroke-width="0.7"/><text x="394.5" y="294" font-size="11.5" fill="#0C447C" font-weight="600" font-family="ui-monospace,Consolas,monospace">13</text><rect x="40" y="392" width="880" height="56" rx="9" fill="#FAEEDA" stroke="#BA7517" stroke-width="0.7" stroke-dasharray="4 3"/><text x="58" y="414" font-size="10.5" fill="#854F0B" font-weight="600">反直觉：本机走有线（13 Mbps）比走无线（27 Mbps）还慢。</text><text x="58" y="434" font-size="10" fill="#BA7517">所以慢的不是「无线」这件事本身，而是这台 Windows 网卡的状态 —— 和上面建连延迟两秒的结论对得上。</text></svg>

## 四、错误记录

这部分比结论更有用。以下八条，每一条都曾经让我得出过错误判断。

**1. `ProxyJump` 不继承命令行的 `-i`**

```bash
ssh -i ".ssh_tmp/id_ed25519_tmp" -o ProxyJump=root@10.1.0.10 root@10.2.0.19
```

报 `Permission denied, please try again` 两次，看着像路由器拦了。加 `-v` 才看到跳板那一跳的 `Will attempt key` 列表里**根本没有我给的密钥**，全是 `~/.ssh/id_rsa` 之类的默认项——跳板子进程解析不了相对路径，也没继承 `-i`。用 `~/.ssh/config` 把 `IdentityFile` 绑到主机上才解决。

**2. `authorized_keys` 里的 `from=` 限制**

服务端日志写得很清楚：

```text
Authentication tried for root with correct key but not from a permitted host
(host=100.77.33.44, ip=100.77.33.44, required=100.88.11.22)
error: Refused by key options at /root/.ssh/authorized_keys:1
```

钥匙是对的，来源 IP 不对。走跳板后源地址变成了路由器的 <span class="hover-hint">tailnet<span class="hover-hint__tooltip"><span class="hint-title">tailnet</span>Tailscale 里属于同一账号或组织的虚拟网络，网内设备按 ACL 互相可达。文中的 100.77.33.44 是某台设备在 tailnet 里的地址，和它在校园网里的地址不是一回事。</span></span> 地址，白名单里没有，整行被静默忽略。

注意和步骤 0 里那个 `from=` 区分开：这边是 OpenSSH **读懂了选项**，只是来源不符；那边是 dropbear **连选项都解析不了**，报 `Bad public key options`。同一个字段，两种失败方式，客户端看到的却是同一句 `Permission denied`。

**3. 把错误 IP 当成测试目标**

我拿手机（IP `10.0.34.229`），测了整整一轮，`ping` 0/10，`arping` 1/4，几乎写进结论说"疑似隔离"。

后来用 adb 查了一下：

```bash
adb shell ip -4 addr show wlan0
```

```text
inet 10.0.3.215/18 brd 10.0.63.255 scope global wlan0
```

真实地址是 `10.0.3.215`。`10.0.34.229` 是另一台设备，一直在深度休眠。换对 IP 之后，同一个命令 10/10 全通。

**教训：IP 必须自己从设备上取，不要用二手信息。**

**4. 把 `TTL=63` 当成普适结论**

我一度写"TTL=63 说明中间有一台路由器"。这句话在当时的路径上是对的，但 WiFi 连上之后同一个目标变成 1 跳、`TTL=64`。结论没错，适用范围写错了。

**5. 「有线口 ARP 不到无线客户端」**

同一批错误 IP 的连带误判。改成真实地址后，`arping -I eth0` 是 4/4。

**6. 拿 `tx bitrate` 读数解释丢包**

```text
signal: -42 dBm
tx bitrate: 1.0 MBit/s
```

强信号配 1 Mbps 的发送速率，看起来像"链路降速导致丢包"。关掉省电之后这个读数**还是 1.0 MBit/s**，但同期 ICMP 10/10 全通。这个数字要么是驱动空闲态报的最低速率，要么根本不代表实际吞吐。

**7. 防火墙规则伪装成"隔离"**

对软路由的 WAN 地址 ping 100% 丢包：

```text
icmp type echo-request counter packets 3 bytes 252 jump handle_reject comment "!fw4: Allow-Ping"
```

它自己的防火墙把 echo-request 拒了。同一时刻 `arping` 3/3 通、3.5ms。只看 ping 就会判成"链路被隔离"。

**8. `systemctl` 说没启动，端口却在监听**

```bash
systemctl is-active nginx     # inactive
ss -lntp | grep ":80 "        # 0.0.0.0:80 在听
```

nginx 是手工启动的，不是 systemd 拉起来的。判断服务是否可用，看端口和进程，别只看 `systemctl`。

## 五、结论

**结论**：该 AP（`00:11:22:66:0d:a4` / `00:11:22:66:0d:a0`）未启用客户端隔离，也没有做广播抑制，有线和无线处于同一广播域。

## 附：复现清单

```bash
# 1. 两端真实地址（别用二手 IP）
adb shell ip -4 addr show wlan0
adb shell cmd wifi status | grep -iE "SSID|BSSID"

# 2. 二层判据：ARP 应答是单播，收到即排除客户端隔离
arping -c 4 -I wlan0 <对方IP>
arping -c 4 -I eth0  <对方IP>     # 顺带验证是否同一广播域

# 3. 三层验证：双向 ICMP
ping -c 10 -i 0.3 -I wlan0 <对方IP>
adb shell ping -c 4 -W 2 <本机IP>

# 4. 广播域范围
timeout 20 tcpdump -l -i wlan0 -n -e -c 300 \
  | awk '/ethertype/ {print $2}' | sort | uniq -c | sort -rn | head

# 5. 端口级：起服务后三端 curl
curl -s -m 5 -w "%{http_code} %{time_connect}\n" http://<目标IP>/probe.txt
adb shell "curl -s -m 5 -w '%{http_code} %{time_connect}\n' http://<目标IP>/probe.txt"

# 6. 无线侧干扰项
iw dev wlan0 link
iw dev wlan0 get power_save
```

<svg xmlns="http://www.w3.org/2000/svg" width="960" height="508" viewBox="0 0 960 508" font-family="'Segoe UI','Microsoft YaHei',system-ui,sans-serif"><rect width="960" height="508" fill="#FFFFFF"/><text x="40" y="32" font-size="15" fill="#2C2C2A" font-weight="500">判定口诀：从 ARP 开始，按这个顺序排除</text><text x="40" y="54" font-size="11.5" fill="#5F5E5A">顺序错了，就会把「目标休眠」「防火墙拒绝」当成「AP 隔离」</text><rect x="310" y="72" width="280" height="44" rx="9" fill="#FAFAF7" stroke="#D3D1C7" stroke-width="0.8" stroke-dasharray="4 3"/><text x="450" y="92" font-size="10.5" fill="#2C2C2A" font-weight="600" text-anchor="middle">前提：IP 从设备上取</text><text x="450" y="107" font-size="8.8" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">adb shell ip -4 addr show wlan0</text><line x1="450" y1="116" x2="450" y2="133.625" stroke="#D3D1C7" stroke-width="1.3" stroke-linecap="round"/><path d="M450.0,140.0 L446.9,133.2 L453.1,133.2 Z" fill="#D3D1C7"/><rect x="300" y="140" width="300" height="64" rx="9" fill="#E6F1FB" stroke="#185FA5" stroke-width="0.8"/><text x="450" y="166" font-size="12" fill="#0C447C" font-weight="600" text-anchor="middle">arping 收到应答？</text><text x="450" y="184" font-size="9" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">arping -c 4 -I wlan0 &lt;对方IP&gt;</text><line x1="450" y1="204" x2="450" y2="241.625" stroke="#639922" stroke-width="1.4" stroke-linecap="round"/><path d="M450.0,248.0 L446.9,241.2 L453.1,241.2 Z" fill="#639922"/><text x="460" y="232" font-size="9" fill="#3B6D11" font-weight="600">收到</text><rect x="300" y="248" width="300" height="64" rx="9" fill="#E6F1FB" stroke="#185FA5" stroke-width="0.8"/><text x="450" y="274" font-size="12" fill="#0C447C" font-weight="600" text-anchor="middle">双向 ICMP 通？</text><text x="450" y="292" font-size="9" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">ping -c 10 -i 0.3</text><line x1="450" y1="312" x2="450" y2="349.625" stroke="#639922" stroke-width="1.4" stroke-linecap="round"/><path d="M450.0,356.0 L446.9,349.2 L453.1,349.2 Z" fill="#639922"/><text x="460" y="340" font-size="9" fill="#3B6D11" font-weight="600">都通</text><rect x="300" y="356" width="300" height="86" rx="9" fill="#EAF3DE" stroke="#3B6D11" stroke-width="1.0"/><text x="450" y="382" font-size="13" fill="#27500A" font-weight="600" text-anchor="middle">没有客户端隔离</text><text x="450" y="400" font-size="9" fill="#3B6D11" text-anchor="middle">两层都过：ARP 4/4、ICMP 0% 丢包</text><text x="450" y="415" font-size="9" fill="#3B6D11" text-anchor="middle">本机这台 AP 的实测结论</text><path d="M600,172 L622,172 L622,280 L648,280" fill="none" stroke="#BA7517" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M648.0,280.0 L641.2,283.1 L641.2,276.9 Z" fill="#BA7517"/><text x="628" y="164" font-size="9" fill="#BA7517" font-weight="600">没有应答</text><rect x="648" y="248" width="272" height="64" rx="9" fill="#FAEEDA" stroke="#BA7517" stroke-width="0.8"/><text x="784" y="274" font-size="11.5" fill="#854F0B" font-weight="600" text-anchor="middle">tcpdump 看得到邻居？</text><text x="784" y="292" font-size="9" fill="#5F5E5A" text-anchor="middle" font-family="ui-monospace,Consolas,monospace">只抓广播帧，看源 MAC</text><line x1="784" y1="312" x2="784" y2="349.625" stroke="#BA7517" stroke-width="1.4" stroke-linecap="round"/><path d="M784.0,356.0 L780.9,349.2 L787.1,349.2 Z" fill="#BA7517"/><text x="794" y="340" font-size="8.5" fill="#BA7517" font-weight="600">看得到</text><rect x="648" y="356" width="272" height="86" rx="9" fill="#FAEEDA" stroke="#BA7517" stroke-width="1.0"/><text x="784" y="382" font-size="12" fill="#854F0B" font-weight="600" text-anchor="middle">疑似 AP 侧隔离</text><text x="784" y="402" font-size="9" fill="#BA7517" text-anchor="middle">看得到广播 → ② 抑制</text><text x="784" y="418" font-size="9" fill="#BA7517" text-anchor="middle">连广播都没有 → ① 隔离</text><line x1="300" y1="280" x2="264.375" y2="280" stroke="#BA7517" stroke-width="1.4" stroke-linecap="round"/><path d="M258.0,280.0 L264.8,276.9 L264.8,283.1 Z" fill="#BA7517"/><text x="279" y="272" font-size="8.5" fill="#BA7517" font-weight="600" text-anchor="middle">不通</text><rect x="40" y="248" width="216" height="100" rx="9" fill="#FAEEDA" stroke="#BA7517" stroke-width="0.9"/><text x="148" y="272" font-size="10.5" fill="#854F0B" font-weight="600" text-anchor="middle">ARP 通、ICMP 不通</text><text x="148" y="294" font-size="9.5" fill="#BA7517" text-anchor="middle">查目标自己的策略</text><text x="148" y="311" font-size="9" fill="#BA7517" text-anchor="middle">防火墙 / 休眠 / 路由</text><text x="148" y="330" font-size="8.2" fill="#888780" text-anchor="middle">（错误 3、5、7 都栽在这）</text><line x1="40" y1="470" x2="920" y2="470" stroke="#D3D1C7" stroke-width="0.8" stroke-dasharray="4 3"/><text x="40" y="492" font-size="10.5" fill="#5F5E5A">记住一句话：ARP 应答是单播。单播能回来，就没有客户端隔离 —— 剩下所有「不通」，都得先怀疑目标设备自己。</text></svg>
