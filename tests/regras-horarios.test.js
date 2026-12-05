const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { horarioNoDia, avaliarVisita, subidaSemCarro } = require('../src/estaticos/assets/regras-horarios.js');
const horarios = JSON.parse(readFileSync('src/dados/horarios.json', 'utf8'));

function destino(horario) { return { id: 'teste', horario }; }
const diasUteis = { 1: [[480, 1020]], 2: [[480, 1020]], 3: [[480, 1020]], 4: [[480, 1020]], 5: [[480, 1020]] };
function confirmado(extra = {}) { return { situacao: 'confirmada', dias: diasUteis, fechamentos: [], excecoes: {}, temporadas: [], ...extra }; }

test('reconhece destino aberto e fechado conforme dia da semana', () => {
  assert.equal(horarioNoDia(destino(confirmado()), '2026-11-30').estado, 'aberto');
  assert.equal(horarioNoDia(destino(confirmado()), '2026-11-29').estado, 'fechado');
  assert.match(horarioNoDia(destino(confirmado()), '2026-11-29').motivo, /Fechado neste dia/);
});
test('fechamento por data específica prevalece sobre o horário semanal', () => {
  assert.equal(horarioNoDia(destino(confirmado({ fechamentos: ['2026-11-30'] })), '2026-11-30').estado, 'fechado');
});
test('fechamento explícito prevalece até sobre exceção de abertura', () => {
  const d = destino(confirmado({ fechamentos: ['2026-11-30'], excecoes: { '2026-11-30': { faixas: [[600, 720]] } } }));
  assert.equal(horarioNoDia(d, '2026-11-30').estado, 'fechado');
});
test('exceção substitui a grade semanal e aceita fechamento excepcional', () => {
  const d = destino(confirmado({ excecoes: { '2026-11-29': { faixas: [[600, 720]] }, '2026-12-01': { fechado: true } } }));
  assert.deepEqual(horarioNoDia(d, '2026-11-29').faixas, [[600, 720]]);
  assert.equal(horarioNoDia(d, '2026-12-01').estado, 'fechado');
});
test('horários não confirmados nunca são tratados como abertura garantida', () => {
  assert.equal(horarioNoDia(destino({ situacao: 'nao_confirmada' }), '2026-11-30').estado, 'nao_confirmado');
  assert.equal(horarioNoDia(destino(confirmado()), '2026-02-30').estado, 'nao_confirmado');
});
test('fechamento de data específica continua válido mesmo sem grade confirmada', () => {
  const d = destino({ situacao: 'nao_confirmada', dias: {}, fechamentos: ['2026-11-30'] });
  assert.equal(horarioNoDia(d, '2026-11-30').estado, 'fechado');
});
test('uma exceção confirmada pode definir o funcionamento de um destino sem grade regular', () => {
  const d = destino({ situacao: 'nao_confirmada', dias: {}, excecoes: { '2026-11-30': { faixas: [[600, 720]] } } });
  assert.equal(horarioNoDia(d, '2026-11-30').estado, 'aberto');
});
test('calcula o dia correto quando a chegada ocorre após a meia-noite', () => {
  const d = destino(confirmado({ dias: { 2: [[0, 120]] } }));
  const r = avaliarVisita(d, 24 * 60 + 10, 60, '2026-11-30');
  assert.equal(r.data, '2026-12-01');
  assert.equal(r.compativel, true);
});
test('não encaixa visita que ultrapassa o fechamento à meia-noite', () => {
  const d = destino(confirmado({ dias: { 1: [[480, 1440]] } }));
  assert.equal(avaliarVisita(d, 23 * 60 + 50, 60, '2026-11-30').compativel, false);
});
test('respeita limite de acesso antecipado às trilhas', () => {
  const d = destino(confirmado({ limiteAcessoMin: 840 }));
  assert.equal(avaliarVisita(d, 13 * 60 + 59, 60, '2026-11-30').compativel, true);
  assert.match(avaliarVisita(d, 14 * 60 + 1, 60, '2026-11-30').motivo, /limite de acesso/);
});
test('usa horário de feriado quando existe; sem regra deixa a situação incerta', () => {
  assert.equal(horarioNoDia(destino(confirmado({ feriados: [[540, 960]] })), '2026-12-25').faixas[0][1], 960);
  assert.equal(horarioNoDia(destino(confirmado()), '2026-12-25').estado, 'nao_confirmado');
});
test('aplica regra de feriado municipal cadastrada para o destino', () => {
  const d = destino(confirmado({ feriados: [[540, 960]], feriadosLocais: [{ mesDia: '09-08' }] }));
  assert.equal(horarioNoDia(d, '2027-09-08').faixas[0][1], 960);
});
test('exceção de horário específico tem prioridade no feriado', () => {
  const d = destino(confirmado({ feriados: [[540, 960]], excecoes: { '2026-12-25': { faixas: [[600, 720]] } } }));
  assert.deepEqual(horarioNoDia(d, '2026-12-25').faixas, [[600, 720]]);
});
test('temporada substitui grade semanal e pode limitar a última entrada', () => {
  const d = destino(confirmado({ temporadas: [{ inicio: '2026-12-01', fim: '2027-02-14', dias: { 1: [[480, 1080]] }, limiteAcessoMin: 1050 }] }));
  const info = horarioNoDia(d, '2026-12-07');
  assert.equal(info.faixas[0][1], 1080);
  assert.equal(info.limiteAcessoMin, 1050);
});
test('horário sazonal verificado do Convento substitui a grade até 14 de fevereiro', () => {
  const convento = destino(horarios['convento-da-penha']);
  const verao = horarioNoDia(convento, '2026-12-02');
  assert.equal(verao.faixas[0][1], 1080);
  assert.equal(verao.limiteAcessoMin, 1050);
  assert.equal(horarioNoDia(convento, '2027-02-15').faixas[0][1], 1020);
});
test('exceção de fechamento específico prevalece sobre a temporada do Convento', () => {
  const h = { ...horarios['convento-da-penha'], fechamentos: ['2026-12-02'] };
  assert.equal(horarioNoDia(destino(h), '2026-12-02').estado, 'fechado');
});
test('grade e entradas publicados para Pedra Azul ajustam a hora prevista', () => {
  const pedra = destino(horarios['pedra-azul']);
  const r = avaliarVisita(pedra, 12 * 60 + 30, 240, '2026-12-01');
  assert.equal(r.inicioVisitaMin, 13 * 60);
  assert.equal(r.esperaMin, 30);
  assert.equal(r.compativel, true);
});
test('feriado municipal sem horário especial fica como não confirmado', () => {
  const d = destino(confirmado({ feriadosLocais: [{ mesDia: '09-08' }] }));
  assert.equal(horarioNoDia(d, '2027-09-08').estado, 'nao_confirmado');
});
test('exige que a duração estimada caiba na faixa de funcionamento', () => {
  const d = destino(confirmado());
  assert.equal(avaliarVisita(d, 9 * 60, 120, '2026-11-30').compativel, true);
  assert.equal(avaliarVisita(d, 16 * 60, 90, '2026-11-30').compativel, false);
});
test('espera pelo próximo horário de entrada agendada e inclui a espera', () => {
  const d = destino(confirmado({ dias: { 1: [[480, 1020]] }, entradas: [480, 540, 600] }));
  const r = avaliarVisita(d, 8 * 60 + 10, 60, '2026-11-30');
  assert.equal(r.compativel, true);
  assert.equal(r.esperaMin, 50);
  assert.equal(r.inicioVisitaMin, 9 * 60);
});
test('não sugere entrada depois do último horário agendado', () => {
  const d = destino(confirmado({ dias: { 1: [[480, 1020]] }, entradas: [480, 540, 600] }));
  assert.equal(avaliarVisita(d, 10 * 60 + 1, 60, '2026-11-30').compativel, false);
});
test('a duração da visita é contada a partir do horário reservado', () => {
  const d = destino(confirmado({ dias: { 1: [[480, 1020]] }, entradas: [780] }));
  assert.equal(avaliarVisita(d, 12 * 60 + 45, 240, '2026-11-30').compativel, true);
  assert.equal(avaliarVisita(d, 12 * 60 + 45, 241, '2026-11-30').compativel, false);
});

test('praia pública aparece como acesso livre, sem bloquear o roteiro', () => {
  const info = horarioNoDia(destino(horarios['praia-da-costa']), '2026-12-07');
  assert.equal(info.estado, 'livre');
  assert.notEqual(avaliarVisita(destino(horarios['praia-da-costa']), 600, 150, '2026-12-07').estado, 'fechado');
});

test('Convento no verão: carro só até a primeira missa; depois soma a subida a pé ou de van', () => {
  const convento = destino(horarios['convento-da-penha']);
  // segunda-feira, 07/12/2026: carro liberado até 7h
  assert.equal(subidaSemCarro(convento, 6 * 60 + 50, '2026-12-07'), null);
  const depois = subidaSemCarro(convento, 8 * 60 + 16, '2026-12-07');
  assert.equal(depois.minutos, 20);
  assert.match(depois.texto, /primeira missa/);
  // domingo, 06/12/2026: carro liberado só até 5h
  assert.ok(subidaSemCarro(convento, 6 * 60, '2026-12-06'));
  // fora da temporada (março de 2027) não há restrição cadastrada
  assert.equal(subidaSemCarro(convento, 8 * 60 + 16, '2027-03-01'), null);
});
