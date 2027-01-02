import { lazy, Suspense } from "react";

// Keep the editor and call audio mounted while an optional panel loads.
export default function lazyPanel(load) {
    const Panel = lazy(load);
    return function DeferredPanel(props) {
        return (
            <Suspense fallback={<span role="status">Loading?</span>}>
                <Panel {...props} />
            </Suspense>
        );
    };
}
