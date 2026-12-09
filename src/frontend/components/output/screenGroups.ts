import { get } from "svelte/store"
import { uid } from "uid"
import { outputs, outputState, styles } from "../../stores"
import { newToast } from "../../utils/common"
import { clone, keysToID, sortByName } from "../helpers/array"
import { defaultLayers, toggleOutputs } from "../helpers/output"
import { softModal } from "../main/softModal"

// SoftView: "Público" (normal outputs) and "Palco" (stage outputs) on/off, like ProPresenter

export type ScreenGroup = "public" | "stage"

export function getScreenGroupIds(group: ScreenGroup, outputList = get(outputs)) {
    return Object.entries(outputList)
        .filter(([_id, output]) => output.enabled && !(output as any).isKeyOutput && (group === "stage") === !!output.stageOutput)
        .map(([id]) => id)
}

// the main audience screen (a real window, not NDI/OMT/network/key), used as reference for slide previews
export function getMainPublicOutput(outputList = get(outputs)) {
    const list = sortByName(keysToID(outputList)).filter((a) => a.enabled && !a.stageOutput && !(a as any).isKeyOutput)
    const isVirtual = (a: any) => a.ndi || a.omt || a.webrtc || a.rtmp || a.blackmagic || a.invisible
    return list.find((a) => !isVirtual(a)) || list[0] || null
}

export function isScreenGroupOn(group: ScreenGroup, outputList = get(outputs), state = get(outputState)) {
    const ids = getScreenGroupIds(group, outputList)
    return state.some((a) => ids.includes(a.id) && !!a.active)
}

export function toggleScreenGroup(group: ScreenGroup) {
    const ids = getScreenGroupIds(group)
    if (!ids.length) {
        newToast(group === "stage" ? "Nenhuma tela de palco criada. Crie uma em Telas (+ → Palco)." : "Nenhuma tela de público criada.")
        softModal.set("screens")
        return
    }

    toggleOutputs(ids, { state: !isScreenGroupOn(group) })
}

// APPEARANCE: which layers each screen shows (stored in the output style)

export const appearanceLayers = [
    { id: "background", label: "Fundos (mídia atrás da letra)" },
    { id: "slide", label: "Slide (letras, Bíblia, textos)" },
    { id: "overlays", label: "Sobreposições (mensagens, anúncios, logos)" }
]

export function getOutputLayers(outputId: string, outputList = get(outputs), styleList = get(styles)): string[] {
    const style = styleList[outputList[outputId]?.style || ""]
    return Array.isArray(style?.layers) ? style.layers : clone(defaultLayers)
}

// every screen gets its own style, so changing one doesn't change the others
export function ensureOwnStyle(outputId: string): string {
    const output = get(outputs)[outputId]
    if (!output || output.stageOutput) return ""

    const styleId = output.style || ""
    const sharedWith = Object.entries(get(outputs)).filter(([id, a]) => id !== outputId && !a.stageOutput && !(a as any).isKeyOutput && a.style === styleId)
    if (styleId && get(styles)[styleId] && !sharedWith.length) return styleId

    const newStyleId = uid()
    const base = clone(get(styles)[styleId] || {})
    styles.update((a) => {
        a[newStyleId] = { ...base, name: `Aparência - ${output.name || "Tela"}` }
        return a
    })
    outputs.update((a) => {
        a[outputId].style = newStyleId
        return a
    })
    return newStyleId
}

// split shared styles (keeps the first screen on the original style)
export function ensureOwnStyles() {
    const seen = new Set<string>()
    Object.entries(get(outputs))
        .filter(([_id, a]) => !a.stageOutput && !(a as any).isKeyOutput)
        .forEach(([id, a]) => {
            const styleId = a.style || ""
            if (styleId && get(styles)[styleId] && !seen.has(styleId)) {
                seen.add(styleId)
                return
            }
            seen.add(ensureOwnStyle(id))
        })
}

export function setOutputStyleValue(outputId: string, key: string, value: any) {
    const styleId = ensureOwnStyle(outputId)
    if (!styleId) return

    styles.update((a) => {
        if (value === "" || value === null || value === undefined) delete a[styleId][key]
        else a[styleId][key] = value
        return a
    })
}

export function toggleOutputLayer(outputId: string, layer: string) {
    const layers = getOutputLayers(outputId)
    const newLayers = layers.includes(layer) ? layers.filter((a) => a !== layer) : [...layers, layer]
    setOutputStyleValue(outputId, "layers", newLayers)
}
