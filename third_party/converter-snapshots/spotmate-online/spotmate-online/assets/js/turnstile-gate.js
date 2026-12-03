/**
 * Cloudflare Turnstile gate.
 *
 * The widget is rendered in "execute" mode so nothing is shown until we ask
 * for a token — i.e. when the visitor actually hits Start / Preview. Most
 * visitors never see a challenge; the ones that do get the standard checkbox.
 *
 * Usage:
 *   const token = await SpotmateTurnstile.getToken();  // null when disabled
 *
 * Tokens are single use, so call getToken() once per protected request.
 */
(function () {
  const config = window.SpotmateTurnstileConfig || {};
  const siteKey = config.siteKey || "";
  const containerId = config.containerId || "spotmate-turnstile";
  const READY_TIMEOUT = 15000;
  const SOLVE_TIMEOUT = 120000;

  let widgetId = null;
  let pending = null;
  let ready = false;
  let readyWaiters = [];
  let solveTimer = null;

  const container = () => document.getElementById(containerId);

  function toggleOverlay(visible) {
    const el = container();
    if (!el) {
      return;
    }
    el.classList.toggle("is-visible", visible);
    el.setAttribute("aria-hidden", visible ? "false" : "true");
  }

  function settle(outcome, value) {
    const current = pending;
    pending = null;

    if (solveTimer) {
      clearTimeout(solveTimer);
      solveTimer = null;
    }

    toggleOverlay(false);

    if (current) {
      current[outcome](value);
    }
  }

  function markReady() {
    ready = true;
    const waiters = readyWaiters;
    readyWaiters = [];
    waiters.forEach((waiter) => waiter.resolve());
  }

  // Called by the Cloudflare script once it has loaded (see the ?onload= param).
  window.onSpotmateTurnstileLoad = function () {
    const el = container();

    if (!siteKey || !window.turnstile || !el) {
      return;
    }

    const target = el.querySelector("[data-turnstile-widget]") || el;

    try {
      widgetId = window.turnstile.render(target, {
        sitekey: siteKey,
        execution: "execute",
        appearance: "interaction-only",
        theme: config.theme || "auto",
        retry: "never",
        callback: (token) => settle("resolve", token),
        "error-callback": () => {
          settle("reject", new Error("Verification failed. Please try again."));
          return true;
        },
        "timeout-callback": () => {
          settle("reject", new Error("Verification timed out. Please try again."));
        },
        "expired-callback": () => {
          if (widgetId !== null) {
            window.turnstile.reset(widgetId);
          }
        },
      });
    } catch (error) {
      console.error("Turnstile failed to render:", error);
      return;
    }

    markReady();
  };

  function waitForReady() {
    if (ready) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const waiter = { resolve, reject };
      readyWaiters.push(waiter);

      setTimeout(() => {
        const index = readyWaiters.indexOf(waiter);
        if (index !== -1) {
          readyWaiters.splice(index, 1);
          reject(new Error("Security check could not load. Please refresh and try again."));
        }
      }, READY_TIMEOUT);
    });
  }

  const isEnabled = () => Boolean(siteKey) && Boolean(container());

  async function getToken() {
    if (!isEnabled()) {
      return null;
    }

    await waitForReady();

    if (pending) {
      throw new Error("A verification is already in progress.");
    }

    return new Promise((resolve, reject) => {
      pending = { resolve, reject };
      toggleOverlay(true);

      solveTimer = setTimeout(() => {
        settle("reject", new Error("Verification timed out. Please try again."));
      }, SOLVE_TIMEOUT);

      try {
        // A widget only issues one token, so it must be reset before reuse.
        window.turnstile.reset(widgetId);
        window.turnstile.execute(widgetId);
      } catch (error) {
        settle("reject", error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  function reset() {
    if (widgetId !== null && window.turnstile) {
      window.turnstile.reset(widgetId);
    }
  }

  /**
   * Merge the captcha token into a request body. No-op when Turnstile is off,
   * which keeps every call site free of feature-flag branching.
   */
  async function withToken(body = {}) {
    const token = await getToken();

    if (!token) {
      return body;
    }

    return Object.assign({}, body, { cf_turnstile_response: token });
  }

  window.SpotmateTurnstile = {
    isEnabled,
    getToken,
    withToken,
    reset,
  };
})();
