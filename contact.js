// Contact page: fill business details and send the form.
document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page !== "contact") return;
  document.getElementById("contact-details").innerHTML = `
    <p><strong>${esc(businessInfo.name)}</strong></p>
    <p>Phone: <a href="tel:${esc(businessInfo.phone)}">${esc(businessInfo.phone)}</a></p>
    <p>Email: <a href="mailto:${esc(businessInfo.email)}">${esc(businessInfo.email)}</a></p>
    <p>WhatsApp: <a href="${esc(whatsappLink(`Hello ${businessInfo.name}, I would like to know more about your products.`))}">Chat with us</a></p>
    <p>Address: ${esc(businessInfo.address)}</p>
    <p>Hours: ${esc(businessInfo.hours)}</p>
    <p><a href="${esc(businessInfo.instagram)}">Instagram</a> · <a href="${esc(businessInfo.facebook)}">Facebook</a></p>`;

  const form = document.getElementById("contact-form");
  const message = document.getElementById("form-message");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!whatsappReady()) {
      message.textContent = "WhatsApp is not set up yet. Please email us instead.";
      message.className = "form-message error";
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    const lines = [`Hello ${businessInfo.name},`, "", data.message.trim(), "", `Name: ${data.name.trim()}`];
    if (data.phone && data.phone.trim()) lines.push(`Phone: ${data.phone.trim()}`);
    if (data.email && data.email.trim()) lines.push(`Email: ${data.email.trim()}`);
    const link = whatsappLink(lines.join("\n"));
    form.reset();
    message.textContent = "WhatsApp is opening. Press Send there to message us.";
    message.className = "form-message ok";
    window.location.href = link;
  });
});
