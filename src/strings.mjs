// Keys / 简体中文 / English / Deutsch
export const locales=['zh','en','de'];
const copy={};
function add(lines){
  for(const line of lines.trim().split('\n')){
    const [key,...words]=line.split('|');
    if(Object.hasOwn(copy,key)||words.length!==3||words.some(s=>!s.trim()))throw new Error('Translation key '+key);
    copy[key]=words;
  }
}
export const tr=(lang,key)=>copy[key]?.[locales.indexOf(lang)]??key;
export const words=copy;
add(`
blocked|浏览器预览未运行脚本，请下载后用新版浏览器打开。|Download and open in a modern browser to run the tool.|Zum Ausführen herunterladen und in einem aktuellen Browser öffnen.
local|仅在本机运行|Runs locally|Läuft lokal
help|使用帮助|How it works|Anleitung
close|关闭|Close|Schließen
dark|切换明暗主题|Switch theme|Farbschema wechseln
language|界面语言|Language|Sprache
intro|整合包发布前检查|Modpack preflight|Modpack prüfen
subtitle|检查模组冲突、两端配置和版本变化。文件留在这台设备上。|Check conflicts, side settings and updates without uploading your files.|Konflikte, Seiten und Änderungen prüfen. Alle Dateien bleiben auf diesem Gerät.
current|待检查版本|Current pack|Aktuelles Paket
previous|对照版本|Previous pack|Vorheriges Paket
pick|选择整合包|Choose a pack|Paket wählen
pickPrev|添加旧版以对比|Compare an older release|Ältere Version hinzufügen
drag|点击选择或拖入一个文件|Click or drop one file here|Klicken oder Datei ablegen
opt|可选|Optional|Optional
swap|交换版本|Swap packs|Versionen tauschen
removeFile|移除|Remove file|Datei entfernen
advanced|补充依赖信息|Add dependency data|Abhängigkeitsdaten ergänzen
advancedText|只对待检查版本生效。普通整合包通常只有下载地址，可补选安装目录里的 JAR 或离线版本资料，工具不会自动下载。|For the current pack only. Most packs link to files. Add installed JARs or offline version records for deeper checks. No downloads occur.|Nur für die aktuelle Version. Viele Pakete enthalten nur Verweise. Lokale JARs oder Versionsdaten ergänzen die Prüfung. Kein Download.
jarInput|本地模组 JAR|Local mod JARs|Lokale Mod-JARs
jarHelp|可多选，按 SHA-512 匹配，仅读取元数据。|Select multiple files. Matched by SHA-512. Metadata only.|Mehrfachauswahl. Zuordnung über SHA-512. Nur Metadaten.
catalog|Modrinth 版本资料|Modrinth version data|Modrinth-Versionsdaten
catalogHelp|可用源码包中的 versions.mjs 准备 API v2 版本 JSON。|Use versions.mjs in the source kit to prepare API v2 JSON.|API-v2-JSON lässt sich mit versions.mjs aus dem Quellpaket vorbereiten.
java|目标 Java 版本|Target Java version|Java-Zielversion
auto|暂不检查|Skip check|Nicht prüfen
scan|开始检查|Run checks|Prüfen
rescan|重新检查|Run again|Erneut prüfen
demo|试用示例|Try example|Beispiel testen
demoLabel|合成示例|Synthetic example|Testdaten
clear|清空|Reset|Leeren
cancel|取消|Cancel|Abbrechen
scanning|正在读取元数据|Reading metadata|Metadaten werden gelesen
checking|分析中…|Analyzing…|Prüfung läuft…
attachments|已选文件|Selected files|Ausgewählte Dateien
selectFiles|选择文件|Choose files|Dateien wählen
oneOnly|请每次选择一个整合包。|Select one pack at a time.|Jeweils ein Paket auswählen.
noCurrent|请先选择待检查版本。|Choose the current pack first.|Zuerst das aktuelle Paket wählen.
demoHelp|示例只含虚构数据，不可安装。选择自己的整合包会退出示例。|Examples are synthetic and not installable. Selecting your pack ends the demo.|Beispiele sind fiktiv und nicht installierbar. Ein eigenes Paket beendet die Demo.
pickType|支持 .mrpack、包含根清单的 .zip 或 modrinth.index.json|Accepts .mrpack, .zip with a root index, or modrinth.index.json|Für .mrpack, .zip mit Index im Stamm oder modrinth.index.json
privacy|不上传文件 · 不运行模组 · 不修改整合包|No uploads · No mod execution · Read-only|Kein Upload · Keine Mod-Ausführung · Nur Lesezugriff
tip1|先选一个包|Start with one pack|Ein Paket wählen
tip1body|检查路径、哈希格式、重复项目和两端标记。|Check paths, hash format, duplicates and side flags.|Pfade, Hashformat, Duplikate und Seiten prüfen.
tip2|补充本地文件|Add local files|Lokale Dateien ergänzen
tip2body|读取 Fabric 及常见 Forge 系依赖，标出核查范围。|Read Fabric and common Forge-family rules and see coverage.|Fabric und gängige Forge-Regeln samt Abdeckung prüfen.
tip3|对比并导出|Compare and export|Vergleichen und exportieren
tip3body|加上旧包，生成变更日志和可分享的检查报告。|Add the old pack to produce a changelog and report.|Mit dem alten Paket Änderungen und Bericht erstellen.
help1|导入与比较|Import and compare|Import und Vergleich
help1body|直接选取 Modrinth 整合包。单个包即可检查，旧包只用作对照。两边格式不同时仅比较清单。不会修改文件，刷新页面即可重置。|Select a Modrinth pack. The older file is a baseline only. Mixed archive and JSON comparisons use the index only. Refresh to reset. Files are never modified.|Modrinth-Paket wählen. Die ältere Datei dient nur zum Vergleich. Bei ZIP und JSON wird nur der Index verglichen. Neuladen setzt alles zurück. Dateien bleiben unverändert.
help2|依赖覆盖率怎么看|Reading coverage|Prüfumfang verstehen
help2body|覆盖率统计 mods/ 下有可用资料的顶层 JAR。支持 Fabric v1 和声明的嵌套库，以及 Forge、NeoForge 常见 TOML 字段和数字区间。Quilt 主要检查清单与版本资料。缺少 env 时按两端候选处理。|Coverage counts top-level mods/ JARs with usable records. Checks Fabric v1 and declared nested libraries, common Forge and NeoForge TOML fields and numeric ranges. Quilt relies on the index and version data. Missing env admits both sides.|Abdeckung zählt JARs direkt in mods/ mit nutzbaren Daten. Fabric v1 samt deklarierten Bibliotheken, gängige Forge- und NeoForge-Felder und Zahlenbereiche. Quilt über Index und Versionsdaten. Ohne env werden beide Seiten geprüft.
help3|检查范围|What this checks|Grenzen der Prüfung
help3body|静态检查不能保证成功启动。专用服务端和单人游戏内置服务端有区别。检查不会解析游戏逻辑、运行安装器或联网。请备份后在独立实例验证。|Static checks cannot guarantee startup. Server means a dedicated server. No code execution, installer or network access. Back up and test separately.|Statische Prüfung garantiert keinen Start. Server meint dedizierte Server. Kein Code, Installer oder Netzwerkzugriff. Vorab sichern und separat testen.
help4|格式和限制|File limits|Dateigrenzen
help4body|ZIP 需为标准存储或 Deflate，未加密，非 ZIP64。单包上限 2 GiB，清单 8 MiB，最多 5,000 条。每个 JAR 上限 64 MiB，累计处理预算 512 MiB。小内存设备建议先只选整合包。|Standard stored or Deflate ZIP, no encryption or ZIP64. Up to 2 GiB per pack, 8 MiB and 5,000 entries per index, 64 MiB per JAR and a 512 MiB read budget. On smaller devices start with just the pack.|Standard-ZIP mit Store oder Deflate, ohne Verschlüsselung und ZIP64. Bis 2 GiB pro Paket, 8 MiB und 5.000 Einträge je Index, 64 MiB je JAR, 512 MiB Lesebudget. Mobil zuerst nur das Paket wählen.
help5|分享前检查|Before sharing|Vor dem Teilen
help5body|导出会包含包名、文件路径和版本信息，请先检查隐私。报告不含原始下载链接或文件内容。|Review pack names, paths and versions before sharing. Reports omit raw download links and file contents.|Paketnamen, Pfade und Versionen vor dem Teilen prüfen. Keine Downloadlinks oder Dateiinhalte im Bericht.
statusError|发现阻断项|Blocking issues|Blockierende Probleme
statusWarn|有待复核项|Review needed|Prüfung erforderlich
statusOK|已检查部分未见冲突|No conflicts detected in checked data|Keine Konflikte im geprüften Umfang
scopeNote|仅检查可见元数据，启动兼容性仍需实测。|Metadata only. Test startup in a separate instance.|Nur Metadaten. Start separat testen.
scopeGap|部分 JAR 缺少依赖资料。可补选本地 JAR 或版本 JSON 后重新检查。|Some JARs lack dependency records. Add local JARs or version JSON and run again.|Einigen JARs fehlen Angaben. Lokale JARs oder Versions-JSON ergänzen und erneut prüfen.
scope|依赖覆盖|Dependency coverage|Abdeckung
project|项目|Project|Projekt
projects|可识别项目|Identified projects|Erkannte Projekte
files|文件清单|Files|Dateien
file|文件|File|Datei
overrides|覆盖文件|Overrides|Überschreibungen
issues|检查结果|Findings|Befunde
diff|版本对比|Changes|Änderungen
all|全部|All|Alle
error|错误|Errors|Fehler
warn|复核|Review|Hinweise
info|信息|Notes|Info
client|客户端|Client|Client
server|服务端|Server|Server
both|两端|Both sides|Beide Seiten
general|通用|General|Allgemein
side|运行环境|Side|Seite
allSides|全部环境|All sides|Alle Seiten
allLevels|全部级别|All levels|Alle Stufen
allChanges|全部变更|All changes|Alle Änderungen
severity|级别|Priority|Stufe
search|搜索文件名、项目 ID 或规则|Search files, project IDs or rules|Datei, Projekt-ID oder Regel suchen
filterReset|清除筛选|Reset filters|Filter löschen
emptyFilter|没有符合条件的记录|No results for these filters|Keine passenden Treffer
emptyOK|当前检查范围内没有提示。|No findings within the current scope.|Keine Befunde im geprüften Umfang.
noDiff|未见清单或覆盖文件变化。|No indexed or override file changes found.|Keine Änderungen im Index oder bei Überschreibungen.
noPrevious|添加对照版本并重新检查，即可查看变化。|Add a previous pack and run again to compare.|Älteres Paket hinzufügen und erneut prüfen.
next|下一页|Next|Weiter
prev|上一页|Previous|Zurück
path|路径|Path|Pfad
source|来源|Source|Quelle
version|版本|Version|Version
content|文件内容或大小|Content or size|Inhalt oder Größe
index|索引|Index|Index
unknown|未标明|Unspecified|Unbekannt
required|必需|Required|Erforderlich
optional|可选|Optional|Optional
unsupported|不支持|Unsupported|Nicht unterstützt
add|新增|Added|Neu
remove|移除|Removed|Entfernt
change|变更|Changed|Geändert
same|未变|Unchanged|Unverändert
summary|概览|Overview|Übersicht
dependencies|游戏与加载器|Game and loader|Spiel und Loader
before|原版本|Before|Vorher
after|新版本|After|Nachher
projectDelta|共有 / 新增 / 移除项目|Projects shared / added / removed|Projekte gemeinsam / neu / entfernt
inspect|查看详情|Show details|Details anzeigen
dataSource|元数据|Metadata|Metadaten
unverified|依赖未核实|Dependencies not verified|Abhängigkeiten ungeprüft
export|导出报告|Export|Exportieren
report|检查报告|Inspection report|Prüfbericht
log|更新日志|Changelog|Änderungsprotokoll
reportFull|导出不受界面筛选影响。|Exports ignore the current filters.|Der Export ist unabhängig von den Filtern.
copy|复制文本|Copy text|Text kopieren
copied|已复制|Copied|Kopiert
selectText|已选中文本，请手动复制。|Text selected. Copy it manually.|Text markiert. Bitte manuell kopieren.
save|保存文件|Save file|Datei speichern
print|打印或存为 PDF|Print / Save PDF|Drucken / PDF
more|详情|Details|Details
onlyNotes|静态元数据检查，未运行任何模组。|Static metadata analysis. No mods were run.|Statische Metadatenprüfung. Keine Mods ausgeführt.
`);

