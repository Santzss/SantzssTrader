const API_URL = "https://api.coinpaprika.com/v1/tickers?quotes=USD,BRL";

const PERIOD_OPTIONS = {
  "30m": {
    key: "percent_change_30m",
    label: "30 min",
    summaryLabel: "nos ultimos 30 minutos",
  },
  "1h": {
    key: "percent_change_1h",
    label: "1h",
    summaryLabel: "na ultima hora",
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
    code: "USD",
    locale: "en-US",
  },
  BRL: {
    code: "BRL",
    locale: "pt-BR",
  },
};

const state = {
  assets: [],
  fetchedAt: null,
  selectedCurrency: "USD",
  selectedPeriod: "24h",
};

const elements = {
  currencyControls: document.getElementById("currency-controls"),
  feedback: document.getElementById("feedback-message"),
  gainersList: document.getElementById("gainers-list"),
  gainersTag: document.getElementById("gainers-tag"),
  lastUpdated: document.getElementById("last-updated"),
  losersList: document.getElementById("losers-list"),
  losersTag: document.getElementById("losers-tag"),
  marketSnapshot: document.getElementById("market-snapshot"),
  marketTable: document.getElementById("market-table"),
  refreshButton: document.getElementById("refresh-button"),
  sessionCallout: document.getElementById("session-callout"),
  sessionStatus: document.getElementById("session-status"),
  summaryGrid: document.getElementById("summary-grid"),
  tableTag: document.getElementById("table-tag"),
  windowControls: document.getElementById("window-controls"),
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatCurrency(value) {
  if (!Number.isFinite(value)) {
    return "--";
  }

  const currency = CURRENCY_OPTIONS[state.selectedCurrency];
  const decimals = value >= 1 ? 2 : value >= 0.01 ? 4 : 6;

  return new Intl.NumberFormat(currency.locale, {
    currency: currency.code,
    maximumFractionDigits: decimals,
    style: "currency",
  }).format(value);
}

function formatCompact(value) {
  if (!Number.isFinite(value)) {
    return "--";
  }

  const currency = CURRENCY_OPTIONS[state.selectedCurrency];

  return new Intl.NumberFormat(currency.locale, {
    currency: currency.code,
    maximumFractionDigits: 1,
    notation: "compact",
    style: "currency",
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
    return "Sem horario disponivel";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function getPeriodConfig() {
  return PERIOD_OPTIONS[state.selectedPeriod];
}

function getQuote(asset) {
  return asset.quotes?.[state.selectedCurrency];
}

function getVariation(asset) {
  const quote = getQuote(asset);
  const value = quote?.[getPeriodConfig().key];
  return Number.isFinite(value) ? value : null;
}

function getRelevantAssets() {
  return state.assets.filter((asset) => {
    const usdQuote = asset.quotes?.USD;

    return (
      Number.isFinite(asset.rank) &&
      asset.rank > 0 &&
      asset.rank <= 250 &&
      Number.isFinite(usdQuote?.price) &&
      usdQuote.price > 0 &&
      Number.isFinite(usdQuote?.market_cap) &&
      usdQuote.market_cap >= 50_000_000 &&
      Number.isFinite(usdQuote?.volume_24h) &&
      usdQuote.volume_24h >= 5_000_000 &&
      Number.isFinite(getVariation(asset))
    );
  });
}

function sortByVariation(assets, direction = "desc") {
  const factor = direction === "desc" ? -1 : 1;
  return [...assets].sort((first, second) => factor * (getVariation(first) - getVariation(second)));
}

function sortByMovement(assets) {
  return [...assets].sort(
    (first, second) => Math.abs(getVariation(second)) - Math.abs(getVariation(first)),
  );
}

function getAssetToneClass(value) {
  return value >= 0 ? "positive" : "negative";
}

function getAssetHue(seed) {
  return [...seed].reduce((total, char) => total + char.charCodeAt(0), 0) % 360;
}

function buildAvatarStyle(seed, isNegative = false) {
  const hue = getAssetHue(seed);
  const baseHue = isNegative ? 10 : hue;
  const secondHue = isNegative ? 32 : (hue + 34) % 360;
  return `background: linear-gradient(145deg, hsla(${baseHue}, 70%, 56%, 0.92), hsla(${secondHue}, 74%, 38%, 0.96));`;
}

function buildBuyLink(asset) {
  const params = new URLSearchParams({
    asset: asset.id,
  });

  return `./buy.html?${params.toString()}`;
}

function syncSessionPanel() {
  const auth = window.TradeFlowAuth;
  const session = auth?.getSession?.();
  const orders = auth?.getOrders?.() || [];

  if (!session) {
    elements.sessionStatus.textContent = "Visitante";
    elements.sessionCallout.textContent =
      "Entre para salvar ordens simuladas e acessar a pagina de compra.";
    return;
  }

  elements.sessionStatus.textContent = `Sessao ativa para ${session.name}`;
  elements.sessionCallout.textContent = orders.length
    ? `${orders.length} ordens simuladas foram registradas nesta conta.`
    : "Conta pronta para registrar a primeira ordem simulada.";
}

function renderSummaryCards(assets) {
  if (!assets.length) {
    elements.summaryGrid.innerHTML = `
      <article class="summary-card">
        <span class="summary-label">Leitura do mercado</span>
        <strong class="summary-value">Sem dados</strong>
        <p class="summary-footnote">Nao foi possivel montar os indicadores no momento.</p>
      </article>
    `;
    return;
  }

  const orderedDesc = sortByVariation(assets, "desc");
  const orderedAsc = sortByVariation(assets, "asc");
  const positives = assets.filter((asset) => getVariation(asset) > 0).length;
  const averageVariation =
    assets.reduce((total, asset) => total + getVariation(asset), 0) / assets.length;

  elements.summaryGrid.innerHTML = `
    <article class="summary-card">
      <span class="summary-label">Ativos no recorte</span>
      <strong class="summary-value">${assets.length}</strong>
      <p class="summary-footnote">Selecao baseada em ranking, liquidez e capitalizacao.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Lider de alta</span>
      <strong class="summary-value">${formatPercent(getVariation(orderedDesc[0]))}</strong>
      <p class="summary-footnote">${escapeHtml(orderedDesc[0].name)} lidera ${getPeriodConfig().summaryLabel}.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Maior correcao</span>
      <strong class="summary-value">${formatPercent(getVariation(orderedAsc[0]))}</strong>
      <p class="summary-footnote">${escapeHtml(orderedAsc[0].name)} concentra a queda mais forte do recorte.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Saldo medio</span>
      <strong class="summary-value">${formatPercent(averageVariation)}</strong>
      <p class="summary-footnote">${positives} ativos operam no positivo ${getPeriodConfig().summaryLabel}.</p>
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
                ${escapeHtml(asset.symbol.slice(0, 2))}
              </div>
              <div class="coin-name-block">
                <h3 class="coin-name">${escapeHtml(asset.name)}</h3>
                <p class="coin-meta">${escapeHtml(asset.symbol)} - Rank #${asset.rank}</p>
              </div>
            </div>
            <span class="change-pill ${tone}">${formatPercent(variation)}</span>
          </div>
          <dl class="coin-stats">
            <div>
              <dt>Preco</dt>
              <dd>${formatCurrency(quote?.price)}</dd>
            </div>
            <div>
              <dt>Volume 24h</dt>
              <dd>${formatCompact(quote?.volume_24h)}</dd>
            </div>
            <div>
              <dt>Distancia da maxima</dt>
              <dd>${formatPercent(athDistance)}</dd>
            </div>
          </dl>
          <div class="coin-actions">
            <a class="mini-button" href="${buildBuyLink(asset)}">Comprar</a>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderTable(assets) {
  if (!assets.length) {
    elements.marketTable.innerHTML = `
      <tr>
        <td colspan="7">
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
                ${escapeHtml(asset.symbol.slice(0, 2))}
              </div>
              <div>
                <p class="asset-name">${escapeHtml(asset.name)}</p>
                <p class="asset-meta">${escapeHtml(asset.symbol)} - Rank #${asset.rank}</p>
              </div>
            </div>
          </td>
          <td>${formatCurrency(quote?.price)}</td>
          <td><span class="movement ${tone}">${formatPercent(variation)}</span></td>
          <td>${formatCompact(quote?.market_cap)}</td>
          <td>${formatCompact(quote?.volume_24h)}</td>
          <td>${formatPercent(athDistance)}</td>
          <td><a class="mini-button inline" href="${buildBuyLink(asset)}">Comprar</a></td>
        </tr>
      `;
    })
    .join("");
}

function renderNarrative(assets) {
  if (!assets.length) {
    elements.marketSnapshot.textContent =
      "Ainda nao foi possivel montar um resumo porque os dados nao chegaram completos.";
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
      ? "O saldo medio ainda aponta para um mercado comprador."
      : "O recorte atual pede uma leitura mais defensiva.";

  elements.marketSnapshot.textContent = `${positives} ativos operam no positivo e ${negatives} seguem em queda ${getPeriodConfig().summaryLabel}. ${orderedDesc[0].name} lidera com ${formatPercent(getVariation(orderedDesc[0]))}, enquanto ${orderedAsc[0].name} concentra a correcao mais forte com ${formatPercent(getVariation(orderedAsc[0]))}. ${mood}`;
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
  syncSessionPanel();
  renderSummaryCards(relevantAssets);
  renderCoinList(
    elements.gainersList,
    gainers,
    "Nenhum ativo relevante aparece em alta nesta janela.",
  );
  renderCoinList(
    elements.losersList,
    losers,
    "Nenhum ativo relevante aparece em correcao nesta janela.",
    true,
  );
  renderTable(relevantAssets);
  renderNarrative(relevantAssets);

  if (relevantAssets.length) {
    setFeedback(
      `Mercado atualizado com ${relevantAssets.length} ativos relevantes ${getPeriodConfig().summaryLabel}.`,
    );
  }
}

async function fetchAssets() {
  setFeedback("Buscando dados atualizados do mercado...");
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
    console.error(error);
    setFeedback(
      "Nao foi possivel carregar o mercado agora. Tente novamente em alguns instantes.",
      true,
    );

    if (!state.assets.length) {
      render();
    }
  } finally {
    elements.refreshButton.disabled = false;
    elements.refreshButton.textContent = "Atualizar mercado";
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

function bootstrapEmptyState() {
  elements.summaryGrid.innerHTML = `
    <article class="summary-card">
      <span class="summary-label">Preparando o painel</span>
      <strong class="summary-value">...</strong>
      <p class="summary-footnote">Os indicadores aparecem assim que a API responder.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Lider de alta</span>
      <strong class="summary-value">...</strong>
      <p class="summary-footnote">A leitura do periodo sera preenchida em seguida.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Maior correcao</span>
      <strong class="summary-value">...</strong>
      <p class="summary-footnote">A pressao vendedora sera destacada automaticamente.</p>
    </article>
    <article class="summary-card">
      <span class="summary-label">Saldo medio</span>
      <strong class="summary-value">...</strong>
      <p class="summary-footnote">Esse indicador ajuda a entender o humor do recorte.</p>
    </article>
  `;

  elements.gainersList.innerHTML =
    '<div class="empty-state">Carregando os ativos com melhor desempenho.</div>';
  elements.losersList.innerHTML =
    '<div class="empty-state">Carregando os ativos em correcao.</div>';
  elements.marketTable.innerHTML = `
    <tr>
      <td colspan="7">
        <div class="empty-state">Buscando dados para preencher a tabela principal.</div>
      </td>
    </tr>
  `;
}

function init() {
  window.TradeFlowAuth?.syncAuthElements?.();
  bootstrapEmptyState();
  syncSessionPanel();
  attachEvents();
  fetchAssets();
}

init();
