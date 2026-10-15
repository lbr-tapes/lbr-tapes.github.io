// Cart page: show items (product + colour), change boxes, remove, total.
function showCart() {
  const box = document.getElementById("cart-box");
  const cart = getCart();
  if (cart.length === 0) {
    box.innerHTML = '<div class="state"><p>Your cart is empty.</p><a class="button" href="products.html">Browse products</a></div>';
    return;
  }
  let total = 0;
  const rows = cart.map((item) => {
    const subtotal = item.price * item.quantity;
    total += subtotal;
    const key = esc(cartKey(item));
    const pieces = item.pieces ? ` · ${item.pieces} pcs` : "";
    return `
      <div class="cart-row">
        <div class="cart-name"><strong>${esc(item.name)}</strong>${item.size ? `<span class="muted">Size: ${esc(item.size)}</span>` : ""}<span class="muted">${formatPrice(item.price)} per box${pieces}</span></div>
        <div class="qty">
          <button data-minus="${key}" aria-label="Fewer boxes">−</button>
          <span class="qty-number">${item.quantity}</span>
          <button data-plus="${key}" aria-label="More boxes">+</button>
        </div>
        <div class="cart-subtotal">${formatPrice(subtotal)}</div>
        <button class="link-button" data-remove="${key}">Remove</button>
      </div>`;
  }).join("");
  box.innerHTML = `
    ${rows}
    <div class="cart-total"><span>Total</span><strong>${formatPrice(total)}</strong></div>
    <div class="cart-actions">
      <a class="button button-light" href="products.html">Continue shopping</a>
      <a class="button" href="checkout.html">Place order</a>
    </div>`;
}

document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page !== "cart") return;
  showCart();
  document.getElementById("cart-box").addEventListener("click", (event) => {
    const t = event.target;
    let cart = getCart();
    if (t.dataset.plus) {
      const line = cart.find((i) => cartKey(i) === t.dataset.plus);
      if (line && line.quantity < line.stock) line.quantity++;
    }
    if (t.dataset.minus) {
      const line = cart.find((i) => cartKey(i) === t.dataset.minus);
      if (line && line.quantity > 1) line.quantity--;
    }
    if (t.dataset.remove) cart = cart.filter((i) => cartKey(i) !== t.dataset.remove);
    if (t.dataset.plus || t.dataset.minus || t.dataset.remove) {
      saveCart(cart);
      showCart();
    }
  });
});
