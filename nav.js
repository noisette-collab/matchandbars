// Header menus ("Cities", "Your team") on every page: open and close with a tap or click, one at a time, and close
// with a tap outside or Escape. Without this script the menus still open on hover or keyboard focus (styles.css).
(function () {
  const top = document.querySelector("header.top");
  const drops = top ? Array.from(top.querySelectorAll(".team-drop")) : [];
  if (!drops.length) return;
  document.documentElement.classList.add("js-nav");
  const btnOf = (d) => d.querySelector(".team-btn");
  function set(drop, open) {
    drop.classList.toggle("open", open);
    btnOf(drop).setAttribute("aria-expanded", String(open));
  }
  const closeAll = (except) => drops.forEach((d) => { if (d !== except) set(d, false); });
  drops.forEach((drop) => {
    set(drop, false);
    btnOf(drop).addEventListener("click", () => {
      const open = !drop.classList.contains("open");
      closeAll(drop);
      // On phones the panel hangs from the header and scrolls inside the space left below it
      top.style.setProperty("--top-h", top.getBoundingClientRect().bottom + "px");
      set(drop, open);
    });
    drop.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") closeAll(drop); });
  });
  document.addEventListener("click", (e) => { if (!e.target.closest(".team-drop")) closeAll(); });
  document.addEventListener("keydown", (e) => {
    const open = e.key === "Escape" && drops.find((d) => d.classList.contains("open"));
    if (open) { set(open, false); btnOf(open).focus(); }
  });
})();
