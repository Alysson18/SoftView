import { get } from "svelte/store"
import { activePopup, alertUpdates, isDev, popupData, special } from "./../stores"
import { newToast } from "./common"

interface UpdateData {
    latestVersion: string
    changelog: string
    hasUpdate: boolean
}

export async function getUpdateData(currentVersion: string, includeBeta: boolean): Promise<UpdateData> {
    const response = await fetch("https://api.github.com/repos/Alysson18/SoftView/releases")
    const data = await response.json()

    const latestAll = data.filter((a: any) => a.draft === false)[0]
    const latestRelease = data.filter((a: any) => a.draft === false && a.prerelease === false)[0]

    const latestVersionAll = latestAll?.tag_name?.slice(1) || ""
    const latestVersionStable = latestRelease?.tag_name?.slice(1) || latestVersionAll
    const latestVersion = includeBeta ? latestVersionAll : latestVersionStable
    const changelog = includeBeta ? latestAll?.body || "" : latestRelease?.body || latestAll?.body || ""

    return {
        latestVersion,
        changelog,
        hasUpdate: !!latestVersion && currentVersion !== latestVersion
    }
}

export function checkForUpdates(currentVersion: string) {
    // SoftView: don't offer FreeShow updates
    if (currentVersion) return
    if (get(isDev) || get(alertUpdates) === false) return
    const includeBeta = currentVersion.includes("-beta") || get(special).betaVersionAlert

    getUpdateData(currentVersion, includeBeta)
        .then(({ latestVersion, changelog, hasUpdate }) => {
            if (get(activePopup) !== null) return
            if (!hasUpdate) return

            popupData.set({ changelog, latestVersion })
            activePopup.set("new_update")
        })
        .catch((error) => {
            console.warn(error)
        })
}

// SoftView: automatic updates (electron-updater, GitHub Releases of Alysson18/SoftView)
const appStartedAt = Date.now()
export function softviewUpdate(data: { state: "downloading" | "ready"; version: string; notes?: string }) {
    if (data.state !== "ready") return

    newToast(`SoftView ${data.version} baixado: será instalado quando o app for fechado`)

    // only ask right after opening the app, never in the middle of a service
    const justOpened = Date.now() - appStartedAt < 5 * 60 * 1000
    if (!justOpened || get(activePopup) !== null) return

    popupData.set({ softview: true, latestVersion: data.version, changelog: data.notes || "" })
    activePopup.set("new_update")
}
