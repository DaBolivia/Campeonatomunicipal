"""Build consistent, fictional demonstration records and SQL. No external dependencies."""
import json, uuid, pathlib
root=pathlib.Path(__file__).resolve().parents[1]
D={k:[] for k in ('teams','players','matches','events','banners','notices')}
def add(k,**v):
    v['id']=str(uuid.uuid5(uuid.NAMESPACE_URL,'arena-municipal/'+k+'/'+str(len(D[k]))))
    D[k].append(v)
    return v['id']
names=['União Atlético','Estrela FC','Vila Nova','Nacional AC','Primavera FC','Real Serrano','Ferroviário','Santa Cruz']
colors=['#0b693b','#14365d','#be3033','#175eac','#70529d','#c48a15','#673430','#b2354f']
initials=['UA','EFC','VN','NAC','PFC','RS','FEC','SC']
first=['Rafael','Gabriel','Bruno','Pedro','João','Lucas','André','Gustavo']
last=['Silva','Alves','Rocha','Costa','Souza','Lima','Santos','Moura']
for i,n in enumerate(names):
    t=add('teams',name=n,series='AB'[i//4],image=f'assets/team-{i}.svg')
    c=colors[i]
    stripes=['<path d="M14 34h44v7H14zm0 12h44v7H14z" fill="white"/>','<path d="m36 27 3.5 10 11 .3-8.8 6.2 3.2 10-8.9-6.1-8.9 6.1 3.2-10-8.8-6.2 11-.3z" fill="white"/>','<path d="m15 28 6-2 30 27-5 6z" fill="white"/>','<path d="M22 29h6v23h-6zm12 0h6v30h-6zm12 0h6v23h-6z" fill="white"/>']
    shield=['M10 9 36 5 62 9v22q-1 21-26 33Q11 52 10 31Z','M36 4 60 13v20q-2 18-24 31Q14 51 12 33V13Z','M10 10q13 3 26-6 13 9 26 6v22q-3 21-26 33Q13 52 10 32Z','M9 7h54l-3 34q-7 13-24 23Q19 54 12 41Z'][i%4]
    (root/f'dist/assets/team-{i}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72"><path d="{shield}" fill="{c}" stroke="#fff" stroke-width="5"/><path d="{shield}" fill="none" stroke="{c}" stroke-width="2"/><text x="36" y="24" fill="white" text-anchor="middle" font-family="Arial" font-weight="900" font-size="13">{initials[i]}</text>{stripes[i%4]}</svg>')
    for j in range(5):
        add('players',name=first[(i+j)%8]+' '+last[(i+2*j)%8],team_id=t,position=['Atacante','Meia','Zagueiro','Goleiro','Lateral'][j],shirt=[9,10,4,1,2][j],image=f'assets/player-{(i+j)%8}.jpg')
for s in range(2):
    for r,h,a,score,status in [(1,0,2,(3,1),'Encerrado'),(1,1,3,(2,0),'Encerrado'),(2,0,3,(2,0),'Encerrado'),(2,2,1,(1,1),'Encerrado'),(3,0,1,(2,1),'Ao Vivo'),(3,2,3,(0,0),'Agendado')]:
        h+=4*s;a+=4*s
        from datetime import date,timedelta
        dateval=str(date(2026,12,1)-timedelta(days=(3-r)*7))
        m=add('matches',home_id=D['teams'][h]['id'],away_id=D['teams'][a]['id'],round=r,kickoff=dateval+('T16:00:00-03:00' if h%4==0 else 'T19:30:00-03:00'),venue='Estádio Municipal' if h%4==0 else 'Campo da Vila',status=status,home_score=score[0],away_score=score[1],version=1)
        for side,g in [(h,score[0]),(a,score[1])]:
            for j in range(g):
                for kind,who in [('Gol',j%2),('Assistência',(j+1)%2)]:
                    add('events',match_id=m,player_id=D['players'][5*side+who]['id'],kind=kind,minute=12+j*18+(5 if side==a else 0))
        if status!='Agendado':
            for kind in ['Falta','Cartão Amarelo']:
                add('events',match_id=m,player_id=D['players'][5*a+2]['id'],kind=kind,minute=32)
        if r==1 and h%4==0:
            add('events',match_id=m,player_id=D['players'][5*a+4]['id'],kind='Cartão Vermelho',minute=79)
for level,name,img in [('Master','Vetor Sports','assets/hero.jpg'),('Master','Liga do Esporte','assets/hero.jpg'),('Intermediário','Estação Esportiva','assets/silver.jpg')]+[('Apoio',n,'assets/support-'+str(i)+'.svg') for i,n in enumerate(['Campo Forte','Oficina 90','Rota Sport','Casa do Atleta'])]:
    add('banners',name=name,tier=level,image=img,url='https://example.org',active=True)
add('notices',title='Regulamento do campeonato',body='Confira os critérios de classificação e as regras de disciplina da temporada.',url='regulamento.html')
add('notices',title='Rodada 3 confirmada',body='Os horários e campos das partidas estão disponíveis na central de jogos.',url='')
(root/'dist/seed.json').write_text(json.dumps(D,ensure_ascii=False,indent=2))
def sql(v):
    if isinstance(v,bool): return str(v).lower()
    if isinstance(v,int):return str(v)
    return "'"+v.replace("'","''")+"'"
with (root/'supabase/seed.sql').open('w') as f:
    f.write('begin;\n')
    for tab,rows in D.items():
        for row in rows:
            f.write('insert into public.'+tab+' ('+', '.join('"'+k+'"' for k in row)+') values ('+', '.join(sql(v) for v in row.values())+') on conflict (id) do nothing;\n')
    f.write('commit;\n')
