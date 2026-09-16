import { parse } from "yaml";

const DEVICE_KINDS = new Set([
    "cisco_iol",
    "arista_ceos",
    "vr-veos",
    "cisco_c8000v",
]);

export function parseClab(text: string): { deviceCount: number } {
    const nodes: Record<string, { kind: string }> = parse(text).topology.nodes;
    const deviceCount = Object.values(nodes).filter((node) =>
        DEVICE_KINDS.has(node.kind),
    ).length;

    return { deviceCount };
}
