// Shared code for every page: header, footer, cart storage, small helpers.

// Turns text into safe HTML so product names can never inject code
function esc(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : String(text);
  return div.innerHTML;
}

function formatPrice(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN");
}

// ----- Cart (kept in the browser's localStorage) -----
function getCart() {
  try { return JSON.parse(localStorage.getItem("tapeCart")) || []; }
  catch (e) { return []; }
}

function saveCart(cart) {
  localStorage.setItem("tapeCart", JSON.stringify(cart));
  updateCartCount();
}

// One cart line = one product (and one size, if the product has sizes). Quantity means boxes.
function cartKey(item) { return item.id + "|" + (item.size || ""); }

function addToCart(product, quantity, size) {
  size = size || "";
  const options = Array.isArray(product.sizes) ? product.sizes : [];
  const option = options.find((o) => o.label === size);
  if (options.length && !option) { showToast("Please choose a size"); return; }
  const stock = option ? option.stock : product.stock;
  const price = option ? Number(option.price) : Number(product.price);
  const cart = getCart();
  const key = product.id + "|" + size;
  const line = cart.find((item) => cartKey(item) === key);
  const newQuantity = Math.min((line ? line.quantity : 0) + quantity, stock);
  if (newQuantity <= 0) { showToast("No more boxes in stock"); return; }
  if (line) {
    line.quantity = newQuantity;
    line.stock = stock;
    line.price = price;
  } else {
    cart.push({ id: product.id, size, name: product.name, price, stock, pieces: option ? option.pieces_per_box : (product.pieces_per_box || 0), quantity: newQuantity });
  }
  saveCart(cart);
  showToast(product.name + (size ? " (" + size + ")" : "") + " added to cart");
}

function updateCartCount() {
  const total = getCart().reduce((sum, item) => sum + item.quantity, 0);
  const badge = document.getElementById("cart-count");
  if (badge) badge.textContent = total;
}

function showToast(message) {
  let toast = document.getElementById("toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

// ----- Header and footer -----
function buildHeader() {
  const page = document.body.dataset.page;
  const links = [["index.html", "home", "Home"], ["products.html", "products", "Products"], ["about.html", "about", "About"], ["contact.html", "contact", "Contact"]];
  const items = links.map(([href, key, label]) =>
    `<a href="${href}" ${page === key ? 'class="active"' : ""}>${label}</a>`).join("");
  document.getElementById("site-header").innerHTML = `
    <header class="site-header">
      <div class="container nav-bar">
        <a href="index.html" class="logo"><img src="logo.png" alt=""><span>${esc(businessInfo.name)}</span></a>
        <button class="menu-button" id="menu-button" aria-label="Open menu" aria-expanded="false">☰</button>
        <nav id="main-nav" class="main-nav">
          ${items}
          <a href="cart.html" class="cart-link ${page === "cart" ? "active" : ""}">Cart <span id="cart-count" class="cart-count">0</span></a>
        </nav>
      </div>
    </header>`;
  const button = document.getElementById("menu-button");
  const nav = document.getElementById("main-nav");
  button.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    button.setAttribute("aria-expanded", open);
  });
}

function buildFooter() {
  document.getElementById("site-footer").innerHTML = `
    <div class="tape-strip"></div>
    <footer class="site-footer">
      <div class="container footer-grid">
        <div>
          <h3>${esc(businessInfo.name)}</h3>
          <p>Self adhesive PVC electrical insulation tape. It's power strong.</p>
        </div>
        <div>
          <h4>Quick links</h4>
          <a href="index.html">Home</a><a href="products.html">Products</a>
          <a href="about.html">About</a><a href="contact.html">Contact</a>
        </div>
        <div>
          <h4>Contact</h4>
          <p>${esc(businessInfo.phone)}</p><p><a href="${esc(whatsappLink(`Hello ${businessInfo.name}, I would like to know more about your products.`))}" target="_blank" rel="noopener">WhatsApp us</a></p><p>${esc(businessInfo.email)}</p><p>${esc(businessInfo.address)}</p>
        </div>
      </div>
      <p class="copyright">© 2026 ${esc(businessInfo.name)}. All rights reserved.</p>
    </footer>`;
}

// A decorative tape roll used when a product has no image
function imageSrc(url) { return url; }

function productImage(product) {
  if (product.image_url) return `<img src="${esc(imageSrc(product.image_url))}" alt="${esc(product.name)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'tape-roll'}))">`;
  return `<div class="tape-roll" role="img" aria-label="${esc(product.name)}"></div>`;
}

function stockLabel(product) {
  if (product.stock <= 0) return '<span class="stock out">Out of stock</span>';
  if (product.stock <= 5) return `<span class="stock low">Only ${product.stock} left</span>`;
  return '<span class="stock in">In stock</span>';
}

document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("site-header")) buildHeader();
  if (document.getElementById("site-footer")) buildFooter();
  updateCartCount();
});
