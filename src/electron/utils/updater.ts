// SoftView: automatic updates from the GitHub Releases of Alysson18/SoftView
// - checks on startup and every few hours
// - downloads in the background
// - installs when the app is closed, or right away with "Reiniciar agora"
// Settings and data are kept (same appId, user data folders are not touched by the installer).

import { autoUpdater } from "electron-updater"
import { isProd } from ".."
import { ToMain } from "../../types/IPC/ToMain"
import { sendToMain } from "../IPC/main"
import { saveAndClose } from "./close"

const CHECK_INTERVAL = 4 * 60 * 60 * 1000 // 4 hours

let started = false
let downloadedVersion = ""
let restartAfterQuit = false

export default function checkForUpdates() {
    if (!isProd || started) return
    started = true

    autoUpdater.autoDownload = true
    autoUpdater.autoInstallOnAppQuit = true
    autoUpdater.allowPrerelease = false
    autoUpdater.allowDowngrade = false

    autoUpdater.on("update-available", (info) => {
        console.info("SoftView update available:", info.version)
        sendToMain(ToMain.SOFTVIEW_UPDATE, { state: "downloading", version: info.version })
    })

    autoUpdater.on("update-downloaded", (info) => {
        if (downloadedVersion === info.version) return
        downloadedVersion = info.version
        console.info("SoftView update downloaded:", info.version)
        sendToMain(ToMain.SOFTVIEW_UPDATE, { state: "ready", version: info.version, notes: getNotes(info.releaseNotes) })
    })

    autoUpdater.on("error", (err) => {
        // offline, GitHub unavailable, no release yet... try again later
        console.warn("SoftView update error:", err?.message || err)
    })

    check()
    setInterval(check, CHECK_INTERVAL)
}

function check() {
    if (downloadedVersion) return
    autoUpdater.checkForUpdates().catch((err) => console.warn("SoftView update check failed:", err?.message || err))
}

function getNotes(notes: string | { note: string | null }[] | null | undefined): string {
    if (!notes) return ""
    if (typeof notes === "string") return notes
    return notes.map((a) => a.note || "").join("\n")
}

// "Reiniciar agora": save everything, close normally, then install and open the new version
export function installUpdateNow() {
    if (!downloadedVersion) return
    restartAfterQuit = true
    saveAndClose()
}

// called by the close flow instead of app.quit() (returns true if the installer was started)
export function quitAndInstallIfRequested(): boolean {
    if (!restartAfterQuit || !downloadedVersion) return false

    // silent install (keeps the installation folder) and open SoftView again afterwards
    autoUpdater.quitAndInstall(true, true)
    return true
}
