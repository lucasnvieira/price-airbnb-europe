// The guessing game and the charts of the report, drawn as SVG from DATA (app/data.js).
// Colors come from the CSS tokens, so everything follows the light and dark themes.
// The English page (en/index.html) reuses this file: labels and number format come from <html lang>.
const EN = document.documentElement.lang.startsWith("en");
const LOCALE = EN ? "en-GB" : "pt-BR";
const INFO_ICON = '<svg class="icone-info" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="4" r="1.6" fill="currentColor"/><rect x="6.8" y="6.8" width="2.4" height="6.6" rx="1.2" fill="currentColor"/></svg>';
const SVG_NS = "http://www.w3.org/2000/svg";
const ROUNDS = 7;
const MIN_P = 20, MAX_P = 800;   // slider range, EUR per night (log scale)

const CITY = EN ? {} : {
  Amsterdam: "Amsterdã", Athens: "Atenas", Barcelona: "Barcelona", Berlin: "Berlim", Budapest: "Budapeste",
  Lisbon: "Lisboa", London: "Londres", Paris: "Paris", Rome: "Roma", Vienna: "Viena",
};
const cityName = (c) => CITY[c] || c;
// Flags (lipis/flag-icons, MIT), as small SVG files next to this script: emoji flags do not render on Windows.
const BASE = new URL(".", document.currentScript.src).href;
const FLAG = { Amsterdam: "nl", Athens: "gr", Barcelona: "es", Berlin: "de", Budapest: "hu",
  Lisbon: "pt", London: "gb", Paris: "fr", Rome: "it", Vienna: "at" };
const flagUrl = (c) => `${BASE}flags/${FLAG[c]}.svg`;
const flagImg = (c) => `<img class="bandeira" src="${flagUrl(c)}" alt="" width="20" height="15">`;

const T = EN ? {
  round: (i, n) => `Round ${i} of ${n}`,
  entire: "Entire home or flat", private: "Private room",
  type: "Type", guests: "Sleeps", rooms: "Bedrooms", studio: "studio", centre: "City centre", metro: "Metro station",
  rating: "Guest rating", clean: "Cleanliness", superhost: "Superhost", host: "Host", stay: "Stay",
  yes: "yes", no: "no", hostKinds: ["1 listing", "2 to 4 listings", "5 or more listings"],
  stay2: (w) => (w ? "2 nights, Fri to Sun" : "2 nights, Tue to Thu"),
  upto: (n) => `up to ${n} people`, km: (v) => `${num(v, 1)} km`,
  guessLabel: "Your guess, per night (2019)",
  perNight: "per night",
  confirm: "Lock in my guess", next: "Next listing", finish: "See my result", again: "Play again",
  real: "actual", you: "you", model: "model", cityBand: (c) => `middle 80% of offers in ${c}`,
  verdict: (r, y, m) => `Actual price: <strong>€${r}</strong> per night. You were <span class="cor-voce">${y}</span> off; the model was <span class="cor-modelo">${m}</span> off.`,
  beat: "You beat the model on this one.", lost: "The model was closer this time.", tie: "Tie.",
  scoreYou: "your typical error", scoreModel: "the model's typical error", scoreWins: "listings where you were closer",
  final: (result, y, m) => ({
    win: `You beat the model: your typical error was ${y}, against ${m}. Few people manage that.`,
    tie: `Tie: your typical error and the model's were both ${y}.`,
    loss: `The model won: its typical error was ${m}, yours ${y}. Keep reading to see what it knows that a guess doesn't.`,
  })[result],
  finalNote: "Typical error = median of the absolute percentage errors across your rounds.",
  center: "centre", mapLabel: (c) => `Map of the offers in ${c}, with the listing in blue`,
  lineLabel: "Actual price, your guess and the model's guess on a price line",
  stepNames: { city: "City", room: "Room type", size: "Size", location: "Location", quality: "Quality and host", weekend: "Weekend", rest: "Not explained" },
  entireL: "entire home", privateL: "private room",
  curvesLabel: "Median price per night of entire homes by distance from the centre",
  distKm: "km from the centre", eur: (v) => `€${v}`,
  distOnly: "without the indices", withAttr: "with attraction and restaurant indices",
  dumbLabel: "Price change when the distance from the centre doubles, with and without attraction and restaurant indices",
  effects: { weekend: "Weekend stay", superhost: "Superhost", cleanliness_rating: "+0.5 star in cleanliness", guest_satisfaction_overall: "+0.5 star in rating",
    multi: "Host with 2 to 4 listings", biz: "Host with 5+ listings", bedrooms: "+1 bedroom", person_capacity: "+1 guest", private: "Private room instead of entire home" },
  effLabel: "Effect on price of each characteristic, holding the others fixed, with 95% confidence interval",
  simOut: "per night", simRange: (a, b) => `8 in 10 offers in the fit: €${a} to €${b}`,
  simHint: "Click on the map to move the listing.",
  infoLabel: "What the dots show",
  priceInfoLabel: "How to read the price",
  priceInfo: "<strong>How to read the price.</strong> 2019 price, per night, for a booking of 2 people, cleaning and service fees included. It is the total for the place or room, not per person. <strong>Sleeps</strong> is how many people the place holds, not the size of the booking: a flat that sleeps 6 tends to cost more, even when the booking is for 2.",
  infoText: (c, n, tot) => `<strong>Each grey dot is an Airbnb listing</strong>: a random ${num(n)} of the ${num(tot)} listings found in ${c} on the 2019 weekday search. Where dots cluster, there are more listings. The cross is the centre used by the dataset's authors; the blue dot is this listing.`,
  around: "See the surroundings", back: "Back to the offers map",
  warn: "<strong>Today's map, not 2019's.</strong> The position is approximate (circle of 300 m). Click an icon to see what it is.",
} : {
  round: (i, n) => `Rodada ${i} de ${n}`,
  entire: "Casa ou apartamento inteiro", private: "Quarto privado",
  type: "Tipo", guests: "Acomoda", rooms: "Quartos", studio: "estúdio", centre: "Centro da cidade", metro: "Estação de metrô",
  rating: "Nota dos hóspedes", clean: "Limpeza", superhost: "Superhost", host: "Anfitrião", stay: "Estadia",
  yes: "sim", no: "não", hostKinds: ["1 anúncio", "2 a 4 anúncios", "5 ou mais anúncios"],
  stay2: (w) => (w ? "2 noites, de sexta a domingo" : "2 noites, de terça a quinta"),
  upto: (n) => `até ${n} pessoas`, km: (v) => `${num(v, 1)} km`,
  guessLabel: "Seu palpite, por noite (2019)",
  perNight: "por noite",
  confirm: "Confirmar palpite", next: "Próximo anúncio", finish: "Ver meu resultado", again: "Jogar de novo",
  real: "real", you: "você", model: "modelo", cityBand: (c) => `80% centrais dos anúncios de ${c}`,
  verdict: (r, y, m) => `Preço real: <strong>€ ${r}</strong> por noite. Você errou <span class="cor-voce">${y}</span>; o modelo errou <span class="cor-modelo">${m}</span>.`,
  beat: "Nessa você ganhou do modelo.", lost: "Dessa vez o modelo chegou mais perto.", tie: "Empate.",
  scoreYou: "seu erro típico", scoreModel: "erro típico do modelo", scoreWins: "anúncios em que você chegou mais perto",
  final: (result, y, m) => ({
    win: `Você ganhou do modelo: seu erro típico foi de ${y}, contra ${m}. Pouca gente consegue.`,
    tie: `Empate: seu erro típico e o do modelo foram de ${y}.`,
    loss: `O modelo ganhou: o erro típico dele foi de ${m}, o seu de ${y}. Continue lendo para ver o que ele sabe que um palpite não sabe.`,
  })[result],
  finalNote: "Erro típico = mediana dos erros percentuais absolutos das suas rodadas.",
  center: "centro", mapLabel: (c) => `Mapa dos anúncios de ${c}, com o anúncio em azul`,
  lineLabel: "Preço real, seu palpite e o palpite do modelo numa linha de preços",
  stepNames: { city: "Cidade", room: "Tipo de quarto", size: "Tamanho", location: "Localização", quality: "Qualidade e anfitrião", weekend: "Fim de semana", rest: "Não explicado" },
  entireL: "imóvel inteiro", privateL: "quarto privado",
  curvesLabel: "Preço mediano por noite de imóveis inteiros pela distância do centro",
  distKm: "km do centro", eur: (v) => `€ ${v}`,
  distOnly: "sem os índices", withAttr: "com os índices de atrações e restaurantes",
  dumbLabel: "Variação do preço quando a distância do centro dobra, com e sem os índices de atrações e restaurantes",
  effects: { weekend: "Estadia no fim de semana", superhost: "Superhost", cleanliness_rating: "+0,5 estrela na limpeza", guest_satisfaction_overall: "+0,5 estrela na nota",
    multi: "Anfitrião com 2 a 4 anúncios", biz: "Anfitrião com 5+ anúncios", bedrooms: "+1 quarto", person_capacity: "+1 hóspede", private: "Quarto privado em vez de imóvel inteiro" },
  effLabel: "Efeito de cada característica no preço, com as outras fixas, e intervalo de confiança de 95%",
  simOut: "por noite", simRange: (a, b) => `8 em 10 ofertas do ajuste: de € ${a} a € ${b}`,
  simHint: "Clique no mapa para mudar o anúncio de lugar.",
  infoLabel: "O que os pontos mostram",
  priceInfoLabel: "Como ler o preço",
  priceInfo: "<strong>Como ler o preço.</strong> Valor de 2019, por noite, para uma reserva de 2 pessoas, com taxas de limpeza e serviço. É o total do imóvel ou quarto, não o valor por pessoa. <strong>Acomoda</strong> é quantas pessoas o lugar comporta, não o tamanho da reserva: um apartamento que acomoda 6 tende a custar mais, ainda que a reserva seja para 2.",
  infoText: (c, n, tot) => `<strong>Cada ponto cinza é um anúncio do Airbnb</strong>: ${num(n)} sorteados entre os ${num(tot)} anúncios de ${c} na busca de dias úteis de 2019. Onde os pontos se concentram, há mais anúncios. A cruz é o centro usado pelos autores da base, e o ponto azul é este anúncio.`,
  around: "Ver arredores", back: "Voltar ao mapa de anúncios",
  warn: "<strong>Mapa de hoje, não de 2019.</strong> A posição é aproximada (círculo de 300 m). Clique num ícone para ver o que é.",
};

