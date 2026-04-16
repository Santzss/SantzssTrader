const BUY_API_URL = "https://api.coinpaprika.com/v1/tickers?quotes=USD,BRL";
const FEE_RATE = 0.008;

const buyState = {
  assets: [],
  selectedAssetId: null,
  selectedCurrency: "USD",
};

const buyElements = {
  amountInput: document.getElementById("amount-input"),
  assetSelect: document.getElementById("asset-select"),
  currencySelect: document.getElementById("currency-select"),
  ordersList: document.getElementById("orders-list"),
  orderPreview: document.getElementById("order-preview"),
  paymentMethod: document.getElementById("payment-method"),
  purchaseFeedback: document.getElementById("purchase-feedback"),
  purchaseForm: document.getElementById("purchase-form"),
};

function safeCurrencyFormat(currencyCode, value, compact = false) {
  if (!Number.isFinite(value)) {
    return "--";
  }

  const locale = currencyCode === "BRL" ? "pt-BR" : "en-US";
  const decimals = value >= 1 ? 2 : value >= 0.01 ? 4 : 6;

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : decimals,
  }).format(value);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatQuantity(value) {
  if (!Number.isFinite(value)) {
    return "--";
  }

  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 8,
  }).format(value);
}

function setPurchaseFeedback(message, isError = false) {
  buyElements.purchaseFeedback.textContent = message;
  buyElements.purchaseFeedback.classList.toggle("is-error", isError);
}

function getRelevantAssets(assets) {
  return assets
    .filter((asset) => {
      const usdQuote = asset.quotes?.USD;
      return (
        Number.isFinite(asset.rank) &&
        asset.rank > 0 &&
        asset.rank <= 250 &&
        Number.isFinite(usdQuote?.market_cap) &&
        usdQuote.market_cap >= 50_000_000 &&
        Number.isFinite(usdQuote?.volume_24h) &&
        usdQuote.volume_24h >= 5_000_000
      );
    })
    .sort((first, second) => first.rank - second.rank);
}

function getAssetById(assetId) {
  return buyState.assets.find((asset) => asset.id === assetId) || null;
}

function getSelectedAsset() {
  return getAssetById(buyState.selectedAssetId);
}

function getSelectedQuote() {
  const asset = getSelectedAsset();
  return asset?.quotes?.[buyState.selectedCurrency] || null;
}

function populateAssetSelect() {
  const params = new URLSearchParams(window.location.search);
  const requestedAsset = params.get("asset");
  const options = buyState.assets
    .map((asset) => {
      const selected =
        asset.id === requestedAsset ||
        (!requestedAsset && asset.id === buyState.selectedAssetId);
      return `<option value="${asset.id}" ${selected ? "selected" : ""}>${asset.name} (${asset.symbol})</option>`;
    })
    .join("");

  buyElements.assetSelect.innerHTML = options;

  if (requestedAsset && getAssetById(requestedAsset)) {
    buyState.selectedAssetId = requestedAsset;
    return;
  }

  buyState.selectedAssetId = buyElements.assetSelect.value || buyState.assets[0]?.id || null;
}

function renderPreview() {
  const asset = getSelectedAsset();
  const quote = getSelectedQuote();
  const amount = Number.parseFloat(buyElements.amountInput.value);

  if (!asset || !quote || !Number.isFinite(amount) || amount <= 0) {
    buyElements.orderPreview.innerHTML = `
      <div class="empty-state">
        Informe um valor valido para visualizar a estimativa da compra.
      </div>
    `;
    return;
  }

  const feeAmount = amount * FEE_RATE;
  const netAmount = amount - feeAmount;
  const estimatedQuantity = netAmount / quote.price;

  buyElements.orderPreview.innerHTML = `
    <article class="detail-card">
      <span class="detail-label">Ativo selecionado</span>
      <strong>${asset.name} (${asset.symbol})</strong>
      <small>Rank #${asset.rank}</small>
    </article>
    <article class="detail-card">
      <span class="detail-label">Preco atual</span>
      <strong>${safeCurrencyFormat(buyState.selectedCurrency, quote.price)}</strong>
      <small>Atualizado pela CoinPaprika</small>
    </article>
    <article class="detail-card">
      <span class="detail-label">Valor da ordem</span>
      <strong>${safeCurrencyFormat(buyState.selectedCurrency, amount)}</strong>
      <small>Metodo: ${buyElements.paymentMethod.value}</small>
    </article>
    <article class="detail-card">
      <span class="detail-label">Taxa de simulacao</span>
      <strong>${safeCurrencyFormat(buyState.selectedCurrency, feeAmount)}</strong>
      <small>Taxa ilustrativa de ${(FEE_RATE * 100).toFixed(1)}%</small>
    </article>
    <article class="detail-card highlight">
      <span class="detail-label">Quantidade estimada</span>
      <strong>${formatQuantity(estimatedQuantity)} ${asset.symbol}</strong>
      <small>Liquido apos taxa: ${safeCurrencyFormat(buyState.selectedCurrency, netAmount)}</small>
    </article>
  `;
}

