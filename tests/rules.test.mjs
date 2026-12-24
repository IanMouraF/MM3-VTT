import test from 'node:test';
import assert from 'node:assert/strict';
import { actorBonus, defense, endTurn, manualCondition, recover, resolvePower, rollDice, stopPower } from '../public/rules.js';

const caster = { id: 'caster', name: 'Herói' };
const actor = Object.freeze({
  id: 'villain', name: 'Vilão', dodge: 6, parry: 7, toughness: 10, fortitude: 5, will: 4, bruises: 0,
  conditions: Object.freeze([]), afflictions: Object.freeze([]),
});
const time = { id: 'time', type: 'affliction', name: 'Parar o tempo', area: 15, rank: 6, range: 'perception',
  degrees: ['', '', 'Paralisado'], progressive: true, selective: true, save: 'will', instantRecovery: true, sustained: true, subtle: true };
const time7 = { ...time, id: 'time7', range: 'close', rank: 7, selective: false };
const ice = { id: 'ice', type: 'damage', rank: 4, range: 'ranged', attack: 10, penetrating: 2 };
const hit = { type: 'damage', rank: 10, range: 'perception' };
function dice(...values) {
  return sides => {
    const value = values.shift();
    assert.ok(value && value <= sides, 'Rolagem inesperada em d' + sides);
    return value;
  };
}
function use(power, values, target = actor, source = caster) {
  return resolvePower({ source, targets: [target], power, roll: dice(...values) }).results[0];
}
function add(target, result) { return { ...target, ...result.patch }; }

test('dados compostos, sinais, abreviação, percentil e entrada inválida', () => {
  assert.equal(rollDice(' /r 2d6+3 − d4 ', dice(4, 5, 1)).total, 11);
  assert.equal(rollDice('D% - 1', dice(72)).total, 71);
  for (const value of ['1d20;2', 'd20x', 'd0', '2 0d6', '1d20+', '101d6', '1d6--2', '', '0d6', '100d6+1d4']) {
    assert.throws(() => rollDice(value, () => assert.fail('não deve rolar')), e => e.code !== 'ERR_ASSERTION');
  }
});

test('limites de Dano, p. 14 e p. 104, margem exata de cinco', () => {
  for (const [margin, d] of [[0, 0], [1, 1], [5, 1], [6, 2], [10, 2], [11, 3], [15, 3], [16, 4]]) {
    const result = use(hit, [19 - margin], { ...actor, toughness: 6 });
    const a = add(actor, result);
    assert.equal(a.bruises, d > 0 && d < 4 ? 1 : 0);
    assert.deepEqual(a.conditions, [[], [], ['Tonto'], ['Abatido'], ['Incapacitado']][d]);
  }
});

test('Dano acumula penalidades e só a segunda condição Abatido incapacita', () => {
  const a = add(actor, use(hit, [12]));
  const b = add(a, use(hit, [5], a));
  assert.deepEqual(b.conditions, ['Abatido']);
  assert.equal(b.bruises, 2);
  const c = add(b, use(hit, [5], b));
  assert.ok(c.conditions.includes('Incapacitado'));
  assert.equal(c.bruises, 2);
  assert.deepEqual(add(c, recover(c, 2)).conditions, []);
});

test('20 natural em salvamento melhora um grau, 1 natural no ataque sempre erra', () => {
  assert.deepEqual(use({ ...hit, rank: 17 }, [20]).patch, {});
  assert.equal(use({ ...ice, attack: 99 }, [1]).hit, false);
  assert.ok(use({ ...ice, attack: -9 }, [20, 8]).hit);
  assert.deepEqual(use({ ...ice, attack: -9 }, [20, 9]).patch, {});
});