// ---------- helpers ----------
function svg(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (parent) parent.appendChild(el);
  return el;
}
function html(tag, attrs = {}, parent, text) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  if (parent) parent.appendChild(el);
  return el;
}
const num = (v, d = 0) => v.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d }).replace("-", "−");
const EUR = EN ? "€" : "€ ";
const eur = (v) => EUR + num(v);
const pct = (v, d = 0) => `${num(v * 100, d)}%`;
const signed = (v, d = 1) => (v > 0 ? "+" : "") + num(v, d) + "%";
// Compares the errors as the page shows them (whole percents), so the verdict matches the numbers on screen.
const guessResult = (you, model) => {
  const a = Math.round(you * 100), b = Math.round(model * 100);
  return a === b ? "tie" : a < b ? "win" : "loss";
};
// City label for the SVG charts: flag, then the name, left-aligned.
function cityLabel(root, c, y) {
  svg("image", { href: flagUrl(c), x: 6, y: y - 7.5, width: 20, height: 15, preserveAspectRatio: "none" }, root);
  svg("rect", { x: 6, y: y - 7.5, width: 20, height: 15, class: "borda-bandeira" }, root);
  svg("text", { x: 34, y: y + 4, class: "rotulo-linha" }, root).textContent = cityName(c);
}
const tip = (el, text) => { svg("title", {}, el).textContent = text; };
const median = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const logScale = (min, max, a, b) => (v) => a + (Math.log(v) - Math.log(min)) / (Math.log(max) - Math.log(min)) * (b - a);

// Equirectangular projection fitted to the city's offers (the cities are small, so this is accurate).
function projector(city, W, H, pad = 14, extra = null) {
  const pts = DATA.dots[city];
  const lat0 = DATA.cities[city].center[1];
  const kx = Math.cos(lat0 * Math.PI / 180);
  const xs = pts.map((p) => p[0] * kx), ys = pts.map((p) => p[1]);
  // Trim the 1% most distant offers so a few far suburbs don't shrink the city.
  const q = (a, f) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(f * (s.length - 1))]; };
  let x0 = q(xs, 0.01), x1 = q(xs, 0.99), y0 = q(ys, 0.01), y1 = q(ys, 0.99);
  // Always keep the listing itself inside the frame.
  if (extra) {
    x0 = Math.min(x0, extra[0] * kx); x1 = Math.max(x1, extra[0] * kx);
    y0 = Math.min(y0, extra[1]); y1 = Math.max(y1, extra[1]);
  }
  const s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
  const ox = (W - s * (x1 - x0)) / 2, oy = (H - s * (y1 - y0)) / 2;
  const f = (lng, lat) => [ox + (lng * kx - x0) * s, H - (oy + (lat - y0) * s)];
  f.kmPx = s / 111.32;   // pixels per km
  f.inv = (x, y) => [((x - ox) / s + x0) / kx, (H - y - oy) / s + y0];
  return f;
}

