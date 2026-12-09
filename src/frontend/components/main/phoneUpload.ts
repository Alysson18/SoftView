import { get, writable } from "svelte/store"
import { mediaFolders } from "../../stores"
import { newToast } from "../../utils/common"
import { history } from "../helpers/history"

// SoftView: files received from "Enviar do celular" (this session)
export const phoneUploads = writable<{ path: string; name: string; time: number }[]>([])
export const phoneUploadServer = writable<{ port: number; token: string; folder: string } | null>(null)

export function phoneFileReceived(data: { path: string; name: string }) {
    phoneUploads.update((a) => [{ ...data, time: Date.now() }, ...a].slice(0, 50))
    newToast(`Recebido do celular: ${data.name}`)
}

// show the destination folder in the Media tab
export function ensurePhoneMediaFolder(path: string) {
    if (!path) return
    const exists = Object.values(get(mediaFolders)).find((a) => a.path === path)
    if (exists) return
    history({ id: "UPDATE", newData: { data: { name: "Do celular", icon: "folder", path } }, location: { page: "drawer", id: "category_media" } })
}
