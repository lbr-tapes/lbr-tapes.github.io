// Product cards, home page featured list, products page (search), product details.
let allProducts = [];

// The three sections of the shop. "key" must match the category saved in the admin panel.
const SECTIONS = [
  { key: "pvc", title: "PVC Tape" },
  { key: "double-sided", title: "Double-sided Tape" },
  { key: "transparent-brown", title: "Transparent & Brown Tape" },
];

function boxPriceOf(product) { return Number(product.price); }

function sizesOf(product) { return Array.isArray(product.sizes) ? product.sizes : []; }

function productCard(product) {
  const soldOut = product.stock <= 0;
  const sizes = sizesOf(product);
  const pieces = !sizes.length && product.pieces_per_box ? ` · ${product.pieces_per_box} pcs` : "";
  const priceLine = sizes.length
    ? `From ${formatPrice(boxPriceOf(product))} <small class="per-box">/ box · ${sizes.length} size${sizes.length === 1 ? "" : "s"}</small>`
    : `${formatPrice(boxPriceOf(product))} <small class="per-box">/ box${pieces}</small>`;
  return `
    <article class="card product-card">
      <a href="product.html?id=${product.id}" class="card-image">${productImage(product)}</a>
      <div class="card-body">
        <h3>${esc(product.name)}</h3>
        <p class="muted">${esc(product.description)}</p>
        <p class="price">${priceLine}</p>
        ${stockLabel(product)}
        <div class="card-actions">
          <a class="button" href="product.html?id=${product.id}">${soldOut ? "View details" : sizes.length ? "Choose size &amp; order" : "Choose &amp; order"}</a>
        </div>
      </div>
    </article>`;
}

// ----- Home page: section pictures come from the database (first product with a photo in that section) -----
async function loadHomeImages() {
  const slots = document.querySelectorAll("[data-cat-image]");
  if (!slots.length) return;
  try {
    const products = await getProducts();
    slots.forEach((slot) => {
      const match = products.find((p) => p.category === slot.dataset.catImage && p.image_url);
      if (!match) return;
      const img = new Image();
      img.alt = match.name;
      // Only swap the picture in once it has really loaded, so a bad link never shows a broken icon
      img.onload = () => { slot.innerHTML = ""; slot.appendChild(img); };
      img.src = imageSrc(match.image_url);
    });
  } catch (e) { /* keep the placeholder pictures */ }
}

// ----- Products page: one block per section -----
function sectionBlock(key, title, products) {
  return `
    <section class="product-section" id="${key}">
      <h2 class="section-title">${esc(title)}</h2>
      ${products.length ? `<div class="grid">${products.map(productCard).join("")}</div>` : '<p class="state">Coming soon.</p>'}
    </section>`;
}

function showFilteredProducts() {
  const text = document.getElementById("search").value.trim().toLowerCase();
  const result = allProducts.filter((p) => (p.name + " " + p.category + " " + p.description + " " + sizesOf(p).map((o) => o.label).join(" ")).toLowerCase().includes(text));
  const known = SECTIONS.map((s) => s.key);
  const blocks = SECTIONS.map((s) => sectionBlock(s.key, s.title, result.filter((p) => p.category === s.key)));
  // Products whose category is not one of the three yet still show up, so nothing disappears
  const other = result.filter((p) => !known.includes(p.category));
  if (other.length) blocks.push(sectionBlock("other", "Other tapes", other));
  document.getElementById("result-count").textContent = result.length + (result.length === 1 ? " product" : " products");
  document.getElementById("sections").innerHTML = blocks.join("");
  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }
}

async function loadProductsPage() {
  const holder = document.getElementById("sections");
  holder.innerHTML = '<p class="state">Loading products...</p>';
  try {
    allProducts = await getProducts();
    document.getElementById("search").addEventListener("input", showFilteredProducts);
    showFilteredProducts();
  } catch (e) {
    holder.innerHTML = '<p class="state error">Unable to load products.<br>Please try again.</p>';
  }
}

