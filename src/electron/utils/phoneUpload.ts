// SoftView: "Enviar do celular" - a small web page (same Wi-Fi) to send photos/videos straight to a media folder

import express from "express"
import fs from "fs"
import http from "http"
import path from "path"
import { ToMain } from "../../types/IPC/ToMain"
import { imageExtensions, videoExtensions } from "../data/media"
import { sendToMain } from "../IPC/main"

const DEFAULT_PORT = 5515
const allowedExtensions = [...imageExtensions, ...videoExtensions]

let server: http.Server | null = null
let currentToken = ""
let currentFolder = ""
let currentPort = DEFAULT_PORT

export function startPhoneUpload(data: { folder: string; port?: number }): { ok: boolean; port: number; token: string; folder: string; error?: string } {
    const folder = data?.folder || ""
    if (!folder) return { ok: false, port: currentPort, token: "", folder, error: "Pasta de destino não definida" }

    try {
        fs.mkdirSync(folder, { recursive: true })
    } catch (err: any) {
        return { ok: false, port: currentPort, token: "", folder, error: `Não foi possível criar a pasta: ${err?.message || err}` }
    }

    currentFolder = folder
    if (server) return { ok: true, port: currentPort, token: currentToken, folder }

    currentPort = data.port || DEFAULT_PORT
    currentToken = Math.random().toString(36).slice(2, 8)

    const app = express()
    app.get("/", (req, res) => {
        if (req.query.t !== currentToken) res.status(403).send(pageHtml(false))
        else res.send(pageHtml(true))
    })
    app.post("/upload", (req, res) => receiveFile(req, res))

    server = http.createServer(app)
    server.on("error", (err: any) => {
        console.error("[Phone upload]", err)
        sendToMain(ToMain.TOAST, `Enviar do celular: ${err?.code === "EADDRINUSE" ? `a porta ${currentPort} já está em uso` : err?.message || err}`)
        server = null
    })
    server.listen(currentPort)

    return { ok: true, port: currentPort, token: currentToken, folder }
}

export function stopPhoneUpload() {
    server?.close()
    server = null
    currentToken = ""
}

function receiveFile(req: express.Request, res: express.Response): void {
    if (req.headers["x-token"] !== currentToken) {
        res.status(403).json({ error: "Código inválido" })
        return
    }

    const originalName = safeName(decodeURIComponent(String(req.headers["x-file-name"] || "")))
    const extension = path.extname(originalName).slice(1).toLowerCase()
    if (!originalName || !allowedExtensions.includes(extension)) {
        res.status(415).json({ error: "Tipo de arquivo não permitido (apenas fotos e vídeos)" })
        return
    }

    const filePath = uniquePath(path.join(currentFolder, originalName))
    const tempPath = filePath + ".part"
    const stream = fs.createWriteStream(tempPath)

    req.pipe(stream)
    stream.on("finish", () => {
        try {
            fs.renameSync(tempPath, filePath)
        } catch (err: any) {
            res.status(500).json({ error: String(err?.message || err) })
            return
        }
        sendToMain(ToMain.PHONE_UPLOAD_FILE, { path: filePath, name: path.basename(filePath) })
        res.json({ ok: true, name: path.basename(filePath) })
    })
    const fail = (err: any) => {
        stream.destroy()
        fs.rm(tempPath, { force: true }, () => {})
        if (!res.headersSent) res.status(500).json({ error: String(err?.message || err) })
    }
    stream.on("error", fail)
    req.on("aborted", () => fail("Envio cancelado"))
}

function safeName(name: string) {
    const base = path.basename(name).replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").trim()
    return base.slice(-150)
}

function uniquePath(filePath: string) {
    if (!fs.existsSync(filePath)) return filePath
    const dir = path.dirname(filePath)
    const ext = path.extname(filePath)
    const name = path.basename(filePath, ext)
    let i = 2
    while (fs.existsSync(path.join(dir, `${name} (${i})${ext}`))) i++
    return path.join(dir, `${name} (${i})${ext}`)
}

function pageHtml(valid: boolean) {
    return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Enviar para o SoftView</title>
<style>
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #191923; color: #f0f0ff; padding: 20px 16px 40px; }
h1 { font-size: 1.5em; margin: 6px 0 4px; color: #2ecc40; }
p { opacity: .75; margin: 4px 0 18px; line-height: 1.4; }
label.pick { display: block; text-align: center; background: #2ecc40; color: #0b1a0d; font-weight: 700; font-size: 1.15em; padding: 18px; border-radius: 12px; cursor: pointer; }
input[type=file] { display: none; }
.list { margin-top: 18px; display: flex; flex-direction: column; gap: 10px; }
.item { background: #242832; border-radius: 10px; padding: 10px 12px; }
.name { font-size: .95em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bar { height: 6px; background: #12121c; border-radius: 3px; margin-top: 8px; overflow: hidden; }
.bar div { height: 100%; width: 0; background: #2ecc40; transition: width .2s; }
.state { font-size: .8em; opacity: .7; margin-top: 4px; }
.ok .state { color: #2ecc40; opacity: 1; }
.err .state { color: #ff6b6b; opacity: 1; }
</style>
</head>
<body>
${
    valid
        ? `<h1>SoftView</h1>
<p>Escolha fotos ou vídeos. Eles vão direto para a pasta de mídia do computador.</p>
<label class="pick">Escolher fotos e vídeos<input id="files" type="file" accept="image/*,video/*" multiple /></label>
<div class="list" id="list"></div>
<script>
const token = new URLSearchParams(location.search).get("t") || ""
const list = document.getElementById("list")
document.getElementById("files").addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || [])
    e.target.value = ""
    for (const file of files) await send(file)
})
function send(file) {
    return new Promise((resolve) => {
        const item = document.createElement("div")
        item.className = "item"
        item.innerHTML = '<div class="name"></div><div class="bar"><div></div></div><div class="state">Enviando…</div>'
        item.querySelector(".name").textContent = file.name
        list.prepend(item)
        const bar = item.querySelector(".bar div")
        const state = item.querySelector(".state")
        const xhr = new XMLHttpRequest()
        xhr.open("POST", "/upload")
        xhr.setRequestHeader("x-token", token)
        xhr.setRequestHeader("x-file-name", encodeURIComponent(file.name))
        xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) bar.style.width = Math.round((ev.loaded / ev.total) * 100) + "%" }
        xhr.onload = () => {
            let msg = ""
            try { msg = JSON.parse(xhr.responseText).error || "" } catch {}
            if (xhr.status === 200) { item.classList.add("ok"); bar.style.width = "100%"; state.textContent = "Enviado ✓" }
            else { item.classList.add("err"); state.textContent = msg || "Erro ao enviar" }
            resolve()
        }
        xhr.onerror = () => { item.classList.add("err"); state.textContent = "Sem conexão com o computador"; resolve() }
        xhr.send(file)
    })
}
</script>`
        : `<h1>SoftView</h1><p>Link inválido ou expirado. Leia o QR code novamente na tela do computador.</p>`
}
</body>
</html>`
}
