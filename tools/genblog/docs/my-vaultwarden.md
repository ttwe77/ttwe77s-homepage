---
title: "我的密码管理器：从使用到私有化部署"
description: "从 Bitwarden 迁移到自己部署的 Vaultwarden：在 1.87 GiB 的阿里云机器上编译被 OOM 杀掉，换 Kali 笔记本做 musl 静态编译，配用户级 systemd 和 nginx，最后只留 Tailscale 内网访问。"
date: 2026-12-07 00:24:17
category: 运维
readtime: 9
author: ttwe77
tags: Vaultwarden,Bitwarden,自托管,musl,systemd
license: CC BY-NC 4.0
license_url: https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans
updated: 2026-12-07 00:24:17
---

# 我的密码管理器：从使用到私有化部署

## 往事

很早之前我就开始**使用密码管理器记密码**了。因为我考虑到了安全性，还得跨平台同步，同时也想找一个工具来保存我的密码。

之后我就去**哔哩哔哩**上找了很多密码管理器软件的**推荐视频**。我现在还能记得我当时是<u>看到了这个视频才决定使用Bitwarden作为我的密码管理器</u>的：

【还在被忘记密码折磨？你应该试试这款APP...】 
[https://www.bilibili.com/video/BV1hG411W7bb/](https://www.bilibili.com/video/BV1hG411W7bb/)
↓BV号↓

BV1hG411W7bb

之后我就将我的Chrome密码管理器中的密码全部导出，导入到<span class="hover-hint">Bitwarden<span class="hover-hint__tooltip"><span class="hint-title">Bitwarden</span>开源密码管理器，官方提供云端同步、浏览器扩展和多端 App，代码与协议开放，也可以自建服务端。文章开头用的就是它的官方云版本。</span></span>里面。

*有点想吐槽 IOS 旧版，系统自带的密码管理器居然不支持导出密码（新版可以）*

## 自搭建密码管理器服务器记录

因为我在之前的视频和我在Bitwarden中看到了自托管的选项，这就给我留下了一个印象。昨天（20261203）我突发奇想着去自己搭建一个密码管理器的服务器。在我咨询了下DeepSeek后，决定部署非官方的用Rust的重构版本[Vaultwarden](https://github.com/dani-garcia/vaultwarden)。**Vaultwarden** 是 **Bitwarden** 的轻量级开源替代实现，用 Rust 编写，资源占用极低。

### 环境

我用的还是我从阿里云上买的服务器，系统是**Alibaba Cloud Linux 3**（EL8 兼容，<span class="hover-hint">glibc<span class="hover-hint__tooltip"><span class="hint-title">glibc（GNU C Library，GNU C 运行库）</span>Linux 上几乎所有程序都依赖的 C 标准库。程序只能跑在 glibc 版本不低于编译环境的机器上，文章后面「新机器编出来的产物在旧服务器跑不了」就是这么来的。</span></span> 2.32）

开了**<span class="hover-hint">Tailscale<span class="hover-hint__tooltip"><span class="hint-title">Tailscale</span>基于 WireGuard 的虚拟组网工具，把不同机器连进一个加密私网，不用公网 IP 和端口映射。本文靠它访问服务器，所以 Vaultwarden 最终完全不暴露到公网。</span></span>**以供安全的网络访问

我给AI的权限是标准用户，不是root。因为我之前部署了网站，nginx被系统nginx（root）占用。于是它就打算用**用户态 nginx 实例<span class="hover-hint">反向代理<span class="hover-hint__tooltip"><span class="hint-title">反向代理</span>由服务端一侧的代理接收外部请求，再转发给本机的内部端口。这里系统 nginx 占着 80/443，于是一个用户态 nginx 把请求转给 Vaultwarden 监听的 8222 端口。</span></span>**Vaultwarden

还是一样没有root，AI决定用**用户级 <span class="hover-hint">systemd<span class="hover-hint__tooltip"><span class="hint-title">systemd</span>Linux 的系统与服务管理器，负责开机自启、崩溃重启和日志。加上 --user 后管理的是当前用户自己的服务，不需要 root 权限，本文两个服务都是这么跑的。</span></span>** 管理两个服务，为了开机自启

### 克隆源代码仓库

因为HTTPS的连接容易被重置，我要求AI用SSH的方式克隆源代码：

```bash
$env:GIT_SSH_COMMAND='ssh -i ***/.ssh/*** -o IdentitiesOnly=yes'
git clone git@github.com:dani-garcia/vaultwarden.git "***\vaultwarden"
```

然后将克隆下来的文件同步到服务器（通过<span class="hover-hint">SMB<span class="hover-hint__tooltip"><span class="hint-title">SMB（Server Message Block，服务器消息块）</span>Windows 局域网共享文件用的协议，Linux 上也能挂载成网络驱动器。文章把代码先 clone 到本地，再通过映射的驱动器同步到服务器。</span></span>协议）

```cmd
robocopy /MIR "***\vaultwarden\*" "*:\vaultwarden\"
```

其实我是可以直接在我映射的网络驱动器里面直接clone的，但是我现在才发现。

### 从源代码编译

我先让AI在我的服务器上编译，结果报错说OpenSSL的版本不够。系统内置的**OpenSSL**版本是 1.1.1k 这个上古版本，而依赖的一个包要 **OpenSSL 3**。

```text
error: failed to run custom build command for `openssl-sys`
```

然后AI就改用 **vendored OpenSSL**（编译时自带 OpenSSL 3.6.3）编译通过了。

然后服务器上的 **Perl** 生态是残缺的，**perl** 只有解释器，基础包根本没装

```bash
$ rpm -q perl
package perl is not installed
```

OpenSSL 的 Configure 需要 Time::Piece（<span class="hover-hint">XS 模块<span class="hover-hint__tooltip"><span class="hint-title">XS 模块</span>用 C 写的 Perl 扩展，编译时要 include perl.h 这类 CORE 头文件。系统只装了 perl 解释器、没装开发包，所以 Time::Piece 编不出来，Configure 就卡在这一步。</span></span>），而系统连 CORE 头文件都没有：

```bash
$ ls /usr/lib64/perl5/CORE/perl.h
no perl.h
```

还遇了一堆报错：

```text
Can't locate IPC/Cmd.pm
Can't locate ExtUtils/MakeMaker.pm
Can't locate Module/Metadata.pm
Can't locate version.pm
Can't locate Time/Piece.pm
```

罢了全交给AI吧

> *Hmmm，感觉阿里云的这个Linux有点不太适合我？下次我还是用Ubuntu吧*

#### 第一次编译，没能逃过OOM的结局

默认的**release**模式编译会被内核杀掉：

```test
error: could not compile `diesel` (lib)
...
(signal: 9, SIGKILL: kill)
```

用 **dmesg** 看了下：

```test
Out of memory: Killed process 2056498 (rustc) total-vm:1669260kB, anon-rss:838016kB ...
```

寄，爆内存了。

换个模式依旧因为内存不足被杀：

```bash
cargo build --profile release-low --features "sqlite,vendored_openssl"
# error: could not compile `diesel` (lib) ... (signal: 9, SIGKILL: kill)
```

结论：1.87 GiB 内存不适合在本机编译 Vaultwarden，换机器。

### 换机器

我先后了解了 WSL、VMWare 装 CentOS 的 ISO。但我最终选择使用我的 Kali 笔记本编译。

> 中途也考虑过用 VMware + CentOS 7 来编译。但 WSL 不能直接导入 ISO，得先装虚拟机再打包 rootfs；而且 CentOS 7 已经 EOL（End of Life）、gcc 4.8 编 OpenSSL 3 也有风险。最后放弃，直接走 <span class="hover-hint">musl<span class="hover-hint__tooltip"><span class="hint-title">musl（musl libc）</span>一个轻量的 C 标准库实现，常用来做完全静态链接的程序。用它编出来的二进制不依赖目标机的 glibc 和 OpenSSL，所以在新系统上编译、搬到旧服务器也能直接跑。</span></span>。

能用的另一台机器是装了 **Kali Rolling** 的笔记本（8 核 / 15 GiB）。但换机器又带来一个新问题：

**笔记本的 glibc 是 2.42，服务器是 2.32。** 直接拷过去会报：

```text
./vaultwarden: /lib64/libc.so.6: version `GLIBC_2.34' not found
```

所以不能简单 build，让产物完全不依赖服务器的 glibc、OpenSSL 和 SQLite。

#### 装工具链

```bash
sudo apt install -y build-essential musl-tools cmake pkg-config perl curl xz-utils

export RUSTUP_DIST_SERVER=https://rsproxy.cn
export RUSTUP_UPDATE_ROOT=https://rsproxy.cn/rustup
curl --proto '=https' --tlsv1.2 -sSf https://rsproxy.cn/rustup-init.sh | sh -s -- -y --no-modify-path --profile minimal
source ~/.cargo/env

cd ~/vaultwarden
rustup target add x86_64-unknown-linux-musl
```

cargo 也走 rsproxy 镜像，`~/.cargo/config.toml`：

```toml
[source.crates-io]
replace-with = "rsproxy-sparse"

[source.rsproxy-sparse]
registry = "sparse+https://rsproxy.cn/index/"

[net]
git-fetch-with-cli = true
```

#### 把源码搬过去

在 Windows 上打包（排除不需要的大目录）：

```powershell
tar -czf $env:TEMP\vw-src.tgz -C "***\vaultwarden" --exclude=target --exclude=.git --exclude=playwright --exclude=web-vault .
scp $env:TEMP\vw-src.tgz user@kali-laptop:~/
```

笔记本上解包：

```bash
mkdir -p ~/vaultwarden && tar -xzf ~/vw-src.tgz -C ~/vaultwarden
```

因为排除了 `.git`，编译时要用 `VW_VERSION` 手动补版本号，否则 `build.rs` 读不到 git tag。

#### 编译

```bash
cd ~/vaultwarden
VW_VERSION=1.0.0-ttwe77 CARGO_BUILD_JOBS=6 \
  cargo build --profile release-low \
  --features sqlite,vendored_openssl \
  --target x86_64-unknown-linux-musl
```

构建过程中还卡了一次：

```text
Updating git repository `https://github.com/microsoft/mimalloc`
```

<span class="hover-hint">mimalloc<span class="hover-hint__tooltip"><span class="hint-title">mimalloc</span>微软开源的通用内存分配器，可以替换系统默认的 malloc，主要用来补救 musl 自带分配器偏慢的问题。它是 Vaultwarden 的可选依赖，但解析依赖时照样会去拉一次仓库，国内网络就卡在这。</span></span> 是 git 依赖，即使没开 `enable_mimalloc`，解析依赖时也会拉一次。国内网络慢，挂加速：

```bash
git config --global url."https://ghfast.top/https://github.com/".insteadOf "https://github.com/"
```

#### 验证产物

```bash
BIN=~/vaultwarden/target/x86_64-unknown-linux-musl/release-low/vaultwarden
file "$BIN"   # ELF 64-bit ... statically linked
ldd  "$BIN"   # not a dynamic executable
```

#### 传回服务器并启动

笔记本上没有服务器的私钥（实测 `Permission denied (publickey)`），所以从 Windows 中转：

```powershell
scp user@kali-laptop:~/vaultwarden/target/x86_64-unknown-linux-musl/release-low/vaultwarden $env:TEMP\
scp -i ***/.ssh/server/id_rsa $env:TEMP\vaultwarden user@*.*.*.*:~/vaultwarden/vaultwarden
```

```bash
cd ~/vaultwarden && chmod +x vaultwarden && rm -rf target
set -a; . ./vaultwarden.env; set +a
./vaultwarden
```

#### 编译结果

```text
Finished `release-low` profile [optimized] target(s) in 8m 38s
```

产物 **46 MB**，静态链接校验通过：

```bash
$ file target/x86_64-unknown-linux-musl/release-low/vaultwarden
ELF 64-bit LSB pie executable, x86-64, version 1 (SYSV), static-pie linked,
BuildID[sha1]=161756d2..., stripped

$ ldd target/x86_64-unknown-linux-musl/release-low/vaultwarden
	statically linked

$ ./target/x86_64-unknown-linux-musl/release-low/vaultwarden --version
Vaultwarden 1.0.0-ttwe77
Web-Vault Version file missing
```

> 最后一行只是构建元数据提示（源码目录排除了 `.git` 和 web-vault），前端由 `WEB_VAULT_FOLDER` 提供，不影响运行。

### 证书

然后就是签发证书了，由于我之前专门为服务器签发过Tailscale的专用证书，这里不再阐述。

> *记得把自签名的证书导入到Windows的受信任的根证书颁发机构目录*

### 注册为服务

AI直接使用了用户级的**systemd**，改了：

- ~/vaultwarden/vaultwarden.env
- ~/.config/systemd/user/vaultwarden.service
- ~/.config/systemd/user/vaultwarden-nginx.service

还有一个用户态的 **Nginx**，主要是反向代理：

```conf
proxy_pass http://127.0.0.1:8222;          # 转发目标
proxy_http_version 1.1;                     # 必须 1.1，否则 WebSocket / keepalive 失效
proxy_set_header Host $host;                # 传递原始 Host
```

```conf
proxy_set_header Host              $host;                  # 原始域名
proxy_set_header X-Real-IP         $remote_addr;           # 直连客户端 IP
proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for; # 经过的代理链
proxy_set_header X-Forwarded-Proto $scheme;                # 原始协议 http/https
```

```conf
location /notifications/hub {
    proxy_pass http://127.0.0.1:8222;
    proxy_http_version 1.1;                        # ← 关键
    proxy_set_header Upgrade    $http_upgrade;     # ← 关键：请求升级
    proxy_set_header Connection "upgrade";         # ← 关键：确认升级
    proxy_set_header Host       $host;
    proxy_read_timeout 3600s;                      # 长连接，避免 60s 被掐断
}
```

检查一下：

```bash
$ /usr/sbin/nginx -t -c ~/vaultwarden/nginx/nginx.conf
nginx: the configuration file ***/vaultwarden/nginx/nginx.conf syntax is ok
nginx: configuration file ... test is successful
```

### 最终验证

```bash
$ systemctl --user is-active vaultwarden vaultwarden-nginx astrbot
active
active
active

$ ss -lnt | grep -E '8***|8***'
LISTEN 0 511 *.*.*.*:8*** *.*.*.*:*
LISTEN 0 128 *.*.*.*:8*** *.*.*.*:*

$ curl -s -o /dev/null -w '%{http_code}\n' http://*.*.*.*:8***/alive
200

$ curl -sk -o /dev/null -w '%{http_code}\n' --resolve *** \
    https://***/alive
200

$ curl -sk -o /dev/null -w '%{http_code}\n' --resolve *** \
    https://***/
200

$ curl -sk -o /dev/null -w '%{http_code}\n' --resolve *** \
    https://***/admin
200

$ systemctl --user is-enabled vaultwarden vaultwarden-nginx
enabled
enabled
```

### 收尾

注册完账号后关闭注册：

```bash
sed -i 's/^SIGNUPS_ALLOWED=.*/SIGNUPS_ALLOWED=false/' ~/vaultwarden/vaultwarden.env
systemctl --user restart vaultwarden

$ grep -E '^SIGNUPS_ALLOWED|^INVITATIONS_ALLOWED' ~/vaultwarden/vaultwarden.env
SIGNUPS_ALLOWED=false
INVITATIONS_ALLOWED=false
```

编译期间临时停掉的 <span class="hover-hint">AstrBot<span class="hover-hint__tooltip"><span class="hint-title">AstrBot</span>开源的多平台 AI 聊天机器人框架，能接 QQ、微信、Telegram、飞书等 IM 平台。常驻跑着比较吃内存，所以编译时先把它停掉腾地方。</span></span> 已恢复（这玩意也是个内存大户），服务器上的构建残留已清理：

```bash
systemctl --user start astrbot
rm -rf ~/vaultwarden/target     # 释放约 2.1G

$ df -h /home | tail -1
/dev/vda3  40G  22G  17G  57% /
```

关于 CDN：我曾考虑用阿里云 <span class="hover-hint">ESA<span class="hover-hint__tooltip"><span class="hint-title">ESA（Edge Security Acceleration，边缘安全加速）</span>阿里云的 CDN + 安全加速产品，默认只从 80/443 端口回源取内容。本机这两个端口被系统 nginx 占着，所以最后干脆不上公网。</span></span> 回源，但 ESA 默认只允许 80/443 回源，而本机 80/443 被系统 nginx 占用，一个人免费版最多弄一个网站。我最终决定**完全不上公网，只保留 Tailscale 访问**。

### 踩坑速查

| 现象                                                 | 根因                                                  | 解决                                                        |
| ---------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------- |
| GitHub HTTPS clone 被 reset                          | 网络                                                  | 改用 SSH + `IdentitiesOnly=yes`                             |
| robocopy 到 SMB 报 Access denied (exit 16)           | SMB 属性写入限制                                      | 改用 `Copy-Item`                                            |
| 服务 exit 127                                        | env 文件缺行尾换行，两行拼接                          | `sed` 拆行                                                  |
| `libmariadb.so.3 not found` / `libpq.so.5 not found` | RPM 二进制依赖                                        | 从 AlmaLinux 8 RPM 解包到 `lib/` + `LD_LIBRARY_PATH`        |
| `openssl-sys` 构建失败                               | 系统 OpenSSL 1.1.1 < 依赖要求的 3.x                   | `--features vendored_openssl`                               |
| `Can't locate Time/Piece.pm`                         | 系统没装 perl 基础包，且无 CORE 头文件无法编 XS       | 解包 `perl-Time-Piece` RPM 到 `~/perlroot`，加入 `PERL5LIB` |
| `diesel` 编译被 SIGKILL                              | 1.87G 内存 OOM（`release` 和 `release-low` 都扛不住） | 换 15G 机器编译                                             |
| Kali 产物在服务器跑不了                              | glibc 2.42 > 2.32                                     | `--target x86_64-unknown-linux-musl` 静态编译               |
| Windows curl 证书校验失败                            | schannel 查吊销                                       | `--ssl-no-revoke` + `--cacert rootCA.crt`                   |
| cargo 报 `TOML parse error at line 2, column 34`     | `~/.cargo/config.toml` 引号不配对（字符串没闭合）     | 整段重写镜像配置，逐个检查引号                              |
| 编译卡在 `Updating git repository .../microsoft/mimalloc` | mimalloc 是 git 依赖，即使没开 `enable_mimalloc`，解析依赖时也会拉取 | 挂 GitHub 加速：`git config --global url."https://ghfast.top/https://github.com/".insteadOf "https://github.com/"` |
| WSL 里没法直接用 CentOS 7 ISO 建编译环境             | WSL 只支持 `wsl --import` 导入 rootfs，不支持导入 ISO  | 放弃旧发行版，改用 musl 静态编译                            |
| 产物 `--version` 提示 `Web-Vault Version file missing` | 打包源码时排除了 `.git` 和 web-vault                  | 不是错误，前端由 `WEB_VAULT_FOLDER` 提供，不影响运行        |

### 参考

- Vaultwarden 仓库：<https://github.com/dani-garcia/vaultwarden>
- Vaultwarden Wiki（配置项 / 反向代理 / WebSocket）：<https://github.com/dani-garcia/vaultwarden/wiki>
- Tailscale：<https://tailscale.com/>
