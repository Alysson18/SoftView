import { get } from "svelte/store"
import { uid } from "uid"
import type { Overlay } from "../../../types/Show"
import { outputs, overlays, stageShows, variables } from "../../stores"
import { setOutput } from "../helpers/output"
import { getVariableNameId } from "../helpers/showActions"

// Messages are built on existing features:
// - a text variable holds the message text (dynamic value "{$name}")
// - public screen: an overlay with a scrolling ticker that shows the variable
// - stage: a text item added to the stage layouts that shows the variable

export const PUBLIC_MESSAGE_VARIABLE = "Mensagem Telao"
export const STAGE_MESSAGE_VARIABLE = "Mensagem Palco"
export const PUBLIC_MESSAGE_OVERLAY = "softview_public_message"
const STAGE_MESSAGE_ITEM = "softview_stage_message"

function getVariableId(name: string) {
    const nameId = getVariableNameId(name)
    return Object.keys(get(variables)).find((id) => getVariableNameId(get(variables)[id]?.name) === nameId) || ""
}

export function getMessageText(name: string, _updater: any = null) {
    return get(variables)[getVariableId(name)]?.text || ""
}

function setMessageText(name: string, text: string) {
    variables.update((a) => {
        let id = getVariableId(name)
        if (!id) {
            id = uid()
            a[id] = { name, type: "text", text: "", enabled: true }
        }

        a[id].text = text
        a[id].enabled = true
        return a
    })
}

// PUBLIC

function ensurePublicOverlay() {
    if (get(overlays)[PUBLIC_MESSAGE_OVERLAY]) return

    const overlay: Overlay = {
        name: "Mensagem no telão",
        color: "#c62828",
        category: null,
        items: [
            {
                type: "text",
                style: "top:960px;left:0px;height:120px;width:1920px;background-color:#c62828;",
                align: "align-items:center;",
                scrolling: { type: "right_left", speed: 15 },
                lines: [{ align: "", text: [{ value: `{$${getVariableNameId(PUBLIC_MESSAGE_VARIABLE)}}`, style: "font-size:56px;font-weight:600;color:#ffffff;" }] }]
            }
        ]
    }

    overlays.update((a) => {
        a[PUBLIC_MESSAGE_OVERLAY] = overlay
        return a
    })
}

export function isPublicMessageShown(_updater: any = null) {
    return Object.values(get(outputs)).some((output) => output.out?.overlays?.includes(PUBLIC_MESSAGE_OVERLAY))
}

export function showPublicMessage(text: string) {
    text = text.trim()
    if (!text) return hidePublicMessage()

    setMessageText(PUBLIC_MESSAGE_VARIABLE, text)
    ensurePublicOverlay()
    if (!isPublicMessageShown()) setOutput("overlays", PUBLIC_MESSAGE_OVERLAY, false, "", true)
}

export function hidePublicMessage() {
    if (isPublicMessageShown()) setOutput("overlays", PUBLIC_MESSAGE_OVERLAY, true)
}

// STAGE

// the message box is only added when the user asks for it (button in the Mensagens tab)
export function hasStageMessageItem(layouts = get(stageShows)) {
    return Object.values(layouts).some((layout) => !!layout?.items?.[STAGE_MESSAGE_ITEM])
}

export function addStageMessageItem() {
    const itemValue = `{$${getVariableNameId(STAGE_MESSAGE_VARIABLE)}}`

    stageShows.update((a) => {
        Object.values(a).forEach((layout) => {
            if (!layout?.items || layout.items[STAGE_MESSAGE_ITEM]) return

            layout.items[STAGE_MESSAGE_ITEM] = {
                type: "text",
                style: "top:0px;left:0px;height:110px;width:1920px;",
                align: "",
                lines: [{ align: "text-align:center;", text: [{ value: itemValue, style: "font-size:64px;font-weight:800;color:#ffd60a;" }] }]
            }
        })

        return a
    })
}

export function sendStageMessage(text: string) {
    setMessageText(STAGE_MESSAGE_VARIABLE, text.trim())
}
