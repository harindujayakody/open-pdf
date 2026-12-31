/** Serialize native banner changes so a late removal cannot hide a new banner. */
export function createBannerCoordinator(ops: {
  prepare: () => Promise<boolean>;
  show: (margin: number) => Promise<void>;
  remove: () => Promise<void>;
  onError: () => void;
}) {
  let queue = Promise.resolve();
  let owner = 0;
  let mounted = false;
  const enqueue = (job: () => Promise<void>) => {
    queue = queue.then(job).catch(() => {
      ops.onError();
    });
  };
  return {
    mount() {
      if (mounted) enqueue(() => ops.remove());
      mounted = true;
      const id = ++owner;
      let active = true,
        revision = 0,
        lastMargin: number | undefined;
      return {
        update(margin: number) {
          if (!active || !Number.isFinite(margin) || lastMargin === margin)
            return;
          lastMargin = margin;
          const version = ++revision;
          enqueue(async () => {
            if (!active || id !== owner || version !== revision) return;
            if (!(await ops.prepare())) {
              if (version === revision) lastMargin = undefined;
              return;
            }
            if (!active || id !== owner || version !== revision) return;
            try {
              await ops.show(margin);
            } catch (error) {
              if (version === revision) lastMargin = undefined;
              throw error;
            }
          });
        },
        dispose() {
          if (!active) return;
          active = false;
          if (id !== owner) return;
          mounted = false;
          ++owner;
          enqueue(() => ops.remove());
        },
      };
    },
    // Useful to wait for native changes when checking a lifecycle transition.
    settled: () => queue,
  };
}
