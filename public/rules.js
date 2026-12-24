// M&M 3e, livro básico em português. O chamador controla os dados e escolhe os
// alvos (incluindo alcance, linha de efeito e Seletivo). Nenhum ator é mutado.
const defenses = { dodge: 'Esquiva', parry: 'Aparar', toughness: 'Resistência', will: 'Vontade', fortitude: 'Fortitude' };
const num = n => Number.isFinite(Number(n)) ? Math.trunc(Number(n)) : 0;
const positive = n => Math.max(0, num(n));
const signed = n => n < 0 ? ' − ' + (-n) : ' + ' + n;
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const label = s => typeof s === 'string' && s.trim().toLowerCase() !== 'nada' ? s.trim() : '';
const die = (roll, sides = 20) => {
  const n = roll(sides);
  if (!Number.isInteger(n) || n < 1 || n > sides) throw new Error('Resultado inválido para d' + sides + '.');
  return n;
};

// Expressões de dados, sem eval. Validar a expressão inteira antes de rolar.
export function rollDice(text, roll) {
  const raw = String(text ?? '').trim().toLowerCase().replace(/^\/(?:r|roll)\s+/, '').replace(/−/g, '-');
  const expr = raw.replace(/\s+/g, '');
  if (!expr || raw.length > 180 || /\d\s+\d/.test(raw)) throw new Error('Use uma rolagem como 1d20+8 ou 2d6−1.');
  const tokens = expr.match(/[+-]?[^+-]+/g) || [];
  if (tokens.join('') !== expr || tokens.length > 20) throw new Error('Expressão de dados inválida.');
  let count = 0;
  const terms = tokens.map(token => {
    const sign = token.startsWith('-') ? -1 : 1;
    const body = token.replace(/^[+-]/, '');
    if (/^\d{1,6}$/.test(body)) return { sign, value: Number(body) };
    const m = /^(\d{0,3})d(\d{1,4}|%)$/.exec(body);
    if (!m) throw new Error('Use dados e modificadores como 1d20+8.');
    const n = Number(m[1] || 1), sides = m[2] === '%' ? 100 : Number(m[2]);
    count += n;
    if (!n || count > 100 || sides < 2 || sides > 1000) throw new Error('Use até 100 dados, de d2 a d1000.');
    return { sign, n, sides };
  });
  let total = 0;
  const detail = terms.map(({ sign, value, n, sides }, i) => {
    const prefix = sign < 0 ? (i ? ' − ' : '−') : (i ? ' + ' : '');
    if (!n) {
      total += sign * value;
      return prefix + value;
    }
    const values = Array.from({ length: n }, () => die(roll, sides));
    total += sign * values.reduce((a, b) => a + b, 0);
    return prefix + n + 'd' + sides + ' [' + values.join(', ') + ']';
  }).join('');
  return { total, detail };
}

// Condições da ficha são a união das fontes. Nunca retirar um efeito com o
// mesmo nome que continue ativo por outro poder ou intervenção do mestre.
function status(actor) {
  const conditions = actor.conditions || [];
  const afflictions = actor.afflictions || [];
  const ongoing = new Set(afflictions.map(a => a.condition).filter(Boolean));
  if (actor.damageDazed) ongoing.add('Tonto');
  const base = new Set(conditions.filter(c => !ongoing.has(c) || actor.independentConditions?.includes(c)));
  return {
    actor, base, effects: [...afflictions], dazed: !!actor.damageDazed,
    bruises: positive(actor.bruises), dying: positive(actor.dyingFailures),
  };
}

function patchOf(s) {
  const a = s.actor;
  const changes = {};
  const independent = [...s.base];
  const all = new Set(independent);
  if (s.dazed) all.add('Tonto');
  for (const f of s.effects) if (f.condition) all.add(f.condition);
  const previous = a.conditions || [];
  if (previous.length !== all.size || previous.some(c => !all.has(c))) changes.conditions = [...all];
  if ((s.dazed || s.effects.length || a.independentConditions) &&
      !same(independent, a.independentConditions || [])) changes.independentConditions = independent;
  if (s.dazed !== !!a.damageDazed) changes.damageDazed = s.dazed;
  if (s.bruises !== positive(a.bruises)) changes.bruises = s.bruises;
  if (s.dying !== positive(a.dyingFailures)) changes.dyingFailures = s.dying;
  if (!same(s.effects, a.afflictions || [])) changes.afflictions = s.effects;
  return changes;
}

