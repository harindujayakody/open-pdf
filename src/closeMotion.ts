const closing = new WeakSet<HTMLElement>();

/** Keep the modal in the top layer until the exit animation has finished. */
export function closeWithMotion(
  element: HTMLElement | null,
  finish: () => void,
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
  const animation = element.animate(
    [
      { opacity: 1, transform: "translateY(0)" },
      { opacity: 0, transform: "translateY(18px)" },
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
