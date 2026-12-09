import { get } from "svelte/store"
import { uid } from "uid"
import { obsData, outputs, special, styles } from "../../stores"
import { newToast } from "../../utils/common"
import { connectToOBS } from "../../utils/obsTalk"
import { clone } from "../helpers/array"
import { ensureOwnStyle, getScreenGroupIds } from "./screenGroups"

// SoftView: "Aparências" (like ProPresenter Looks) - a saved set of what each screen shows (Louvor, Ofertas, Palavra...)

// style values saved per audience screen
export const LOOK_STYLE_KEYS = ["layers", "hideVideos", "hideImages", "template", "templateScripture", "lines", "background", "fit"]

export interface Look {
    name: string
    screens: { [outputId: string]: { [key: string]: any } }
    stage: { [outputId: string]: string } // stage layout id
    obsScene?: string // SoftView: OBS scene switched to when this look is applied
}

export function getLooks(specialData = get(special)): { [id: string]: Look } {
    return specialData?.looks || {}
}

function setLooks(updater: (looks: { [id: string]: Look }) => void, activeId?: string | null) {
    special.update((a) => {
        const looks = clone(a.looks || {})
        updater(looks)
        a.looks = looks
        if (activeId !== undefined) a.activeLook = activeId
        return a
    })
}

// current state of every screen
function captureLook(name: string): Look {
    const look: Look = { name, screens: {}, stage: {} }

    getScreenGroupIds("public").forEach((outputId) => {
        const style = get(styles)[get(outputs)[outputId]?.style || ""] || {}
        const values: { [key: string]: any } = {}
        LOOK_STYLE_KEYS.forEach((key) => {
            if (style[key] !== undefined) values[key] = clone(style[key])
        })
        look.screens[outputId] = values
    })
    getScreenGroupIds("stage").forEach((outputId) => {
        const layout = get(outputs)[outputId]?.stageOutput
        if (layout) look.stage[outputId] = layout
    })

    return look
}

export function createLook(name: string) {
    const id = uid()
    const look = captureLook(name || "Nova aparência")
    setLooks((looks) => (looks[id] = look), id)
    return id
}

// save the current screens into an existing look
export function updateLook(id: string) {
    const current = getLooks()[id]
    if (!current) return
    setLooks((looks) => (looks[id] = { ...captureLook(current.name), ...(current.obsScene ? { obsScene: current.obsScene } : {}) }))
    newToast(`Aparência "${current.name}" atualizada`)
}

export function renameLook(id: string, name: string) {
    setLooks((looks) => {
        if (looks[id]) looks[id].name = name || looks[id].name
    })
}

// SoftView: OBS scene linked to a look ("" = none)
export function setLookObsScene(id: string, scene: string) {
    setLooks((looks) => {
        if (!looks[id]) return
        if (scene) looks[id].obsScene = scene
        else delete looks[id].obsScene
    })
}

async function switchObsScene(look: Look) {
    const scene = look.obsScene
    const data = get(obsData)
    if (!scene || !data.enabled || data.autoSceneOnLook === false) return

    try {
        const obs = await connectToOBS()
        if (!obs.isConnected) {
            newToast(`OBS não conectado: a cena "${scene}" não foi trocada`)
            return
        }
        obs.call("SetCurrentProgramScene", { sceneName: scene })
        newToast(`Aparência "${look.name}" · OBS → ${scene}`)
    } catch (err) {
        console.error("OBS scene switch failed", err)
        newToast(`OBS não conectado: a cena "${scene}" não foi trocada`)
    }
}

export function deleteLook(id: string) {
    const activeId = get(special).activeLook === id ? null : undefined
    setLooks((looks) => delete looks[id], activeId)
}

export function applyLook(id: string) {
    const look = getLooks()[id]
    if (!look) return

    Object.entries(look.screens || {}).forEach(([outputId, values]) => {
        if (!get(outputs)[outputId]) return
        const styleId = ensureOwnStyle(outputId)
        if (!styleId) return

        styles.update((a) => {
            LOOK_STYLE_KEYS.forEach((key) => {
                if (values[key] === undefined) delete a[styleId][key]
                else a[styleId][key] = clone(values[key])
            })
            return a
        })
    })

    outputs.update((a) => {
        Object.entries(look.stage || {}).forEach(([outputId, layoutId]) => {
            if (a[outputId] && layoutId) a[outputId].stageOutput = layoutId
        })
        return a
    })

    special.update((a) => ({ ...a, activeLook: id }))

    switchObsScene(look)
}

// for automations: by id or name
export function applyLookByIdOrName(value: string) {
    const looks = getLooks()
    if (looks[value]) return applyLook(value)
    const found = Object.entries(looks).find(([_id, look]) => look.name.toLowerCase() === (value || "").toLowerCase())
    if (found) applyLook(found[0])
}
