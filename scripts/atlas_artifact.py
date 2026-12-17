"""Embute os modelos .glb do Atlas em arquivos .js (o artifact do Claude não serve .glb).
uso: python3 scripts/atlas_artifact.py <pasta_saida>
Gera <pasta_saida>/glb/<nome>.js; o app usa esses arquivos só quando o .glb não carrega."""
import base64, glob, json, os, sys
saida = os.path.join(sys.argv[1], 'glb'); os.makedirs(saida, exist_ok=True)
for f in sorted(glob.glob(os.path.join(os.path.dirname(__file__), '..', 'app', 'public', 'atlas', '*.glb'))):
    nome = os.path.basename(f)[:-4]
    b64 = base64.b64encode(open(f, 'rb').read()).decode()
    open(os.path.join(saida, nome + '.js'), 'w').write('(window.VCATLAS_GLB=window.VCATLAS_GLB||{})[%s]="%s";\n' % (json.dumps(nome), b64))
    print(nome, round(len(b64) / 1e6, 2), 'MB')
