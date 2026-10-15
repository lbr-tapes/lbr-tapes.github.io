// Products and orders go to the backend (Cloudflare Worker). After an order is saved, WhatsApp opens with the message.

async function apiGet(path) {
  const response = await fetch(API_URL + path);
  if (!response.ok) throw new Error("Request failed: " + response.status);
  return response.json();
}

async function getProducts() {
  return apiGet("/api/products");
}

async function getProduct(id) {
  return apiGet("/api/products/" + encodeURIComponent(id));
}

// True only when a real WhatsApp number has been put in config.js
function whatsappReady() {
  const n = businessInfo.whatsapp;
  return /^\d{11,15}$/.test(n) && !/^\d{2}0{10}$/.test(n);
}

function whatsappLink(text) {
  return `https://wa.me/${businessInfo.whatsapp}?text=${encodeURIComponent(text)}`;
}

// Saves the order in the shop's database. Throws an Error with a message that is safe to show.
async function placeOrderOnServer(order) {
  let response;
  try {
    response = await fetch(API_URL + "/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(order),
    });
  } catch (e) {
    throw new Error("Could not reach the server. Please check your internet and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Could not place the order. Please try again.");
  return data;
}
