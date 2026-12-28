import test from 'node:test';
import assert from 'node:assert/strict';
import { FAMILIES, MISSIONS, EXISTING_STRATEGY, getMission, getFamily } from '../catalog.mjs';
import { initMission, legalMoves, play, undo, progressValue, validateSession } from '../core.mjs';
import { answerQuestion, responseFor } from '../pg-bot-help.mjs';
import {
  arcadeGameUrl,
  strategyGroupFor,
  readStrategyFavorites,
  filterStrategyLibrary,
  strategyBotTip,
} from '../strategy-hub.mjs';

function firstMissionOf(family) {
  const mission = MISSIONS.find((m) => m.family === family);
  assert.ok(mission, `Deve existir missão para a família ${family}`);
  return mission;
}

test('catálogo garante 25 missões por família e lookup íntegro para todas as 150', () => {
  for (const fam of FAMILIES) {
    const byFamily = MISSIONS.filter((m) => m.family === fam.id);
    assert.equal(byFamily.length, 25, `Família ${fam.id} deve ter 25 missões`);
    assert.equal(getFamily(fam.id)?.id, fam.id);
  }
  for (const m of MISSIONS) {
    assert.deepEqual(getMission(m.id), m);
  }
  assert.equal(getMission('est-999'), null);
  assert.throws(() => initMission('est-999'), /Missão inválida/);
});

test('territorio: conquista célula, rival expande, vence ao atingir meta e bloqueia jogadas pós-término', () => {
  let state = initMission(firstMissionOf('territorio').id);
  const firstCell = legalMoves(state)[0];

  // Valida guarda de comando inválido (null, undefined, número puro, string)
  for (const invalid of [null, undefined, firstCell, '1']) {
    const res = play(state, invalid);
    assert.equal(res.turn, state.turn);
    assert.deepEqual(res.cells, state.cells);
    assert.equal(res.notice, 'Comando inválido.');
  }

  // Undo com histórico vazio não quebra
  const emptyUndo = undo(state);
  assert.equal(emptyUndo.turn, 0);
  assert.equal(emptyUndo.notice, 'Não há jogadas para desfazer.');

  // Primeira jogada deve conquistar célula e disparar expansão do rival
  const afterFirst = play(state, { cell: firstCell });
  assert.equal(afterFirst.cells[firstCell], 1);
  assert.equal(afterFirst.cells.filter((x) => x === 2).length, 2);
  assert.equal(afterFirst.history.length, 1);

  // Joga até vencer (atingir target)
  state = afterFirst;
  while (state.status === 'playing' && legalMoves(state).length > 0) {
    state = play(state, { cell: legalMoves(state)[0] });
  }
  assert.equal(state.status, 'won', 'Deve ser possível vencer est-001 expandindo legalmente');
  assert.ok(state.cells.filter((x) => x === 1).length >= state.target);
  assert.deepEqual(legalMoves(state), []);

  // Jogada após término não deve alterar turno nem células
  const afterEnd = play(state, { cell: 1 });
  assert.equal(afterEnd.turn, state.turn);
  assert.deepEqual(afterEnd.cells, state.cells);
  assert.match(afterEnd.notice, /terminou/i);
});

test('rotas: navega pelo corredor seguro até o objetivo, rejeita revisitadas e suporta undo', () => {
  let state = initMission(firstMissionOf('rotas').id);
  const safePath = [1, 2, 3, 4, 9, 14, 19, 24];

  // Tenta célula não-vizinha (rejeitada)
  const illegal = play(state, { cell: 24 });
  assert.equal(illegal.turn, 0);
  assert.deepEqual(illegal.path, [0]);

  // Avança 1 passo e desfaz
  const step1 = play(state, { cell: 1 });
  assert.deepEqual(step1.path, [0, 1]);
  assert.deepEqual(progressValue(step1), [1, 8]);
  // Revisitando 0 deve falhar
  const revisit = play(step1, { cell: 0 });
  assert.equal(revisit.turn, step1.turn);
  const undone = undo(step1);
  assert.deepEqual(undone.path, [0]);

  // Percorre rota completa até o destino 24
  for (const nextCell of safePath) {
    assert.ok(legalMoves(state).includes(nextCell), `Célula ${nextCell} deve ser legal`);
    state = play(state, { cell: nextCell });
  }
  assert.equal(state.status, 'won');
  assert.equal(state.path.at(-1), 24);
});