function cityMap(container, city, listing, { clickable = false, onPick = null } = {}) {
  container.innerHTML = "";
  // Info button: what the dots are (Airbnb offers, not population).
  const info = html("button", { type: "button", class: "info-mapa", "aria-expanded": "false", "aria-label": T.infoLabel }, container);
  info.innerHTML = INFO_ICON;
  const panel = html("div", { class: "info-painel", hidden: "" }, container);
  panel.innerHTML = T.infoText(cityName(city), DATA.dots[city].length, DATA.cities[city].n_weekday_listings);
  info.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = panel.hidden;
    panel.hidden = !open; info.setAttribute("aria-expanded", String(open));
  });
  panel.addEventListener("click", (e) => { e.stopPropagation(); panel.hidden = true; info.setAttribute("aria-expanded", "false"); });
  const W = 420, H = 330;
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": T.mapLabel(cityName(city)) }, container);
  const P = projector(city, W, H, 24, listing && !clickable ? [listing.lng, listing.lat] : null);
  const g = svg("g", {}, root);
  for (const p of DATA.dots[city]) {
    const [x, y] = P(p[0], p[1]);
    if (x < -5 || x > W + 5 || y < -5 || y > H + 5) continue;
    svg("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 1.8, class: "ponto-cidade" }, g);
  }
  const [cx, cy] = P(...DATA.cities[city].center);
  // The listing pin goes under the centre marker, so the centre always stays readable.
  const pin = svg("g", {}, root);
  const cross = `M${cx - 7},${cy}H${cx + 7}M${cx},${cy - 7}V${cy + 7}`;
  svg("path", { d: cross, class: "centro-halo" }, root);
  svg("path", { d: cross, class: "centro" }, root);
  svg("text", { x: cx + 9, y: cy - 6, class: "rotulo-mapa rotulo-centro" }, root).textContent = T.center;
  // 1 km scale bar
  const km = P.kmPx;
  svg("path", { d: `M12,${H - 14}h${km}`, class: "escala" }, root);
  svg("text", { x: 12, y: H - 20, class: "rotulo-mapa" }, root).textContent = "1 km";
  const place = (lng, lat) => {
    pin.innerHTML = "";
    const [x, y] = P(lng, lat);
    const cxp = Math.max(6, Math.min(W - 6, x)), cyp = Math.max(6, Math.min(H - 6, y));
    svg("circle", { cx: cxp, cy: cyp, r: 13, class: "anel" }, pin);
    svg("circle", { cx: cxp, cy: cyp, r: 7, class: "alfinete" }, pin);
  };
  if (listing) place(listing.lng, listing.lat);
  if (clickable) {
    container.classList.add("clicavel");
    root.addEventListener("click", (ev) => {
      const r = root.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width * W, y = (ev.clientY - r.top) / r.height * H;
      const [lng, lat] = P.inv(x, y);
      // Snap to the nearest real offer, so the location variables are real ones.
      let best = null, bd = Infinity;
      const kx = Math.cos(lat * Math.PI / 180);
      for (const p of DATA.dots[city]) {
        const dd = ((p[0] - lng) * kx) ** 2 + (p[1] - lat) ** 2;
        if (dd < bd) { bd = dd; best = p; }
      }
      place(best[0], best[1]);
      onPick && onPick(best);
    });
  }
  return place;
}


// ---------- Street map around the listing (loaded only on the first click) ----------
// MapLibre GL JS (BSD-3, vendored in app/vendor) with OpenFreeMap tiles: free, no key, no sign-up.
let mlReady = null;
function loadMapLibre() {
  if (!mlReady) {
    mlReady = new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet"; css.href = `${BASE}vendor/maplibre-gl.css`;
      document.head.appendChild(css);
      const js = document.createElement("script");
      js.src = `${BASE}vendor/maplibre-gl.js`;
      js.onload = resolve; js.onerror = reject;
      document.head.appendChild(js);
    });
  }
  return mlReady;
}
// "liberty" draws shops, supermarkets, restaurants, stations and building names; the minimal
// styles (positron, dark) leave them out, so the street map always uses liberty.
const styleUrl = () => "https://tiles.openfreemap.org/styles/liberty";