add(`
issue_url|下载地址缺失或不符合 HTTPS 要求，请检查文件来源。|Missing or invalid HTTPS download URL. Check the source.|HTTPS-Download fehlt oder ist ungültig. Quelle prüfen.
issue_multiUrl|下载镜像指向多个项目或版本，需确认文件身份。|Mirrors reference different projects or versions. Verify the file.|Spiegel verweisen auf verschiedene Projekte oder Versionen. Datei prüfen.
issue_mcMissing|缺少 Minecraft 版本，请补全 dependencies.minecraft。|Set the missing dependencies.minecraft version.|Fehlende Version in dependencies.minecraft ergänzen.
issue_loaderMix|同时声明了多个加载器，需确认目标平台。|Multiple loaders declared. Confirm the intended platform.|Mehrere Loader deklariert. Zielplattform prüfen.
issue_badPath|目标路径无效或可能越界，请改为实例内相对路径。|Invalid or unsafe destination. Use a relative instance path.|Unsicherer Zielpfad. Relativen Pfad in der Instanz verwenden.
issue_pathDupe|同一路径重复出现，确认应保留的条目。|Repeated destination path. Review duplicate entries.|Doppelter Zielpfad. Einträge prüfen.
issue_pathCase|路径仅大小写或字符规范不同，可能在 Windows 上冲突。|Paths may collide on case-insensitive file systems.|Pfade können auf Windows oder bei Unicode-Normalisierung kollidieren.
issue_badSize|fileSize 缺失或无效，请重新导出清单。|Missing or invalid fileSize. Export the index again.|fileSize fehlt oder ist ungültig. Index neu exportieren.
issue_digest|哈希缺失或格式错误，请重新生成文件校验值。|Missing or malformed digest. Regenerate the index hashes.|Prüfsumme fehlt oder ist ungültig. Hashwerte neu erzeugen.
issue_badEnv|客户端或服务端的 env 标记无效。|Invalid or incomplete side flags in env.|Seitenangabe in env ist ungültig oder unvollständig.
issue_noSide|两端都标为不支持，此文件没有安装目标。|Both sides are unsupported. This file has no install target.|Beide Seiten ausgeschlossen. Kein Installationsziel.
issue_unknownEnv|部分文件未声明环境，按两端候选分析。|Files without env are treated as candidates on both sides.|Dateien ohne env werden für beide Seiten geprüft.
issue_noArchive|仅提供了清单，无法看到包内覆盖文件。|Index only. Bundled overrides cannot be checked.|Nur Index. Eingebettete Überschreibungen nicht prüfbar.
issue_loaderMissing|发现模组 JAR，但没有识别到加载器，请核对依赖。|Mod JARs found without a known loader. Check dependencies.|Mod-JARs ohne bekannten Loader. Abhängigkeiten prüfen.
issue_emptyPack|没有找到待安装文件。|No installable files found.|Keine zu installierenden Dateien gefunden.
issue_overlay|覆盖层替换了已有文件，请确认覆盖顺序符合预期。|An override replaces an earlier file. Check layer order.|Eine Ebene ersetzt eine Datei. Reihenfolge prüfen.
issue_sameJar|不同路径声明了相同的 JAR 哈希，可能重复加载。|Multiple JAR paths share a digest. Check for duplicate loading.|Mehrere JAR-Pfade mit gleichem Hash. Doppelladung prüfen.
issue_visualServer|光影或资源包标记为服务端必需，请确认有此需求。|Shader or resource pack required on the server. Verify intent.|Shader- oder Ressourcenpaket auf dem Server erforderlich. Absicht prüfen.
issue_dupProject|同一项目包含多个文件，请核实版本和加载器。|Several files share a project ID. Verify versions and loaders.|Mehrere Dateien mit gleicher Projekt-ID. Versionen und Loader prüfen.
issue_sideChange|客户端或服务端安装标记已变更。|Installation flags changed for this side.|Installationsstatus für diese Seite geändert.
issue_rename|两版名称不同，请确认选择了正确的对照包。|Pack names differ. Confirm the baseline.|Paketnamen weichen ab. Vergleichspaket prüfen.
issue_reuse|文件或依赖变化但沿用版本号，发布前请核对。|Files or dependencies changed under the same version ID.|Dateien oder Abhängigkeiten bei gleicher Versions-ID geändert.
issue_differentSources|输入格式不同，对比已排除覆盖层。|Different source formats. Overrides excluded from the comparison.|Unterschiedliche Quellen. Überschreibungen im Vergleich ausgelassen.
issue_truncated|结果超过显示上限，部分提示已省略。|Finding limit reached. Some entries were omitted.|Befundgrenze erreicht. Einige Einträge fehlen.
issue_catalogMismatch|离线版本资料与项目或哈希不符，已忽略该记录。|Project or digest mismatch. Version record ignored.|Projekt oder Hash weicht ab. Versionsdatensatz ignoriert.
issue_catalogMC|该版本的支持列表不含当前 Minecraft 版本。|The version record does not list this Minecraft release.|Diese Minecraft-Version ist im Datensatz nicht angegeben.
issue_catalogLoader|该版本未列出当前加载器，请检查兼容层。|Loader not listed for this version. Check compatibility layers.|Loader nicht aufgeführt. Kompatibilitätsschichten prüfen.
issue_catalogUnused|版本资料未匹配任何清单文件。|No version records matched the index.|Keine Versionsdaten passen zum Index.
issue_catalogConflict|离线资料明确声明与已选项目不兼容。|A version record declares an incompatibility with a selected project.|Laut Versionsdaten mit gewähltem Projekt inkompatibel.
issue_catalogVersion|找到依赖项目，但未匹配声明的特定版本。|Project present but the specified dependency version was not matched.|Projekt vorhanden, geforderte Version nicht gefunden.
issue_catalogMissing|索引中未找到资料列出的必需依赖，请核实是否内置。|Required dependency not identified in the index. Check for bundled copies.|Pflichtabhängigkeit im Index nicht erkannt. Eingebettete Kopien prüfen.
issue_jarLoader|JAR 标记与目标加载器不同，请检查是否使用了兼容层。|JAR markers differ from the loader. Check compatibility layers.|JAR-Marker weichen vom Loader ab. Kompatibilität prüfen.
issue_jarSide|JAR 声明仅支持另一端，当前却标为必需。|This side requires a JAR declared for the other side only.|Diese Seite verlangt ein JAR, das nur die andere Seite unterstützt.
issue_modId|两个顶层模组声明相同 Fabric ID，请检查重复版本。|Two top-level mods claim the same Fabric ID. Check duplicates.|Zwei Hauptmods haben dieselbe Fabric-ID. Duplikate prüfen.
issue_recommend|未找到匹配的推荐依赖，通常可以继续。|Recommended dependency not matched. Usually non-blocking.|Empfohlene Abhängigkeit nicht gefunden. Meist unkritisch.
issue_depUnknown|可见资料中未找到该必需依赖，需补全元数据后确认。|Required dependency not identified in available data. Add metadata to verify.|Pflichtabhängigkeit nicht erkennbar. Metadaten zur Prüfung ergänzen.
issue_depMissing|未找到 Fabric 声明的必需依赖，请核实安装。|Required Fabric dependency missing from inspected mods. Check installation.|Fabric-Pflichtabhängigkeit fehlt in geprüften Mods. Installation prüfen.
issue_range|无法可靠判断版本条件，请人工核对。|Cannot resolve this version range reliably. Check manually.|Versionsbedingung nicht eindeutig. Manuell prüfen.
issue_break|模组命中了 Fabric 的 breaks 条件，请更换版本。|Fabric breaks rule matched. Review the mod versions.|Fabric-Regel breaks trifft zu. Versionen prüfen.
issue_conflict|模组命中了 Fabric 的 conflicts 条件，请核对。|Fabric conflicts rule matched. Review this combination.|Fabric-Regel conflicts trifft zu. Kombination prüfen.
issue_rangeFail|已装版本不满足 Fabric 依赖要求。|Installed version does not satisfy the Fabric dependency.|Installierte Version erfüllt die Fabric-Abhängigkeit nicht.
issue_optionalDep|必需依赖只能由可选文件满足，请核对安装选择。|A required dependency is only supplied by an optional file.|Pflichtabhängigkeit nur durch optionale Datei erfüllt.
issue_javaUnknown|未指定 Java 版本，已跳过 Java 条件。|Java target not specified. Java constraints skipped.|Java-Version fehlt. Java-Prüfung übersprungen.
issue_partialJar|部分嵌套库未能读取，依赖检查可能不完整。|Some nested libraries could not be read. Coverage is partial.|Einige eingebettete Bibliotheken nicht lesbar. Prüfung unvollständig.
issue_jarUnreadable|无法解析 JAR 元数据，请检查文件和版本。|Could not read JAR metadata. Check the file and format.|JAR-Metadaten nicht lesbar. Format prüfen.
issue_noDescriptor|未找到支持的加载器描述文件。|No known loader descriptor found.|Keine bekannte Loader-Beschreibung gefunden.
issue_jarLarge|单个 JAR 超过 64 MiB，已跳过。|JAR exceeds 64 MiB. Skipped.|JAR größer als 64 MiB. Übersprungen.
issue_hashMiss|同名本地 JAR 的 SHA-512 与清单不符，已跳过。|A same-name local JAR failed SHA-512 matching. Skipped.|SHA-512 der gleichnamigen lokalen JAR weicht ab. Übersprungen.
issue_jarUnused|本地 JAR 未匹配任何清单校验值，已跳过。|Local JAR matched no index digest. Skipped.|Lokale JAR passt zu keinem Index-Hash. Übersprungen.
issue_sizeMismatch|本地文件大小与已匹配的清单记录不符。|Local size differs from the matched index record.|Lokale Größe weicht von der Indexangabe ab.
issue_coverage|部分模组缺少可读的依赖资料。|Dependency records are unavailable for some mods.|Für einige Mods fehlen Abhängigkeitsdaten.
`);
add(`
err_abort|已取消检查。|Scan canceled.|Prüfung abgebrochen.
err_utf8|元数据或文件名不是有效的 UTF-8。|Metadata or file name is not valid UTF-8.|Metadaten oder Dateiname sind kein gültiges UTF-8.
err_budget|处理量过大，请减少本地 JAR 数量或拆分检查。|Read budget exceeded. Reduce local JARs or split the scan.|Lesebudget überschritten. Weniger lokale JARs wählen.
err_json|JSON 解析失败，请检查格式。|Cannot parse JSON. Check the file format.|JSON nicht lesbar. Format prüfen.
err_limit|文件、条目数或元数据超过限制，详见帮助。|File, entry count or metadata exceeds limits. See help.|Datei, Einträge oder Metadaten zu groß. Siehe Hilfe.
err_zip|ZIP 目录无效或文件不完整，请重新导出。|Invalid or truncated ZIP directory. Re-export the pack.|ZIP-Verzeichnis ungültig oder unvollständig. Paket neu exportieren.
err_ziptype|仅支持未加密、单卷、非 ZIP64 的存储或 Deflate 格式。|Use unencrypted, single-volume standard ZIP with Store or Deflate.|Unverschlüsseltes, einteiliges Standard-ZIP mit Store oder Deflate verwenden.
err_deflate|此浏览器不支持原始 Deflate，请改用新版浏览器或导入清单。|Raw Deflate unavailable. Use a newer browser or import the JSON index.|Deflate fehlt. Aktuellen Browser nutzen oder Index importieren.
err_corrupt|解压后的长度或 CRC 校验失败，请检查压缩包。|Data size or CRC check failed. Check the archive.|Länge oder CRC fehlerhaft. Archiv prüfen.
err_path|压缩包内路径不安全，已停止读取。|Unsafe archive path. Reading stopped.|Unsicherer Archivpfad. Lesen gestoppt.
err_dupeZip|压缩包有多个同名文件，无法安全区分。|Duplicate archive entries are ambiguous.|Doppelte Dateinamen im Archiv sind mehrdeutig.
err_root|根目录缺少 modrinth.index.json。请使用 Modrinth 包，暂不支持 CurseForge 清单。|Missing modrinth.index.json at the root. Use a Modrinth pack. CurseForge indices are not supported.|modrinth.index.json fehlt im Stamm. Nur Modrinth-Pakete, keine CurseForge-Indizes.
err_missing|找不到指定的压缩包条目。|Archive entry not found.|Archiveintrag fehlt.
err_empty|文件为空，请重新选择。|Empty file. Select a pack.|Leere Datei. Paket auswählen.
err_schema|请核对 name、versionId、dependencies 与 files 字段。|Check name, versionId, dependencies and files.|name, versionId, dependencies und files prüfen.
err_format|仅支持 Minecraft 的 Modrinth 格式 1。|Only Minecraft Modrinth format 1 is supported.|Nur Modrinth-Format 1 für Minecraft unterstützt.
err_entry|以下序号的清单文件条目无效。|Invalid index entry at position|Ungültiger Indexeintrag an Position
err_crypto|当前环境不支持 SHA-512，请使用新版浏览器或暂时移除本地 JAR。|SHA-512 unavailable. Use a current browser or remove local JARs.|SHA-512 fehlt. Aktuellen Browser verwenden oder lokale JARs entfernen.
err_catalog|版本资料格式不符，请提供 Modrinth API v2 版本数据。|Invalid version records. Supply Modrinth API v2 version data.|Ungültige Versionsdaten. Modrinth API v2 verwenden.
err_java|请输入 Java 主版本或点分数字。|Supply a numeric Java version.|Numerische Java-Version angeben.
err_jarMeta|Fabric 元数据不完整或格式暂不支持。|Incomplete or unsupported Fabric descriptor.|Fabric-Beschreibung unvollständig oder nicht unterstützt.
err_unknown|读取失败，请确认文件可访问，或减少输入再试。|Could not read files. Check access or reduce the input size.|Lesen fehlgeschlagen. Zugriff prüfen oder Eingabe reduzieren.
`);


