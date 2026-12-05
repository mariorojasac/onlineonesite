// Site settings. Fill in PHONE (digits only, e.g. "2605551234") to show the
// Call buttons; leave it empty to hide them.
const PHONE = "3178097843";

// EmailJS account used by the contact form and the chat's lead capture.
// These IDs are public by design (EmailJS "public key"). Lock them down in
// the EmailJS dashboard: Account > Security > allow only this site's domain.
const EMAILJS = {
  serviceId: "service_j9lbx7z",
  templateId: "template_cc5aygd",
  publicKey: "7LwL2asTqRaOmps-9",
};

// Sends one email through the EmailJS REST API (no third-party script needed).
// The template reads from_name, from_email and message.
async function sendEmail(params) {
  const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      service_id: EMAILJS.serviceId,
      template_id: EMAILJS.templateId,
      user_id: EMAILJS.publicKey,
      template_params: params,
    }),
  });
  if (!res.ok) throw new Error("EmailJS " + res.status);
}

// Used by chat.js to email a lead the AI assistant collected.
window.onlineOne = {
  phone: PHONE,
  sendLead(lead, transcript) {
    return sendEmail({
      from_name: lead.name,
      from_email: lead.email || "",
      business: lead.business,
      phone: lead.phone,
      message: [
        "Source: website AI chat",
        `Business: ${lead.business || "-"}`,
        `Phone: ${lead.phone || "-"}`,
        `Email: ${lead.email || "-"}`,
        `Interested in: ${lead.interest || "-"}`,
        "",
        "Chat transcript:",
        transcript,
      ].join("\n"),
    });
  },
};

// Hide any photo that failed to load (e.g. a stock photo the build
// couldn't download) instead of showing a broken image.
document.querySelectorAll("img[data-hide-broken]").forEach((img) => {
  const hide = () => (img.closest("[data-photo]") || img).remove();
  if (img.complete && !img.naturalWidth) hide();
  else img.addEventListener("error", hide);
});

document.getElementById("year").textContent = new Date().getFullYear();

if (PHONE) {
  document.querySelectorAll(".js-call").forEach((a) => {
    a.href = "tel:+1" + PHONE;
    a.hidden = false;
  });
  document.querySelectorAll(".js-sms").forEach((a) => (a.href = "sms:+1" + PHONE));
  document.querySelectorAll(".js-call-line").forEach((el) => (el.hidden = false));
}

// Package buttons preselect the matching option in the form.
const interest = document.getElementById("f-interest");
document.querySelectorAll("[data-package]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const opt = [...interest.options].find((o) => o.text === btn.dataset.package);
    if (opt) interest.value = opt.text;
  });
});

const form = document.getElementById("lead-form");
const status = form.querySelector(".form-status");
const submit = form.querySelector("button[type=submit]");
const loadedAt = Date.now();
let sentCount = 0;

function showThanks() {
  form.reset();
  status.className = "form-status ok";
  status.textContent = "Thanks! We'll get back to you within one business day.";
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form));

  // Spam checks: a hidden field only bots fill in, a form sent within
  // 3 seconds of loading, or repeat sends from one page view. Bots get the
  // same "thanks" message so they can't tell they were filtered.
  if (data.company_url || Date.now() - loadedAt < 3000 || sentCount >= 3) {
    showThanks();
    return;
  }
  delete data.company_url;

  // The EmailJS template reads from_name, from_email and message, so the
  // extra fields are folded into message.
  // Other pages (like /services) reuse this form and set data-source and
  // data-business-label so the email says where the lead came from.
  const message = [
    ...(form.dataset.source ? [`Source: ${form.dataset.source}`] : []),
    `${form.dataset.businessLabel || "Business"}: ${data.business}`,
    `Phone: ${data.phone || "-"}`,
    ...(data.website !== undefined ? [`Current website: ${data.website || "-"}`] : []),
    `Interested in: ${data.interest}`,
    "",
    data.notes || "",
  ].join("\n");

  submit.disabled = true;
  status.className = "form-status";
  status.textContent = "Sending…";
  try {
    await sendEmail({ ...data, message });
    sentCount++;
    showThanks();
  } catch (err) {
    status.className = "form-status err";
    status.textContent = PHONE
      ? "Sorry, that didn't send. Please call or text us instead."
      : "Sorry, that didn't send. Please try again in a minute.";
  } finally {
    submit.disabled = false;
  }
});
