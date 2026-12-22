const params = new URLSearchParams(location.search);
const server = params.get("server") ?? "";
const lang = params.get("lang") === "tr" ? "tr" : "en";
document.documentElement.lang = lang;
for (const element of document.querySelectorAll("[data-tr]")) {
  if (lang === "tr") element.textContent = element.getAttribute("data-tr");
}
for (const link of document.querySelectorAll("a.main")) link.setAttribute("href", server);
const address = document.querySelector("input");
if (address) address.value = server;
// come back by itself once the connection is there again
if (document.body.dataset.retry) addEventListener("online", () => location.assign(server));