add(`
issue_wrongIndex|发现 Modrinth 清单误命名为 manifest.json。请重新导出，确保根目录文件名为 modrinth.index.json。|The Modrinth index is named manifest.json. Re-export with modrinth.index.json at the archive root.|Der Modrinth-Index heißt manifest.json. Neu exportieren und modrinth.index.json im Stamm ablegen.
issue_wrappedIndex|整合包外多套了一层目录。请直接打包该目录内的文件，确保清单位于根目录。|The pack is wrapped in an extra folder. Archive the folder contents so the index is at the root.|Zusätzlicher Ordner um das Paket. Ordnerinhalt direkt packen, damit der Index im Stamm liegt.
issue_emptyVersion|versionId 缺失或为空，请填写唯一的发布版本号。|Empty versionId. Set a unique release identifier.|Leere versionId. Eindeutige Versionskennung festlegen.
issue_sharedVisual|共用覆盖层含光影或资源包。若只给玩家使用，考虑移到 client-overrides。|The shared override layer includes a shader or resource pack. For client use only, consider client-overrides.|Shader- oder Ressourcenpaket in gemeinsamen Dateien. Bei reiner Client-Nutzung client-overrides erwägen.
issue_serverVisual|专用服务端覆盖层包含光影或资源包，请复核目标。|The dedicated server override contains a shader or resource pack. Review the target.|Shader- oder Ressourcenpaket für den dedizierten Server. Ziel prüfen.
issue_privateFiles|这些目录或文件可能包含本地记录。发布前请复核。仅检查名称，未读取内容。|These files may contain local data. Review before publishing. Names checked only.|Möglicherweise lokale Daten. Vor Veröffentlichung prüfen. Nur Dateinamen geprüft.
issue_serverList|包中包含服务器列表。请确认只含计划公开的条目。|A server list is included. Confirm its entries are intended for distribution.|Serverliste enthalten. Einträge vor der Veröffentlichung prüfen.
issue_forgePartial|只能读取部分 Forge 系元数据，请复核嵌套模组或非常规 TOML。|Partial Forge-family metadata. Check nested mods or unsupported TOML.|Forge-Metadaten teilweise lesbar. Eingebettete Mods und TOML prüfen.
issue_forgeDuplicate|多个顶层 JAR 声明了同一个 Forge 系模组编号。|Multiple top-level JARs declare this Forge-family mod ID.|Mehrere JARs verwenden dieselbe Forge-Mod-ID.
issue_forgeMissing|Forge 系描述文件指定的必需依赖未找到，请检查安装。|Required Forge-family dependency missing from the inspected files.|Erforderliche Forge-Abhängigkeit in den geprüften Dateien nicht gefunden.
issue_forgeRange|当前版本不符合 Forge 系依赖的数值范围。|Version outside the declared Forge-family numeric range.|Version außerhalb des angegebenen Forge-Versionsbereichs.
issue_forgeConflict|NeoForge 的不兼容或不建议共存条件命中，请查看版本要求。|A NeoForge incompatibility or discouraged rule matched. Review versions.|Eine inkompatible oder nicht empfohlene NeoForge-Kombination wurde erkannt.
introduced|本次新增|New findings|Neu erkannt
carried|原有提示|Carried over|Übernommen
currentOnly|仅本次核查|Current scan only|Nur aktuell geprüft
cleared|本次未再出现|No longer seen|Nicht mehr erkannt
changeScope|提示变化|Finding changes|Befundänderungen
allStates|全部状态|All statuses|Alle Status
deltaCaution|只比较可直接对照的清单与覆盖层提示。仅本次核查的项目没有旧版证据。|Only comparable index and override findings are matched. Current-only checks lack baseline evidence.|Nur vergleichbare Index- und Dateibefunde werden abgeglichen. Für aktuelle Einzelprüfungen fehlen Vergleichsdaten.
noMatch|两版无法完整对照，保留全部本次提示。|These inputs lack a comparable baseline. All current findings are kept.|Kein vollständiger Vergleich möglich. Alle aktuellen Hinweise bleiben erhalten.
safeSummary|分享摘要（仅统计）|Share summary (counts only)|Kurzbericht (nur Zahlen)
safeHelp|仅导出规则与统计，省略包名、路径、版本值、哈希和项目编号。|Only counts and rule labels are exported. Pack names, paths, version values, hashes and IDs are omitted.|Nur Zahlen und Prüfregeln. Keine Paketnamen, Pfade, Versionswerte, Hashes oder IDs.
pickFolder|选择 mods 文件夹|Choose mods folder|mods-Ordner wählen
folderEmpty|未找到顶层 JAR。请选择实例中的 mods 文件夹。|No top-level JARs. Choose the instance’s mods folder.|Keine JARs auf oberster Ebene. Bitte den mods-Ordner wählen.
folderNote|仅检查所选文件夹第一层的 JAR，不递归。|Only JARs directly in the selected folder are checked.|Nur JARs direkt im ausgewählten Ordner werden geprüft.
diag|仅供诊断，打包错误仍需修复|Diagnostic scan. Packaging needs repair.|Diagnoseansicht. Paketstruktur korrigieren.
needsEvidence|依赖资料不完整|Incomplete dependency data|Abhängigkeitsdaten unvollständig
`);
add(`
issue_placeholder|发现未替换的构建变量。请先生成正式清单，再检查发布包。|Unresolved build placeholder. Generate the final manifest before release.|Nicht ersetzter Platzhalter. Vor Freigabe den Index generieren.
err_fileMap|files 必须是文件数组，当前为配置对象。请导入构建后的 Modrinth 清单。|files is a configuration object. Import the built Modrinth index with a files array.|files enthält ein Konfigurationsobjekt. Erstellten Modrinth-Index mit Dateiliste verwenden.
`);