// OpenMapTiles POI subclasses -> readable category, so a name like "Krishna" says what it is.
// OpenStreetMap has no store size; supermarket vs convenience is the closest proxy.
const POI = {
  supermarket: ["supermercado", "supermarket"], convenience: ["mercadinho / loja de conveniência", "convenience store"],
  grocery: ["mercearia", "grocery"], greengrocer: ["hortifrúti", "greengrocer"], bakery: ["padaria", "bakery"],
  butcher: ["açougue", "butcher"], deli: ["delicatéssen", "deli"], kiosk: ["banca / quiosque", "kiosk"],
  restaurant: ["restaurante", "restaurant"], cafe: ["café", "café"], bar: ["bar", "bar"], pub: ["pub", "pub"],
  fast_food: ["lanchonete / fast food", "fast food"], ice_cream: ["sorveteria", "ice cream"], nightclub: ["balada", "nightclub"],
  pharmacy: ["farmácia", "pharmacy"], chemist: ["drogaria", "chemist"], hospital: ["hospital", "hospital"],
  clinic: ["clínica", "clinic"], doctors: ["consultório médico", "doctors"], dentist: ["dentista", "dentist"],
  hotel: ["hotel", "hotel"], hostel: ["albergue", "hostel"], guest_house: ["pousada", "guest house"],
  museum: ["museu", "museum"], attraction: ["atração turística", "tourist attraction"], viewpoint: ["mirante", "viewpoint"],
  theatre: ["teatro", "theatre"], cinema: ["cinema", "cinema"], gallery: ["galeria", "gallery"], artwork: ["obra de arte", "artwork"],
  monument: ["monumento", "monument"], memorial: ["memorial", "memorial"], castle: ["castelo", "castle"],
  place_of_worship: ["templo / igreja", "place of worship"], park: ["parque", "park"], playground: ["parquinho", "playground"],
  bank: ["banco", "bank"], atm: ["caixa eletrônico", "ATM"], post_office: ["correio", "post office"],
  school: ["escola", "school"], kindergarten: ["creche", "kindergarten"], university: ["universidade", "university"],
  library: ["biblioteca", "library"], clothes: ["loja de roupas", "clothes shop"], shoes: ["sapataria", "shoe shop"],
  mobile_phone: ["loja de celulares", "phone shop"], electronics: ["eletrônicos", "electronics"], hairdresser: ["cabeleireiro", "hairdresser"],
  beauty: ["salão de beleza", "beauty salon"], books: ["livraria", "bookshop"], alcohol: ["loja de bebidas", "liquor store"],
  wine: ["loja de vinhos", "wine shop"], laundry: ["lavanderia", "laundry"], bicycle: ["bicicletaria", "bike shop"],
  bicycle_rental: ["aluguel de bicicletas", "bike rental"], car_rental: ["aluguel de carros", "car rental"], fuel: ["posto de gasolina", "fuel station"],
  parking: ["estacionamento", "parking"], station: ["estação", "station"], subway: ["metrô", "metro"], tram_stop: ["parada de bonde", "tram stop"],
  bus_stop: ["ponto de ônibus", "bus stop"], halt: ["parada de trem", "train stop"], department_store: ["loja de departamentos", "department store"],
  mall: ["shopping", "shopping centre"], marketplace: ["feira / mercado público", "marketplace"], gift: ["loja de presentes", "gift shop"],
  florist: ["floricultura", "florist"], optician: ["ótica", "optician"], furniture: ["móveis", "furniture"], hardware: ["ferragens", "hardware"],
  doityourself: ["material de construção", "DIY store"], toys: ["brinquedos", "toys"], sports: ["artigos esportivos", "sports shop"],
  jewelry: ["joalheria", "jewellery"], tobacco: ["tabacaria", "tobacconist"], travel_agency: ["agência de viagens", "travel agency"],
  police: ["polícia", "police"], townhall: ["prefeitura", "town hall"], embassy: ["embaixada", "embassy"], fitness_centre: ["academia", "gym"],
};
const CLASS_FALLBACK = { shop: ["loja", "shop"], food: ["alimentação", "food"], grocery: ["mercearia", "grocery"], lodging: ["hospedagem", "lodging"],
  railway: ["estação de trem", "railway station"], bus: ["ônibus", "bus"], attraction: ["atração", "attraction"], cafe: ["café", "café"],
  restaurant: ["restaurante", "restaurant"], fast_food: ["fast food", "fast food"], bar: ["bar", "bar"], beer: ["cervejaria", "brewery"],
  hospital: ["saúde", "health"], school: ["educação", "education"], college: ["educação", "education"], place_of_worship: ["templo / igreja", "place of worship"] };
function poiCategory(p) {
  const hit = POI[p.subclass] || CLASS_FALLBACK[p.class] || CLASS_FALLBACK[p.subclass];
  if (hit) return hit[EN ? 1 : 0];
  return (p.subclass || p.class || "").replace(/_/g, " ");
}
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// Popup of a clicked icon. Names and categories come from OpenStreetMap, which anyone can edit,
// so they are escaped before going into the popup's HTML.
// Many icons have no name in OpenStreetMap (the map then shows no label), and in Athens
// names are in Greek: show the Latin transliteration when there is one, else the category alone.
function poiPopupHtml(p) {
  const name = p.name || p["name:latin"] || p.name_int || "";
  const latin = p["name:latin"] || p.name_en || "";
  const extra = latin && latin !== name ? ` (${latin})` : "";
  const cat = poiCategory(p) || (EN ? "point of interest" : "ponto de interesse");
  const noName = EN ? "no name on the map" : "sem nome no mapa";
  return name ? `<strong>${escapeHtml(name + extra)}</strong><br><span>${escapeHtml(cat)}</span>`
    : `<strong>${escapeHtml(cat.charAt(0).toUpperCase() + cat.slice(1))}</strong><br><span>${noName}</span>`;
}

// 64-point polygon approximating a circle of r metres around [lng, lat].
function circle(lng, lat, r) {
  const pts = [];
  for (let k = 0; k <= 64; k++) {
    const a = (k / 64) * 2 * Math.PI;
    pts.push([lng + (r / (111320 * Math.cos(lat * Math.PI / 180))) * Math.cos(a), lat + (r / 110540) * Math.sin(a)]);
  }
  return { type: "Feature", geometry: { type: "Polygon", coordinates: [pts] } };
}

function streetMap(container) {
  let map = null, current = null;
  function addLayers() {
    if (!current) return;
    const { lng, lat, city } = current;
    const blue = getComputedStyle(document.documentElement).getPropertyValue("--s-voce").trim() || "#2a78d6";
    const data = { type: "FeatureCollection", features: [circle(lng, lat, 300),
      { type: "Feature", geometry: { type: "Point", coordinates: [lng, lat] } }] };
    if (map.getSource("anuncio")) { map.getSource("anuncio").setData(data); }
    else {
      map.addSource("anuncio", { type: "geojson", data });
      map.addLayer({ id: "area", type: "fill", source: "anuncio", filter: ["==", "$type", "Polygon"], paint: { "fill-color": blue, "fill-opacity": 0.12 } });
      map.addLayer({ id: "area-borda", type: "line", source: "anuncio", filter: ["==", "$type", "Polygon"], paint: { "line-color": blue, "line-width": 1.5, "line-dasharray": [2, 2] } });
      map.addLayer({ id: "ponto", type: "circle", source: "anuncio", filter: ["==", "$type", "Point"], paint: { "circle-radius": 7, "circle-color": blue, "circle-stroke-color": "#fff", "circle-stroke-width": 2.5 } });
    }
    const c = DATA.cities[city].center;
    const centre = { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: c } }] };
    if (map.getSource("centro")) map.getSource("centro").setData(centre);
    else {
      map.addSource("centro", { type: "geojson", data: centre });
      map.addLayer({ id: "centro", type: "symbol", source: "centro", layout: { "text-field": `+ ${T.center}`, "text-size": 13, "text-anchor": "left", "text-offset": [-0.4, 0] },
        paint: { "text-color": "#1b1f27", "text-halo-color": "#fff", "text-halo-width": 2 } });
    }
  }
  return {
    show(listing) {
      current = listing;
      return loadMapLibre().then(() => {
        if (!map) {
          map = new maplibregl.Map({ container, style: styleUrl(), center: [listing.lng, listing.lat], zoom: 16,
            cooperativeGestures: true, attributionControl: { compact: true } });
          map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
          map.on("style.load", addLayers);
          // Click (or tap) on an icon: name + translated category.
          const popup = new maplibregl.Popup({ closeButton: true, closeOnClick: true, maxWidth: "240px", className: "popup-poi" });
          const poisAt = (pt) => map.queryRenderedFeatures([[pt.x - 6, pt.y - 6], [pt.x + 6, pt.y + 6]])
            .filter((f) => f.sourceLayer === "poi");
          map.on("mousemove", (e) => { map.getCanvas().style.cursor = poisAt(e.point).length ? "pointer" : ""; });
          map.on("click", (e) => {
            const f = poisAt(e.point)[0];
            if (!f) return;
            popup.setLngLat(e.lngLat).setHTML(poiPopupHtml(f.properties)).addTo(map);
          });
        } else {
          map.jumpTo({ center: [listing.lng, listing.lat], zoom: 16 });
          map.resize();
          if (map.isStyleLoaded()) addLayers();
        }
      });
    },
    theme() {},
  };
}

