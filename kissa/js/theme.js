// Runs before first paint: applies the saved theme so there is no flash.
try { const v = localStorage.getItem("kissa-theme"); if (v === "light" || v === "dark") document.documentElement.dataset.theme = v; } catch (e) { /* ignore */ }