test('economia: valida custos, aplica cultivar/minerar/comerciar/investir e vence por influência', () => {
  let state = initMission(firstMissionOf('economia').id);
  // Estado inicial: credits=8, food=4, ore=3, influence=0, target=9
  const afterCultivar = play(state, { type: 'cultivar' });
  assert.equal(afterCultivar.credits, state.credits - 2);
  assert.equal(afterCultivar.food, state.food + 4);

  const afterMinerar = play(afterCultivar, { type: 'minerar' });
  assert.equal(afterMinerar.food, afterCultivar.food - 2);
  assert.equal(afterMinerar.ore, afterCultivar.ore + 4);

  const afterComerciar = play(afterMinerar, { type: 'comerciar' });
  assert.equal(afterComerciar.ore, afterMinerar.ore - 2);
  assert.equal(afterComerciar.credits, afterMinerar.credits + 5);
  assert.equal(afterComerciar.influence, 1);

  const afterInvestir = play(afterComerciar, { type: 'investir' });
  assert.equal(afterInvestir.credits, afterComerciar.credits - 4);
  assert.equal(afterInvestir.ore, afterComerciar.ore - 1);
  assert.equal(afterInvestir.influence, 4);

  // Operação desconhecida falha
  const unknown = play(afterInvestir, { type: 'especular' });
  assert.equal(unknown.turn, afterInvestir.turn);

  // Sem recursos suficientes para investir falha
  const broke = { ...state, credits: 1, food: 0, ore: 0 };
  assert.deepEqual(legalMoves(broke), []);
  const denied = play(broke, { type: 'investir' });
  assert.equal(denied.turn, broke.turn);
  assert.match(denied.notice, /insuficientes/i);

  // Continua até vencer
  state = afterInvestir;
  while (state.status === 'playing') {
    const moves = legalMoves(state);
    const pick = moves.includes('investir')
      ? 'investir'
      : moves.includes('comerciar')
        ? 'comerciar'
        : moves.includes('minerar')
          ? 'minerar'
          : 'cultivar';
    state = play(state, { type: pick });
  }
  assert.equal(state.status, 'won');
  assert.ok(state.influence >= state.target);
});

test('defesa: build cobra 3/4 créditos sem avançar turno, ondas causam dano real e permitem derrota/vitória', () => {
  const initial = initMission(firstMissionOf('defesa').id);

  // Construção nível 0 -> 1 custa 3 e NÃO avança turn
  const built1 = play(initial, { type: 'build', lane: 0 });
  assert.equal(built1.towers[0], 1);
  assert.equal(built1.credits, initial.credits - 3);
  assert.equal(built1.turn, 0);
  assert.equal(built1.history.length, 1);

  // Upgrade nível 1 -> 2 custa 4
  const built2 = play(built1, { type: 'build', lane: 0 });
  assert.equal(built2.towers[0], 2);
  assert.equal(built2.credits, built1.credits - 4);

  // Pista inválida falha
  const badLane = play(built2, { type: 'build', lane: 3 });
  assert.equal(badLane.credits, built2.credits);

  // Undo reverte build
  const undone = undo(built2);
  assert.equal(undone.towers[0], 1);
  assert.equal(undone.credits, built1.credits);

  // Onda sem torres deve reduzir HP exatamente por wave.power
  const firstWave = initial.waves[0];
  const afterWave = play(initial, { type: 'wave' });
  assert.equal(afterWave.hp, initial.hp - firstWave.power);
  assert.equal(afterWave.credits, initial.credits + 3);
  assert.equal(afterWave.turn, 1);

  // Derrota garantida quando ondas superam HP restante
  let losing = { ...initial, hp: 1, towers: [0, 0, 0] };
  losing = play(losing, { type: 'wave' });
  assert.equal(losing.status, 'lost');
  assert.ok(losing.hp <= 0);

  // Vitória garantida construindo defesa máxima nas pistas ameaçadas
  let winning = { ...initial, towers: [4, 4, 4] };
  while (winning.status === 'playing') {
    winning = play(winning, { type: 'wave' });
  }
  assert.equal(winning.status, 'won');
  assert.deepEqual(progressValue(winning), [winning.waves.length, winning.waves.length]);
});

