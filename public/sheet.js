// Ficha editável do Nexo. O rascunho só é enviado ao salvar, usar ou rolar.
import {actorBonus, defense, manualCondition, stopPower} from './rules.js';

const abilities = [
  ['strength', 'Força'], ['stamina', 'Vigor'], ['agility', 'Agilidade'],
  ['dexterity', 'Destreza'], ['fighting', 'Luta'], ['intellect', 'Intelecto'],
  ['awareness', 'Prontidão'], ['presence', 'Presença']
];
const defenses = [
  ['dodge', 'Esquiva'], ['parry', 'Aparar'], ['fortitude', 'Fortitude'],
  ['will', 'Vontade'], ['toughness', 'Resistência']
];
const baseSkills = [
  ['Acrobacia', 'agility'], ['Atletismo', 'strength'], ['Combate à Distância', 'dexterity'],
  ['Combate Corpo a Corpo', 'fighting'], ['Enganação', 'presence'], ['Especialidade', 'intellect'],
  ['Furtividade', 'agility'], ['Intimidação', 'presence'], ['Intuição', 'awareness'],
  ['Investigação', 'intellect'], ['Percepção', 'awareness'], ['Persuasão', 'presence'],
  ['Prestidigitação', 'dexterity'], ['Tecnologia', 'intellect'], ['Tratamento', 'intellect'],
  ['Veículos', 'dexterity']
];
const conditions = ['Abatido','Adormecido','Agarrado','Amarrado','Atordoado','Caído','Cego','Compelido',
  'Controlado','Debilitado','Defensivo','Desabilitado','Desatento','Em transe','Exausto','Fatigado','Imóvel',
  'Impedido','Incapacitado','Indefeso','Moribundo','Morto','Paralisado','Prejudicado','Restrito','Surdo',
  'Surpreso','Tonto','Transformado','Vulnerável'];
const types = {damage:'Dano', affliction:'Aflição', heal:'Cura', other:'Outro'};
const fxOptions = {time:'Parada temporal', ice:'Raio de gelo', bolt:'Rajada', strike:'Impacto', heal:'Cura', teleport:'Teleporte', speed:'Velocidade', leap:'Salto'};
const ranges = {close:'Perto', ranged:'À distância', perception:'Percepção'};
const saves = {will:'Vontade', fortitude:'Fortitude', toughness:'Resistência'};
const icons = {
  close:'M6 6l12 12M6 18 18 6', plus:'M5 12h14M12 5v14', minus:'M5 12h14',
  die:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 15 9-15M3 17 12 2l9 15M3 17h18',
  camera:'M4 6h4l2-3h4l2 3h4q2 0 2 2v11H2V8q0-2 2-2ZM16 12.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
  bolt:'M13.5 2 4 14h7l-1 8L20 9h-7z', book:'M3 3h7q2 0 2 2 0-2 2-2h7v16h-7q-2 0-2 2 0-2-2-2H3zM12 5v16',
  skills:'M3 6l2 2 3-4M3 13l2 2 3-4M3 20l2 2 3-4M12 6h9M12 13h9M12 20h9',
  duplicate:'M9 9h12v12H9zM6 15H3V3h12v3', trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  arrow:'M9 5l7 7-7 7', check:'M4 13l5 5L20 6', shield:'M12 2 4 5v6c0 5 3 9 8 11 5-2 8-6 8-11V5Z',
  heart:'M12 21 4 13C-3 6 7-1 12 6 17-1 27 6 20 13Z', clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6v6l4 2',
  ice:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M17 18l-1-4 4-1M17 6l-1 4 4 1M4 13l4 1-1 4',
  spark:'M12 2 14.5 9 22 12 14.5 15 12 22 9.5 15 2 12 9.5 9Z',
  play:'M7 4 20 12 7 20Z'
};
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + icons[name] + '"/></svg>';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const num = v => Number.isFinite(Number(v)) ? Number(v) : 0;
const uid = () => globalThis.crypto?.randomUUID?.() || 'power-' + Date.now().toString(36) + Math.random().toString(36).slice(2,9);
const signed = n => n < 0 ? String(n) : '+' + n;
const isAllowedImage = v => {
  if (typeof v !== 'string' || !v) return false;
  if (/^data:image\/(?:webp|png|jpeg|gif|avif);base64,[a-z0-9+/]+=*$/i.test(v)) return v.length <= 200000;
  if (v.length > 2048 || /[\u0000-\u001f\\]/.test(v)) return false;
  try {
    const url = new URL(v, location.href);
    return url.origin === location.origin && /^https?:$/.test(url.protocol) && !url.username && !url.password;
  } catch { return false; }
};

