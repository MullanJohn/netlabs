const dialog = document.querySelector<HTMLDialogElement>("[data-kbd-help]")!;

document
    .querySelector("[data-kbd-open]")!
    .addEventListener("click", () => dialog.showModal());

document.addEventListener("keydown", (event) => {
    if (event.key !== "?" || event.altKey || event.ctrlKey || event.metaKey) {
        return;
    }
    const target = event.target as HTMLElement;
    if (target.matches("input, textarea, select, [contenteditable='true']")) {
        return;
    }
    event.preventDefault();
    if (!dialog.open) dialog.showModal();
});

dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
});
