// Runs synchronously before the first paint so a saved theme never flashes.
(function () {
  var mode = "system";
  try {
    var saved = localStorage.getItem("localchat.theme");
    if (saved === "light" || saved === "dark" || saved === "system") mode = saved;
  } catch (error) {
    /* Storage can be unavailable in private/embedded contexts. */
  }
  var dark =
    mode === "dark" ||
    (mode === "system" &&
      typeof matchMedia === "function" &&
      matchMedia("(prefers-color-scheme: dark)").matches);
  var root = document.documentElement;
  root.setAttribute("data-theme", dark ? "dark" : "light");
  root.setAttribute("data-theme-mode", mode);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#151A1F" : "#F7F8FA");
})();
