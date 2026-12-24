export const scenes={docks:"Porto da Meia-Noite",lab:"Laboratório Ômega",blank:"Grade vazia"}
export const uid=()=>crypto.randomUUID()
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)*1.5
export function character(id,name,x,y,art,team,extra={}){
 return {id,name,x,y,team,portrait:'./img/'+art+'.svg',pl:8,pp:120,hero:1,initiative:3,
 abilities:{strength:0,stamina:0,agility:0,dexterity:0,fighting:0,intellect:0,awareness:0,presence:0},
 skills:[],advantages:'',gear:'',notes:'',dodge:7,parry:7,will:5,fortitude:7,toughness:8,impervious:0,bruises:0,conditions:[],afflictions:[],minion:false,powers:[],...extra}
}
function power(id,name,rank,fx,extra={}){return {id,name,rank,fx,type:'damage',range:'close',attack:3,area:0,save:'toughness',penetrating:0,degrees:['','',''],notes:'',cost:0,...extra}}
const time=(v)=>power('time'+v,v===6?'Za Warudo':'Za Warudo 2.0',v,'time',{type:'affliction',attack:0,area:15,save:'will',range:v===6?'perception':'ranged',degrees:['','','Paralisado'],progressive:true,selective:v===6,instantRecovery:true,sustained:true,affectsObjects:true,subtle:true,cost:v===6?38:30,notes:'Parar o tempo. Explosão 2 (15 m), Progressivo, Afeta Objetos, Sutil 2, Sustentado, Recuperação Instantânea, Grau Limitado. Os dois primeiros graus avançam sem impor condições. '+(v===6?'Percepção limitada ao entorno do usuário. Seletivo. Custo individual da descrição. O arranjo do Roll20 registra 32 PP.':'Alcance à distância conforme o bloco de Aflição 7 do Roll20. Pode atingir aliados na área.')})
const other=(id,name,rank,fx,notes)=>power(id,name,rank,fx,{type:'other',notes})
export function initial(){
const jovan=character('jovan','Jovan Jovovich',14,11,'jovan','hero',{
 pp:171,initiative:4,dodge:6,parry:6,fortitude:1,toughness:10,will:1,
 abilities:{strength:6,stamina:1,agility:0,dexterity:0,fighting:1,intellect:0,awareness:0,presence:0},
 skills:['Acrobacia','Atletismo','Combate corpo a corpo · Desarmado','Combate corpo a corpo · Stand','Enganação','Intuição','Intimidação','Investigação','Percepção','Persuasão','Combate à distância · Stand','Prestidigitação','Furtividade','Tecnologia','Tratamento','Veículos'].map((name,i)=>({name,bonus:[0,6,1,3,0,6,0,0,0,0,0,0,0,0,-5,0][i]})),
 advantages:'Iniciativa Aprimorada 1, Avaliação 1, Sorte 1, Ataque Dominó 2, Ataque Imprudente, Ataque Acurado, Interpor-se, Faz-tudo, Ação em Movimento, Crítico Aprimorado 3.',
 complications:'Justiça (Vingança), Inimigo, Irritação e Altruísmo Exagerado.', notes:'Totais da ficha do Roll20 — Habilidades 6, Defesas 12, Perícias 4, Vantagens 13 e Poderes 136. Arranjos e alternativas compartilham custos. A soma dos efeitos individuais não substitui os 171 PP.\n\nMovimento registrado — Teleporte 5 e 13, terrestre 19 e salto 2. Maestria Temporal 56, Barragem Ora! 26, Buffs Stand 15. Os bônus abaixo já estão incluídos nos valores exibidos pelo Roll20 quando aplicáveis.',
 powers:[time(6),time(7),power('ora','Barragem Ora!',13,'strike',{crit:17,multiattack:true,cost:26,notes:'Dano 13, crítico 17–20. Multiataque em alvo único.'}),
 power('star','Star Finger',10,'bolt',{range:'ranged',attack:0,notes:'Dano à distância. CD 25.'}),
 power('tele','Salto temporal',18,'teleport',{type:'other',notes:'Teleporte Acurado. Somente locais acessíveis normalmente. Bloco detalhado com graduação 18, descrição geral com 19.'}),
 power('break','Ora! Quebra Defesa',13,'strike',{weaken:7,notes:'Força 6 e Dano 7 ligados a Enfraquecer Resistência 7. CD 28 e Fortitude CD 17 conforme os blocos de ataque.'}),
 power('frozen','Soco no tempo parado',8,'strike',{range:'perception',notes:'Percepção, Dano 8, CD 23. Limitado à área de tempo parado. O mestre arbitra essa restrição.'}),
 power('punch','Soco desarmado',6,'strike'),other('fragil','Tempo frágil',8,'time','Ataque +3. Vontade CD 18. Deslocamento de até 2 km, resolvido pelo mestre.'),
 other('leap','Salto',2,'leap','Salto com o Stand. Até 8 metros.'),other('speed','Velocidade',19,'speed','Movimento terrestre. Sutil 2.'),
 other('quick','Rapidez',19,'time','Tempo subjetivo para tarefas de rotina. Sutil 2. Sem interagir com pessoas.'),
 other('move','Mover objetos',8,'teleport','Teleporte acurado, percepção, massa aumentada 6. Até duas toneladas, sob arbitragem do mestre.'),
 other('imm','Imunidade temporal',2,'time','Imune a descritores temporais. Imunidade automática à própria explosão temporal. Outros efeitos ficam a cargo do mestre.'),other('ammo','Imunidade a munição',5,'bolt','Aplicação manual.'),
 other('str','Força aumentada',5,'strike','Buffs Stand · sustentado.'),other('fight','Luta aumentada',1,'strike','Buffs Stand · sustentado.'),other('prot','Proteção',9,'bolt','Buffs Stand · sustentado.')]
})
const frost=character('neve','Geada',11,15,'ice','hero',{dodge:9,parry:8,toughness:7,will:8,notes:'Aliada de exemplo. Ajuste a ficha e as graduações ao seu grupo.',powers:[power('ice','Raio de gelo',4,'ice',{attack:10,range:'ranged',penetrating:2,notes:'Exemplo do livro, Dano 4 com Penetrante 2.'}),power('ice2','Lança glacial',8,'ice',{attack:8,range:'ranged',penetrating:5}),power('heal','Restauração',8,'heal',{type:'heal'})]})
const tank=character('titan','Bastião',21,10,'tank','enemy',{dodge:6,parry:6,toughness:10,impervious:9,will:3,initiative:1,powers:[power('smash','Impacto',10,'strike',{attack:6}),power('shock','Onda de choque',7,'bolt',{area:8})]})
const spark=character('spark','Faísca',23,15,'spark','enemy',{dodge:10,parry:9,toughness:6,will:4,initiative:5,powers:[power('arc','Arco elétrico',8,'bolt',{attack:8,range:'ranged'})]})
return {scene:'docks',actors:[jovan,tank,frost,spark],order:[{id:'jovan',n:21},{id:'spark',n:18},{id:'neve',n:15},{id:'titan',n:11}],round:1,turn:0,marks:[],log:[{kind:'info',title:'Encontro preparado',lines:['Iniciativas de exemplo. Use os dados no painel de combate para sortear uma nova ordem.']}],notes:'',stops:[],seq:0}
}
