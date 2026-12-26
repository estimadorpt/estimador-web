"""Build public/consoada/familias.json, the hidden Christmas dinner game's sample.

2,160 private homes of three to nine people from the pt-synthpop release
(persons, households, the census-attributes layer and the metadata's label
maps), about 170 per region of speech and 220 in Miranda do Douro, with only
the columns the game reads. Seeded, so a run repeats.

    python scripts/build-consoada.py <folder with the release's files> [--check]

The folder holds pt-synthpop-v<release>-{persons,households}.parquet,
-metadata.json and -layer-census_attributes-census_attributes_v1.2.parquet.
"""
import json, random, sys
import polars as pl
RELEASE = '1.2.0'
D = sys.argv[1].rstrip('/') + '/'
CHECK = '--check' in sys.argv
OUT = 'public/consoada/familias.json'
F = lambda part: f'{D}pt-synthpop-v{RELEASE}-{part}'
m=json.load(open(F('metadata.json')))
h=pl.read_parquet(F('households.parquet')).filter((pl.col('is_institutional')==0)&(pl.col('hh_size').is_between(3,9)))
def voice(d,mun):
    if mun=='040600': return 'mirandes'
    if d in('04','17'): return 'transmontano'
    if d in('03','16'): return 'minhoto'
    if d=='13': return 'tripeiro'
    if d in('01','05','06','09','10','18'): return 'beirao'
    if d=='11': return 'lisboeta'
    if d=='15': return 'sadino'
    if d=='14': return 'ribatejano'
    if d in('02','07','12'): return 'alentejano'
    if d=='08': return 'algarvio'
    if d=='42': return 'micaelense'
    if d.startswith('4'): return 'acoriano'
    return 'madeirense'
h=h.with_columns(pl.struct(['district','municipio']).map_elements(lambda s:voice(s['district'],s['municipio']),return_dtype=pl.Utf8).alias('voice'))
quota={'mirandes':220,'micaelense':140,'acoriano':100}
parts=[]
for v in sorted(h['voice'].unique().to_list()):
    g=h.filter(pl.col('voice')==v).sort(['freguesia','synthetic_hh_id'])
    n=min(quota.get(v,170),g.height)
    parts.append(g.sample(n,seed=26))
hs=pl.concat(parts)
keys=hs.select(['freguesia','synthetic_hh_id'])
cols=['freguesia','synthetic_hh_id','person_row','sex','age','marital_status_code','union_de_facto','education_level_code','employment_status_code','occupation_code','industry_section','sitprof_code','transport_mode','religion_group','nationality_group','parent_a_index','parent_b_index','spouse_index']
p=pl.read_parquet(F('persons.parquet'),columns=cols).join(keys,on=['freguesia','synthetic_hh_id'])
l=pl.read_parquet(F('layer-census_attributes-census_attributes_v1.2.parquet'),columns=['freguesia','synthetic_hh_id','person_row','birth_country','lived_abroad','abroad_country']).join(keys,on=['freguesia','synthetic_hh_id'])
p=p.join(l,on=['freguesia','synthetic_hh_id','person_row'],how='left')
# check order: indexes refer to position in file order within hh
p=p.with_row_index('ord')
out=[]
pg={k:g.sort('ord') for k,g in p.group_by(['freguesia','synthetic_hh_id'])}
def t(s): return ' '.join(w.capitalize() if len(w)>2 or i==0 else w.lower() for i,w in enumerate(s.lower().split()))
for r in hs.iter_rows(named=True):
    g=pg[(r['freguesia'],r['synthetic_hh_id'])]
    ppl=[]
    for q in g.iter_rows(named=True):
        ppl.append([q['sex'],q['age'],q['marital_status_code'],1 if q['union_de_facto']=='Yes' else 0,q['education_level_code'],q['employment_status_code'],q['occupation_code'],q['industry_section'],q['sitprof_code'],q['transport_mode'],q['religion_group'],q['nationality_group'],q['birth_country'],q['abroad_country'] if q['lived_abroad']=='1' else None,q['parent_a_index'],q['parent_b_index'],q['spouse_index']])
    out.append({'f':t(r['freguesia_name']),'m':r['municipio_name'],'v':r['voice'],'t':r['hh_tenure_code'],'r':r['n_divisions'],'b':r['building_period_code'],'p':ppl})
random.seed(1);random.shuffle(out)
lab={k:m['label_maps'][k] for k in ['occupation_code','industry_section','building_period_code','birth_country']}
text = json.dumps({'h': out, 'lab': lab}, ensure_ascii=False, separators=(',', ':'))
if CHECK:
    same = open(OUT, encoding='utf-8').read() == text
    print('familias.json matches the release' if same else 'familias.json differs from what the release gives')
    sys.exit(0 if same else 1)
open(OUT, 'w', encoding='utf-8').write(text)
print(len(out), 'homes written to', OUT)
