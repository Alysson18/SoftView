<script lang="ts">
    import qrcode from "qrcode-generator"
    import { onMount } from "svelte"
    import { Main } from "../../../types/IPC/Main"
    import { requestMain, sendMain } from "../../IPC/main"
    import { activeDrawerTab, dataPath, drawer, drawerTabsData, mediaFolders } from "../../stores"
    import { ensurePhoneMediaFolder, phoneUploads, phoneUploadServer } from "./phoneUpload"
    import { softModal } from "./softModal"

    // SoftView: send photos/videos from a phone on the same Wi-Fi (no extra app)

    let ip = "localhost"
    let error = ""
    let starting = false

    $: separator = ($dataPath || "").includes("/") && !($dataPath || "").includes("\\") ? "/" : "\\"
    $: folder = $dataPath ? `${$dataPath}${separator}Mídias do celular` : ""
    $: url = $phoneUploadServer ? `http://${ip}:${$phoneUploadServer.port}/?t=${$phoneUploadServer.token}` : ""
    $: qr = url && ip !== "localhost" ? makeQr(url) : ""

    onMount(async () => {
        ip = ((await requestMain(Main.IP)) || ["localhost"])[0]
        if (!$phoneUploadServer) start()
    })

    async function start() {
        if (!folder || starting) return
        starting = true
        error = ""
        const result = await requestMain(Main.PHONE_UPLOAD_START, { folder })
        starting = false
        if (!result?.ok) {
            error = result?.error || "Não foi possível iniciar o envio"
            return
        }
        phoneUploadServer.set({ port: result.port, token: result.token, folder: result.folder })
        ensurePhoneMediaFolder(result.folder)
    }

    function stop() {
        sendMain(Main.PHONE_UPLOAD_STOP)
        phoneUploadServer.set(null)
    }

    function makeQr(text: string) {
        const code = qrcode(0, "M")
        code.addData(text)
        code.make()
        return code.createDataURL(7, 8)
    }

    function openMediaFolder() {
        const id = Object.entries($mediaFolders).find(([_id, a]) => a.path === $phoneUploadServer?.folder)?.[0]
        if (!id) return
        softModal.set(null)
        activeDrawerTab.set("media")
        drawer.set({ height: Math.max($drawer.height, 300), stored: null })
        drawerTabsData.update((a) => {
            a.media = { ...(a.media || { enabled: true }), activeSubTab: id }
            return a
        })
    }

    const timeText = (time: number) => new Date(time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
</script>

<div class="phone">
    <div class="left">
        {#if $phoneUploadServer}
            {#if qr}
                <img class="qr" src={qr} alt="QR code" />
            {:else}
                <div class="noqr">Sem IP na rede.<br />Conecte o computador ao Wi-Fi.</div>
            {/if}
            <code>{url}</code>
            <button class="off" on:click={stop}>Desligar envio</button>
        {:else}
            <div class="noqr">Envio desligado</div>
            <button class="or" disabled={starting} on:click={start}>{starting ? "Ligando…" : "Ligar envio do celular"}</button>
        {/if}
        {#if error}<p class="err">{error}</p>{/if}
    </div>

    <div class="right">
        <h3>Como enviar</h3>
        <ol>
            <li>Conecte o celular no <b>mesmo Wi-Fi</b> deste computador.</li>
            <li>Abra a <b>câmera</b> do iPhone/Android e aponte para o QR code.</li>
            <li>Toque em <b>Escolher fotos e vídeos</b> e selecione os arquivos.</li>
            <li>Eles aparecem em <b>Mídia → Do celular</b>, prontos para usar.</li>
        </ol>
        <p class="hint">Pasta: {$phoneUploadServer?.folder || folder}</p>

        <div class="recv">
            <div class="lt">
                Recebidos agora
                <span style="flex: 1;"></span>
                {#if $phoneUploads.length}<button class="link" on:click={openMediaFolder}>Abrir na aba Mídia</button>{/if}
            </div>
            {#each $phoneUploads as file (file.path + file.time)}
                <div class="file">
                    <span class="name">{file.name}</span>
                    <small>{timeText(file.time)}</small>
                </div>
            {:else}
                <p class="hint">Nada recebido ainda.</p>
            {/each}
        </div>
    </div>
</div>

<style>
    .phone {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: 300px 1fr;
    }
    .left {
        border-inline-end: 1px solid #0c0c0c;
        background-color: var(--primary-darker);
        padding: 18px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
    }
    .qr {
        width: 230px;
        height: 230px;
        background-color: #fff;
        border-radius: 8px;
        padding: 6px;
    }
    .noqr {
        width: 230px;
        height: 230px;
        display: grid;
        place-items: center;
        text-align: center;
        border: 1px dashed #444;
        border-radius: 8px;
        opacity: 0.6;
    }
    code {
        font-size: 0.85em;
        color: var(--secondary);
        word-break: break-all;
        text-align: center;
        user-select: all;
    }
    .right {
        padding: 18px 22px;
        overflow: auto;
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
    h3 {
        font-size: 1.05em;
    }
    ol {
        margin-inline-start: 18px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        line-height: 1.4;
    }
    .hint {
        opacity: 0.55;
        font-size: 0.9em;
        word-break: break-all;
    }
    .err {
        color: #ff6b6b;
        text-align: center;
    }
    .recv {
        margin-top: 10px;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
    .lt {
        display: flex;
        align-items: center;
        font-size: 0.8em;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        opacity: 0.7;
        margin-bottom: 4px;
    }
    .file {
        display: flex;
        gap: 8px;
        padding: 6px 10px;
        background-color: var(--primary-darker);
        border-radius: 4px;
        border-inline-start: 2px solid #30d158;
    }
    .file .name {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .file small {
        opacity: 0.55;
    }
    button {
        background-color: var(--primary-lighter);
        border: 1px solid #444;
        border-radius: 4px;
        color: var(--text);
        padding: 7px 14px;
        font-family: inherit;
        cursor: pointer;
    }
    button.or {
        background-color: var(--secondary);
        border-color: var(--secondary);
        color: var(--secondary-text);
        font-weight: 600;
    }
    button.off:hover {
        background-color: #4a2020;
        border-color: #7a3030;
    }
    button.link {
        background: none;
        border: none;
        text-decoration: underline;
        padding: 0;
        text-transform: none;
        letter-spacing: 0;
        font-weight: normal;
    }
    button:disabled {
        opacity: 0.5;
    }
</style>