test('gelo contra Impenetrável 9, Dano 4 atravessa como 2 e Dano 6 passa inteiro', () => {
  const shield = { ...actor, impervious: 9 };
  assert.deepEqual(use({ ...ice, penetrating: 0 }, [13], shield).patch, {});
  assert.deepEqual(use(ice, [13, 7], shield).patch, {});
  assert.equal(use(ice, [13, 3], shield).patch.bruises, 1);
  assert.equal(use(ice, [13, 3], shield).patch.damageDazed, undefined);
  assert.equal(use(ice, [13, 3]).patch.damageDazed, true);
  assert.equal(use({ ...ice, rank: 6 }, [13, 5], shield).patch.damageDazed, true);
});

test('Aflição 6 vai direto à Vontade CD 16 e guarda os graus invisíveis', () => {
  const a = add(actor, use(time, [7]));
  assert.deepEqual(a.conditions, []);
  assert.equal(a.afflictions[0].dc, 16);
  assert.equal(a.afflictions[0].degree, 1);
  const b = add(a, endTurn(a, dice(1)));
  assert.equal(b.afflictions[0].degree, 2);
  assert.deepEqual(b.conditions, []);
  const c = add(b, endTurn(b, dice(1)));
  assert.deepEqual(c.conditions, ['Paralisado']);
  assert.deepEqual(endTurn(c, dice()).patch, {});
  assert.deepEqual(stopPower(c, caster.id, time.id).patch.conditions, []);
  assert.deepEqual(endTurn(b, dice(12)).patch.afflictions, []);
});

test('Aflição 7 tem Esquiva CD 17 individual por alvo e arredonda 7/2 para 3', () => {
  const targets = [actor, { ...actor, id: 'other' }];
  const { results, area } = resolvePower({ source: caster, power: time7, targets, roll: dice(10, 9, 11, 8) });
  assert.equal(area, true);
  assert.equal(results[0].patch.afflictions[0].dc, 17);
  assert.equal(results[1].patch.afflictions[0].dc, 13);
  assert.deepEqual(use(time7, [11, 9]).patch, {});
});

test('sem acúmulo automático, não substitui pelo menor grau', () => {
  const a = add(actor, use(time, [6]));
  assert.equal(a.afflictions[0].degree, 2);
  assert.deepEqual(use(time, [7], a).patch, {});
  assert.equal(use({ ...time, cumulative: true }, [7], a).patch.afflictions[0].degree, 3);
});

test('encerrar uma fonte mantém Paralisado da segunda e a condição manual', () => {
  const a = add(actor, use(time, [1]));
  const b = add(a, use(time, [1], a, { id: 'outro' }));
  const c = add(b, stopPower(b, caster.id, time.id));
  assert.equal(c.afflictions.length, 1);
  assert.deepEqual(c.conditions, ['Paralisado']);
  const d = add(c, stopPower(c, 'outro', time.id));
  assert.deepEqual(d.conditions, []);
  const manual = { ...actor, conditions: ['Paralisado'] };
  const e = add(manual, use(time, [1], manual));
  assert.deepEqual(add(e, stopPower(e, caster.id, time.id)).conditions, ['Paralisado']);
});

test('a duração de Tonto por Dano não interfere na mesma condição por Aflição', () => {
  const a = add(actor, use(hit, [8]));
  assert.equal(a.damageDazed, true);
  const b = add(a, use({ ...time, degrees: ['Tonto', 'Atordoado', 'Paralisado'], progressive: false }, [10], a));
  const c = add(b, endTurn(b, dice(10)));
  assert.equal(c.damageDazed, false);
  assert.deepEqual(c.conditions, ['Tonto']);
  assert.deepEqual(endTurn(c, dice(12)).patch.conditions, []);
});

test('Cura prioriza condições e não remove condições geradas por Aflição', () => {
  const a = { ...actor, conditions: ['Incapacitado', 'Abatido'], bruises: 2 };
  const heal = { type: 'heal', rank: 8, range: 'close' };
  const b = add(a, use(heal, [7], a));
  assert.deepEqual(b.conditions, []);
  assert.equal(b.bruises, 2);
  assert.equal(use(heal, [20], b).patch.bruises, 0);
  const c = add(actor, use(time, [1]));
  assert.deepEqual(use(heal, [12], c).patch, {});
});

