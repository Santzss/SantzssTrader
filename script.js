const API_URL = "https://api.coinpaprika.com/v1/tickers?quotes=USD,BRL";
const PERIOD_OPTIONS = {
  "30m": {
    key: "percent_change_30m",
    label: "30 min",
    summaryLabel: "nos últimos 30 minutos",
  },
  "1h": {
    key: "percent_change_1h",
    label: "1h",
    summaryLabel: "na última hora",
  },
  "24h": {
    key: "percent_change_24h",
    label: "24h",
    summaryLabel: "nas ultimas 24 horas",
  },
  "7d": {
    key: "percent_change_7d",
    label: "7 dias",
    summaryLabel: "nos ultimos 7 dias",
  },
};

const CURRENCY_OPTIONS = {
  USD: {
    locale: "en-US",
    code: "USD",
  },
  BRL: {
    locale: "pt-BR",
    code: "BRL",
  },
};

const state = {
  assets: [],
  selectedPeriod: "24h",
  selectedCurrency: "USD",
  fetchedAt: null,
};

const elements = {
  feedback: document.getElementById("feedback-message"),
  summaryGrid: document.getElementById("summary-grid"),
  gainersList: document.getElementById("gainers-list"),
  losersList: document.getElementById("losers-list"),
  marketTable: document.getElementById("market-table"),
  marketSnapshot: document.getElementById("market-snapshot"),
  lastUpdated: document.getElementById("last-updated"),
  gainersTag: document.getElementById("gainers-tag"),
  losersTag: document.getElementById("losers-tag"),
  tableTag: document.getElementById("table-tag"),
  refreshButton: document.getElementById("refresh-button"),
  windowControls: document.getElementById("window-controls"),
  currencyControls: document.getElementById("currency-controls"),
};

function formatCurrency(value) {
  if (!Number.isFinite(value)) {
    return "--";
  }

  const currency = CURRENCY_OPTIONS[state.selectedCurrency];

  const decimals = value >= 1 ? 2 : value >= 0.01 ? 4 : 6;

  return new Intl.NumberFormat(currency.locale, {
    style: "currency",
    currency: currency.code,
    maximumFractionDigits: decimals,
  }).format(value);
}