// ----- Product details page -----
async function loadProductDetails() {
  const box = document.getElementById("product-details");
  const id = new URLSearchParams(location.search).get("id");
  box.innerHTML = '<p class="state">Loading product...</p>';
  try {
    const product = await getProduct(id);
    const sizes = sizesOf(product);
    const specs = Object.entries(product.specifications || {})
      .map(([name, value]) => `<tr><th>${esc(name)}</th><td>${esc(value)}</td></tr>`).join("");
    const soldOut = product.stock <= 0;
    let chosen = null; // the size the customer picked
    const option = () => sizes.find((o) => o.label === chosen) || null;
    const stockNow = () => (sizes.length ? (option() ? option().stock : 0) : product.stock);
    document.title = product.name + " | " + businessInfo.name;
    box.innerHTML = `
      <div class="detail-image">${productImage(product)}</div>
      <div class="detail-info">
        <p class="muted">${esc(product.category)}</p>
        <h1>${esc(product.name)}</h1>
        <p class="price big" id="price-line"></p>
        <p class="muted" id="size-info"></p>
        <p id="stock-line"></p>
        ${sizes.length ? `<div class="size-pick"><p class="muted">Choose a size</p><div class="chips">${sizes.map((o) => `<label class="chip"><input type="radio" name="size" value="${esc(o.label)}" ${o.stock <= 0 ? "disabled" : ""}><span>${esc(o.label)}${o.stock <= 0 ? " (sold out)" : ""}</span></label>`).join("")}</div></div>` : ""}
        <p>${esc(product.description)}</p>
        ${specs ? `<table class="specs">${specs}</table>` : ""}
        <p class="muted" style="margin:.8rem 0 .3rem">Number of boxes</p>
        <div class="buy-row">
          <div class="qty">
            <button id="qty-minus" aria-label="Decrease quantity">−</button>
            <input id="qty" type="number" value="1" min="1">
            <button id="qty-plus" aria-label="Increase quantity">+</button>
          </div>
          <button class="button" id="add-button" ${soldOut ? "disabled" : ""}>Add to cart</button>
        </div>
        <a href="products.html" class="back-link">← Back to products</a>
      </div>`;
    const qty = document.getElementById("qty");
    const maxQty = () => Math.max(1, stockNow());
    const getQty = () => Math.max(1, Math.min(parseInt(qty.value, 10) || 1, maxQty()));
    function refresh() {
      const o = option();
      const price = o ? Number(o.price) : boxPriceOf(product);
      const pieces = o ? o.pieces_per_box : product.pieces_per_box;
      document.getElementById("price-line").innerHTML = sizes.length && !o
        ? `From ${formatPrice(price)} <small class="per-box">/ box</small>`
        : `${formatPrice(price)} <small class="per-box">/ box${!sizes.length && pieces ? " · " + pieces + " pcs" : ""}</small>`;
      document.getElementById("size-info").textContent = o ? `${o.pieces_per_box} rolls per box (${o.stacks_per_box} stacks × ${o.rolls_per_stack} rolls)` : "";
      const left = stockNow();
      document.getElementById("stock-line").innerHTML = sizes.length && !o ? "" : stockLabel({ stock: left }) + (left > 0 ? ` <span class="muted">(${left} available)</span>` : "");
      qty.max = maxQty();
      qty.value = getQty();
    }
    refresh();
    box.querySelectorAll('input[name="size"]').forEach((r) => r.addEventListener("change", () => { chosen = r.value; refresh(); }));
    document.getElementById("qty-minus").onclick = () => { qty.value = Math.max(1, getQty() - 1); };
    document.getElementById("qty-plus").onclick = () => { qty.value = Math.min(maxQty(), getQty() + 1); };
    document.getElementById("add-button").onclick = () => {
      if (sizes.length && !chosen) { showToast("Please choose a size"); return; }
      addToCart(product, getQty(), chosen || "");
    };
  } catch (e) {
    box.innerHTML = '<p class="state error">We could not find this product.<br><a href="products.html">Browse products</a></p>';
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  if (page === "home") loadHomeImages();
  if (page === "products") loadProductsPage();
  if (page === "product") loadProductDetails();
});
