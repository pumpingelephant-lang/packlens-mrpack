"""Independent checks of observable input properties. Python 3.11+, standard library only."""
from pathlib import Path
import hashlib, io, json, re, sys, zipfile, tomllib, collections
here = Path(__file__).resolve().parent
folder = Path(sys.argv[1])
data = json.loads(Path(sys.argv[2]).read_bytes())['results']
metrics = collections.defaultdict(collections.Counter)
forge = collections.Counter()
seen = 0
for sample in json.loads((here/'sources.json').read_bytes())[:55]:
    key = sample['key']
    ext = '.json' if sample['path'].endswith('.json') else '.mrpack'
    buf = (folder/(key+ext)).read_bytes()
    assert hashlib.sha256(buf).hexdigest()==sample['sha256']
    z = None
    extra = []
    wrong = wrapped = False
    if ext == '.mrpack':
        z = zipfile.ZipFile(io.BytesIO(buf))
        candidates = [n for n in z.namelist() if n.split('/')[-1]=='modrinth.index.json']
        assert len(candidates)<=1
        name = next(iter(candidates),'manifest.json')
        wrong = name=='manifest.json'
        wrapped = '/' in name
        start = name.rpartition('/')[0]+'/' if wrapped else ''
        m = json.loads(z.read(name))
        for f in z.infolist():
            rel = f.filename.removeprefix(start)
            kind, _, path = rel.partition('/')
            if not f.is_dir() and kind in ('overrides','client-overrides','server-overrides'):
                extra.append((kind,path))
                if m['dependencies'].get('forge') and re.fullmatch(r'mods/[^/]+\.jar',path,re.I) and f.file_size<2**26:
                    with zipfile.ZipFile(io.BytesIO(z.read(f))) as jar:
                        if 'META-INF/mods.toml' in jar.namelist():
                            raw = jar.read('META-INF/mods.toml').decode()
                            d = tomllib.loads(raw)
                            forge['descriptors']+=1
                            forge['rules']+=sum(len(v) for v in d.get('dependencies',{}).values())
    else:
        m = json.loads(buf)
    assert m['game']=='minecraft' and m['formatVersion']==1
    block = data[key]
    assert block['ok'] and block['index']==len(m['files']) and block['overrides']==len(extra),key
    seen += 1
    files=m['files']
    first={f['path'].split('/')[0].casefold() for f in files}|{p.split('/')[0].casefold() for _,p in extra}
    dirs={'screenshots','logs','saves','crash-reports','usercache.json','replay_recordings','backups'}
    allowed={'optional','unsupported','required'}
    def malformed(f):
        h=f.get('hashes',{})
        return any(not re.fullmatch('[0-9a-f]{%d}' % n,h.get(k,''),re.I) for k,n in [('sha1',40),('sha512',128)])
    actual={
        'wrappedIndex':wrapped,'wrongIndex':wrong,'emptyVersion':not m.get('versionId','').strip(),
        'digest':any(malformed(f) for f in files),
        'badEnv':any('env' in f and any(f['env'].get(k) not in allowed for k in ['server','client']) for f in files),
        'unknownEnv':any('env' not in f for f in files),
        'visualServer':any(f['path'].lower().startswith(('shaderpacks/','resourcepacks/')) and f.get('env',{}).get('server')=='required' for f in files),
        'sharedVisual':any(k=='overrides' and p.lower().startswith(('resourcepacks/','shaderpacks/')) for k,p in extra),
        'privateFiles':bool(dirs & first),'serverList':bool({'servers.dat','servers.dat_old'} & first)}
    for k,val in actual.items():
        predicted=bool(block['codes'].get(k))
        metrics[k]['TP' if val and predicted else 'FN' if val else 'FP' if predicted else 'TN']+=1
total=sum(metrics.values(),collections.Counter())
print(json.dumps(dict(samples=seen,checks=metrics,counts={k:total[k] for k in ('TP','FP','FN','TN')},forge=forge),indent=2))