function formatCompact(value) {
  if (!Number.isFinite(value)) {
    return "--";
  }

  const currency = CURRENCY_OPTIONS[state.selectedCurrency];

  return new Intl.NumberFormat(currency.locale, {
    style: "currency",
    currency: currency.code,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatPercent(value) {
  if (!Number.isFinite(value)) {
    return "--";
  }

  const signal = value > 0 ? "+" : "";
  return `${signal}${value.toFixed(2)}%`;
}

function formatDateTime(value) {
  if (!value) {
    return "Sem horário disponível";
  }

  const date = new Date(value);

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function getPeriodConfig() {
  return PERIOD_OPTIONS[state.selectedPeriod];
}

function getQuote(asset) {
  return asset.quotes?.[state.selectedCurrency];
}

function getVariation(asset) {
  const quote = getQuote(asset);
  const key = getPeriodConfig().key;
  const value = quote?.[key];
  return Number.isFinite(value) ? value : null;
}

function getRelevantAssets() {
  return state.assets.filter((asset) => {
    const usdQuote = asset.quotes?.USD;

    if (!usdQuote) {
      return false;
    }

    return (
      Number.isFinite(asset.rank) &&
      asset.rank > 0 &&
      asset.rank <= 250 &&
      Number.isFinite(usdQuote.price) &&
      usdQuote.price > 0 &&
      Number.isFinite(usdQuote.market_cap) &&
      usdQuote.market_cap >= 50_000_000 &&
      Number.isFinite(usdQuote.volume_24h) &&
      usdQuote.volume_24h >= 5_000_000 &&
      Number.isFinite(getVariation(asset))
    );
  });
}

function sortByVariation(assets, direction = "desc") {
  const factor = direction === "desc" ? -1 : 1;

  return [...assets].sort((first, second) => {
    return factor * (getVariation(first) - getVariation(second));
  });
}

function sortByMovement(assets) {
  return [...assets].sort((first, second) => {
    return Math.abs(getVariation(second)) - Math.abs(getVariation(first));
  });
}

function getAssetToneClass(value) {
  return value >= 0 ? "positive" : "negative";
}

function getAssetHue(seed) {
  return [...seed].reduce((accumulator, char) => accumulator + char.charCodeAt(0), 0) % 360;
}

function buildAvatarStyle(seed, isNegative = false) {
  const hue = getAssetHue(seed);
  const baseHue = isNegative ? 10 : hue;
  const secondHue = isNegative ? 32 : (hue + 36) % 360;

  return `background: linear-gradient(145deg, hsla(${baseHue}, 70%, 56%, 0.9), hsla(${secondHue}, 72%, 38%, 0.96));`;
}

function renderSummaryCards(assets) {
  if (!assets.length) {
    elements.summaryGrid.innerHTML = `
      <article class="summary-card">
        <span class="summary-label">Leitura do mercado</span>
        <strong class="summary-value">Sem dados</strong>
        <p class="summary-footnote">Não foi possível montar os indicadores no momento.</p>
      </article>
    `;
    return;
  }

  const orderedDesc = sortByVariation(assets, "desc");
  const orderedAsc = sortByVariation(assets, "asc");
  const positives = assets.filter((asset) => getVariation(asset) > 0).length;
  const averageVariation =
    assets.reduce((total, asset) => total + getVariation(asset), 0) / assets.length;
  const winner = orderedDesc[0];
  const loser = orderedAsc[0];

  elements.summaryGrid.innerHTML = `
    <article class="summary-card">
      <span class="summary-label">Ativos no recorte</span>
      <strong class="summary-value">${assets.length}</strong>
      <p class="summary-footnote">Moedas com ranking, market cap e volume suficientes para uma leitura mais limpa.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Maior alta</span>
      <strong class="summary-value">${formatPercent(getVariation(winner))}</strong>
      <p class="summary-footnote">${winner.name} lidera o período ${getPeriodConfig().summaryLabel}.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Maior baixa</span>
      <strong class="summary-value">${formatPercent(getVariation(loser))}</strong>
      <p class="summary-footnote">${loser.name} é a correção mais forte dentro do recorte monitorado.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Saldo médio</span>
      <strong class="summary-value">${formatPercent(averageVariation)}</strong>
      <p class="summary-footnote">${positives} ativos estão no positivo ${getPeriodConfig().summaryLabel}.</p>
    </article>
  `;
}

function renderCoinList(target, assets, emptyMessage, forceNegative = false) {
  if (!assets.length) {
    target.innerHTML = `<div class="empty-state">${emptyMessage}</div>`;
    return;
  }

  target.innerHTML = assets
    .map((asset) => {
      const quote = getQuote(asset);
      const variation = getVariation(asset);
      const negativeTone = forceNegative || variation < 0;
      const tone = getAssetToneClass(variation);
      const athDistance = quote?.percent_from_price_ath;

      return `
        <article class="coin-card ${negativeTone ? "negative" : ""}">
          <div class="coin-card-head">
            <div class="coin-identity">
              <div class="coin-avatar" style="${buildAvatarStyle(asset.symbol, negativeTone)}">
                ${asset.symbol.slice(0, 2)}
              </div>
              <div class="coin-name-block">
                <h3 class="coin-name">${asset.name}</h3>
                <p class="coin-meta">${asset.symbol} - Rank #${asset.rank}</p>
              </div>
            </div>
            <span class="change-pill ${tone}">${formatPercent(variation)}</span>
          </div>
          <dl class="coin-stats">
            <div>
              <dt>Preço</dt>
              <dd>${formatCurrency(quote?.price)}</dd>
            </div>
            <div>
              <dt>Volume 24h</dt>
              <dd>${formatCompact(quote?.volume_24h)}</dd>
            </div>
            <div>
              <dt>Distância da máxima</dt>
              <dd>${formatPercent(athDistance)}</dd>
            </div>
          </dl>
        </article>
      `;
    })
    .join("");
}

function renderTable(assets) {
  if (!assets.length) {
    elements.marketTable.innerHTML = `
      <tr>
        <td colspan="6">
          <div class="empty-state">Sem dados suficientes para montar a tabela principal.</div>
        </td>
      </tr>
    `;
    return;
  }

  const rows = sortByMovement(assets).slice(0, 14);

  elements.marketTable.innerHTML = rows
    .map((asset) => {
      const quote = getQuote(asset);
      const variation = getVariation(asset);
      const tone = getAssetToneClass(variation);
      const athDistance = quote?.percent_from_price_ath;

      return `
        <tr>
          <td>
            <div class="asset-cell">
              <div class="asset-avatar" style="${buildAvatarStyle(asset.id, variation < 0)}">
                ${asset.symbol.slice(0, 2)}
              </div>
              <div>
                <p class="asset-name">${asset.name}</p>
                <p class="asset-meta">${asset.symbol} - Rank #${asset.rank}</p>
              </div>
            </div>
          </td>
          <td>${formatCurrency(quote?.price)}</td>
          <td><span class="movement ${tone}">${formatPercent(variation)}</span></td>
          <td>${formatCompact(quote?.market_cap)}</td>
          <td>${formatCompact(quote?.volume_24h)}</td>
          <td>${formatPercent(athDistance)}</td>
        </tr>
      `;
    })
    .join("");
}

function renderNarrative(assets) {
  if (!assets.length) {
    elements.marketSnapshot.textContent =
      "Ainda não foi possível montar um resumo porque os dados não chegaram completos.";
    return;
  }

  const orderedDesc = sortByVariation(assets, "desc");
  const orderedAsc = sortByVariation(assets, "asc");
  const positives = assets.filter((asset) => getVariation(asset) > 0).length;
  const negatives = assets.filter((asset) => getVariation(asset) < 0).length;
  const averageVariation =
    assets.reduce((total, asset) => total + getVariation(asset), 0) / assets.length;
  const mood =
    averageVariation >= 0
      ? "O saldo médio ainda pende para um clima comprador."
      : "O recorte atual indica um mercado mais defensivo.";

  elements.marketSnapshot.textContent = `${positives} ativos aparecem no positivo e ${negatives} seguem em baixa ${getPeriodConfig().summaryLabel}. ${orderedDesc[0].name} lidera com ${formatPercent(getVariation(orderedDesc[0]))}, enquanto ${orderedAsc[0].name} recua ${formatPercent(getVariation(orderedAsc[0]))}. ${mood}`;
}

function updateMeta() {
  const label = `Considerando ${getPeriodConfig().label}`;
  elements.gainersTag.textContent = label;
  elements.losersTag.textContent = label;
  elements.tableTag.textContent = `Maiores movimentos ${getPeriodConfig().summaryLabel}`;
  elements.lastUpdated.textContent = state.fetchedAt
    ? formatDateTime(state.fetchedAt)
    : "Aguardando consulta";
}

function updateControls() {
  [...elements.windowControls.querySelectorAll("[data-window]")].forEach((button) => {
    button.classList.toggle("is-active", button.dataset.window === state.selectedPeriod);
  });

  [...elements.currencyControls.querySelectorAll("[data-currency]")].forEach((button) => {
    button.classList.toggle("is-active", button.dataset.currency === state.selectedCurrency);
  });
}

function setFeedback(message, isError = false) {
  elements.feedback.textContent = message;
  elements.feedback.classList.toggle("is-error", isError);
}

function render() {
  const relevantAssets = getRelevantAssets();
  const gainers = sortByVariation(
    relevantAssets.filter((asset) => getVariation(asset) > 0),
    "desc",
  ).slice(0, 6);
  const losers = sortByVariation(
    relevantAssets.filter((asset) => getVariation(asset) < 0),
    "asc",
  ).slice(0, 6);

  updateControls();
  updateMeta();
  renderSummaryCards(relevantAssets);
  renderCoinList(
    elements.gainersList,
    gainers,
    "Nenhum ativo relevante aparece em alta neste recorte.",
  );
  renderCoinList(
    elements.losersList,
    losers,
    "Nenhum ativo relevante aparece em queda neste recorte.",
    true,
  );
  renderTable(relevantAssets);
  renderNarrative(relevantAssets);

  if (relevantAssets.length) {
    setFeedback(
      `Dados atualizados com ${relevantAssets.length} ativos relevantes ${getPeriodConfig().summaryLabel}.`,
    );
  }
}

async function fetchAssets() {
  setFeedback("Buscando dados em tempo real para montar o painel.");
  elements.refreshButton.disabled = true;
  elements.refreshButton.textContent = "Atualizando...";

  try {
    const response = await fetch(API_URL);

    if (!response.ok) {
      throw new Error(`Falha ao consultar a API (${response.status}).`);
    }

    const payload = await response.json();
    const latestUpdate = Array.isArray(payload)
      ? payload.reduce((mostRecent, asset) => {
          const currentValue = Date.parse(asset?.last_updated || "");
          const recentValue = Date.parse(mostRecent || "");

          if (!Number.isFinite(currentValue)) {
            return mostRecent;
          }

          if (!Number.isFinite(recentValue) || currentValue > recentValue) {
            return asset.last_updated;
          }

          return mostRecent;
        }, null)
      : null;

    state.assets = Array.isArray(payload) ? payload : [];
    state.fetchedAt = latestUpdate || new Date().toISOString();
    render();
  } catch (error) {
    setFeedback(
      "Não foi possível carregar os dados agora. Tente novamente em alguns instantes.",
      true,
    );

    if (!state.assets.length) {
      render();
    }

    console.error(error);
  } finally {
    elements.refreshButton.disabled = false;
    elements.refreshButton.textContent = "Atualizar dados";
  }
}

function attachEvents() {
  elements.windowControls.addEventListener("click", (event) => {
    const button = event.target.closest("[data-window]");

    if (!button || button.dataset.window === state.selectedPeriod) {
      return;
    }

    state.selectedPeriod = button.dataset.window;
    render();
  });

  elements.currencyControls.addEventListener("click", (event) => {
    const button = event.target.closest("[data-currency]");

    if (!button || button.dataset.currency === state.selectedCurrency) {
      return;
    }

    state.selectedCurrency = button.dataset.currency;
    render();
  });

  elements.refreshButton.addEventListener("click", fetchAssets);
}

function syncCurrentYear() {
  document.querySelectorAll("[data-current-year]").forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });
}

function bootstrapEmptyState() {
  elements.summaryGrid.innerHTML = `
    <article class="summary-card">
      <span class="summary-label">Preparando o painel</span>
      <strong class="summary-value">...</strong>
      <p class="summary-footnote">Os indicadores aparecem assim que a API responder.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Maior alta</span>
      <strong class="summary-value">...</strong>
      <p class="summary-footnote">A leitura do período será preenchida em seguida.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Maior baixa</span>
      <strong class="summary-value">...</strong>
      <p class="summary-footnote">A correção mais forte também aparece automaticamente.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Saldo médio</span>
      <strong class="summary-value">...</strong>
      <p class="summary-footnote">Esse valor ajuda a perceber o humor geral do recorte.</p>
    </article>
  `;

  elements.gainersList.innerHTML =
    '<div class="empty-state">Carregando os ativos mais valorizados.</div>';
  elements.losersList.innerHTML =
    '<div class="empty-state">Carregando os ativos em baixa.</div>';
  elements.marketTable.innerHTML = `
    <tr>
      <td colspan="6">
        <div class="empty-state">Buscando dados para preencher a tabela principal.</div>
      </td>
    </tr>
  `;
}

function init() {
  syncCurrentYear();
  bootstrapEmptyState();
  attachEvents();
  fetchAssets();
}

init();
