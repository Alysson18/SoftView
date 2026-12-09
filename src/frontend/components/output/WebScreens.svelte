<script lang="ts">
    import qrcode from "qrcode-generator"
    import { onMount } from "svelte"
    import { Main } from "../../../types/IPC/Main"
    import { AudioAnalyser } from "../../audio/audioAnalyser"
    import { requestMain, sendMain } from "../../IPC/main"
    import { disabledServers, maxConnections, outputs, ports, serverData } from "../../stores"
    import { keysToID, sortByName } from "../helpers/array"
    import { checkWindowCapture } from "../helpers/output"

    // SoftView: "virtual screens" opened in any browser on the same network (FreeShow OutputShow / StageShow servers)

    let ip = "localhost"
    onMount(async () => {
        ip = ((await requestMain(Main.IP)) || ["localhost"])[0]
    })

    const servers = [
        { id: "output_stream", title: "Tela do público no navegador", text: "Mostra exatamente o que está na tela escolhida (letras, mídia, vídeos), como uma tela virtual.", port: 5513, defaultOn: false },
        { id: "stage", title: "Palco no navegador", text: "Mostra um layout de palco (letra atual, próxima, relógio, cronômetros, mensagens). Escolha o layout pela página que abrir.", port: 5511, defaultOn: true }
    ]

    const isOn = (id: string, disabled: any) => (servers.find((a) => a.id === id)?.defaultOn ? disabled[id] !== true : disabled[id] === false)
    const urlOf = (id: string, currentIp: string, currentPorts: any) => `http://${currentIp}:${currentPorts[id] || servers.find((a) => a.id === id)?.port}`

    function qr(text: string) {
        const code = qrcode(0, "L")
        code.addData(text)
        code.make()
        return code.createDataURL(6, 8)
    }

    function toggle(id: string) {
        const value = !isOn(id, $disabledServers)
        disabledServers.update((a) => {
            a[id] = !value
            return a
        })

        sendMain(Main.START, { ports: $ports, max: $maxConnections, disabled: $disabledServers, data: $serverData })
        if (id === "output_stream") {
            if ($serverData?.output_stream?.outputId && !$outputs[$serverData.output_stream.outputId]) updateData("outputId", "")
            if (value) checkWindowCapture()
        }
    }

    function updateData(key: string, value: any) {
        serverData.update((a) => {
            if (!a.output_stream) a.output_stream = {}
            a.output_stream[key] = value
            return a
        })
        sendMain(Main.SERVER_DATA, $serverData)

        if (key === "sendAudio" && value) AudioAnalyser.recorderActivate()
        if (key === "outputId") checkWindowCapture()
    }

    $: publicOutputs = sortByName(keysToID($outputs).filter((a) => a.enabled && !a.stageOutput && !(a as any).isKeyOutput))

    let copied = ""
    function copy(text: string) {
        navigator.clipboard?.writeText(text)
        copied = text
        setTimeout(() => (copied = ""), 1500)
    }
</script>

<div class="web">
    <p class="hint">Abra o endereço (ou leia o QR code) em qualquer celular, tablet, smart TV ou computador <b>conectado na mesma rede Wi-Fi</b> deste computador.</p>

    {#each servers as server}
        {@const on = isOn(server.id, $disabledServers)}
        {@const url = urlOf(server.id, ip, $ports)}
        <section class:on>
            <div class="info">
                <div class="row">
                    <button class="sw" class:on title={on ? "Desligar" : "Ligar"} on:click={() => toggle(server.id)} />
                    <h3>{server.title}</h3>
                </div>
                <p class="hint">{server.text}</p>

                {#if on}
                    <div class="row">
                        <code>{url}</code>
                        <button on:click={() => copy(url)}>{copied === url ? "Copiado ✓" : "Copiar"}</button>
                    </div>
                    {#if ip === "localhost"}
                        <p class="hint warn">Não encontrei o IP deste computador na rede. Verifique se ele está conectado ao Wi-Fi ou cabo.</p>
                    {/if}

                    {#if server.id === "output_stream"}
                        <div class="fgrid">
                            <label for="webOutput">Tela transmitida</label>
                            <select id="webOutput" value={$serverData?.output_stream?.outputId || ""} on:change={(e) => updateData("outputId", e.currentTarget.value)}>
                                <option value="">Primeira tela do público</option>
                                {#each publicOutputs as output}
                                    <option value={output.id}>{output.name || "Tela"}</option>
                                {/each}
                            </select>

                            <span class="lbl">Enviar áudio</span>
                            <button class="sw" class:on={!!$serverData?.output_stream?.sendAudio} on:click={() => updateData("sendAudio", !$serverData?.output_stream?.sendAudio)} />
                        </div>
                    {/if}
                {/if}
            </div>

            {#if on && ip !== "localhost"}
                <img class="qr" src={qr(url)} alt="QR code {url}" />
            {/if}
        </section>
    {/each}
</div>

<style>
    .web {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }
    section {
        display: flex;
        gap: 16px;
        align-items: flex-start;
        background-color: var(--primary-darker);
        border: 1px solid #333;
        border-radius: 6px;
        padding: 12px 16px 14px;
    }
    section.on {
        border-color: var(--secondary);
    }
    .info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    h3 {
        font-size: 1em;
    }
    .row {
        display: flex;
        align-items: center;
        gap: 8px;
    }
    code {
        font-size: 1.15em;
        font-weight: 700;
        color: var(--secondary);
        user-select: all;
    }
    .qr {
        width: 150px;
        height: 150px;
        border-radius: 6px;
        background-color: #fff;
        padding: 6px;
    }
    .hint {
        opacity: 0.6;
        font-size: 0.9em;
    }
    .hint.warn {
        color: #ffd60a;
        opacity: 0.9;
    }
    .fgrid {
        display: grid;
        grid-template-columns: 130px 1fr;
        gap: 8px 12px;
        align-items: center;
        margin-top: 4px;
        max-width: 420px;
    }
    .fgrid label,
    .fgrid .lbl {
        opacity: 0.65;
    }
    .fgrid .sw {
        justify-self: start;
    }
    button {
        background-color: var(--primary-lighter);
        border: 1px solid #444;
        border-radius: 4px;
        color: var(--text);
        padding: 4px 10px;
        font-family: inherit;
        cursor: pointer;
    }
    select {
        background-color: var(--primary-darkest);
        color: var(--text);
        border: 1px solid #3a3a3a;
        border-radius: 4px;
        padding: 5px 8px;
        font-family: inherit;
    }
    .sw {
        width: 34px;
        min-width: 34px;
        height: 19px;
        padding: 0;
        border: none;
        border-radius: 10px;
        background-color: #555;
        position: relative;
    }
    .sw::after {
        content: "";
        position: absolute;
        top: 2px;
        left: 2px;
        width: 15px;
        height: 15px;
        border-radius: 50%;
        background-color: #ddd;
        transition: 0.15s;
    }
    .sw.on {
        background-color: #30d158;
    }
    .sw.on::after {
        left: 17px;
        background-color: #fff;
    }
</style>