test('logistica: consome combustível, coleta cargas, reabastece até teto 15 e só vence com todas as cargas em 24', () => {
  let state = initMission(firstMissionOf('logistica').id);
  const startFuel = state.fuel;

  // Passo para casa 1 consome 1 combustível
  state = play(state, { cell: 1 });
  assert.equal(state.position, 1);
  assert.equal(state.fuel, startFuel - 1);

  // Passo para casa 2 coleta 1ª carga (crate 2)
  state = play(state, { cell: 2 });
  assert.deepEqual(state.carried, [2]);

  // Passo para 3 -> 4 (bomba de combustível: +6, limitado a 15)
  state = play(state, { cell: 3 });
  const beforePump = state.fuel;
  state = play(state, { cell: 4 });
  assert.equal(state.fuel, Math.min(15, beforePump + 6));

  // Segue pelo corredor seguro: 9 -> 14 (2ª carga) -> 19 (bomba) -> 24 (entrega)
  state = play(state, { cell: 9 });
  state = play(state, { cell: 14 });
  assert.deepEqual(state.carried, [2, 14]);
  state = play(state, { cell: 19 });
  state = play(state, { cell: 24 });
  assert.equal(state.status, 'won');
  assert.deepEqual(progressValue(state), [2, 2]);

  // Chegar em 24 sem todas as cargas NÃO vence
  const partialAtGoal = play({ ...initMission(firstMissionOf('logistica').id), position: 19, carried: [2], fuel: 5 }, { cell: 24 });
  assert.equal(partialAtGoal.status, 'playing');

  // Ficar sem combustível gera derrota
  const outOfFuel = play({ ...initMission(firstMissionOf('logistica').id), position: 0, fuel: 1 }, { cell: 1 });
  assert.equal(outOfFuel.fuel, 0);
  assert.equal(outOfFuel.status, 'lost');
});

test('cidade: exige todos os 3 indicadores >= target (Math.min), aplica piso 0 e rejeita projeto inválido', () => {
  let state = initMission(firstMissionOf('cidade').id);

  // Apenas 1 indicador atingindo target NÃO pode vencer (mata troca de Math.min por Math.max)
  const oneHigh = { ...state, energy: state.target - 1, water: 1, trust: 1 };
  const afterSolar = play(oneHigh, { type: 'solar' });
  assert.ok(afterSolar.energy >= afterSolar.target);
  assert.equal(afterSolar.water, 0);
  assert.equal(afterSolar.status, 'playing', 'Não deve vencer quando apenas 1 indicador atinge a meta');

  // Piso 0 (não fica negativo)
  const afterSolarAgain = play(afterSolar, { type: 'solar' });
  assert.equal(afterSolarAgain.water, 0);

  // Projeto desconhecido falha
  const invalid = play(state, { type: 'desconhecido' });
  assert.equal(invalid.turn, state.turn);

  // Equilíbrio eleva os 3 até vencer
  while (state.status === 'playing') {
    state = play(state, { type: 'equilibrio' });
  }
  assert.equal(state.status, 'won');
  assert.ok(Math.min(state.energy, state.water, state.trust) >= state.target);
});

