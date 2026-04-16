(function bootstrapTradeFlowAuth() {
  const SESSION_KEY = "tradeflow.session";
  const ORDER_KEY = "tradeflow.orders";

  function safeParse(value, fallback) {
    try {
      return JSON.parse(value) ?? fallback;
    } catch (error) {
      return fallback;
    }
  }

  function getSession() {
    return safeParse(window.localStorage.getItem(SESSION_KEY), null);
  }

  function saveSession(session) {
    const sanitized = {
      name: String(session.name || "").trim(),
      email: String(session.email || "").trim().toLowerCase(),
      loggedAt: new Date().toISOString(),
    };

    window.localStorage.setItem(SESSION_KEY, JSON.stringify(sanitized));
    return sanitized;
  }

  function logout() {
    window.localStorage.removeItem(SESSION_KEY);
  }

  function getOrders() {
    const session = getSession();
    const orders = safeParse(window.localStorage.getItem(ORDER_KEY), []);

    if (!Array.isArray(orders)) {
      return [];
    }

    if (!session?.email) {
      return orders;
    }

    return orders.filter((order) => order.userEmail === session.email);
  }

  function saveOrder(order) {
    const orders = safeParse(window.localStorage.getItem(ORDER_KEY), []);
    const nextOrders = Array.isArray(orders) ? orders : [];
    nextOrders.unshift(order);
    window.localStorage.setItem(ORDER_KEY, JSON.stringify(nextOrders));
    return order;
  }

  function buildReturnUrl() {
    const currentPage = window.location.pathname.split("/").pop() || "index.html";
    return `${currentPage}${window.location.search || ""}`;
  }

  function requireSession() {
    const session = getSession();

    if (session) {
      return session;
    }

    const returnTo = encodeURIComponent(buildReturnUrl());
    window.location.href = `./login.html?returnTo=${returnTo}`;
    return null;
  }

  function bindLogoutButtons(session) {
    document.querySelectorAll("[data-auth-action='logout']").forEach((button) => {
      button.hidden = !session;

      if (button.dataset.bound === "true") {
        return;
      }

      button.dataset.bound = "true";
      button.addEventListener("click", () => {
        logout();

        if (document.body.dataset.requiresAuth === "true") {
          window.location.href = "./login.html";
          return;
        }

        window.location.reload();
      });
    });
  }

  function syncAuthElements() {
    const session = getSession();

    document.querySelectorAll("[data-auth-state]").forEach((element) => {
      element.textContent = session ? `Sessao ativa para ${session.name}` : "Visitante";
    });

    document.querySelectorAll("[data-auth-name]").forEach((element) => {
      element.textContent = session ? session.name : "Convidado";
    });

    document.querySelectorAll("[data-auth-email]").forEach((element) => {
      element.textContent = session ? session.email : "Entre para salvar ordens simuladas";
    });

    document.querySelectorAll("[data-auth-link]").forEach((link) => {
      if (session) {
        link.textContent = "Minha conta";
        link.setAttribute("href", "./buy.html");
      } else {
        link.textContent = "Entrar";
        link.setAttribute("href", "./login.html");
      }
    });

    bindLogoutButtons(session);
  }

  window.TradeFlowAuth = {
    getOrders,
    getSession,
    logout,
    requireSession,
    saveOrder,
    saveSession,
    syncAuthElements,
  };

  document.addEventListener("DOMContentLoaded", syncAuthElements);
})();
