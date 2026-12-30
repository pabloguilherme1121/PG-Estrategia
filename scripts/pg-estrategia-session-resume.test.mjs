import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FAMILIES,MISSIONS} from '../public/estrategia/catalog.mjs';
import {initMission,play,legalMoves,serializeSession,restoreSession} from '../public/estrategia/core.mjs';
const afterOneMove=id=>{const s=initMission(id);for(const m of legalMoves(s))for(const a of [m,{cell:m},{lane:m},{type:m},{action:m},{build:m},{tower:m},{type:'wait'},{type:'wave'},{type:'build',lane:m}]){let n;try{n=play(s,a);}catch{continue;}if(n.turn===1&&n.status==='playing')return n;}return null;};
test('retoma missão, turno e histórico nas seis famílias',()=>{
  for(const f of FAMILIES){
    const played=MISSIONS.filter(m=>m.family===f.id).map(m=>afterOneMove(m.id)).find(Boolean);
    assert.ok(played,f.id+' precisa de uma jogada válida');
    assert.deepEqual(restoreSession(serializeSession(played),played.id),played);
  }
});
test('torre construída antes da primeira onda também é retomada',()=>{
  const s=initMission(MISSIONS.find(m=>m.family==='defesa').id),built=play(s,{type:'build',lane:0});
  assert.equal(built.turn,0);
  assert.deepEqual(restoreSession(serializeSession(built),s.id),built);
});
test('não grava partida sem jogada nem encerrada',()=>{
  const s=initMission(MISSIONS[0].id),p=afterOneMove(MISSIONS[0].id);
  assert.equal(serializeSession(s),null);
  assert.equal(serializeSession({...p,status:'won'}),null);
  assert.equal(serializeSession(null),null);
});
test('ignora gravação corrompida ou de outra missão',()=>{
  const p=afterOneMove(MISSIONS[0].id),raw=serializeSession(p);
  assert.equal(restoreSession(raw,MISSIONS[1].id),null);
  for(const bad of [null,'','{','null','[]',JSON.stringify({...p,cells:[1]}),JSON.stringify({...p,turn:-1})])assert.equal(restoreSession(bad,p.id),null);
});
test('interface grava a cada atualização e lê ao abrir',()=>{
  const app=readFileSync('public/estrategia/app.js','utf8');
  assert.match(app,/function renderGame\(\)\{if\(!active\)return;saveSession\(active\)/);
  assert.match(app,/if\(active\)openMission\(active\.id,true\)/);
  assert.match(app,/const saved=restart\?null:readSession\(id\)/);
});
