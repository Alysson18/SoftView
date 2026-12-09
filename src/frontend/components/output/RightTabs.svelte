<script lang="ts">
    import { onDestroy } from "svelte"
    import { activePopup, activeTimers, outputs, selected, stageShows, timers, variables } from "../../stores"
    import { deleteTimer, getCurrentTimerValue, playPauseGlobal, resetTimer } from "../drawer/timers/timers"
    import { keysToID, sortByName } from "../helpers/array"
    import { addStageMessageItem, getMessageText, hasStageMessageItem, hidePublicMessage, isPublicMessageShown, PUBLIC_MESSAGE_VARIABLE, sendStageMessage, showPublicMessage, STAGE_MESSAGE_VARIABLE } from "./messages"

    type Tab = "timers" | "messages"
    let active: Tab = "timers"

    // TIMERS

    let today = new Date()
    const interval = setInterval(() => (today = new Date()), 1000)
    onDestroy(() => clearInterval(interval))

    $: timerList = sortByName(keysToID($timers))

    function format(seconds: number) {
        const negative = seconds < 0
        seconds = Math.floor(Math.abs(seconds))
        const h = Math.floor(seconds / 3600)
        const m = Math.floor((seconds % 3600) / 60)
        const s = seconds % 60
        return (negative ? "-" : "") + (h ? h + ":" : "") + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0")
    }

    function timerValue(timer: any, _today: Date, _active: any[]) {
        return getCurrentTimerValue(timer, { id: timer.id }, today, $activeTimers)
    }
    function isPlaying(id: string, active: any[]) {
        return active.some((a) => a.id === id && !a.paused)
    }
    function timerClass(timer: any, value: number) {
        if (timer.type !== "counter" || (timer.end || 0) > (timer.start || 0)) return ""
        if (value <= 0) return "over"
        if (value <= 300) return "warn"
        return ""
    }
    // "Regressivo 05:00 → 00:00" / "Progressivo 00:00 → 10:00" / "Até 19:30"
    function timerDescription(timer: any) {
        if (timer.type === "counter") {
            const start = Number(timer.start ?? 300)
            const end = Number(timer.end ?? 0)
            return `${start > end ? "Regressivo" : "Progressivo"} ${format(start)} → ${format(end)}`
        }
        if (timer.type === "clock") return `Até as ${timer.time || "12:00"}`
        if (timer.type === "event") return "Até o evento"
        return timer.type
    }
    // 0-100% of the counter
    function timerProgress(timer: any, value: number) {
        if (timer.type !== "counter") return 0
        const start = Number(timer.start ?? 300)
        const end = Number(timer.end ?? 0)
        if (start === end) return 0
        return Math.max(0, Math.min(100, ((value - start) / (end - start)) * 100))
    }

    function newTimer() {
        selected.set({ id: null, data: [] })
        activePopup.set("timer")
    }
    function editTimer(id: string) {
        selected.set({ id: "timer", data: [{ id }] })
        activePopup.set("timer")
    }
    let confirmDelete = ""
    function removeTimer(id: string) {
        if (confirmDelete !== id) {
            confirmDelete = id
            setTimeout(() => {
                if (confirmDelete === id) confirmDelete = ""
            }, 2500)
            return
        }
        confirmDelete = ""
        deleteTimer(id)
    }

    // MESSAGES

    let publicText = getMessageText(PUBLIC_MESSAGE_VARIABLE)
    let stageText = getMessageText(STAGE_MESSAGE_VARIABLE)
    $: publicShown = isPublicMessageShown($outputs)
    $: stageShown = !!getMessageText(STAGE_MESSAGE_VARIABLE, $variables)

    const publicQuick = [
        ["Berçário", "Pais da criança nº __, favor comparecer ao berçário"],
        ["Veículo", "Veículo placa ___, favor retirar da garagem"],
        ["Wi-Fi", "Seja bem-vindo! Wi-Fi: ____ · senha: ____"]
    ]
    const stageQuick = [
        ["5 min", "Faltam 5 minutos"],
        ["Encerrar", "Por favor, encerrar"],
        ["Repetir refrão", "Repetir o refrão"],
        ["Ofertório", "Chamar o ofertório"]
    ]