test('capanga sofre o pior grau e não causa crítico contra herói', () => {
  const minion = { ...actor, minion: true };
  assert.deepEqual(use(hit, [14], minion).patch.conditions, ['Incapacitado']);
  assert.deepEqual(use(time, [11], minion).patch.conditions, ['Paralisado']);
  assert.deepEqual(use(ice, [20], minion).patch.conditions, ['Incapacitado']);
  assert.deepEqual(use(ice, [20, 9], actor, minion).patch, {});
});

test('Barragem · margem 5 concede +2, margem 10 concede +5, crítico 17 soma +5', () => {
  const barrage = { type: 'damage', range: 'close', rank: 13, attack: 10, crit: 17, multiattack: true };
  for (const [attack, dc] of [[7, 28], [12, 30], [16, 30], [17, 38]]) {
    const r = use(barrage, [attack, 15]);
    assert.ok(r.lines.some(line => line.includes('CD ' + dc)));
  }
  const shield = { ...actor, impervious: 9 };
  assert.deepEqual(use({ ...barrage, rank: 4 }, [18], shield).patch, {});
});

test('Quebra Defesa · usa salvamentos separados e enfraquece apenas golpes futuros', () => {
  const breaker = { type: 'damage', range: 'close', rank: 13, attack: 10, weaken: 7 };
  const a = add(actor, use(breaker, [12, 18, 7]));
  assert.equal(a.weakened, 5);
  assert.equal(a.bruises, 0);
  const b = add(a, use(breaker, [12, 18, 1], a));
  assert.equal(b.weakened, 7);
  assert.equal(b.bruises, 1);
  assert.equal(endTurn(b, dice()).patch.weakened, 6);
  assert.deepEqual(use(breaker, [1]).patch, {});
});

test('alvo incapacitado testa Fortitude imediata e soma graus de falha por turno', () => {
  const down = { ...actor, conditions: ['Incapacitado'] };
  const a = add(down, use(hit, [1, 3], down));
  assert.equal(a.dyingFailures, 2);
  assert.ok(a.conditions.includes('Moribundo'));
  assert.ok(endTurn(a, dice(9)).patch.conditions.includes('Morto'));
  assert.deepEqual(endTurn(a, dice(15)).patch.conditions, ['Incapacitado']);
});

test('remoção manual apaga fontes que impõem a mesma condição', () => {
  const a = add(actor, use(time, [1]));
  const b = add(a, use(time, [1], a, { id: 'outro' }));
  assert.deepEqual(manualCondition(b, 'Paralisado').patch, {});
  const c = add(b, manualCondition(b, 'Paralisado', false));
  assert.deepEqual(c.conditions, []);
  assert.deepEqual(c.afflictions, []);
  const d = add(c, use(hit, [8], c));
  assert.equal(manualCondition(d, 'Tonto', false).patch.damageDazed, false);
  const e = add(c, manualCondition(c, 'Surpreso'));
  assert.deepEqual(e.conditions, ['Surpreso']);
});

test('a ficha e o motor calculam defesas e modificadores consistentes', () => {
  const a = { ...actor, abilities: { strength: 5 }, weakened: 3, bruises: 2, conditions: ['Vulnerável', 'Prejudicado'] };
  assert.equal(defense(a,'parry'),4);
  assert.equal(defense(a,'dodge'),3);
  assert.equal(defense(a,'toughness'),7);
  assert.equal(actorBonus(a,'strength'),3);
  assert.equal(actorBonus(a,'dodge'),1);
  assert.equal(actorBonus(a,'toughness'),5);
  assert.equal(actorBonus(a,'toughness',true),3);
  assert.equal(use({ ...hit, rank: 6 },[18],a).patch.bruises,undefined);
  assert.equal(use({ ...hit, rank: 6 },[17],a).patch.bruises,3);
  assert.equal(defense(add(a,manualCondition(a,'Paralisado')),'parry'),0);
});