async function readPortrait(file) {
  if (!/^image\/(png|jpeg|webp|avif)$/i.test(file.type) || file.size > 8 * 1024 * 1024)
    throw new Error('Escolha uma imagem PNG, JPG, WebP ou AVIF de até 8 MB.');
  let image;
  try { image = await createImageBitmap(file); }
  catch { throw new Error('Não foi possível abrir esta imagem.'); }
  try {
    const c = document.createElement('canvas');
    const side = Math.min(image.width, image.height);
    c.width = c.height = Math.min(side, 320);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#20242b';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, c.width, c.height);
    for (const quality of [.91, .78, .6, .4]) {
      const data = c.toDataURL('image/jpeg', quality);
      if (data.length <= 140000) return data;
    }
    throw new Error('Escolha um retrato de menor resolução.');
  } finally { image.close(); }
}

function freshPower() {
  return {id:uid(), name:'Novo poder', type:'damage', rank:1, attack:0, range:'ranged', area:0,
    save:'toughness', penetrating:0, degrees:['','',''], progressive:false, selective:false,
    instantRecovery:false, sustained:false, affectsObjects:false, subtle:false, fx:'bolt', notes:'', cost:0};
}

/** Abre um editor não destrutivo. save pode ser assíncrono e recusar a alteração retornando false. */
export function openSheet(actor, {save, roll, usePower, readonly = false, initialTab = 'overview'} = {}) {
  const draft = structuredClone(actor);
  draft.abilities ??= {};
  for (const key of ['skills','powers','conditions','afflictions']) if (!Array.isArray(draft[key])) draft[key] = [];
  draft.powers.forEach(p => {
    p.id ??= uid();
    p.crit ??= 20;
    if (!Array.isArray(p.degrees)) p.degrees = ['','',''];
  });
  const tag = 'nx' + Math.random().toString(36).slice(2);
  const tabs = [['overview','Resumo','person'], ['powers','Poderes','bolt'], ['skills','Perícias','skills'], ['bio','Detalhes','book']];
  let tab = tabs.some(([k]) => k === initialTab) ? initialTab : 'overview';
  let opened = -1, dirty = false, busy = false;
  const dialog = document.createElement('dialog');
  dialog.className = 'nx-sheet';
  dialog.setAttribute('aria-label', 'Ficha de ' + (actor.name || 'personagem'));
  const $ = selector => dialog.querySelector(selector);
  const body = () => $('.nx-body');
  const valueAt = path => path.split('.').reduce((o, k) => o?.[k], draft);
  const action = (cmd, title, contents, css='', disabled=false) =>
    `<button type="button" data-nx="${esc(cmd)}" title="${esc(title)}" aria-label="${esc(title)}" class="${css}" ${disabled?'disabled':''}>${contents}</button>`;
  const smallBtn = (cmd, title, name, css='', disabled=false) => action(cmd, title, icon(name), 'nx-icon ' + css, disabled);
  const rollBtn = (path, label) => roll && !readonly ? smallBtn('roll:'+path, 'Rolar '+label, 'die', 'nx-roll') : '';
  const input = (path, title, min=-999, max=999, step=1) =>
    `<input type="number" class="nx-num" data-field="${path}" min="${min}" max="${max}" step="${step}" required
            aria-label="${esc(title)}" title="${esc(title)}" value="${num(valueAt(path))}" ${readonly?'readonly':''}>`;
  const text = (path, title, placeholder='', limit=120, required=false, list='') =>
    `<input type="text" data-field="${path}" aria-label="${esc(title)}" placeholder="${esc(placeholder)}"
            maxlength="${limit}" ${required?'required':''} ${list?'list="'+tag+list+'"':''}
            value="${esc(valueAt(path))}" ${readonly?'readonly':''}>`;
  const area = (path, title, rows=4) =>
    `<label class="nx-field"><span>${title}</span><textarea data-field="${path}" rows="${rows}" maxlength="30000" ${readonly?'readonly':''}>${esc(valueAt(path))}</textarea></label>`;
  const check = (path, title) =>
    `<label class="nx-check"><input type="checkbox" data-field="${path}" ${valueAt(path)?'checked':''} ${readonly?'disabled':''}>${title}</label>`;
  const select = (path, title, dict) => {
    const val = String(valueAt(path) ?? '');
    const choices = Object.entries(dict);
    if (val && !Object.hasOwn(dict, val)) choices.push([val,val]);
    return `<label class="nx-field"><span>${title}</span><select data-field="${path}" ${readonly?'disabled':''}>
      ${choices.map(([k,s])=>`<option value="${esc(k)}" ${k===val?'selected':''}>${esc(s)}</option>`).join('')}</select></label>`;
  };
  const numeric = (path, label, min=0, max=999, step=1) => `<label class="nx-field"><span>${label}</span>${input(path,label,min,max,step)}</label>`;
  const title = (name, ico, extra='') => `<div class="nx-section-title">${icon(ico)}<h3>${name}</h3>${extra}</div>`;
  const headerStat = (path,label,tip,rollable=false) => `<div class="nx-stat"><span title="${tip}">${label}</span><div>${input(path,tip,rollable?-999:0,99999)}${rollable?rollBtn(path, tip):''}</div></div>`;
  dialog.innerHTML = `<div class="nx-wrap">
    <div class="nx-head">
      <div class="nx-profile">
        <div class="nx-portrait"></div>
        <input hidden type="file" aria-label="Enviar retrato" accept="image/jpeg,image/png,image/webp,image/avif" data-photo>
        <div class="nx-identity">
          <div class="nx-kicker">Ficha de personagem</div>
          ${text('name','Nome do personagem','Nome do personagem',100,true)}
          ${check('minion','Capanga')}${check('object','Objeto')}
        </div>
      </div>
      <div class="nx-metrics">
        ${headerStat('pl','NP','Nível de poder')}${headerStat('pp','PP','Pontos de poder')}
        ${headerStat('hero','Heroicos','Pontos heroicos')}${headerStat('initiative','Iniciativa','Iniciativa',true)}
      </div>
      ${smallBtn('close','Fechar ficha','close','nx-close')}
    </div>
    <nav class="nx-tabs" aria-label="Seções da ficha">
      ${tabs.map(([key,label,ico])=>action('tab:'+key,label,icon(ico)+label+(['skills','powers'].includes(key)?'<span data-count="'+key+'"></span>':''),'nx-tab')).join('')}
    </nav>
    <div class="nx-body"></div>
    <div class="nx-foot">
      <div class="nx-status" role="status"></div>
      <div class="nx-actions"></div>
    </div>
    <datalist id="${tag}conditions">${conditions.map(name=>'<option value="'+esc(name)+'"></option>').join('')}</datalist>
    <datalist id="${tag}skills">${baseSkills.map(([name])=>'<option value="'+esc(name)+'"></option>').join('')}</datalist>
  </div>`;

  function portrait() {
    const value = isAllowedImage(draft.portrait)
      ? `<img src="${esc(draft.portrait)}" alt="" draggable="false">`
      : icon('person');
    $('.nx-portrait').innerHTML = readonly ? value : action('portrait','Trocar retrato',value+'<span>'+icon('camera')+'</span>','nx-upload');
    const img = $('.nx-portrait img');
    if (img) img.onerror = () => img.outerHTML = icon('person');
  }
  function message(text='', error=false) {
    $('.nx-status').textContent = text || (readonly?'Somente leitura':dirty?'Alterações não salvas':'');
    $('.nx-status').classList.toggle('nx-error',error);
  }
  function footer(discard=false) {
    $('.nx-actions').innerHTML = discard
      ? action('keep','Continuar editando','Continuar editando')+action('discard','Descartar alterações','Descartar','nx-danger')
      : action('close','Fechar ficha',readonly?'Fechar':'Cancelar')+(readonly?'':action('save','Salvar ficha',icon('check')+'Salvar ficha','nx-accent'));
    message(discard?'Descartar as alterações da ficha?':'');
  }
  function changed() {
    dirty = true;
    if ($('[data-nx="discard"]')) footer();
    message();
  }
  function stateHTML() {
    const active = draft.conditions.map((s,i) => readonly ? `<span class="nx-chip">${esc(s)}</span>`
      : action('removeCond:'+i,'Remover '+s+' de todas as fontes',esc(s)+icon('close'),'nx-chip')).join('');
    return `<div class="nx-chips">${active||'<span class="nx-empty">Nenhuma condição ativa</span>'}</div>
      ${readonly?'':`<div class="nx-add-condition"><input type="text" list="${tag}conditions" placeholder="Adicionar condição" aria-label="Nova condição" maxlength="48" data-condition>
      ${smallBtn('addCond','Adicionar condição','plus')}</div>`}
      ${draft.afflictions.length?`<div class="nx-afflictions">${draft.afflictions.map((af,i)=>`<div>${icon('clock')}<span>${esc(af.name || af.powerName || 'Aflição '+(i+1))} · CD ${num(af.dc)}</span><b>${num(af.degree ?? af.stage)}º grau</b>${readonly?'':smallBtn('removeAffliction:'+i,'Encerrar '+(af.name || 'esta Aflição'),'close')}</div>`).join('')}</div>`:''}`;
  }
  const powerIcon = fx => icon(({time:'clock',ice:'ice',bolt:'bolt',strike:'spark',heal:'heart',teleport:'spark',speed:'bolt',leap:'arrow'})[fx] || 'bolt');
  const powerCaption = p => [
    types[p.type] || 'Poder', num(p.rank),
    ['damage','affliction'].includes(p.type) ? '· CD '+((p.type==='damage'?15:10)+num(p.rank)) : '',
    p.area>0?'· '+num(p.area)+' m':'', p.penetrating ? '· Penetrante '+num(p.penetrating) : ''
  ].filter(x=>x!=='').join(' ');
  const playBtn = (p,i) => !readonly && usePower && (['damage','affliction','heal'].includes(p.type)||(p.type==='other'&&p.id!=='move'&&['teleport','speed','leap'].includes(p.fx)))
    ? action('use:'+i,'Usar '+p.name,icon('play')+'Usar','nx-use') : '';
  function overview() {
    return `<div class="nx-grid">
      <div class="nx-stack">
        <section>${title('Habilidades','person')}
          <div class="nx-ability-grid">${abilities.map(([k,label])=>`<div class="nx-ability">
            <div>${label}${rollBtn('abilities.'+k,label)}</div>${input('abilities.'+k,label)}</div>`).join('')}
          </div>
        </section>
        <section>${title('Defesas','shield')}
          ${defenses.map(([k,label])=>`<div class="nx-defense"><span>${label}</span>
            <small data-derived="${k}"></small>${input(k,label)}${rollBtn(k,label)}</div>`).join('')}
          <div class="nx-defense"><span>Impenetrável</span><small data-derived="impervious"></small>${input('impervious','Impenetrável',0)}${roll && !readonly?'<span class="nx-spacer"></span>':''}</div>
        </section>
      </div>
      <div class="nx-stack">
        <section>${title('Estado em combate','heart')}
          <div class="nx-bruises"><div><b>Penalidades de Dano</b><small data-damage></small></div>
          ${!readonly?smallBtn('less','Remover uma penalidade','minus'):''}${input('bruises','Penalidades acumuladas de Dano',0)}
          ${!readonly?smallBtn('more','Adicionar uma penalidade','plus'):''}</div>
          ${draft.weakened?`<div class="nx-defense"><span>Resistência enfraquecida</span>${input('weakened','Penalidade de Enfraquecer',0)}</div>`:''}
          <div class="nx-state">${stateHTML()}</div>
        </section>
        <section>${title('Poderes','bolt',action('tab:powers','Abrir poderes','Ver todos'+icon('arrow'),'nx-link'))}
          ${draft.powers.slice(0,4).map((p,i)=>`<div class="nx-shortcut">
            ${action('edit:'+i,'Ver '+p.name,powerIcon(p.fx)+`<span><b>${esc(p.name)}</b><small>${esc(powerCaption(p))}</small></span>`,'nx-summary')}${playBtn(p,i)}</div>`).join('') ||
            (readonly?'<span class="nx-empty">Nenhum poder cadastrado</span>':action('addPower','Novo poder',icon('plus')+'Novo poder'))}
        </section>
      </div>
    </div>`;
  }
  function derived() {
    if (tab !== 'overview') return;
    const pen = Math.max(0,num(draft.bruises));
    const damageBonus = actorBonus(draft,'toughness',true);
    $('[data-damage]').textContent = 'Resistência contra Dano ' + signed(damageBonus);
    for (const key of ['parry','dodge']) $('[data-derived="'+key+'"]').textContent = 'Defesa ' + (10+defense(draft,key));
    $('[data-derived="impervious"]').textContent = num(draft.impervious)>0 ? 'Ignora até '+ Math.ceil(num(draft.impervious)/2) : '';
    $('[data-derived="toughness"]').textContent = damageBonus!==num(draft.toughness) ? 'Dano '+signed(damageBonus) : '';
    const less = $('[data-nx="less"]');
    if (less) less.disabled = pen===0;
  }
  function powerForm(i) {
    const k = 'powers.'+i+'.';
    const p = draft.powers[i];
    return `<div class="nx-power-form">
      <div class="nx-spec">
        <label class="nx-field nx-wide"><span>Nome do poder</span>${text(k+'name','Nome do poder','Nome',120,true)}</label>
        ${select(k+'type','Efeito',types)}${numeric(k+'rank','Graduação')}${numeric(k+'cost','Custo (PP)')}
        ${select(k+'range','Alcance',ranges)}${numeric(k+'area','Raio (m)',0,100000,'any')}
        ${numeric(k+'attack','Ataque',-999)}${select(k+'save','Salvamento',saves)}${numeric(k+'penetrating','Penetrante')}
      </div>
      <div class="nx-degrees" ${p.type==='affliction'?'':'hidden'}>
        ${[0,1,2].map(j=>`<label class="nx-field"><span>${j+1}º grau</span>${text(k+'degrees.'+j,'Condição de '+(j+1)+'º grau','Nenhuma',48,false,'conditions')}</label>`).join('')}
      </div>
      <div class="nx-damage-options" ${p.type==='damage'?'':'hidden'}>
        ${numeric(k+'crit','Crítico a partir de',16,20)}${numeric(k+'weaken','Enfraquecer Resistência')}${check(k+'multiattack','Multiataque')}
      </div>
      <div class="nx-flags">
        ${[['selective','Seletivo'],['progressive','Progressivo'],['sustained','Sustentado'],['instantRecovery','Recuperação instantânea'],
        ['affectsObjects','Afeta objetos'],['subtle','Sutil'],['cumulative','Cumulativo']].map(([key,label])=>check(k+key,label)).join('')}
      </div>
      <div class="nx-extra">${select(k+'fx','Animação',fxOptions)}${area(k+'notes','Descrição e modificadores',2)}</div>
      ${readonly?'':`<div class="nx-editor-actions">${action('duplicate:'+i,'Duplicar poder',icon('duplicate')+'Duplicar')}${action('removePower:'+i,'Excluir poder',icon('trash')+'Excluir','nx-remove')}</div>`}
    </div>`;
  }
  function powers() {
    return `<div class="nx-toolbar"><span>Custos em PP informados na ficha</span>${readonly?'':action('addPower','Novo poder',icon('plus')+'Novo poder','nx-accent')}</div>
    <div class="nx-power-list">${draft.powers.map((p,i)=>`
      <section class="nx-power ${i===opened?'nx-open':''}" data-power="${i}">
        <div class="nx-power-head">${action('toggle:'+i,'Editar '+p.name,powerIcon(p.fx)+
          `<span><b>${esc(p.name)}</b><small>${esc(powerCaption(p))} · ${esc(ranges[p.range]||'Perto')}</small></span>
          <span class="nx-cost">${num(p.cost)} PP</span>${icon('arrow')}`,'nx-summary')}${playBtn(p,i)}</div>
        ${opened===i?powerForm(i):''}
      </section>`).join('') || '<p class="nx-empty">Nenhum poder cadastrado</p>'}</div>`;
  }
  function skills() {
    return `<div class="nx-toolbar"><span>Bônus totais de cada perícia</span>${readonly?'':`<div>${action('basicSkills','Incluir perícias ausentes com os valores das habilidades','Incluir básicas')}
      ${action('addSkill','Nova perícia',icon('plus')+'Nova perícia','nx-accent')}</div>`}</div>
      <div class="nx-skill-list">${draft.skills.map((s,i)=>`<div class="nx-skill">${text('skills.'+i+'.name','Perícia '+(i+1),'Nome da perícia',100,true,'skills')}
      ${input('skills.'+i+'.bonus','Bônus de '+s.name)}${rollBtn('skills.'+i+'.bonus',s.name)}${readonly?'':smallBtn('removeSkill:'+i,'Remover '+s.name,'trash','nx-remove')}</div>`).join('')||'<p class="nx-empty">Nenhuma perícia cadastrada</p>'}</div>`;
  }
  function biography() {
    return `<div class="nx-bio">${area('advantages','Vantagens',7)}${area('gear','Equipamento',7)}
      ${area('complications','Complicações',12)}${area('notes','Descrição e anotações',12)}</div>`;
  }
  function render(preserve=false) {
    const scroll = preserve ? body().scrollTop : 0;
    dialog.querySelectorAll('.nx-tab').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.nx==='tab:'+tab)));
    dialog.querySelectorAll('[data-count]').forEach(s=>s.textContent = draft[s.dataset.count].length);
    body().innerHTML = ({overview,powers,skills,bio:biography})[tab]();
    if (tab==='powers' && opened>=0) $('[data-nx="toggle:'+opened+'"]')?.setAttribute('aria-expanded','true');
    body().scrollTop = scroll;
    derived();
  }
  function focusField(path) {
    const field = $('[data-field="'+path+'"]');
    if (field) { field.focus(); field.select?.(); }
  }
  function focusPower(i,focusName=false) {
    opened=i;tab='powers';render(true);
    if (i<0) return;
    const card = $('[data-power="'+i+'"]');
    if (card) body().scrollTop += card.getBoundingClientRect().top - body().getBoundingClientRect().top - 8;
    if (focusName) focusField('powers.'+i+'.name');
  }
  function valid() {
    if (readonly) return true;
    for (const f of dialog.querySelectorAll('[data-field]')) {
      if (f.closest('[hidden]')) continue;
      if (f.type==='text' && f.required) f.setCustomValidity(f.value.trim() ? '' : 'Preencha este nome.');
      if (!f.checkValidity()) {
        f.reportValidity();
        return false;
      }
    }
    return true;
  }
  function setBusy(yes) {
    busy=yes;
    $('.nx-wrap').inert = yes;
  }
  async function commit(next) {
    if (busy || readonly || !valid()) return;
    setBusy(true);
    try {
      if (dirty || !next) {
        const result = await save?.(structuredClone(draft));
        if (result === false) throw new Error('Não foi possível salvar a ficha.');
      }
    } catch (err) {
      setBusy(false);
      message(err?.message || 'Não foi possível salvar a ficha.',true);
      return;
    }
    closeNow();
    next?.();
  }
  function closeNow() {
    dialog.close();
    dialog.remove();
  }
  function requestClose() {
    if (busy) return;
    if (!dirty || readonly) closeNow();
    else { footer(true); $('[data-nx="keep"]').focus(); }
  }
  function readField(f) {
    if (readonly || !f.dataset.field) return;
    const segments=f.dataset.field.split('.');
    const key=segments.pop();
    const target=segments.reduce((o,k)=>o[k],draft);
    if (f.type==='text') f.setCustomValidity('');
    target[key]=f.type==='checkbox'?f.checked:f.type==='number'?num(f.value):f.value;
    if (f.dataset.field.startsWith('powers.')) {
      const i=Number(segments[1]);
      const p=draft.powers[i], head=$('.nx-power.nx-open .nx-summary');
      if (key==='type') {
        const def = p.type==='affliction'?'will':p.type==='damage'?'toughness':null;
        if (def) { p.save=def; $('[data-field="powers.'+i+'.save"]').value=def; }
        $('.nx-degrees').hidden=p.type!=='affliction';
        $('.nx-damage-options').hidden=p.type!=='damage';
      }
      if (key==='type' || key==='fx') {
        const prev=$('.nx-open .nx-use');
        if (prev) prev.remove();
        $('.nx-open .nx-power-head').insertAdjacentHTML('beforeend',playBtn(p,i));
      }
      if (head) {
        head.querySelector('b').textContent=p.name;
        head.querySelector('small').textContent=powerCaption(p)+' · '+(ranges[p.range]||'Perto');
        head.querySelector('.nx-cost').textContent=num(p.cost)+' PP';
        if (key==='fx') head.querySelector('svg').outerHTML=powerIcon(p.fx);
      }
    }
    changed(); derived();
  }
  function changeState() {
    changed();$('.nx-state').innerHTML=stateHTML();derived();
  }
  function addCondition() {
    const field=$('[data-condition]');
    const name=field.value.trim();
    if (!name) { field.focus(); return; }
    if (!draft.conditions.some(c=>c.toLowerCase()===name.toLowerCase())) {
      Object.assign(draft,manualCondition(draft,conditions.find(s=>s.toLowerCase()===name.toLowerCase())||name).patch);
      changeState();
    }
    $('[data-condition]').value='';
    $('[data-condition]').focus();
  }
  function rollField(path) {
    let label, bonus;
    if (path.startsWith('skills.')) {
      label=draft.skills[Number(path.split('.')[1])].name;
      bonus=num(valueAt(path))+actorBonus(draft,'skill');
    } else if (path.startsWith('abilities.')) {
      const key=path.split('.')[1];
      label=abilities.find(([k])=>k===key)[1];
      bonus=actorBonus(draft,key);
    } else {
      label=path==='toughness'?'Resistência contra Dano':defenses.find(([k])=>k===path)?.[1] || 'Iniciativa';
      bonus=actorBonus(draft,path,path==='toughness');
    }
    commit(()=>roll(label,bonus));
  }
  dialog.addEventListener('input', e=>readField(e.target));
  dialog.addEventListener('change', async e=>{
    const f=e.target;
    if (readonly || busy || !f.hasAttribute('data-photo') || !f.files[0]) return;
    setBusy(true);
    try {
      draft.portrait=await readPortrait(f.files[0]);
      portrait(); changed();
    } catch(err) { message(err.message,true); }
    finally { f.value='';setBusy(false); }
  });
  dialog.addEventListener('keydown', e=>{
    if (!readonly && e.key==='Enter' && e.target.hasAttribute('data-condition')) { e.preventDefault();addCondition(); }
    if (!readonly && (e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='s') { e.preventDefault();commit(); }
  });
  dialog.addEventListener('click', e=>{
    const btn=e.target.closest('[data-nx]');
    if (!btn || busy || btn.disabled) return;
    const [cmd,key]=btn.dataset.nx.split(':'), i=Number(key);
    switch(cmd) {
      case 'close': requestClose();return;
      case 'keep': footer();return;
      case 'discard': closeNow();return;
      case 'tab': if (valid()) { tab=key;render(); } return;
      case 'toggle': if (valid()) focusPower(opened===i?-1:i);return;
      case 'edit': if (valid()) focusPower(i);return;
    }
    if (readonly) return;
    switch(cmd) {
      case 'save': commit();break;
      case 'portrait': $('[data-photo]').click();break;
      case 'roll': rollField(key);break;
      case 'use': commit(()=>usePower(draft.powers[i].id));break;
      case 'addCond': addCondition();break;
      case 'removeCond':
        Object.assign(draft,manualCondition(draft,draft.conditions[i],false).patch);
        changeState();break;
      case 'removeAffliction': {
        const effect=draft.afflictions[i];
        Object.assign(draft,stopPower(draft,effect.sourceId,effect.powerId).patch);
        changeState();break;
      }
      case 'less': case 'more':
        draft.bruises=Math.max(0,Math.min(999,num(draft.bruises)+(cmd==='less'?-1:1)));
        $('[data-field="bruises"]').value=draft.bruises;
        changed();derived();break;
      case 'addPower': case 'duplicate':
        if (!valid()) break;
        draft.powers.push(cmd==='addPower'?{...freshPower(),crit:20}:{...structuredClone(draft.powers[i]),id:uid(),name:(draft.powers[i].name+' (cópia)').slice(0,120)});
        changed();focusPower(draft.powers.length-1,true);break;
      case 'removePower': draft.powers.splice(i,1);opened=-1;changed();render(true);break;
      case 'addSkill':
        if (!valid()) break;
        draft.skills.push({name:'',bonus:0});changed();render(true);
        focusField('skills.'+(draft.skills.length-1)+'.name');break;
      case 'basicSkills':
        if (!valid()) break;
        for (const [name,k] of baseSkills) {
          if (!draft.skills.some(s=>s.name.trim().toLowerCase()===name.toLowerCase())) {
            draft.skills.push({name,bonus:num(draft.abilities[k])});changed();
          }
        }
        render(true);break;
      case 'removeSkill': draft.skills.splice(i,1);changed();render(true);break;
    }
  });
  dialog.addEventListener('cancel', e=>{e.preventDefault();requestClose();});
  dialog.addEventListener('close', ()=>dialog.remove(),{once:true});
  portrait();footer();render();
  document.body.append(dialog);
  dialog.showModal();
  dialog.focus({preventScroll:true});
  return dialog;
}