// ---------- 1. Game ----------
function game() {
  const box = document.getElementById("jogo-app");
  if (!box) return;
  const el = (id) => box.querySelector(`[data-el="${id}"]`);
  let rounds = [], i = 0, results = [];

  function newGame() {
    // One listing from each of 7 different cities, in random order.
    const cities = shuffle(Object.keys(DATA.cities)).slice(0, ROUNDS);
    rounds = cities.map((c) => shuffle(DATA.pool.filter((p) => p.city === c))[0]);
    i = 0; results = [];
    el("final").hidden = true; el("rodada").hidden = false;
    show();
  }

  function progress() {
    const bar = el("progresso"); bar.innerHTML = "";
    for (let k = 0; k < ROUNDS; k++) html("i", { class: k < i ? "feito" : k === i ? "atual" : "" }, bar);
  }

  const slider = el("slider");
  const fromSlider = () => Math.round(Math.exp(Math.log(MIN_P) + slider.value / 1000 * (Math.log(MAX_P) - Math.log(MIN_P))));
  const updateGuess = () => { el("valor").innerHTML = `${EUR.replace(" ", "&nbsp;")}${num(fromSlider())} <small>${T.perNight}</small>`; };
  slider.addEventListener("input", updateGuess);
  const ruas = streetMap(el("ruas"));
  window.__streetMaps = (window.__streetMaps || []).concat(ruas);
  let streets = false;
  el("aviso").innerHTML = `<span>${T.warn}</span><button type="button" class="fechar" aria-label="${EN ? "Close" : "Fechar"}">×</button>`;
  el("aviso").querySelector(".fechar").addEventListener("click", () => { el("aviso").hidden = true; });
  el("aviso").addEventListener("transitionend", () => { if (el("aviso").classList.contains("saindo")) el("aviso").hidden = true; });
  function setStreets(on) {
    streets = on;
    el("ruas-box").hidden = !on; el("mapa").hidden = on;
    el("arredores").textContent = on ? T.back : T.around;
    el("arredores").setAttribute("aria-pressed", String(on));
    if (on) {
      ruas.show(rounds[i]).catch(() => { el("ruas").textContent = "…"; });
      // The warning shows for a few seconds and can be closed; a short note stays under the map.
      const av = el("aviso");
      av.hidden = false; av.classList.remove("saindo");
      clearTimeout(av._t);
      av._t = setTimeout(() => av.classList.add("saindo"), 5000);
    }
  }
  el("arredores").addEventListener("click", () => setStreets(!streets));
  // Tick labels under the slider at their real (log) positions.
  const ticks = el("escala"); ticks.innerHTML = "";
  for (const v of [20, 50, 100, 200, 400, 800]) {
    const f = (Math.log(v) - Math.log(MIN_P)) / (Math.log(MAX_P) - Math.log(MIN_P));
    html("span", { style: `left:${f * 100}%` }, ticks, eur(v));
  }

  function show() {
    const L = rounds[i];
    el("titulo").innerHTML = `${flagImg(L.city)} ${cityName(L.city)}`;
    el("contador").textContent = T.round(i + 1, ROUNDS);
    progress();
    cityMap(el("mapa"), L.city, L);
    setStreets(false);
    el("streetview").href = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${L.lat}%2C${L.lng}`;
    const rows = [
      [T.type, L.private ? T.private : T.entire],
      [T.guests, T.upto(L.cap)],
      [T.rooms, L.bed === 0 ? T.studio : String(L.bed)],
      [T.centre, T.km(L.dist)],
      [T.metro, T.km(L.metro)],
      [T.rating, `${num(L.rating / 20, 2)} ★`],
      [T.clean, `${num(L.clean / 2, 1)} ★`],
      [T.superhost, L.superhost ? T.yes : T.no],
      [T.host, T.hostKinds[L.host]],
      [T.stay, T.stay2(L.weekend)],
    ];
    const dl = el("ficha"); dl.innerHTML = "";
    for (const [k, v] of rows) { html("dt", {}, dl, k); html("dd", {}, dl, v); }
    slider.value = 500; slider.disabled = false; updateGuess();
    el("confirmar").hidden = false;
    el("revelacao").hidden = true;
  }

  function reveal() {
    const L = rounds[i];
    const g = fromSlider();
    const ey = Math.abs(g / L.price - 1), em = Math.abs(L.model / L.price - 1);
    const outcome = guessResult(ey, em);
    results.push({ L, g, ey, em, outcome });
    slider.disabled = true;
    el("confirmar").hidden = true;
    el("revelacao").hidden = false;
    el("veredito").innerHTML = T.verdict(num(L.price), pct(ey), pct(em)) + " " +
      ({ win: T.beat, tie: T.tie, loss: T.lost })[outcome];
    priceLine(el("linha"), L, g);
    el("faixa-nota").innerHTML = `<span class="quadrado" style="background:var(--texto-3);opacity:0.35"></span> ${T.cityBand(cityName(L.city))}`;
    el("proximo").textContent = i === ROUNDS - 1 ? T.finish : T.next;
    el("proximo").focus({ preventScroll: true });
  }

  function priceLine(container, L, g) {
    container.innerHTML = "";
    const W = 640, H = 118, m = { l: 14, r: 14 };
    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": T.lineLabel }, container);
    const x = logScale(MIN_P, MAX_P, m.l, W - m.r);
    const C = DATA.cities[L.city];
    const yAxis = 62;
    svg("rect", { x: x(C.p10), y: yAxis - 9, width: x(C.p90) - x(C.p10), height: 18, rx: 3, class: "faixa-cidade" }, root);
    svg("line", { x1: m.l, x2: W - m.r, y1: yAxis, y2: yAxis, class: "linha-zero" }, root);
    for (const t of [20, 50, 100, 200, 400, 800]) {
      svg("line", { x1: x(t), x2: x(t), y1: yAxis - 4, y2: yAxis + 4, class: "linha-zero" }, root);
      svg("text", { x: x(t), y: H - 4, "text-anchor": "middle", class: "eixo-texto" }, root).textContent = T.eur(t);
    }
    const clamp = (v) => Math.min(MAX_P, Math.max(MIN_P, v));
    const marks = [
      { v: L.price, cls: "real", label: `${T.real} ${eur(L.price)}`, y: 22 },
      { v: g, cls: "voce", label: `${T.you} ${eur(g)}`, y: 40 },
      { v: L.model, cls: "modelo", label: `${T.model} ${eur(L.model)}`, y: 40 },
    ];
    // Put the guess and the model on opposite sides of the line when they are close.
    if (Math.abs(x(clamp(g)) - x(clamp(L.model))) < 110) marks[2].y = 100 - 4;
    for (const mk of marks) {
      const cx = x(clamp(mk.v));
      const below = mk.y > yAxis;
      svg("line", { x1: cx, x2: cx, y1: below ? yAxis + 6 : mk.y + 4, y2: below ? mk.y - 12 : yAxis - 6, stroke: "currentColor", class: `t-${mk.cls}`, "stroke-width": 1, opacity: 0.6 }, root);
      svg("circle", { cx, cy: yAxis, r: mk.cls === "real" ? 7 : 6, class: `marca-${mk.cls}`, stroke: "var(--superficie)", "stroke-width": 2 }, root);
      const anchor = cx < 70 ? "start" : cx > W - 70 ? "end" : "middle";
      svg("text", { x: cx, y: mk.y, "text-anchor": anchor, class: `rotulo-preco t-${mk.cls}` }, root).textContent = mk.label;
    }
  }

  function finish() {
    el("rodada").hidden = true;
    const f = el("final"); f.hidden = false;
    const my = median(results.map((r) => r.ey)), mm = median(results.map((r) => r.em));
    const wins = results.filter((r) => r.outcome === "win").length;
    el("placar").innerHTML = `<div><strong class="cor-voce">${pct(my)}</strong><span>${T.scoreYou}</span></div>` +
      `<div><strong class="cor-modelo">${pct(mm)}</strong><span>${T.scoreModel}</span></div>` +
      `<div><strong>${wins}/${ROUNDS}</strong><span>${T.scoreWins}</span></div>`;
    el("mensagem").textContent = T.final(guessResult(my, mm), pct(my), pct(mm));
    el("nota-final").textContent = T.finalNote;
    const tb = el("tabela"); tb.innerHTML = "";
    for (const r of results) {
      const tr = html("tr", {}, tb);
      html("td", {}, tr).innerHTML = `${flagImg(r.L.city)} ${cityName(r.L.city)}, ${r.L.private ? T.privateL : T.entireL}`;
      html("td", {}, tr, eur(r.L.price));
      html("td", { class: "cor-voce" }, tr, eur(r.g));
      html("td", { class: "cor-modelo" }, tr, eur(r.L.model));
    }
    f.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  el("confirmar").addEventListener("click", reveal);
  el("proximo").addEventListener("click", () => { if (i === ROUNDS - 1) finish(); else { i++; show(); } });
  el("de-novo").addEventListener("click", () => { newGame(); box.scrollIntoView({ behavior: "smooth", block: "start" }); });
  newGame();
}

// ---------- 2. R2 by block ----------
function r2Bar() {
  const box = document.getElementById("grafico-r2");
  if (!box) return;
  const colors = ["#1f3a6b", "#2a78d6", "#5d9be3", "#9cc0ee", "#8c8f96", "#b9b6ad"];
  const dark = [false, false, false, true, false, true];
  const bar = html("div", { class: "barra-r2", role: "img", "aria-label": "R²" }, box);
  const legend = html("ul", { class: "legenda-r2" }, box);
  let prev = 0;
  DATA.steps.forEach((s, k) => {
    const add = s.r2_cv - prev; prev = s.r2_cv;
    const seg = html("div", { style: `width:${add * 100}%;background:${colors[k]}${dark[k] ? ";color:#1b1f27" : ""}` }, bar);
    if (add > 0.06) seg.textContent = pct(add);
    seg.title = `${T.stepNames[s.block]}: +${pct(add, 1)}`;
    const li = html("li", {}, legend);
    html("span", { class: "quadrado", style: `background:${colors[k]}` }, li);
    li.append(`${T.stepNames[s.block]} `);
    html("b", {}, li, `+${pct(add, 1)}`);
  });
  const rest = 1 - prev;
  const seg = html("div", { style: `width:${rest * 100}%;background:var(--resto);color:var(--texto-2)` }, bar);
  seg.textContent = pct(rest);
  const li = html("li", {}, legend);
  html("span", { class: "quadrado", style: "background:var(--resto)" }, li);
  li.append(`${T.stepNames.rest} `);
  html("b", {}, li, pct(rest, 1));
}

// ---------- 3. City medians (dot plot) ----------
function cityDots() {
  const box = document.getElementById("grafico-cidades");
  if (!box) return;
  const cities = Object.entries(DATA.cities).sort((a, b) => b[1].median_entire - a[1].median_entire);
  const W = 640, row = 30, m = { t: 30, r: 24, b: 28, l: 130 };
  const H = m.t + row * cities.length + m.b;
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Median price per night by city" }, box);
  const x = (v) => m.l + v / 350 * (W - m.l - m.r);
  for (const t of [0, 50, 100, 150, 200, 250, 300, 350]) {
    svg("line", { x1: x(t), x2: x(t), y1: m.t - 8, y2: H - m.b, class: "grade-linha" }, root);
    svg("text", { x: x(t), y: H - 8, "text-anchor": "middle", class: "eixo-texto" }, root).textContent = T.eur(t);
  }
  svg("circle", { cx: m.l, cy: 12, r: 5, class: "ponto-inteiro" }, root);
  svg("text", { x: m.l + 10, y: 16, class: "eixo-texto" }, root).textContent = T.entireL;
  svg("circle", { cx: m.l + 130, cy: 12, r: 5, class: "ponto-quarto" }, root);
  svg("text", { x: m.l + 140, y: 16, class: "eixo-texto" }, root).textContent = T.privateL;
  cities.forEach(([c, v], k) => {
    const y = m.t + row * k + row / 2;
    cityLabel(root, c, y);
    svg("line", { x1: x(v.median_private), x2: x(v.median_entire), y1: y, y2: y, class: "haste-cidade" }, root);
    const a = svg("circle", { cx: x(v.median_private), cy: y, r: 6, class: "ponto-quarto" }, root);
    tip(a, `${cityName(c)}, ${T.privateL}: ${eur(v.median_private)}`);
    const b = svg("circle", { cx: x(v.median_entire), cy: y, r: 6, class: "ponto-inteiro" }, root);
    tip(b, `${cityName(c)}, ${T.entireL}: ${eur(v.median_entire)}`);
    svg("text", { x: x(v.median_entire) + 10, y: y + 4, class: "eixo-texto" }, root).textContent = eur(v.median_entire);
  });
}

// ---------- 4. Distance curves + distance vs attractions ----------
function distanceCurves() {
  const box = document.getElementById("grafico-distancia");
  if (!box) return;
  const btns = html("div", { class: "cidades-botoes", role: "group" }, box);
  const area = html("div", { class: "area-grafico" }, box);
  const W = 640, H = 330, m = { t: 14, r: 92, b: 36, l: 48 };
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": T.curvesLabel }, area);
  const x = (v) => m.l + v / 8.5 * (W - m.l - m.r);
  const y = logScale(40, 600, H - m.b, m.t);
  for (const t of [50, 100, 200, 400]) {
    svg("line", { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), class: "grade-linha" }, root);
    svg("text", { x: m.l - 8, y: y(t) + 4, "text-anchor": "end", class: "eixo-texto" }, root).textContent = T.eur(t);
  }
  for (const t of [0, 2, 4, 6, 8]) svg("text", { x: x(t), y: H - 16, "text-anchor": "middle", class: "eixo-texto" }, root).textContent = t;
  svg("text", { x: W - m.r, y: H - 2, "text-anchor": "end", class: "eixo-texto" }, root).textContent = T.distKm;
  const lines = {}, labels = {};
  const gl = svg("g", {}, root), ga = svg("g", {}, root);
  for (const [c, pts] of Object.entries(DATA.curves)) {
    const d = pts.map((p, k) => `${k ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join("");
    lines[c] = svg("path", { d, class: "curva-cidade" }, gl);
    const last = pts[pts.length - 1];
    labels[c] = svg("text", { x: x(last[0]) + 6, y: y(last[1]) + 4, class: "rotulo-fim", visibility: "hidden" }, root);
    labels[c].textContent = cityName(c);
  }
  const marks = svg("g", {}, root);
  function select(c) {
    for (const k of Object.keys(lines)) {
      const on = k === c;
      lines[k].classList.toggle("ativa", on);
      labels[k].setAttribute("visibility", on ? "visible" : "hidden");
      if (on) ga.appendChild(lines[k]); else gl.appendChild(lines[k]);
    }
    marks.innerHTML = "";
    for (const p of DATA.curves[c]) {
      const dot = svg("circle", { cx: x(p[0]), cy: y(p[1]), r: 4, class: "marca-voce", stroke: "var(--superficie)", "stroke-width": 1.5 }, marks);
      tip(dot, `${cityName(c)}, ~${num(p[0], 2)} km: ${eur(p[1])} (${num(p[2])})`);
    }
    btns.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.c === c)));
  }
  for (const c of Object.keys(DATA.curves).sort((a, b) => cityName(a).localeCompare(cityName(b), LOCALE))) {
    const b = html("button", { type: "button", "data-c": c, "aria-pressed": "false" }, btns);
    b.innerHTML = `${flagImg(c)} ${cityName(c)}`;
    b.addEventListener("click", () => select(c));
  }
  select("London");
}