</script>

<div class="rightTabs">
    <div class="tabs">
        <button class:on={active === "timers"} on:click={() => (active = "timers")}>Cronômetros</button>
        <button class:on={active === "messages"} on:click={() => (active = "messages")}>Mensagens</button>
    </div>

    <div class="content">
        {#if active === "timers"}
            {#each timerList as timer (timer.id)}
                {@const value = timerValue(timer, today, $activeTimers)}
                {@const playing = isPlaying(timer.id, $activeTimers)}
                <div class="tm">
                    <div class="v {timerClass(timer, value)}">{format(value)}</div>
                    <div class="n">
                        {timer.name || "—"}
                        <small>{timerDescription(timer)}</small>
                    </div>
                    {#if timer.type === "counter"}
                        <button class:run={playing} title={playing ? "Pausar" : "Iniciar"} on:click={() => playPauseGlobal(timer.id, timer)}>{playing ? "❚❚" : "▶"}</button>
                        <button title="Voltar ao início" on:click={() => resetTimer(timer.id)}>↺</button>
                    {/if}
                    <button title="Editar cronômetro" on:click={() => editTimer(timer.id)}>✎</button>
                    <button class="del" class:confirm={confirmDelete === timer.id} title={confirmDelete === timer.id ? "Clique de novo para excluir" : "Excluir cronômetro"} on:click={() => removeTimer(timer.id)}>{confirmDelete === timer.id ? "Excluir?" : "🗑"}</button>
                    {#if timer.type === "counter"}
                        <div class="bar"><div style="width: {timerProgress(timer, value)}%;"></div></div>
                    {/if}
                </div>
            {:else}
                <p class="empty">Nenhum cronômetro criado.</p>
            {/each}
            <button class="dashed" on:click={newTimer}>+ Novo cronômetro</button>
        {:else if active === "messages"}
            <div class="lbl">Mensagem no telão (público)</div>
            <div class="row">
                <input type="text" placeholder="Pais da criança nº …" bind:value={publicText} on:keydown={(e) => e.key === "Enter" && showPublicMessage(publicText)} />
                <button class="or" on:click={() => showPublicMessage(publicText)}>Exibir</button>
            </div>
            <div class="qb">
                {#each publicQuick as [name, text]}
                    <button on:click={() => (publicText = text)}>{name}</button>
                {/each}
                {#if publicShown}<button class="hide" on:click={hidePublicMessage}>Ocultar</button>{/if}
            </div>

            <div class="lbl" style="margin-top: 12px;">Mensagem para o palco</div>
            {#if !hasStageMessageItem($stageShows)}
                <p class="stageHint">Nenhum layout de palco tem o campo de mensagem. <button class="linkBtn" on:click={addStageMessageItem}>Adicionar campo</button></p>
            {/if}
            <div class="row">
                <input type="text" placeholder="Faltam 5 minutos" bind:value={stageText} on:keydown={(e) => e.key === "Enter" && sendStageMessage(stageText)} />
                <button class="or" on:click={() => sendStageMessage(stageText)}>Enviar</button>
            </div>
            <div class="qb">
                {#each stageQuick as [name, text]}
                    <button
                        on:click={() => {
                            stageText = text
                            sendStageMessage(text)
                        }}>{name}</button
                    >
                {/each}
                <button
                    class:hide={stageShown}
                    on:click={() => {
                        stageText = ""
                        sendStageMessage("")
                    }}>Ocultar</button
                >
            </div>
        {/if}
    </div>
</div>

<style>
    .rightTabs {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        border-top: 1px solid var(--primary-darkest);
    }

    .tabs {
        display: flex;
        gap: 2px;
        margin: 10px 10px 0;
        padding: 3px;
        border-radius: 8px;
        background-color: var(--primary-darkest);
        border: 1px solid rgb(255 255 255 / 0.06);
    }
    .tabs button {
        flex: 1 1 auto;
        min-width: 0;
        border: none;
        border-radius: 6px;
        background: none;
        color: var(--text);
        opacity: 0.65;
        padding: 6px 8px;
        font-size: 0.82em;
        font-weight: 500;
        font-family: inherit;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        cursor: pointer;
        transition:
            background-color 0.15s,
            opacity 0.15s;
    }
    .tabs button:hover:not(.on) {
        opacity: 0.9;
        background-color: rgb(255 255 255 / 0.05);
    }
    .tabs button.on {
        background-color: var(--secondary);
        color: var(--secondary-text);
        font-weight: 600;
        opacity: 1;
        box-shadow: 0 1px 3px rgb(0 0 0 / 0.4);
    }

    .stageHint {
        font-size: 0.8em;
        opacity: 0.6;
        margin: -2px 0 2px;
    }
    .content .linkBtn {
        background: none;
        border: none;
        padding: 0;
        text-decoration: underline;
        color: var(--secondary);
        font-size: 1em;
    }
    .content {
        flex: 1;
        overflow: auto;
        padding: 8px 10px 14px;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .content.noPadding {
        padding: 0;
        margin-top: 6px;
    }

    .content button {
        background-color: var(--primary-lighter);
        border: 1px solid #444;
        border-radius: 4px;
        color: var(--text);
        padding: 3px 9px;
        font-family: inherit;
        font-size: 0.85em;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .content button:hover {
        background-color: #3d3d3d;
    }
    .content button.or {
        background-color: var(--secondary);
        border-color: var(--secondary);
        color: var(--secondary-text);
        font-weight: 600;
    }
    .content button.hide {
        border-color: #7a3030;
        color: #ff8a80;
    }
    .content button.dashed {
        border-style: dashed;
        background: none;
    }

    .tm {
        display: flex;
        align-items: center;
        gap: 8px;
        background-color: var(--primary-darker);
        border: 1px solid #2e2e2e;
        border-radius: 5px;
        padding: 6px 8px;
        flex-wrap: wrap;
    }
    .tm .bar {
        flex-basis: 100%;
        height: 3px;
        background-color: #2e2e2e;
        border-radius: 2px;
        overflow: hidden;
    }
    .tm .bar div {
        height: 100%;
        background-color: var(--secondary);
        transition: width 0.9s linear;
    }
    .tm button.del {
        opacity: 0.6;
    }
    .tm button.del:hover {
        opacity: 1;
    }
    .tm button.del.confirm {
        opacity: 1;
        background-color: #8b1e1e;
        color: #fff;
        font-size: 0.8em;
    }
    .tm .v {
        font-size: 1.4em;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        min-width: 72px;
    }
    .tm .v.warn {
        color: #ffd60a;
    }
    .tm .v.over {
        color: #ff3b30;
    }
    .tm .n {
        flex: 1;
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .tm .n small {
        display: block;
        opacity: 0.5;
        font-size: 0.8em;
    }
    .tm button {
        background: none;
        padding: 2px 7px;
    }
    .tm button.run {
        color: #30d158;
        border-color: #2b5c37;
    }

    .lbl {
        font-size: 0.8em;
        opacity: 0.6;
        margin-top: 4px;
    }
    .row {
        display: flex;
        gap: 6px;
    }
    .row input {
        flex: 1;
        min-width: 0;
        background-color: var(--primary-darkest);
        border: 1px solid #3a3a3a;
        border-radius: 4px;
        padding: 5px 8px;
        color: var(--text);
        font-family: inherit;
        outline: none;
    }
    .row input:focus {
        border-color: var(--secondary);
    }
    .qb {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
    }

    .empty {
        opacity: 0.5;
        font-size: 0.9em;
        text-align: center;
        padding: 6px 0;
    }
</style>
