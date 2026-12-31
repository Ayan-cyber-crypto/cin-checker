// file-notice.js: browsers refuse to load modules when a page is opened by
// double-clicking the file. This explains that, instead of leaving a dead page.

if (location.protocol === "file:") {
  const notice = document.createElement("p");
  notice.className = "file-notice";
  notice.append("This page only works from a web server. Use the ");
  const link = document.createElement("a");
  link.href = "https://cin-checker-xi-tawny.vercel.app";
  link.textContent = "live page";
  notice.append(link, ", or run \"python -m http.server\" in this folder and open http://localhost:8000.");
  document.body.prepend(notice);
}