const has = (a, ...names) => names.some(c => a.conditions?.includes(c));
const impaired = a => has(a, 'Desabilitado') ? -5 : has(a, 'Prejudicado', 'Exausto') ? -2 : 0;
const helpless = a => a.object || has(a, 'Indefeso','Paralisado','Adormecido','Incapacitado','Moribundo','Morto','Amarrado');
export function defense(a, key) {
  const value = num(a[key]);
  if (key === 'toughness') return value - positive(a.weakened);
  if (key !== 'dodge' && key !== 'parry') return value;
  if (helpless(a)) return 0;
  return has(a, 'Vulnerável', 'Restrito', 'Surpreso') ? Math.ceil(value / 2) : value;
}

// A CD passiva usa defense(). Num teste rolado também se aplicam penalidades
// globais e, somente em salvamentos contra Dano, as lesões acumuladas.
export function actorBonus(actor, key, againstDamage = false) {
  const value = Object.hasOwn(defenses, key) ? defense(actor, key) : num(actor.abilities?.[key] ?? actor[key]);
  return value + impaired(actor) - (againstDamage ? positive(actor.bruises) : 0);
}

// A remoção explícita pelo mestre, ao contrário de stopPower, apaga todas as
// origens do estado escolhido. Não elimina Aflições sem condição visível.
export function manualCondition(actor, name, enabled = true) {
  const condition = label(name);
  if (!condition) return { patch: {}, lines: [] };
  const s = status(actor);
  const match = c => c?.toLowerCase() === condition.toLowerCase();
  const present = (actor.conditions || []).some(match);
  if (enabled) {
    if (present) return { patch: {}, lines: [] };
    s.base.add(condition);
  } else {
    for (const c of s.base) if (match(c)) s.base.delete(c);
    s.effects = s.effects.filter(f => !match(f.condition));
    if (match('Tonto')) s.dazed = false;
    if (match('Moribundo')) s.dying = 0;
  }
  const patch = patchOf(s);
  const lines = Object.keys(patch).length ? [(enabled ? 'Condição adicionada · ' : 'Condição removida · ') + condition] : [];
  return { patch, lines };
}

// Tabela das pp. 13–14. Uma margem negativa de 1–5 é um grau de falha.
// Um 20 natural melhora um grau até mesmo quando o total ficou abaixo da CD.
function check(name, bonus, dc, roll, lines, mods = [], sharedDie) {
  const d = sharedDie ?? die(roll);
  const total = d + bonus + mods.reduce((sum, [n]) => sum + n, 0);
  const critical = d === 20 ? 1 : 0;
  const failure = Math.max(0, Math.ceil((dc - total) / 5) - critical);
  const success = failure ? 0 : Math.max(1, 1 + Math.floor((total - dc) / 5) + critical);
  const details = mods.filter(([n]) => n).map(([n, why]) => signed(n) + ' (' + why + ')').join('');
  lines.push(name + ' · d20 [' + d + ']' + signed(bonus) + details + ' = ' + total + ' × CD ' + dc +
    (critical ? ' · 20 natural, melhora 1 grau' : '') + ' · ' + (failure ? 'falha de ' + failure + 'º grau' : 'sucesso'));
  return { failure, success, total, d };
}

function saving(actor, key, dc, roll, lines, damage = false, sharedDie) {
  const mods = [[impaired(actor), 'condição']];
  if (key === 'toughness') mods.push([-positive(actor.weakened), 'Resistência enfraquecida']);
  if (damage) mods.push([-positive(actor.bruises), 'dano anterior']);
  const value = key === 'toughness' ? num(actor.toughness) : defense(actor, key);
  return check(defenses[key], value, dc, roll, lines, mods, sharedDie);
}