function distanceVsAttractions() {
  const box = document.getElementById("grafico-atracoes");
  if (!box) return;
  const rows = Object.entries(DATA.dist_cmp).sort((a, b) => a[1].only_distance.pct - b[1].only_distance.pct);
  const W = 640, row = 30, m = { t: 34, r: 20, b: 30, l: 130 };
  const H = m.t + row * rows.length + m.b;
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": T.dumbLabel }, box);
  const x = (v) => m.l + (v + 20) / 30 * (W - m.l - m.r);
  for (const t of [-20, -15, -10, -5, 0, 5, 10]) {
    svg("line", { x1: x(t), x2: x(t), y1: m.t - 6, y2: H - m.b, class: t === 0 ? "linha-zero" : "grade-linha" }, root);
    svg("text", { x: x(t), y: H - 10, "text-anchor": "middle", class: "eixo-texto" }, root).textContent = signed(t, 0);
  }
  svg("circle", { cx: m.l, cy: 12, r: 5, class: "ponto-quarto" }, root);
  svg("text", { x: m.l + 10, y: 16, class: "eixo-texto" }, root).textContent = T.distOnly;
  svg("circle", { cx: m.l + 150, cy: 12, r: 5, class: "ponto-inteiro" }, root);
  svg("text", { x: m.l + 160, y: 16, class: "eixo-texto" }, root).textContent = T.withAttr;
  rows.forEach(([c, v], k) => {
    const y = m.t + row * k + row / 2;
    cityLabel(root, c, y);
    svg("line", { x1: x(v.only_distance.pct), x2: x(v.with_attractions.pct), y1: y, y2: y, class: "haste-cidade" }, root);
    for (const [key, cls, dy] of [["only_distance", "ponto-quarto", -4], ["with_attractions", "ponto-inteiro", 4]]) {
      const e = v[key];
      svg("line", { x1: x(e.lo), x2: x(e.hi), y1: y + dy, y2: y + dy, class: `ic ${cls}`, style: "stroke: currentColor", color: cls === "ponto-inteiro" ? "var(--s-voce)" : "var(--texto-3)" }, root);
      const p = svg("circle", { cx: x(e.pct), cy: y + dy, r: 5.5, class: cls }, root);
      tip(p, `${cityName(c)}, ${key === "only_distance" ? T.distOnly : T.withAttr}: ${signed(e.pct)} (${signed(e.lo)} a ${signed(e.hi)})`.replace(" a ", EN ? " to " : " a "));
    }
  });
}

