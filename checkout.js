// Checkout page: delivery details + order summary. The order is saved in the shop's database first,
// then WhatsApp opens with the same order already written.
document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page !== "checkout") return;
  const cart = getCart();
  const form = document.getElementById("checkout-form");
  const summary = document.getElementById("order-summary");
  const message = document.getElementById("form-message");
  const box = document.getElementById("checkout-box");

  if (cart.length === 0) {
    box.innerHTML = '<div class="state"><p>Your cart is empty.</p><a class="button" href="products.html">Browse products</a></div>';
    return;
  }

  const boxWord = (n) => (n === 1 ? "box" : "boxes");
  const label = (i) => i.name + (i.size ? " (" + i.size + ")" : "");
  const total = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  summary.innerHTML = cart.map((i) => `<div class="summary-row"><span>${esc(label(i))} × ${i.quantity} ${boxWord(i.quantity)}</span><span>${formatPrice(i.price * i.quantity)}</span></div>`).join("") +
    `<div class="summary-row total"><span>Total</span><span>${formatPrice(total)}</span></div>`;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (!/^\d{10}$/.test(data.phone)) return showMessage("Phone number must be 10 digits.");
    if (!/^\d{6}$/.test(data.pincode)) return showMessage("Pincode must be 6 digits.");

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = "Placing order...";
    showMessage("");
    let saved;
    try {
      saved = await placeOrderOnServer({
        name: data.name.trim(), phone: data.phone, address: data.address.trim(),
        city: data.city.trim(), state: data.state.trim(), pincode: data.pincode,
        items: cart.map((i) => ({ productId: i.id, quantity: i.quantity, size: i.size || "" })),
      });
    } catch (e) {
      button.disabled = false;
      button.textContent = "Send order on WhatsApp";
      return showMessage(e.message);
    }

    // The order is saved. Clear the cart, then hand the same order to WhatsApp.
    const lines = cart.map((i, n) => `${n + 1}. ${label(i)} × ${i.quantity} ${boxWord(i.quantity)} = ${formatPrice(i.price * i.quantity)}`);
    localStorage.removeItem("tapeCart");
    updateCartCount();
    if (!whatsappReady()) {
      box.innerHTML = `<div class="state"><h2>Order placed!</h2><p>Your order number is <strong>#${esc(saved.orderId)}</strong>. We will contact you to confirm.</p><p><a href="products.html">Continue shopping</a></p></div>`;
      return;
    }
    const text = [
      `Hello ${businessInfo.name}, I would like to order (Order #${saved.orderId}):`,
      "",
      ...lines,
      "",
      `Total: ${formatPrice(saved.total)}`,
      "",
      `Name: ${data.name.trim()}`,
      `Phone: ${data.phone}`,
      `Address: ${data.address.trim()}, ${data.city.trim()}, ${data.state.trim()} - ${data.pincode}`,
    ].join("\n");
    const link = whatsappLink(text);
    box.innerHTML = `<div class="state">
      <h2>Order #${esc(saved.orderId)} placed!</h2>
      <p>Press <strong>Send</strong> in WhatsApp so we can confirm the delivery with you.</p>
      <p><a class="button" href="${esc(link)}">Open WhatsApp again</a></p>
      <p><a href="products.html">Continue shopping</a></p></div>`;
    window.location.href = link;
  });

  function showMessage(text) {
    message.textContent = text;
    message.className = "form-message error";
  }
});