function renderOrders() {
  const auth = window.TradeFlowAuth;
  const orders = auth.getOrders();

  if (!orders.length) {
    buyElements.ordersList.innerHTML = `
      <div class="empty-state">
        Nenhuma ordem simulada foi registrada nesta conta ainda.
      </div>
    `;
    return;
  }

  buyElements.ordersList.innerHTML = orders
    .slice(0, 6)
    .map((order) => {
      return `
        <article class="order-card">
          <div>
            <strong>${order.assetName} (${order.assetSymbol})</strong>
            <p>${safeCurrencyFormat(order.currency, order.amount)} para ${formatQuantity(order.quantity)} ${order.assetSymbol}</p>
          </div>
          <div class="order-meta">
            <span>${order.paymentMethod}</span>
            <small>${formatDate(order.createdAt)}</small>
          </div>
        </article>
      `;
    })
    .join("");
}

function bindForm() {
  buyElements.assetSelect.addEventListener("change", () => {
    buyState.selectedAssetId = buyElements.assetSelect.value;
    renderPreview();
  });

  buyElements.currencySelect.addEventListener("change", () => {
    buyState.selectedCurrency = buyElements.currencySelect.value;
    renderPreview();
  });

  buyElements.amountInput.addEventListener("input", renderPreview);
  buyElements.paymentMethod.addEventListener("change", renderPreview);

  buyElements.purchaseForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const auth = window.TradeFlowAuth;
    const session = auth.getSession();
    const asset = getSelectedAsset();
    const quote = getSelectedQuote();
    const amount = Number.parseFloat(buyElements.amountInput.value);

    if (!session) {
      auth.requireSession();
      return;
    }

    if (!asset || !quote) {
      setPurchaseFeedback("Nao foi possivel montar a ordem para o ativo escolhido.", true);
      return;
    }

    if (!Number.isFinite(amount) || amount < 50) {
      setPurchaseFeedback("Defina um valor minimo de 50 para continuar.", true);
      return;
    }

    const feeAmount = amount * FEE_RATE;
    const netAmount = amount - feeAmount;
    const quantity = netAmount / quote.price;

    auth.saveOrder({
      id: `ord-${Date.now()}`,
      assetId: asset.id,
      assetName: asset.name,
      assetSymbol: asset.symbol,
      amount,
      createdAt: new Date().toISOString(),
      currency: buyState.selectedCurrency,
      feeAmount,
      paymentMethod: buyElements.paymentMethod.value,
      price: quote.price,
      quantity,
      userEmail: session.email,
    });

    setPurchaseFeedback(
      `Compra simulada registrada com sucesso para ${asset.name}.`,
      false,
    );
    renderPreview();
    renderOrders();
  });
}

async function fetchAssets() {
  setPurchaseFeedback("Carregando ativos e montando a area de compra...");

  try {
    const response = await fetch(BUY_API_URL);

    if (!response.ok) {
      throw new Error(`Falha ao consultar a API (${response.status}).`);
    }

    const payload = await response.json();
    buyState.assets = getRelevantAssets(Array.isArray(payload) ? payload : []);
    buyState.selectedAssetId = buyState.assets[0]?.id || null;
    populateAssetSelect();
    renderPreview();
    renderOrders();
    setPurchaseFeedback("Ativos carregados. Voce ja pode montar a ordem.");
  } catch (error) {
    console.error(error);
    setPurchaseFeedback(
      "Nao foi possivel carregar o mercado agora. Tente novamente em alguns instantes.",
      true,
    );
    buyElements.orderPreview.innerHTML = `
      <div class="empty-state">
        O painel de compra depende da API externa para atualizar cotacoes.
      </div>
    `;
  }
}

function initBuyPage() {
  const auth = window.TradeFlowAuth;
  const session = auth.requireSession();

  if (!session) {
    return;
  }

  buyElements.currencySelect.value = buyState.selectedCurrency;
  bindForm();
  fetchAssets();
}

initBuyPage();
