# Quanto custa esta noite? Preços do Airbnb na Europa

**Pergunta:** o que define o preço de uma diária do Airbnb nas grandes cidades da Europa, e quanto disso dá para prever só com o que o anúncio mostra?

Um laboratório de visualização em formato de jogo. Você vê sete anúncios reais de cidades diferentes, chuta o preço da diária e compara seu palpite com o de um modelo de preços hedônicos. Depois a página explica, com gráficos interativos, o que o modelo sabe: o peso da cidade, do tipo de quarto, do tamanho e da localização, e o que quase não muda o preço.

[Jogar e ler o relatório](https://lucasnvieira.github.io/price-airbnb-europe/) · [English below](#english)

## O que encontrei

- **Cidade e tipo de quarto explicam metade do preço.** Num modelo por cidade avaliado fora da amostra, a cidade explica 28,0% da variação do logaritmo do preço, e o tipo de quarto acrescenta 24,3 pontos. Tamanho e localização somam cerca de 8 pontos cada. O modelo completo explica 69,9% e erra 19,2% na mediana.
- **Um modelo mais flexível ganha pouco.** Um gradient boosting com as mesmas variáveis e as coordenadas chega a 73,6% e 17,3% de erro mediano.
- **O que se paga é a vizinhança, não o quilômetro até o centro.** Dobrar a distância do centro reduz o preço entre 4,9% (Lisboa) e 18,0% (Atenas). Com os índices de atrações e restaurantes no modelo, esse efeito some em Amsterdã, Paris e Londres.
- **Fim de semana, superhost e notas quase não mudam o preço.** Fim de semana: +3,0%. Superhost: +1,4%. Meia estrela a mais na nota: +0,8%, porque 76,9% das ofertas têm 4,5 estrelas ou mais (a base guarda a nota de 20 a 100, ou seja, estrelas × 20). Anfitriões com 5 ou mais imóveis cobram 11,6% a mais.
- **A cópia da base no Kaggle está alterada.** Comparada com os arquivos originais, ela tem os preços multiplicados por fatores de 0,1 a 3,9 e a proporção de superhosts invertida. O projeto usa os arquivos originais.

Todos os números saem de [`analysis/numbers.md`](analysis/numbers.md), gerado pelo próprio código.

## Como funciona

```
20 CSV originais (10 cidades × dias úteis e fim de semana) → download.py → prepare.py (preço por noite, logaritmos, anúncios repetidos)
    → model.py (regressão hedônica por cidade em blocos, validação cruzada agrupada, gradient boosting, I de Moran, efeitos)
    → build_report.py (app/data.js e analysis/numbers.md) → app/ (jogo e gráficos em JavaScript puro; MapLibre só no mapa de ruas)
```

| Arquivo | O que faz |
|---|---|
| `src/config.py` | Caminhos, fontes dos dados e parâmetros |
| `src/download.py` | Baixa os 20 arquivos originais |
| `src/prepare.py` | Junta os arquivos, calcula o preço por noite e identifica o mesmo anúncio nas duas buscas |
| `src/model.py` | Regressões por cidade com validação cruzada, gradient boosting, I de Moran dos resíduos, distância com e sem índices de atrações e o modelo com efeitos fixos de cidade |
| `src/build_report.py` | Recupera o centro de cada cidade, escolhe os 300 anúncios do jogo e gera os dados da página |
| `src/compare.py` | Usado no CI: confere se a página mostra os números que o código gera |

## Decisões de método

- **Preços hedônicos (Rosen, 1974), com as variáveis do artigo original.** Regressão do logaritmo do preço, uma por cidade, como o modelo de base de Gyódi e Nawaro (2021). Cada coeficiente se lê como variação percentual.
- **Validação cruzada agrupada por anúncio.** O mesmo anúncio aparece na busca de dia útil e na de fim de semana, sem identificador. Liguei as duas cópias pela cidade, pelas coordenadas, pelo tipo, pela capacidade e pelos quartos (31.323 anúncios em 51.707 ofertas) e mantive as duas na mesma parte da validação.
- **Palpite do modelo fora da amostra.** No jogo, o preço que o modelo chuta para cada anúncio vem de um ajuste feito sem aquele anúncio.
- **Centro de cada cidade recuperado das distâncias.** A base traz a distância de cada anúncio ao centro, mas não o centro. Encontrei o ponto por mínimos quadrados (trilateração), com erro mediano de 1 a 10 m.
- **Dependência espacial verificada, não modelada.** O I de Moran dos resíduos fica entre 0,04 e 0,21 (p ≤ 0,003). O artigo original mostra que modelos espaciais se ajustam melhor e que a regressão comum superestima os efeitos de localização, então esses efeitos são apresentados como associação.

## Como rodar

Use Python 3.12 ou 3.13. Os comandos abaixo partem da raiz do projeto. `AIRBNB_DATA_DIR` aponta para uma pasta de dados fora da pasta do projeto.

### Linux ou macOS

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
export AIRBNB_DATA_DIR="${TMPDIR:-/tmp}/dados-airbnb"
./run_all.sh
python -m http.server -d app 8000
```

### Windows com PowerShell

```powershell
$venvAirbnb = Join-Path $env:TEMP 'venv-airbnb'
python -m venv $venvAirbnb
$pythonAirbnb = Join-Path $venvAirbnb 'Scripts\python.exe'
& $pythonAirbnb -m pip install -r requirements.txt
$env:AIRBNB_DATA_DIR = Join-Path $env:TEMP 'dados-airbnb'
foreach ($etapa in 'download', 'prepare', 'model', 'build_report') {
    & $pythonAirbnb "src/$etapa.py"
    if ($LASTEXITCODE -ne 0) { throw "Falha em $etapa.py" }
}
& $pythonAirbnb -m http.server -d app 8000
```

Abra [a página local](http://localhost:8000). O primeiro download vem do espelho do Hugging Face. Se precisar baixar os CSVs manualmente, use o [registro original no Zenodo](https://zenodo.org/records/4446043) e coloque os 20 arquivos, com os nomes originais, na subpasta `raw` de `AIRBNB_DATA_DIR`.

O GitHub Actions baixa os arquivos originais, refaz os modelos e confere os números da página a cada push, e publica a pasta `app/` no GitHub Pages.

## Dados e licença

Dados de Gyódi, K. e Nawaro, Ł. (2021), [Determinants of Airbnb prices in European cities: A spatial econometrics approach](https://doi.org/10.1016/j.tourman.2021.104319), *Tourism Management*, 86, 104319, publicados no [Zenodo](https://zenodo.org/record/4446043) sob licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). O download usa o [espelho sem alterações no Hugging Face](https://huggingface.co/datasets/kraina/airbnb). Alterações feitas: junção dos 20 arquivos, preço por noite, logaritmos e identificação dos anúncios repetidos. Os arquivos originais não ficam no repositório; `app/data.js` traz só os resumos e os 300 anúncios do jogo, com a mesma licença. Código sob licença MIT. Bandeiras de [flag-icons](https://github.com/lipis/flag-icons) (MIT); a da Espanha foi simplificada para a versão sem brasão. Este projeto não tem vínculo com o Airbnb.

## Limitações

- Os preços são de maio a julho de 2019, antes da pandemia e de mudanças nas regras de aluguel de curta temporada.
- São preços anunciados na busca, não preços pagos.
- O Airbnb desloca a localização exibida dos anúncios em algumas centenas de metros.
- Sem identificador, dois anúncios iguais no mesmo prédio contam como um só.

## Uso de IA

Usei o Claude Code (Anthropic) como ferramenta neste projeto, para escrever o código e revisar o texto. Eu defini o tema e o formato, orientei o trabalho e revisei os resultados.

---

## English

**Question:** what sets the nightly price of an Airbnb in Europe's big cities, and how much of it can be predicted from what the listing shows?

A visualization lab in the form of a game. You see seven real listings from different cities, guess the nightly price and compare your guess with a hedonic pricing model's. Then the page explains, with interactive charts, what the model knows: the weight of the city, the room type, the size and the location, and what barely changes the price.

[Play and read the report in English](https://lucasnvieira.github.io/price-airbnb-europe/en/)

**Findings**

- **City and room type explain half of the price.** In a per-city model evaluated out of sample, the city explains 28.0% of the variation in log price and room type adds 24.3 points. Size and location add about 8 points each. The full model explains 69.9% with a median error of 19.2%.
- **A more flexible model gains little.** Gradient boosting with the same variables plus coordinates reaches 73.6% and a 17.3% median error.
- **Guests pay for the neighbourhood, not for the kilometre to the centre.** Doubling the distance from the centre cuts the price by 4.9% (Lisbon) to 18.0% (Athens). With the attraction and restaurant indices in the model, that effect disappears in Amsterdam, Paris and London.
- **Weekends, superhosts and ratings barely move the price.** Weekend: +3.0%. Superhost: +1.4%. Half a star more in rating: +0.8%, because 76.9% of offers have 4.5 stars or more (the data stores the rating from 20 to 100, that is, stars × 20). Hosts with 5 or more properties charge 11.6% more.
- **The Kaggle copy of the data is altered.** Compared with the original files, its prices are multiplied by factors from 0.1 to 3.9 and the share of superhosts is inverted. The project uses the original files.

**Methods:** hedonic price regression (Rosen, 1974) per city with the variables of the original article, 5-fold cross-validation grouped by listing (the same listing appears in the weekday and weekend searches), gradient boosting as a benchmark, Moran's I of the residuals (0.04 to 0.21, p ≤ 0.003; spatial models are not re-estimated, so location effects are read as associations).

**Stack:** Python, pandas, statsmodels, scikit-learn, SciPy, JavaScript without chart libraries, MapLibre GL JS for the street map, GitHub Actions, GitHub Pages. **Data:** Gyódi and Nawaro (2021), [Zenodo record 4446043](https://zenodo.org/record/4446043), CC BY 4.0; changes made: joined the 20 files, price per night, logs and identification of repeated listings. Not affiliated with Airbnb.

**AI use:** I used Claude Code (Anthropic) as a tool in this project, to write the code and review the text. I chose the topic and the format, directed the work and reviewed the results.
