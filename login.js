const loginForm = document.getElementById("login-form");
const feedback = document.getElementById("login-feedback");

function getReturnTarget() {
  const params = new URLSearchParams(window.location.search);
  const returnTo = params.get("returnTo");
  return returnTo && returnTo.trim() ? returnTo : "./buy.html";
}

function setFeedback(message, isError = false) {
  feedback.textContent = message;
  feedback.classList.toggle("is-error", isError);
}

function initLoginPage() {
  const auth = window.TradeFlowAuth;
  const activeSession = auth?.getSession?.();

  if (activeSession) {
    setFeedback(
      `Sessao ativa para ${activeSession.name}. Voce pode seguir para a area de compra.`,
      false,
    );
  }

  loginForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const formData = new FormData(loginForm);
    const name = String(formData.get("name") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "").trim();

    if (name.length < 3) {
      setFeedback("Informe um nome com pelo menos 3 caracteres.", true);
      return;
    }

    if (!email.includes("@") || !email.includes(".")) {
      setFeedback("Informe um e-mail valido para continuar.", true);
      return;
    }

    if (password.length < 6) {
      setFeedback("Use uma senha com pelo menos 6 caracteres.", true);
      return;
    }

    auth.saveSession({ name, email });
    auth.syncAuthElements();
    setFeedback("Sessao iniciada com sucesso. Redirecionando...", false);

    window.setTimeout(() => {
      window.location.href = getReturnTarget();
    }, 550);
  });
}

initLoginPage();
