// Keep the current-page navigation state correct when served from GitHub Pages.

const currentPage = window.location.pathname.split("/").filter(Boolean).at(-1) || "index.html";

for (const link of document.querySelectorAll(".site-nav a")) {
  const destination = new URL(link.href, window.location.href).pathname.split("/").filter(Boolean).at(-1)
    || "index.html";

  if (destination === currentPage) {
    link.setAttribute("aria-current", "page");
  } else {
    link.removeAttribute("aria-current");
  }
}
