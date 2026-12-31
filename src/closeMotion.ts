const closing = new WeakSet<HTMLElement>();

/** Keep the modal in the top layer until the exit animation has finished. */
export function closeWithMotion(
  element: HTMLElement | null,
  finish: () => void,
  startTransform?: string,
) {
  if (!element || !element.isConnected) {
    finish();
    return;
  }
  if (closing.has(element)) return;
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !element.animate
  ) {
    finish();
    return;
  }
  closing.add(element);
  // A sheet may already be translated by a drag. Start from its rendered
  // position so releasing it does not make it jump back before closing.
  const currentTransform =
    startTransform ?? getComputedStyle(element).transform;
  const from =
    currentTransform === "none" ? "translateY(0px)" : currentTransform;
  const animation = element.animate(
    [
      { opacity: 1, transform: from },
      { opacity: 0, transform: from + " translateY(18px)" },
    ],
    { duration: 180, easing: "ease-in", fill: "forwards" },
  );
  void animation.finished
    .catch(() => {})
    .then(() => {
      closing.delete(element);
      if (element.isConnected) finish();
      animation.cancel();
    });
}
