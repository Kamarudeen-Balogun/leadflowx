/**
 * LeadFlowX embeddable capture widget.
 *
 * Usage (single line, paste before </body>):
 *   <script src="https://YOUR_SITE/widget.js" data-org="ORG_ID" async></script>
 *
 * Optional attributes:
 *   data-title   Heading shown in the popup      (default: "Get in touch")
 *   data-color   Accent color (any CSS color)    (default: "#3B82F6")
 *   data-button  Floating button label           (default: "Contact us")
 *
 * The widget is fully self-contained: no external CSS/JS, scoped styles, and
 * it posts to the public /api/capture/<orgId> endpoint (CORS-enabled).
 */
(function () {
  "use strict";

  var script =
    document.currentScript ||
    (function () {
      var s = document.getElementsByTagName("script");
      return s[s.length - 1];
    })();

  var orgId = script.getAttribute("data-org");
  if (!orgId) {
    console.error("[LeadFlowX] widget.js: missing data-org attribute");
    return;
  }

  var title = script.getAttribute("data-title") || "Get in touch";
  var color = script.getAttribute("data-color") || "#3B82F6";
  var buttonLabel = script.getAttribute("data-button") || "Contact us";

  // Derive the API origin from the script src so the endpoint always matches
  // wherever the widget is hosted.
  var origin;
  try {
    origin = new URL(script.src).origin;
  } catch (e) {
    origin = "";
  }
  var endpoint = origin + "/api/capture/" + encodeURIComponent(orgId);

  var NS = "lfx-widget";
  var open = false;

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    attrs = attrs || {};
    for (var k in attrs) {
      if (k === "style") node.style.cssText = attrs[k];
      else if (k === "html") node.innerHTML = attrs[k];
      else node.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) {
      node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return node;
  }

  // ── Scoped styles ──────────────────────────────────────────────────────────
  var style = document.createElement("style");
  style.textContent =
    "." + NS + "-btn{position:fixed;bottom:20px;right:20px;z-index:2147483000;" +
    "background:" + color + ";color:#fff;border:none;border-radius:9999px;" +
    "padding:12px 20px;font:600 14px/1 system-ui,-apple-system,sans-serif;" +
    "cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25);min-height:44px}" +
    "." + NS + "-panel{position:fixed;bottom:76px;right:20px;z-index:2147483000;" +
    "width:320px;max-width:calc(100vw - 40px);background:#fff;color:#111;" +
    "border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.3);overflow:hidden;" +
    "font:14px/1.4 system-ui,-apple-system,sans-serif;display:none}" +
    "." + NS + "-panel.open{display:block}" +
    "." + NS + "-head{background:" + color + ";color:#fff;padding:16px 18px;font-weight:600;font-size:16px}" +
    "." + NS + "-body{padding:16px 18px}" +
    "." + NS + "-body label{display:block;font-size:12px;font-weight:600;margin:10px 0 4px;color:#333}" +
    "." + NS + "-body input,." + NS + "-body textarea{width:100%;box-sizing:border-box;" +
    "padding:10px;border:1px solid #d1d5db;border-radius:8px;font-size:14px;color:#111;background:#fff}" +
    "." + NS + "-body input:focus,." + NS + "-body textarea:focus{outline:none;border-color:" + color + "}" +
    "." + NS + "-submit{width:100%;margin-top:14px;background:" + color + ";color:#fff;border:none;" +
    "border-radius:8px;padding:11px;font-weight:600;font-size:14px;cursor:pointer;min-height:44px}" +
    "." + NS + "-submit:disabled{opacity:.6;cursor:not-allowed}" +
    "." + NS + "-msg{margin-top:10px;font-size:13px}" +
    "." + NS + "-err{color:#dc2626}." + NS + "-ok{color:#059669}" +
    "." + NS + "-close{float:right;background:none;border:none;color:#fff;font-size:20px;line-height:1;cursor:pointer}";
  document.head.appendChild(style);

  // ── Floating button ──────────────────────────────────────────────────────
  var btn = el("button", { class: NS + "-btn", type: "button", "aria-label": buttonLabel }, [buttonLabel]);

  // ── Panel ────────────────────────────────────────────────────────────────
  var closeBtn = el("button", { class: NS + "-close", type: "button", "aria-label": "Close" }, ["×"]);
  var head = el("div", { class: NS + "-head" }, [title]);
  head.appendChild(closeBtn);

  var msg = el("div", { class: NS + "-msg" });

  var nameInput = el("input", { type: "text", name: "name", placeholder: "Jane Doe", autocomplete: "name" });
  var emailInput = el("input", { type: "email", name: "email", placeholder: "jane@example.com", required: "required", autocomplete: "email" });
  var phoneInput = el("input", { type: "tel", name: "phone", placeholder: "+1 555 000 0000", autocomplete: "tel" });
  var messageInput = el("textarea", { name: "message", rows: "2", placeholder: "How can we help?" });
  var submit = el("button", { class: NS + "-submit", type: "submit" }, ["Send"]);

  var form = el("form", {}, [
    el("label", {}, ["Name"]), nameInput,
    el("label", {}, ["Email"]), emailInput,
    el("label", {}, ["Phone"]), phoneInput,
    el("label", {}, ["Message"]), messageInput,
    submit,
    msg,
  ]);

  var body = el("div", { class: NS + "-body" }, [form]);
  var panel = el("div", { class: NS + "-panel", role: "dialog", "aria-label": title }, [head, body]);

  function toggle(next) {
    open = next === undefined ? !open : next;
    panel.className = NS + "-panel" + (open ? " open" : "");
    if (open) emailInput.focus();
  }

  btn.addEventListener("click", function () { toggle(); });
  closeBtn.addEventListener("click", function () { toggle(false); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    msg.textContent = "";
    msg.className = NS + "-msg";

    var email = emailInput.value.trim();
    if (!email) {
      msg.textContent = "Please enter a valid email.";
      msg.className = NS + "-msg " + NS + "-err";
      return;
    }

    submit.disabled = true;
    submit.textContent = "Sending...";

    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: nameInput.value.trim(),
        email: email,
        phone: phoneInput.value.trim(),
        message: messageInput.value.trim(),
        source: "CHAT_WIDGET",
      }),
    })
      .then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, body: j }; });
      })
      .then(function (res) {
        if (!res.ok) throw new Error(res.body && res.body.error ? res.body.error : "Request failed");
        form.reset();
        msg.textContent = "Thanks! We'll be in touch.";
        msg.className = NS + "-msg " + NS + "-ok";
        setTimeout(function () { toggle(false); msg.textContent = ""; }, 2500);
      })
      .catch(function (err) {
        msg.textContent = err.message || "Something went wrong. Please try again.";
        msg.className = NS + "-msg " + NS + "-err";
      })
      .finally(function () {
        submit.disabled = false;
        submit.textContent = "Send";
      });
  });

  function mount() {
    document.body.appendChild(btn);
    document.body.appendChild(panel);
  }

  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
