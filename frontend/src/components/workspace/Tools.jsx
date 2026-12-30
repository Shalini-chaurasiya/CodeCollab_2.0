import { useState, useEffect, useRef } from "react";
import { motion as Motion } from "framer-motion";
import { X } from "lucide-react";

export function Tool({ icon: Icon, label, active, children, ...props }) {
    return (
        <button
            type="button"
            className={"tool" + (active ? " selected" : "")}
            title={label}
            aria-label={label}
            {...props}
        >
            {Icon && <Icon size={16} />}
            {children}
        </button>
    );
}

export function Resizer({ label, vertical = false, reverse = false, value, set, min, max }) {
    const clamp = (n) => set(Math.min(max, Math.max(min, n)));
    const sign = reverse ? -1 : 1;
    return (
        <div
            className={vertical ? "resize horizontal" : "resize"}
            role="separator"
            aria-label={label}
            tabIndex={0}
            aria-orientation={vertical ? "horizontal" : "vertical"}
            aria-valuenow={value}
            aria-valuemin={min}
            aria-valuemax={max}
            onKeyDown={(e) => {
                const delta = { ArrowUp: -16, ArrowLeft: -16, ArrowRight: 16, ArrowDown: 16 }[
                    e.key
                ];
                if (delta) {
                    e.preventDefault();
                    clamp(value + delta * sign);
                }
            }}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    const r = e.currentTarget.getBoundingClientRect();
                    clamp(value + sign * (vertical ? e.clientY - r.top : e.clientX - r.left));
                }
            }}
        />
    );
}

export function Dialog({ title, close, children }) {
    const ref = useRef(null);
    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);
    return (
        <dialog
            ref={ref}
            aria-label={title}
            onCancel={close}
            onClick={(e) => {
                if (e.target === ref.current) close();
            }}
        >
            <Motion.section
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.14 }}
            >
                <div className="strip">
                    <strong>{title}</strong>
                    <Tool icon={X} label="Close" onClick={close} />
                </div>
                {children}
            </Motion.section>
        </dialog>
    );
}

export function Picker({ items, choose }) {
    const [query, search] = useState("");
    const matches = items.filter(([text]) => text.toLowerCase().includes(query.toLowerCase()));
    return (
        <div className="stack">
            <input
                autoFocus
                aria-label="Filter results"
                placeholder="Type to filter…"
                value={query}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === "Enter" && matches.length) choose(matches[0][1]);
                }}
            />
            {matches.map(([name, id]) => (
                <button key={id} onClick={() => choose(id)}>
                    {name}
                </button>
            ))}
            {!matches.length && <p>No matches</p>}
        </div>
    );
}