// Ataques, acertos críticos e capangas, pp. 182 e 186.
function attack(source, target, power, roll, lines) {
  const melee = power.range === 'close', key = melee ? 'parry' : 'dodge';
  const dc = 10 + defense(target, key);
  const base = num(power.attack);
  const adjustment = impaired(source) + (has(target, 'Caído') ? (melee ? 5 : -5) : 0)
    + (has(source, 'Caído') && melee ? -5 : 0);
  const d = die(roll), total = d + base + adjustment;
  const hit = d !== 1 && (d === 20 || total >= dc);
  const threat = d >= Math.max(16, Math.min(20, num(power.crit ?? power.critRange) || 20));
  const critical = hit && (!source.minion || target.minion) &&
    (helpless(target) || (threat && total >= dc));
  lines.push('Ataque · d20 [' + d + ']' + signed(base) + (adjustment ? signed(adjustment) + ' (condições)' : '') +
    ' = ' + total + ' × ' + defenses[key] + ' ' + dc + ' · ' +
    (critical ? 'crítico' : hit ? 'acerto' : d === 1 ? 'erro crítico' : 'erro'));
  return { hit, critical, degrees: hit ? Math.max(1, 1 + Math.floor((total - dc) / 5)) : 0 };
}

function dyingCheck(s, roll, lines) {
  const test = saving(s.actor, 'fortitude', 15, roll, lines);
  if (test.success >= 2) {
    s.base.delete('Moribundo');
    s.dying = 0;
    return 'Estabilizado';
  }
  s.dying += test.failure;
  if (s.dying >= 3) {
    s.base.delete('Moribundo');
    s.base.add('Morto');
    return 'Morto';
  }
  return 'Moribundo · ' + s.dying + '/3 graus de falha';
}

function applyDamage(s, degree, roll, lines) {
  if (s.actor.object) {
    const result = degree > 1 ? 'Destruído' : 'Danificado';
    s.base.add(result);
    return result;
  }
  if (has(s.actor, 'Moribundo')) {
    s.base.delete('Moribundo');
    s.base.add('Morto');
    return 'Morto';
  }
  if (has(s.actor, 'Incapacitado')) {
    s.base.add('Moribundo');
    lines.push('Dano em alvo incapacitado · teste imediato de estabilização.');
    return dyingCheck(s, roll, lines);
  }
  if (degree === 3 && has(s.actor, 'Abatido')) {
    lines.push('Abatido novamente · aplica-se o quarto grau.');
    degree = 4;
  }
  if (degree >= 4) {
    s.base.add('Incapacitado');
    return 'Incapacitado';
  }
  s.bruises++;
  if (degree === 2) s.dazed = true;
  if (degree === 3) s.base.add('Abatido');
  return (degree === 2 ? 'Tonto até o fim do próximo turno · ' : degree === 3 ? 'Abatido · ' : '') +
    '−' + s.bruises + ' contra Dano';
}

// Aflição, p. 94. A mesa admite graus sem condição que podem progredir.
const fromPower = (f, sourceId, powerId) => f.sourceId === sourceId && f.powerId === powerId;
const afflictionLabel = f => f.degree + 'º grau · ' + (f.condition || 'sem condição');
function applyAffliction(s, source, power, save, dc, failure, lines) {
  const oldIndex = s.effects.findIndex(f => fromPower(f, source.id, power.id));
  const old = s.effects[oldIndex];
  const max = Math.min(3, Math.max(1, num(power.maxDegree) || 3));
  const degree = Math.min(max, failure + (power.cumulative ? old?.degree || 0 : 0));
  if (old && (old.degree > degree || (old.degree === degree && old.dc >= dc))) {
    lines.push('Aflição já ativa · mantém-se o grau anterior.');
    return afflictionLabel(old);
  }
  const defaults = ['Tonto', 'Atordoado', 'Paralisado'];
  const degrees = defaults.map((d, i) => label(power.degrees?.[i] ?? d));
  const effect = {
    sourceId: source.id, powerId: power.id, name: power.name || 'Aflição', degree, dc, save, maxDegree: max,
    degrees, condition: degrees[degree - 1], progressive: !!power.progressive,
    instantRecovery: !!power.instantRecovery, sustained: !!power.sustained, subtle: !!power.subtle,
  };
  if (old) s.effects[oldIndex] = effect;
  else s.effects.push(effect);
  if (degree < 3 && effect.progressive) lines.push('Progressivo · novo salvamento no fim do turno do alvo.');
  return afflictionLabel(effect);
}

