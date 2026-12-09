import { writable } from "svelte/store"

// output shown in the right preview (SoftView: only one output is previewed at a time)
const STORAGE_KEY = "softview_preview_output"

function getStored() {
    try {
        return localStorage.getItem(STORAGE_KEY) || ""
    } catch {
        return ""
    }
}

export const previewOutputId = writable<string>(getStored())
previewOutputId.subscribe((id) => {
    try {
        localStorage.setItem(STORAGE_KEY, id)
    } catch {
        // storage unavailable
    }
})

export function getPreviewedOutputs<T extends { id: string }>(outs: T[], selectedId: string): T[] {
    if (outs.length <= 1) return outs
    return [outs.find((a) => a.id === selectedId) || outs[0]]
}
