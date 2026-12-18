// Testes das funções puras de app/app.js e da coerência entre o texto da página e app/data.js.
// O app.js roda numa vm do Node com um document mínimo: sem os elementos da página, cada gráfico
// sai logo no começo e sobram as funções. Rode com: node --test tests/app.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const REPO = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, REPO), "utf8");
const APP = read("app/app.js");

// Carrega app.js num contexto novo e devolve as funções de nível superior.
function load(lang, data = null) {
  const document = {
    documentElement: { lang, dataset: {} },
    currentScript: { src: "https://example.org/app/app.js" },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const ctx = vm.createContext({ document, window: {}, URL, console });
  if (data) vm.runInContext(data, ctx);
  vm.runInContext(APP, ctx);
  return vm.runInContext(
    "({ EN, T, median, guessResult, num, pct, signed, eur, logScale, poiCategory, circle, projector, cityName, shuffle,"
      + " poiPopupHtml: typeof poiPopupHtml === 'function' ? poiPopupHtml : undefined })",
    ctx,
  );
}

const PT = load("pt-BR");
const EN = load("en");

function haversineKm(lng, lat, lng0, lat0) {
  const r = (v) => (v * Math.PI) / 180;
  const a = Math.sin(r(lat - lat0) / 2) ** 2 + Math.cos(r(lat)) * Math.cos(r(lat0)) * Math.sin(r(lng - lng0) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

test("idioma vem do lang da página", () => {
  assert.equal(PT.EN, false);
  assert.equal(EN.EN, true);
  assert.equal(PT.cityName("Lisbon"), "Lisboa");
  assert.equal(EN.cityName("Lisbon"), "Lisbon");
});

test("mediana de lista par e ímpar, sem mexer na lista", () => {
  const a = [0.3, 0.1, 0.2];
  assert.equal(PT.median(a), 0.2);
  assert.deepEqual(a, [0.3, 0.1, 0.2]);
  assert.equal(PT.median([0.4, 0.1, 0.2, 0.3]), 0.25);
  assert.equal(PT.median([0.7]), 0.7);
});

test("resultado da rodada: menor erro ganha; mesmo erro na tela empata", () => {
  assert.equal(PT.guessResult(0.1, 0.2), "win");
  assert.equal(PT.guessResult(0.2, 0.1), "loss");
  assert.equal(PT.guessResult(0.1, 0.104), "tie");
  assert.equal(PT.guessResult(0.1, 0.106), "win");
});

test("embaralhar mantém os mesmos itens", () => {
  const a = Array.from({ length: 30 }, (_, i) => i);
  const b = PT.shuffle(a);
  assert.notEqual(a, b);
  assert.deepEqual([...b].sort((x, y) => x - y), a);
});

test("números no formato de cada idioma, com sinal de menos tipográfico", () => {
  assert.equal(PT.num(1234.5, 1), "1.234,5");
  assert.equal(EN.num(1234.5, 1), "1,234.5");
  assert.equal(PT.num(-2.5, 1), "−2,5");
  assert.equal(PT.pct(0.1924, 1), "19,2%");
  assert.equal(EN.pct(0.1924, 1), "19.2%");
  assert.equal(PT.signed(3), "+3,0%");
  assert.equal(PT.signed(-34.2), "−34,2%");
  assert.equal(PT.signed(0, 0), "0%");
  assert.equal(PT.eur(126), "€ 126");
  assert.equal(EN.eur(126), "€126");
});

test("escala logarítmica do palpite: extremos e média geométrica", () => {
  const x = PT.logScale(20, 800, 0, 1000);
  assert.ok(Math.abs(x(20) - 0) < 1e-9);
  assert.ok(Math.abs(x(800) - 1000) < 1e-9);
  // O slider começa no meio (500 de 1000): a média geométrica entre € 20 e € 800.
  assert.ok(Math.abs(x(Math.sqrt(20 * 800)) - 500) < 1e-9);
});

test("categoria do ponto do mapa: subclasse, classe e nome cru", () => {
  assert.equal(PT.poiCategory({ subclass: "supermarket", class: "shop" }), "supermercado");
  assert.equal(EN.poiCategory({ subclass: "supermarket", class: "shop" }), "supermarket");
  assert.equal(PT.poiCategory({ subclass: "unknown_thing", class: "shop" }), "loja");
  assert.equal(PT.poiCategory({ subclass: "unknown_thing", class: "other_class" }), "unknown thing");
  assert.equal(PT.poiCategory({}), "");
});

test("círculo de 300 m em volta do anúncio fecha e tem o raio certo", () => {
  const [lng, lat] = [-9.14, 38.71];
  const ring = PT.circle(lng, lat, 300).geometry.coordinates[0];
  assert.equal(ring.length, 65);
  assert.deepEqual(ring[0], ring[64]);
  for (const [x, y] of ring) {
    const km = haversineKm(x, y, lng, lat);
    assert.ok(Math.abs(km - 0.3) < 0.003, `raio ${km} km`);
  }
});

test("projeção do mapa: ida e volta e anúncio sempre dentro do quadro", () => {
  // Cidade sintética: 200 pontos numa grade em volta de um centro.
  const dots = [];
  for (let i = 0; i < 200; i++) dots.push([2.35 + ((i % 20) - 10) * 0.004, 48.86 + (Math.floor(i / 20) - 5) * 0.004, 1, 0.5, 100, 200]);
  const data = `globalThis.DATA = ${JSON.stringify({ dots: { Paris: dots }, cities: { Paris: { center: [2.35, 48.86] } } })};`;
  const app = load("pt-BR", data);
  const W = 420, H = 330, far = [2.6, 48.95];
  const P = app.projector("Paris", W, H, 24, far);
  const [x, y] = P(2.36, 48.87);
  const [lng, lat] = P.inv(x, y);
  assert.ok(Math.abs(lng - 2.36) < 1e-9 && Math.abs(lat - 48.87) < 1e-9);
  const [fx, fy] = P(...far);
  assert.ok(fx >= 0 && fx <= W && fy >= 0 && fy <= H, `anúncio fora do quadro: ${fx}, ${fy}`);
  // Escala: pixels por km coerentes com a distância entre dois pontos na mesma latitude.
  const [ax] = P(2.35, 48.86), [bx] = P(2.36, 48.86);
  const km = haversineKm(2.35, 48.86, 2.36, 48.86);
  assert.ok(Math.abs((bx - ax) / km - P.kmPx) / P.kmPx < 0.01);
});

// Os números citados no texto das páginas precisam bater com app/data.js.
const dataSrc = read("app/data.js");
const DATA = JSON.parse(dataSrc.slice(dataSrc.indexOf("{"), dataSrc.lastIndexOf("}") + 1));

for (const [label, app, page, words] of [
  ["PT", PT, "app/index.html", { room: "acrescenta", rest: "Os outros" }],
  ["EN", EN, "app/en/index.html", { room: "adds", rest: "the other" }],
]) {
  test(`texto da página ${label} bate com data.js`, () => {
    const html = read(page);
    const [city, room] = DATA.steps;
    const has = (s) => assert.ok(html.includes(s), `${page} não tem "${s}"`);
    has(app.pct(city.r2_cv, 1));                                     // 28,0%
    has(`${words.room} ${app.num((room.r2_cv - city.r2_cv) * 100, 1)}`); // 24,3 pontos
    has(app.pct(DATA.ols.r2_cv, 1));                                 // 69,9%
    has(app.pct(DATA.ols.mdape, 1));                                 // 19,2%
    has(`${words.rest} ${app.pct(1 - DATA.ols.r2_cv)}`);             // 30% que o modelo não explica
  });
}

test("cada cidade tem anúncios no pool e pontos no mapa", () => {
  const cities = Object.keys(DATA.cities);
  assert.equal(cities.length, 10);
  for (const c of cities) {
    assert.ok(DATA.pool.filter((p) => p.city === c).length > 0, c);
    assert.ok(DATA.dots[c].length > 0, c);
    assert.equal(DATA.resid_q[c].length, 2);
    assert.ok(DATA.resid_q[c][0] < 0 && DATA.resid_q[c][1] > 0, c);
  }
});

test("popup do mapa de ruas escapa o nome vindo do OpenStreetMap", () => {
  // Qualquer pessoa edita nomes no OpenStreetMap; o popup não pode rodar HTML vindo dos tiles.
  const evil = PT.poiPopupHtml({ name: '<img src=x onerror="alert(1)">', subclass: "cafe" });
  assert.ok(!evil.includes("<img"), evil);
  assert.equal(evil, "<strong>&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</strong><br><span>café</span>");
  assert.equal(PT.poiPopupHtml({ subclass: "<b>x</b>" }), "<strong>&lt;b&gt;x&lt;/b&gt;</strong><br><span>sem nome no mapa</span>");
  // Nomes comuns saem como antes.
  assert.equal(PT.poiPopupHtml({ name: "Καφενείο", "name:latin": "Kafeneio", subclass: "cafe" }),
    "<strong>Καφενείο (Kafeneio)</strong><br><span>café</span>");
  assert.equal(PT.poiPopupHtml({ "name:latin": "Kafeneio", subclass: "cafe" }), "<strong>Kafeneio</strong><br><span>café</span>");
  assert.equal(EN.poiPopupHtml({ subclass: "bus_stop" }), "<strong>Bus stop</strong><br><span>no name on the map</span>");
  assert.equal(PT.poiPopupHtml({}), "<strong>Ponto de interesse</strong><br><span>sem nome no mapa</span>");
});

test("resultado da rodada segue os erros arredondados que aparecem na tela", () => {
  // 12,4% e 11,6% aparecem como "12%" e "12%": empate, e não vitória do modelo.
  assert.equal(PT.pct(0.124), PT.pct(0.116));
  assert.equal(PT.guessResult(0.124, 0.116), "tie");
  // 12,49% e 12,51% aparecem como "12%" e "13%": quem tem o menor número ganha.
  assert.notEqual(PT.pct(0.1249), PT.pct(0.1251));
  assert.equal(PT.guessResult(0.1249, 0.1251), "win");
  assert.equal(PT.guessResult(0.1251, 0.1249), "loss");
});
