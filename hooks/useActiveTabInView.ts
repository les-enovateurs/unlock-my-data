import { RefObject, useEffect } from "react";

/** Centres the active item of a sideways-scrolling tab strip, so on a phone the
 *  current tab is never left off-screen. Re-runs whenever `key` changes. */
export function useActiveTabInView(ref: RefObject<HTMLElement | null>, activeSelector: string, key: unknown) {
    useEffect(() => {
        const nav = ref.current;
        const active = nav?.querySelector<HTMLElement>(activeSelector);
        if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
        const n = nav.getBoundingClientRect(), a = active.getBoundingClientRect();
        nav.scrollLeft += a.left - n.left - (n.width - a.width) / 2;
    }, [ref, activeSelector, key]);
}