test('validateSession aceita sessão válida e rejeita sessões corrompidas ou fora dos limites', () => {
  const valid = initMission('est-001');
  assert.equal(validateSession(valid), true);
  assert.equal(validateSession(play(valid, { cell: legalMoves(valid)[0] })), true);

  assert.equal(validateSession(null), false);
  assert.equal(validateSession({ ...valid, id: 'est-999' }), false);
  assert.equal(validateSession({ ...valid, family: 'rotas' }), false);
  assert.equal(validateSession({ ...valid, status: 'hacked' }), false);
  assert.equal(validateSession({ ...valid, turn: -1 }), false);
  assert.equal(validateSession({ ...valid, turn: 61 }), false);
  assert.equal(validateSession({ ...valid, history: 'not-array' }), false);
  assert.equal(validateSession({ ...valid, history: Array(31).fill({}) }), false);
  assert.equal(validateSession({ ...valid, notice: 'x'.repeat(25000) }), false);
});

test('pg-bot-help: resolve intenções, respeita limite de 240 chars, não alucina estado e dá dicas das 6 famílias', () => {
  assert.equal(answerQuestion('funciona offline?').topic, 'offline');
  assert.equal(answerQuestion('onde fica meu progresso salvo?').topic, 'progresso');
  assert.equal(answerQuestion('como usar teclado e contraste?').topic, 'acessibilidade');
  assert.equal(answerQuestion('como desfazer ou reiniciar?').topic, 'reiniciar');
  assert.equal(answerQuestion('como jogar?').topic, 'como-jogar');
  assert.equal(answerQuestion('???!!!').topic, 'fallback');
  assert.equal(answerQuestion('a'.repeat(241)).topic, 'fallback');

  // Estado da missão sem missão aberta não alucina
  const noMission = answerQuestion('qual o turno atual?');
  assert.equal(noMission.topic, 'estado-missao');
  assert.match(noMission.answer, /não inventa/i);

  // Estado com missão aberta inclui dados sanitizados
  const openMission = answerQuestion('qual o turno atual?', {
    missionTitle: 'Conquista territorial: Aurora',
    turn: '3 / 14',
    progress: '4 / 8',
  });
  assert.equal(openMission.topic, 'estado-missao');
  assert.match(openMission.answer, /Conquista territorial: Aurora/);
  assert.match(openMission.answer, /3 \/ 14/);
  assert.match(openMission.answer, /4 \/ 8/);

  // Dica específica para cada uma das 6 famílias
  for (const fam of FAMILIES) {
    const tip = responseFor('dica-missao', `${fam.title}: Aurora`);
    assert.ok(tip.length > 30 && !tip.includes('Abra uma missão'), `Dica ausente para ${fam.title}`);
  }
});

test('strategy-hub: mapeia os 47 clássicos para grupos/URLs válidos e filtra favoritos com segurança', () => {
  assert.equal(EXISTING_STRATEGY.length, 47);
  for (const [id] of EXISTING_STRATEGY) {
    assert.ok(['tabuleiro', 'gestao', 'logica', 'acao'].includes(strategyGroupFor(id)), `Sem grupo: ${id}`);
    assert.equal(
      arcadeGameUrl(id),
      `https://pabloguilherme1121.github.io/PG-Arcade/#/jogar/${encodeURIComponent(id)}`
    );
    assert.match(strategyBotTip(id), /PG Bot/);
  }
  assert.equal(arcadeGameUrl('inexistente'), null);
  assert.equal(strategyBotTip('inexistente'), null);

  assert.deepEqual(readStrategyFavorites('{"favorites":["xadrez","xadrez","invalido",123]}'), ['xadrez']);
  assert.deepEqual(readStrategyFavorites('{json-invalido'), []);
  assert.equal(filterStrategyLibrary('xadrez', 'favorites', ['xadrez']).length, 1);
  assert.equal(filterStrategyLibrary('xadrez', 'favorites', []).length, 0);
  assert.equal(filterStrategyLibrary('arquipélago', 'logica').length, 1);
  assert.deepEqual(filterStrategyLibrary('', 'grupo-invalido'), []);
});
