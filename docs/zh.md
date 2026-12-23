# PackLens 中文使用手册

[下载离线单文件](https://github.com/pumpingelephant-lang/packlens-mrpack/releases/download/v0.2.0/PackLens-0.2.0.html) · [参与首轮试用](https://github.com/pumpingelephant-lang/packlens-mrpack/issues/1) · [试用反馈](https://github.com/pumpingelephant-lang/packlens-mrpack/issues/new?template=pilot.yml) · [返回项目首页](../README.md)

## 先试一下

1. 在 Windows 上解压整个工程，双击 `dist/PackLens.html`。拿到单独的 HTML 时可以直接打开。使用支持原始 Deflate 的新版浏览器。普通文件预览可能无法运行脚本。
2. 点击“试用示例”。这会加载两版虚构整合包以及本地依赖资料。无需登录和网络连接。
3. 应看到 1 个错误、4 个复核项和 2 条信息。点击“检查结果”，筛选客户端错误。示例中指南针模组需要 `vale_base >=2.0.0`，包里提供 1.9.0。
4. 切换“版本对比”，可以看到新增 4 个文件、移除 1 个、变更 2 个、未变 2 个。项目数和文件数分开统计，同一个项目可以发布多个文件。
5. 点击“导出报告”，可以复制、另存或打印。对比两版后会多出“更新日志”。JSON 保留英文规则编号，方便机器处理。筛选不会改变导出范围。给别人反馈时可选“分享摘要（仅统计）”，省略包名、文件路径和版本值。

所有示例均为元数据测试用例，无法用于游戏。另一份 `examples/QuietRidge.mrpack` 可验证无提示的情形。

## 检查自己的整合包

- 将新包放到“待检查版本”。可直接用 `.mrpack`、根目录含 `modrinth.index.json` 的普通 ZIP 或独立清单。暂不接受 CurseForge 的 manifest.json。
- 将旧包放在右侧或手机界面下方的“对照版本”。旧包只用于比较。修改输入后需重新运行，防止误看上一轮结果。
- 在“补充依赖信息”里选择对应实例的 mods 文件夹，或多选其中的 JAR。文件夹模式仅读取第一层 JAR，选择该实例使用的 Java 主版本。工具按 SHA-512 匹配当前清单，文件名相同但校验值不符的 JAR 会跳过。实际读取包内覆盖文件时无需补选同一个 JAR。
- 如果只有清单，仍可检查重复项目、安装路径、加载器和环境标记。仅凭链接通常无法读出模组自身的依赖声明。此时可加选离线版本资料。
- 除手动添加的文件外，程序无须访问实例文件夹，不会安装、运行、删除或替换任何模组。

## 如何判断结果

| 标记 | 建议操作 |
|---|---|
| 错误 | 优先检查明确冲突、缺失依赖或格式问题。确认并修复后重新扫描。 |
| 复核 | 可能涉及兼容层、不同版本或有意的配置。不要直接删除文件。 |
| 信息 | 覆盖顺序、缺失资料、环境变化等背景信息。 |
| 依赖覆盖 | 顶层 mods 目录 JAR 条目中，有适用的 Fabric、Forge、NeoForge 描述或 Modrinth 版本记录的数量。数值高也不能保证启动成功。 |

服务端指独立的专用服务器。客户端单机游戏中的内置服务器不等同于专用服务器。Fabric 的声明检查最深入。Forge 和 NeoForge 支持常见 TOML 字段、依赖端别与简单数字区间。复杂限定符和内嵌 JarJar 依赖需复核。Quilt 以清单、加载器标记和补充的版本资料为主。

对比两版时先看“本次新增”和“仅本次核查”。“原有提示”只匹配可比的结构问题。“本次未再出现”可能由改名或缺少证据造成。即使能读取多套一层目录、清单改名或缺少版本号的包，也要先修复打包错误。共享目录中的资源包仅按组提示。请检查是否误带日志、存档或服务器列表。


## 在 Windows 上批量检查

使用 Node.js 22.16 或更新版本。浏览器版无需 Node。打开已解压的工程文件夹，在地址栏输入 `powershell`，回车。以下演示使用附带样本。

```powershell
node .\cli.mjs .\examples\CopperVale-1.3.mrpack --previous .\examples\CopperVale-1.2.mrpack --mods-dir .\examples --catalog .\examples\versions.json --lang zh --fail-on never
```

对自己的文件，可将路径改为实际地址。包含空格的路径要保留引号。以下命令仅在当前文件夹新建所选报告，使用前确认输出文件名未被占用。

```powershell
node .\cli.mjs ".\current.mrpack" --mods-dir ".\mods" --java 21 --lang zh | Out-File -Encoding utf8 ".\inspection.md"
```

同时输入同类旧版并加上 `--only-new` 后，退出码判定会跳过原有的结构提示，仍会计入只在本次检查的依赖风险。可用 `--format summary` 生成仅统计的摘要。

默认退出码 1 表示有错误，2 表示输入或运行失败。只想查看完整报告时可加 `--fail-on never`。仍会显示检查结果。

## 可选的联网资料准备

HTML 和检查命令都离线运行。源码包另附一个独立脚本用于获取公开版本资料。下面第一行只预览 ID，不联网。第二行带有明确的联网参数，会把版本编号发往 Modrinth 官方 API，服务方也能看到 IP 等网络信息。若版本清单需要保密，请只使用本地 JAR。不会发送整合包本体、JAR、文件路径或登录信息。

```powershell
node .\versions.mjs ".\current.mrpack"
node .\versions.mjs ".\current.mrpack" --online --out ".\versions.json"
```

成功后，在界面“补充依赖信息”里选中生成的 JSON。不会覆盖已有同名文件。旧版下载地址、未收录项目、限流或网络中断都会影响可获得的资料。示例使用虚构的项目编号，请直接使用附带的 versions.json。

## 发布前的最后检查

先备份世界，在干净的客户端和专用服务端分别测试一次。公开报告前检查包名、文件名和版本信息。详细的匹配规则和上限见 [检查说明](rules.md)。
