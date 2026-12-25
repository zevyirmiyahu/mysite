"use strict";
(() => {
  // The GA4 web stream ID is public. An empty ID keeps collection disabled.
  const measurementId = "G-VC938CLJP3";
  const origin = "https://www.zev-yirmiyahu.life";
  const production =
    location.origin === origin &&
    ["/", "/index.html"].includes(location.pathname) &&
    !/[?&](?:debug_mode|gtm_debug|preview|dev)(?:=|&|$)/i.test(location.search);
  const configured = production && /^G-[A-Z0-9]{6,20}$/.test(measurementId);
  const protectedBrowser = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";
  const eligible = configured && !protectedBrowser;
  const key = "zy.analytics.v1";
  const lifetime = 180 * 86400;
  const panel = document.getElementById("analytics-choice");
  const privacy = document.getElementById("privacy");
  const close = document.getElementById("close-privacy");
  const status = document.getElementById("privacy-state");
  const actions = document.getElementById("privacy-actions");
  let started = false;
  let expiry;

  // Never pass the incoming URL, fragment, query, or referring path to the tag.
  function referringSite() {
    try {
      const url = new URL(document.referrer);
      // Ignore credentials, IP addresses and local hostnames as well as paths.
      if (
        ["https:", "http:"].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        /\.[a-z][a-z0-9-]+$/i.test(url.hostname) &&
        !/\.(?:local|localhost|internal)$/i.test(url.hostname)
      )
        return url.protocol + "//" + url.hostname + "/";
    } catch {
      // Direct visits have no referrer.
    }
    return "";
  }

  function gtag() {
    window.dataLayer.push(arguments);
  }

  function measure(allowed) {
    if (!configured) return;
    try {
      window["ga-disable-" + measurementId] = !allowed;
      if (!allowed) {
        if (started) gtag("consent", "update", { analytics_storage: "denied" });
        for (const name of ["_ga", "_ga_" + measurementId.slice(2)]) {
          if (!document.cookie.split(";").some((s) => s.trim().startsWith(name + "="))) continue;
          document.cookie = name + "=; Max-Age=0; Path=/; Secure";
          document.cookie = name + "=; Max-Age=0; Path=/; Domain=" + location.hostname + "; Secure";
        }
        return;
      }
      window.dataLayer = window.dataLayer || [];
      if (!started) {
        gtag("consent", "default", {
          analytics_storage: "denied",
          ad_storage: "denied",
          ad_user_data: "denied",
          ad_personalization: "denied",
        });
        gtag("set", "ads_data_redaction", true);
      }
      gtag("consent", "update", { analytics_storage: "granted" });
      if (started) return;
      started = true;
      gtag("js", new Date());
      gtag("config", measurementId, {
        page_location: origin + "/",
        page_referrer: referringSite(),
        page_title: "Zev Yirmiyahu",
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        cookie_domain: location.hostname,
        cookie_expires: lifetime,
        cookie_update: false,
        cookie_flags: "SameSite=Lax;Secure",
      });
      const script = document.createElement("script");
      script.async = true;
      script.referrerPolicy = "no-referrer";
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
      document.head.append(script);
    } catch {
      // Storage restrictions and blocked analytics must never interrupt the portfolio.
    }
  }

  function readChoice() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (
        typeof saved?.allow === "boolean" &&
        Number.isFinite(saved.until) &&
        saved.until > Date.now() &&
        saved.until <= Date.now() + lifetime * 1000
      )
        return saved;
      if (saved) localStorage.removeItem(key);
    } catch {
      // A choice can still be made for this page if storage is unavailable.
    }
    return null;
  }

  function apply(choice) {
    clearTimeout(expiry);
    const allowed = eligible && choice?.allow === true;
    if (eligible && choice) {
      // Browsers limit individual timers to about 24 days.
      const check = () => {
        const remaining = choice.until - Date.now();
        if (remaining <= 0) apply(null);
        else expiry = setTimeout(check, Math.min(remaining, 86400000));
      };
      expiry = setTimeout(check, Math.min(choice.until - Date.now(), 86400000));
    }
    actions.hidden = !eligible;
    document.getElementById("privacy-title").textContent = eligible
      ? "Allow analytics cookies?"
      : "Privacy settings";
    if (!configured) status.textContent = "Analytics is off on this page.";
    else if (protectedBrowser)
      status.textContent = "Your browser’s privacy signal keeps analytics off.";
    else if (choice) status.textContent = allowed ? "Analytics is on." : "Analytics is off.";
    else status.textContent = "";
    measure(allowed);
  }

  function show(open) {
    const restoreFocus = !open && panel.contains(document.activeElement);
    panel.hidden = !open;
    privacy.setAttribute("aria-expanded", String(open));
    if (restoreFocus) privacy.focus({ preventScroll: true });
  }
  function save(allow) {
    if (!eligible) return;
    const choice = { allow, until: Date.now() + lifetime * 1000 };
    try {
      localStorage.removeItem(key);
      localStorage.setItem(key, JSON.stringify(choice));
    } catch {
      // Keep the decision in memory for the current document.
    }
    apply(choice);
    show(false);
  }

  privacy.hidden = false;
  privacy.onclick = () => {
    show(panel.hidden);
    if (!panel.hidden) {
      panel.querySelector("details").open = true;
      close.focus({ preventScroll: true });
    }
  };
  close.onclick = () => show(false);
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") show(false);
  });
  document.getElementById("allow-analytics").onclick = () => save(true);
  document.getElementById("deny-analytics").onclick = () => save(false);
  const choice = configured ? readChoice() : null;
  apply(choice);
  if (eligible && !choice) show(true);
  window.addEventListener("storage", (event) => {
    if (configured && (event.key === key || event.key === null)) {
      apply(readChoice());
      show(false);
    }
  });
})();