// Ordem de recuperação, pp. 103 e 105. Um sucesso remove uma condição.
export function recover(actor, count = 1) {
  const s = status(actor), lines = [];
  const order = ['Moribundo', 'Incapacitado', 'Abatido', 'Tonto'];
  if (s.base.has('Morto')) return { patch: {}, lines: ['Cura comum não restaura a vida.'] };
  for (let i = 0; i < positive(count); i++) {
    const condition = order.find(c => s.base.has(c) || (c === 'Tonto' && s.dazed));
    if (condition) {
      if (condition === 'Moribundo') s.dying = 0;
      if (condition === 'Tonto') s.dazed = false;
      s.base.delete(condition);
      lines.push('Removido · ' + condition);
    } else if (s.bruises) {
      s.bruises--;
      lines.push('Recuperou 1 ponto de penalidade contra Dano.');
    } else break;
  }
  return { patch: patchOf(s), lines };
}

// Efeito Ligado, pp. 106 e 136. Os dois efeitos usam a ficha anterior ao
// golpe. Um enfraquecimento novo só modifica os próximos salvamentos.
function linkedWeaken(target, rank, boost, skip, roll, lines, patch, sharedDie) {
  const dc = 10 + rank + boost;
  lines.push('Ligado · Enfraquecer Resistência ' + rank);
  if (target.object) return 'Objeto imune a Enfraquecer';
  const test = skip ? null : saving(target, 'fortitude', dc, roll, lines, false, sharedDie);
  if (test && !test.failure) return 'Resistiu ao Enfraquecer';
  const before = positive(target.weakened);
  const loss = !test || target.minion ? rank : Math.max(0, dc - test.total);
  const after = Math.min(rank, before + loss);
  if (after <= before) return 'Enfraquecer no limite';
  patch.weakened = after;
  lines.push('Resistência −' + after + ' · recupera 1 ponto por rodada.');
  return 'Resistência −' + after;
}

