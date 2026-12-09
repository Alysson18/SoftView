// SoftView: import PowerPoint slides as images (keeps fonts, colors, backgrounds exactly as designed)
// Uses the installed Microsoft PowerPoint (Windows COM) to export every slide as a PNG.

import { execFile } from "child_process"
import fs from "fs"
import os from "os"
import path from "path"
import { ToMain } from "../../../types/IPC/ToMain"
import { sendToMain } from "../../IPC/main"
import { createFolder, getDataFolderPath, sanitizeFileName } from "../../utils/files"

const EXPORT_WIDTH = 1920

const script = `param([string]$InFile, [string]$OutDir, [int]$Width)
$ErrorActionPreference = "Stop"
$ppt = New-Object -ComObject PowerPoint.Application
$wasOpen = $ppt.Presentations.Count -gt 0
# ReadOnly = msoTrue, Untitled = msoFalse, WithWindow = msoFalse
$pres = $ppt.Presentations.Open($InFile, -1, 0, 0)
try {
    $height = [int]($Width * $pres.PageSetup.SlideHeight / $pres.PageSetup.SlideWidth)
    $i = 0
    foreach ($slide in $pres.Slides) {
        $i++
        if ($slide.SlideShowTransition.Hidden -eq -1) { continue }
        $slide.Export((Join-Path $OutDir ("{0:D3}.png" -f $i)), "PNG", $Width, $height)
    }
} finally {
    $pres.Close()
    if (-not $wasOpen) { $ppt.Quit() }
}
Write-Output "OK"
`

function runExport(filePath: string, outDir: string): Promise<string> {
    const scriptPath = path.join(os.tmpdir(), "softview_ppt_export.ps1")
    fs.writeFileSync(scriptPath, "﻿" + script, "utf8")

    return new Promise((resolve) => {
        execFile("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", scriptPath, filePath, outDir, String(EXPORT_WIDTH)], { windowsHide: true, timeout: 10 * 60 * 1000 }, (err, stdout, stderr) => {
            if (err) resolve(String(stderr || err.message || err))
            else resolve(stdout.includes("OK") ? "" : String(stderr || stdout))
        })
    })
}

export async function pptToImages(files: string[]) {
    if (process.platform !== "win32") {
        sendToMain(ToMain.ALERT, "A importação de PowerPoint como imagens precisa do Microsoft PowerPoint no Windows. Exporte a apresentação como PDF e importe o PDF.")
        return
    }

    for (const filePath of files) {
        const name = path.basename(filePath, path.extname(filePath))
        sendToMain(ToMain.TOAST, `Convertendo "${name}" (PowerPoint → imagens)…`)

        // unique folder so an older import of the same file keeps its images
        const baseDir = getDataFolderPath("imports", "PowerPoint")
        const outDir = createFolder(path.join(baseDir, `${sanitizeFileName(name)}_${Date.now().toString(36)}`))

        const error = await runExport(path.resolve(filePath), outDir)
        const images = fs.existsSync(outDir)
            ? fs
                  .readdirSync(outDir)
                  .filter((a) => a.toLowerCase().endsWith(".png"))
                  .sort()
                  .map((a) => path.join(outDir, a))
            : []

        if (!images.length) {
            const noPowerPoint = /ComObject|80040154|class not registered|classe não registrada/i.test(error)
            sendToMain(ToMain.ALERT, noPowerPoint ? "O Microsoft PowerPoint não foi encontrado neste computador. Exporte a apresentação como PDF e importe o PDF." : `Não foi possível converter "${name}": ${error.slice(0, 300)}`)
            continue
        }

        sendToMain(ToMain.IMAGES_TO_SHOW, { images, name, category: "presentation" })
    }
}