// ---------- 5. Small and large effects ----------
function effects() {
  const box = document.getElementById("grafico-efeitos");
  if (!box) return;
  const order = ["weekend", "superhost", "guest_satisfaction_overall", "cleanliness_rating", "multi", "biz", "person_capacity", "bedrooms", "private"];
  const W = 640, row = 30, m = { t: 8, r: 60, b: 30, l: 250 };
  const H = m.t + row * order.length + m.b;
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": T.effLabel }, box);
  const x = (v) => m.l + (v + 40) / 60 * (W - m.l - m.r);
  for (const t of [-40, -30, -20, -10, 0, 10, 20]) {
    svg("line", { x1: x(t), x2: x(t), y1: m.t, y2: H - m.b, class: t === 0 ? "linha-zero" : "grade-linha" }, root);
    svg("text", { x: x(t), y: H - 10, "text-anchor": "middle", class: "eixo-texto" }, root).textContent = signed(t, 0);
  }
  order.forEach((k, i) => {
    const e = DATA.pooled[k];
    const y = m.t + row * i + row / 2;
    const big = ["person_capacity", "bedrooms", "private"].includes(k);
    svg("text", { x: m.l - 12, y: y + 4, "text-anchor": "end", class: "rotulo-linha" }, root).textContent = T.effects[k];
    const r = svg("rect", { x: Math.min(x(0), x(e.pct)), y: y - 8, width: Math.abs(x(e.pct) - x(0)), height: 16, rx: 2, class: big ? "efeito-barra grande" : "efeito-barra" }, root);
    tip(r, `${T.effects[k]}: ${signed(e.pct)} (${signed(e.lo)} ${EN ? "to" : "a"} ${signed(e.hi)})`);
    svg("line", { x1: x(e.lo), x2: x(e.hi), y1: y, y2: y, stroke: "var(--texto)", "stroke-width": 1.5 }, root);
    // Negative values are labelled on the right of the zero line, away from the row labels.
    const lx = e.pct >= 0 ? x(Math.max(e.hi, e.pct)) + 6 : x(0) + 6;
    svg("text", { x: lx, y: y + 4, class: "eixo-texto" }, root).textContent = signed(e.pct);
  });
}

