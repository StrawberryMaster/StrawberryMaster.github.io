// For the site-wide tooltips

// keep aria-expanded synced on toggletip buttons (toggle event does not bubble)
document.addEventListener("toggle", (event) => {
  const popover = event.target;
  if (!(popover instanceof HTMLElement) || !popover.id) return;

  const isOpen = event.newState === "open";
  const triggers = document.querySelectorAll(
    `[popovertarget="${CSS.escape(popover.id)}"], [interestfor="${CSS.escape(popover.id)}"]`
  );
  for (const trigger of triggers) {
    trigger.setAttribute("aria-expanded", String(isOpen));
  }
}, true);

// if browser supports popover="auto" but NOT popover="hint",
// upgrade toggletips to "auto" on beforetoggle so light-dismiss still works
const probe = document.createElement("div");
probe.popover = "hint";
if (probe.popover !== "hint") {
  document.addEventListener("beforetoggle", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const isHintToggletip =
      target.getAttribute("popover") === "hint" &&
      target.id &&
      document.querySelector(`[popovertarget="${CSS.escape(target.id)}"]`);

    if (event.newState === "open" && isHintToggletip) {
      target.popover = "auto";
    }
  }, true);
}

// load the interestfor polyfill only where unsupported (e.g. Firefox/Safari)
if (!("interestForElement" in HTMLButtonElement.prototype)) {
  import("https://unpkg.com/interestfor@latest");
}