export function resolvePower({ source, targets, power, roll, crit = 'boost' }) {
  if (!['damage', 'affliction', 'heal'].includes(power.type)) throw new Error('Tipo de poder não suportado.');
  const area = positive(power.area) > 0, perception = power.range === 'perception';
  const heal = power.type === 'heal', damage = power.type === 'damage';
  let areaHealing;
  const results = targets.map(target => {
    const lines = [];
    let rank = positive(power.rank), boost = 0, skipSave = false, multi = 0, sharedDie;
    const result = (summary, patch = {}, hit = true) => {
      if (hit && damage && positive(power.weaken)) {
        summary += ' · ' + linkedWeaken(target, positive(power.weaken), boost, skipSave, roll, lines, patch, sharedDie);
      }
      return { id: target.id, hit, summary, patch, lines };
    };
    if (has(target, 'Morto')) return result('Alvo morto', {}, false);
    if (target.object && !damage && !power.affectsObjects) return result('Não afeta objetos', {}, false);
    if (area) {
      lines.push('Área · ' + power.area + ' m · sem teste de ataque.');
      if (perception) lines.push('Alcance Percepção · sem teste de Esquiva.');
      else if (!heal && !target.object) {
        const dodge = saving(target, 'dodge', 10 + rank, roll, lines);
        if (dodge.success) {
          const reduced = Math.max(1, Math.floor(rank / 2));
          lines.push('Área reduzida · graduação ' + rank + ' → ' + reduced);
          rank = reduced;
        }
      }
    } else if (perception) lines.push('Percepção · acerto automático.');
    else if (!heal || power.range === 'ranged') {
      const a = attack(source, target, power, roll, lines);
      if (!a.hit) return result('Errou', {}, false);
      if (power.multiattack && targets.length === 1 && a.degrees >= 2) {
        multi = a.degrees === 2 ? 2 : 5;
        lines.push('Multiataque · ' + a.degrees + 'º grau de acerto · +' + multi + ' na CD.');
      }
      if (a.critical && !heal) {
        if (crit === 'boost') {
          if (target.minion) {
            skipSave = true;
            lines.push('Crítico contra capanga · efeito máximo sem salvamento.');
          } else {
            boost = 5;
            lines.push('Crítico · efeito aumentado em +5 na CD.');
          }
        } else lines.push('O mestre resolve o efeito especial do crítico.');
      }
    }
    if (heal) {
      const test = areaHealing || check('Cura', rank, 10, roll, lines, [[impaired(source), 'condição']]);
      if (areaHealing) lines.push('Cura de área · mesmo teste para todos os alvos.');
      if (area) areaHealing = test;
      if (!test.success) return result('Cura falhou · aguarde 1 minuto ou use esforço extra');
      const recovered = recover(target, test.success);
      lines.push(...recovered.lines);
      return result('Cura · ' + test.success + 'º grau' + (!recovered.lines.length ? ' · sem ferimentos' : ''), recovered.patch);
    }
    const save = Object.hasOwn(defenses, power.save) ? power.save : damage ? 'toughness' : 'fortitude';
    if (save === 'toughness' && positive(target.impervious) && rank <= Math.ceil(target.impervious / 2)) {
      const penetrating = Math.min(rank, positive(power.penetrating));
      lines.push('Impenetrável ' + target.impervious + ' · ignora até graduação ' + Math.ceil(target.impervious / 2));
      if (!penetrating) return result('Impenetrável · sem efeito');
      rank = penetrating;
      lines.push('Penetrante · graduação efetiva ' + rank);
    }
    const dc = (damage ? 15 : 10) + rank + boost + multi;
    const maximum = damage ? 4 : 3;
    if (target.object && !damage && power.affectsObjects) {
      skipSave = true;
      lines.push('Afeta Objetos · falha automática de terceiro grau.');
    }
    const test = skipSave ? null : saving(target, save, dc, roll, lines, damage);
    if (test && save === 'fortitude') sharedDie = test.d;
    let degree = test ? test.failure : maximum;
    if (!degree) return result('Resistiu · sem efeito');
    if (target.minion && !skipSave) {
      degree = maximum;
      lines.push('Capanga · aplica-se o pior grau.');
    }
    const s = status(target);
    const summary = damage ? applyDamage(s, degree, roll, lines)
      : applyAffliction(s, source, power, save, dc, degree, lines);
    return result(summary, patchOf(s));
  });
  return { area, results };
}

export function endTurn(actor, roll) {
  const s = status(actor), lines = [];
  if (s.dazed) {
    s.dazed = false;
    lines.push('Terminou o efeito Tonto causado por Dano.');
  }
  if (has(actor, 'Moribundo') && !has(actor, 'Morto')) lines.push(dyingCheck(s, roll, lines));
  s.effects = s.effects.flatMap(f => {
    if (f.degree >= 3) return [f];
    lines.push(f.name + ' · recuperação do ' + f.degree + 'º grau.');
    const test = saving(actor, f.save, f.dc, roll, lines);
    if (test.success) {
      lines.push('Aflição removida · ' + f.name);
      return [];
    }
    if (!f.progressive || f.degree >= (f.maxDegree || 3)) return [f];
    const degree = f.degree + 1;
    const next = { ...f, degree, condition: f.degrees[degree - 1] };
    lines.push('Progressivo · ' + afflictionLabel(next));
    return [next];
  });
  const patch = patchOf(s);
  if (positive(actor.weakened) && !actor.object) {
    patch.weakened = positive(actor.weakened) - 1;
    lines.push('Enfraquecer · recuperou 1 ponto de Resistência.');
  }
  return { lines, patch };
}

// A mesa chama ao encerrar o efeito. Para Recuperação Instantânea, isso
// ocorre no fim da rodada em que a duração acabou (p. 94).
export function stopPower(actor, sourceId, powerId) {
  const s = status(actor), lines = [];
  s.effects = s.effects.filter(f => {
    if (!fromPower(f, sourceId, powerId)) return true;
    lines.push('Aflição encerrada · ' + f.name + (f.instantRecovery ? ' · recuperação instantânea' : ''));
    return false;
  });
  return { patch: patchOf(s), lines };
}
