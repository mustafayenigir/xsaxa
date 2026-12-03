# FLEURS Türkçe test kayıtlarından ilk N tanesini 16 kHz ham sese çevirir
import csv, json, os, subprocess, sys, tarfile, urllib.request
N = int(sys.argv[1]) if len(sys.argv) > 1 else 12
out = sys.argv[2] if len(sys.argv) > 2 else 'fleurs'
os.makedirs(out, exist_ok=True)
base = 'https://huggingface.co/datasets/google/fleurs/resolve/main/data/tr_tr'
urllib.request.urlretrieve(base + '/test.tsv', os.path.join(out, 'test.tsv'))
satirlar = list(csv.reader(open(os.path.join(out, 'test.tsv'), encoding='utf-8'), delimiter='\t'))
istenen = {}
for r in satirlar:
    if r[1] not in istenen and len(istenen) < N:
        istenen[r[1]] = r[2]
urllib.request.urlretrieve(base + '/audio/test.tar.gz', os.path.join(out, 'test.tar.gz'))
liste = []
with tarfile.open(os.path.join(out, 'test.tar.gz')) as t:
    for m in t:
        ad = os.path.basename(m.name)
        if ad in istenen:
            t.extract(m, out)
            wav = os.path.join(out, m.name)
            raw = os.path.join(out, ad + '.raw')
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-ar', '16000', '-ac', '1', '-f', 's16le', raw], check=True)
            liste.append({'dosya': ad + '.raw', 'metin': istenen[ad]})
json.dump(liste, open(os.path.join(out, 'liste.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print(len(liste), 'kayıt hazır')