// ---------- 6. Simulator ----------
function simulator() {
  const box = document.getElementById("simulador");
  if (!box) return;
  const q = (s) => box.querySelector(s);
  const state = { city: "Lisbon", loc: null, private: 0, cap: 2, bed: 1, superhost: 0, clean: 10, rating: 95, host: 0, weekend: 0 };
  const citySel = q("#sim-cidade");
  for (const c of Object.keys(DATA.cities).sort((a, b) => cityName(a).localeCompare(cityName(b), LOCALE))) {
    const o = html("option", { value: c }, citySel, cityName(c));
    if (c === state.city) o.selected = true;
  }
  const mapBox = q("#sim-mapa");
  function centreLoc(city) {
    // Start at the offer closest to the median distance from the centre.
    const pts = DATA.dots[city];
    const md = median(pts.map((p) => p[2]));
    return pts.reduce((a, b) => (Math.abs(b[2] - md) < Math.abs(a[2] - md) ? b : a));
  }
  function drawMap() {
    cityMap(mapBox, state.city, { lng: state.loc[0], lat: state.loc[1] }, { clickable: true, onPick: (p) => { state.loc = p; compute(); } });
  }
  function compute() {
    const c = DATA.coefs[state.city], L = state.loc;
    const v = {
      const: 1, private: state.private, shared: 0, person_capacity: state.cap, bedrooms: state.bed,
      log_dist: Math.log(L[2]), log_metro_dist: Math.log(L[3]), log_attr_index: Math.log(L[4]), log_rest_index: Math.log(L[5]),
      cleanliness_rating: state.clean, guest_satisfaction_overall: state.rating, superhost: state.superhost,
      multi: state.host === 1 ? 1 : 0, biz: state.host === 2 ? 1 : 0, weekend: state.weekend,
    };
    let xb = 0;
    for (const [k, b] of Object.entries(c)) xb += b * (v[k] ?? 0);
    const [q10, q90] = DATA.resid_q[state.city];
    q("#sim-preco").innerHTML = `${EUR.replace(" ", "&nbsp;")}${num(Math.exp(xb) / 2)} <small class="sim-faixa">${T.simOut}</small>`;
    q("#sim-faixa").textContent = T.simRange(num(Math.exp(xb + q10) / 2), num(Math.exp(xb + q90) / 2)) +
      ` · ${T.centre}: ${T.km(L[2])}`;
  }
  citySel.addEventListener("change", () => { state.city = citySel.value; state.loc = centreLoc(state.city); drawMap(); compute(); });
  const bind = (sel, key, parse = Number) => q(sel).addEventListener("input", (e) => { state[key] = parse(e.target.value); if (sel === "#sim-nota") q("#sim-nota-v").textContent = `${num(e.target.value / 20, 2)} ★`; compute(); });
  bind("#sim-tipo", "private"); bind("#sim-cap", "cap"); bind("#sim-quartos", "bed"); bind("#sim-limpeza", "clean");
  bind("#sim-nota", "rating"); bind("#sim-anfitriao", "host"); bind("#sim-dia", "weekend");
  q("#sim-super").addEventListener("change", (e) => { state.superhost = e.target.checked ? 1 : 0; compute(); });
  state.loc = centreLoc(state.city);
  drawMap(); compute();
}

// ---------- theme toggle ----------
document.querySelector("button.tema")?.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) {}
  (window.__streetMaps || []).forEach((m) => m.theme());
});

game(); r2Bar(); cityDots(); distanceCurves(); distanceVsAttractions(); effects(); simulator();

function priceInfo() {
  document.querySelectorAll(".jogo").forEach((card) => {
    const info = html("button", { type: "button", class: "info-mapa info-card", "aria-expanded": "false", "aria-label": T.priceInfoLabel, title: T.priceInfoLabel }, card);
    info.innerHTML = INFO_ICON;
    const panel = html("div", { class: "info-painel info-card-painel", hidden: "" }, card);
    panel.innerHTML = T.priceInfo;
    info.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = panel.hidden;
      panel.hidden = !open; info.setAttribute("aria-expanded", String(open));
    });
    panel.addEventListener("click", (e) => { e.stopPropagation(); panel.hidden = true; info.setAttribute("aria-expanded", "false"); });
  });
}
priceInfo();
