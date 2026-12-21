// The count is never below zero, and one step changes it by at most one.
import { always, extract, next, now } from "@antithesishq/bombadil";

export { noUncaughtExceptions } from "@antithesishq/bombadil/browser/defaults/properties";
export { clicks } from "@antithesishq/bombadil/browser/defaults/actions";

const count = extract((state) => Number(state.document.querySelector("#count")?.value ?? 0));

export const neverBelowZero = always(() => count.current >= 0);
export const oneStepAtATime = always(
  now(() => {
    const before = count.current;
    return next(() => count.current === 0 || Math.abs(count.current - before) <= 1);
  }),
);
