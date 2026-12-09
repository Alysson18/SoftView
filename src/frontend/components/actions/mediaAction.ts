import { get } from "svelte/store"
import { media, outLocked, styles } from "../../stores"
import { getExtension, getMediaLayerType, getMediaStyle, getMediaType } from "../helpers/media"
import { getAllActiveOutputs, setOutput } from "../helpers/output"
import { clearSlide } from "../output/clear"

export type API_media = {
    path: string
    name?: string
    loop?: boolean
    layer?: "background" | "foreground"
    muted?: boolean
    volume?: number // 0-100
    speed?: string
    fit?: string
    flipped?: boolean
    colors?: { [key: string]: number }
}

// color adjustments (percent / degrees), converted to a CSS filter
export const mediaColorKeys = [
    { key: "brightness", label: "Brilho (%)", min: 0, max: 200, css: (v: number) => `brightness(${v / 100})` },
    { key: "contrast", label: "Contraste (%)", min: 0, max: 200, css: (v: number) => `contrast(${v / 100})` },
    { key: "saturate", label: "Saturação (%)", min: 0, max: 300, css: (v: number) => `saturate(${v / 100})` },
    { key: "hue", label: "Matiz / tom de cor (°)", min: 0, max: 360, css: (v: number) => `hue-rotate(${v}deg)` },
    { key: "grayscale", label: "Preto e branco (%)", min: 0, max: 100, css: (v: number) => `grayscale(${v / 100})` },
    { key: "sepia", label: "Sépia (%)", min: 0, max: 100, css: (v: number) => `sepia(${v / 100})` },
    { key: "invert", label: "Inverter cores (%)", min: 0, max: 100, css: (v: number) => `invert(${v / 100})` },
    { key: "blur", label: "Desfoque (px)", min: 0, max: 50, css: (v: number) => `blur(${v}px)` },
    { key: "opacity", label: "Opacidade (%)", min: 0, max: 100, css: (v: number) => `opacity(${v / 100})` }
]
export const defaultMediaColors: { [key: string]: number } = { brightness: 100, contrast: 100, saturate: 100, hue: 0, grayscale: 0, sepia: 0, invert: 0, blur: 0, opacity: 100 }

export function getMediaColorFilter(colors: API_media["colors"]) {
    if (!colors) return ""
    return mediaColorKeys
        .filter(({ key }) => colors[key] !== undefined && colors[key] !== defaultMediaColors[key])
        .map(({ key, css }) => css(Number(colors[key])))
        .join(" ")
}

// play a video or show an image (same as clicking a media card), with the options chosen in the automation.
// videos don't loop by default so "video ending" actions can continue a sequence
export function startMedia(data: API_media) {
    if (!data?.path || get(outLocked)) return

    const path = data.path
    const type = getMediaType(getExtension(path))
    const mediaStyleBase = get(media)[path]
    const videoType = data.layer || getMediaLayerType(path, mediaStyleBase || null) || "background"
    const loop = type === "video" ? !!data.loop : false
    if (videoType === "foreground") clearSlide()

    getAllActiveOutputs().forEach((output) => {
        const mediaStyle: any = getMediaStyle(mediaStyleBase, get(styles)[output.style || ""])
        mediaStyle.videoType = videoType

        const colorFilter = getMediaColorFilter(data.colors)
        if (colorFilter) mediaStyle.filter = colorFilter
        if (data.fit) mediaStyle.fit = data.fit
        if (data.flipped !== undefined) mediaStyle.flipped = data.flipped
        if (data.speed) mediaStyle.speed = data.speed
        if (data.volume !== undefined) mediaStyle.volume = data.volume

        setOutput("background", { path, type, loop, muted: !!data.muted, startAt: 0, ...mediaStyle, ignoreLayer: videoType === "foreground" }, false, output.id)
    })
}

// short description for the automations list
export function describeMedia(data: API_media | undefined) {
    if (!data?.path) return "nenhum arquivo escolhido"
    const name = data.name || data.path.split(/[\\/]/).pop()
    const isVideo = getMediaType(getExtension(data.path)) === "video"
    const details: string[] = [data.layer === "foreground" ? "primeiro plano" : "segundo plano"]
    if (isVideo) details.push(data.loop ? "em loop" : "toca 1 vez")
    if (isVideo && data.muted) details.push("mudo")
    if (getMediaColorFilter(data.colors)) details.push("cores ajustadas")
    return `${name} (${details.join(", ")})`
}

// compare file paths from different sources (slashes / case)
export function isSamePath(a: string, b: string) {
    const normalize = (p: string) => decodeURIComponent(p || "").replaceAll("\\", "/").toLowerCase().trim()
    return normalize(a) === normalize(b)
}
