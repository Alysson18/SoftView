<script lang="ts">
    import { createEventDispatcher } from "svelte"
    import { mediaExtensions, videoExtensions } from "../../values/extensions"
    import MaterialDropdown from "../inputs/MaterialDropdown.svelte"
    import MaterialFilePicker from "../inputs/MaterialFilePicker.svelte"
    import MaterialMultiButtons from "../inputs/MaterialMultiButtons.svelte"
    import MaterialNumberInput from "../inputs/MaterialNumberInput.svelte"
    import MaterialToggleSwitch from "../inputs/MaterialToggleSwitch.svelte"
    import { defaultMediaColors, mediaColorKeys, type API_media } from "./mediaAction"

    export let value: API_media | undefined

    const dispatch = createEventDispatcher()
    function update(key: string, newValue: any) {
        value = { ...(value || { path: "" }), [key]: newValue }
        dispatch("change", value)
    }
    function setPath(path: string) {
        value = { ...(value || {}), path: path || "", name: (path || "").split(/[\\/]/).pop() }
        dispatch("change", value)
    }
    function setColor(key: string, newValue: number) {
        update("colors", { ...(value?.colors || {}), [key]: newValue })
    }

    $: isVideo = videoExtensions.includes((value?.path || "").split(".").pop()?.toLowerCase() || "")
    $: colors = { ...defaultMediaColors, ...(value?.colors || {}) }

    const layerOptions = [
        { value: "background", label: "Segundo plano (fundo)" },
        { value: "foreground", label: "Primeiro plano (frente)" }
    ]
    const fitOptions = [
        { value: "contain", label: "Caber na tela (sem cortar)" },
        { value: "cover", label: "Preencher a tela (corta as bordas)" },
        { value: "fill", label: "Esticar" },
        { value: "blur", label: "Caber com fundo desfocado" }
    ]
    const speedOptions = ["0.25", "0.5", "0.75", "1", "1.25", "1.5", "2"].map((s) => ({ value: s, label: s === "1" ? "Normal (1x)" : `${s}x` }))
</script>

<MaterialFilePicker label="Arquivo (vídeo ou imagem)" filter={{ name: "Mídia", extensions: mediaExtensions }} value={value?.path || ""} showThumbnail on:change={(e) => setPath(e.detail)} />

{#if value?.path}
    <div class="sec">Camada</div>
    <MaterialMultiButtons label="Onde aparece" value={value?.layer || "background"} options={layerOptions} on:click={(e) => update("layer", e.detail)} />
    <p class="hint">
        {#if (value?.layer || "background") === "foreground"}
            Primeiro plano: a mídia fica <b>na frente de tudo</b> e a letra/slide atual é limpa.
        {:else}
            Segundo plano: a mídia fica <b>atrás da letra</b>, como fundo do slide.
        {/if}
    </p>

    {#if isVideo}
        <div class="sec">Reprodução</div>
        <MaterialToggleSwitch label="Repetir (loop)" checked={!!value?.loop} defaultValue={false} on:change={(e) => update("loop", e.detail)} />
        {#if value?.loop}
            <p class="hint warn">Em loop o vídeo nunca termina, então automações "Vídeo terminando" deste vídeo não vão disparar.</p>
        {/if}
        <MaterialToggleSwitch label="Sem som (mudo)" checked={!!value?.muted} defaultValue={false} on:change={(e) => update("muted", e.detail)} />
        {#if !value?.muted}
            <MaterialNumberInput label="Volume (%)" value={value?.volume ?? 100} defaultValue={100} min={0} max={100} showSlider on:change={(e) => update("volume", e.detail)} />
        {/if}
        <MaterialDropdown label="Velocidade" options={speedOptions} value={value?.speed || "1"} defaultValue="1" on:change={(e) => update("speed", e.detail)} />
    {/if}

    <div class="sec">Ajuste na tela</div>
    <MaterialDropdown label="Encaixe" options={fitOptions} value={value?.fit || ""} allowEmpty on:change={(e) => update("fit", e.detail)} />
    <MaterialToggleSwitch label="Espelhar na horizontal" checked={!!value?.flipped} defaultValue={false} on:change={(e) => update("flipped", e.detail)} />

    <div class="sec">
        Cores
        <span style="flex: 1;"></span>
        <button class="reset" on:click={() => update("colors", {})}>Restaurar cores</button>
    </div>
    {#each mediaColorKeys as color}
        <MaterialNumberInput label={color.label} value={colors[color.key]} defaultValue={defaultMediaColors[color.key]} min={color.min} max={color.max} step={1} showSlider on:change={(e) => setColor(color.key, e.detail)} />
    {/each}
{/if}

<style>
    .sec {
        display: flex;
        align-items: center;
        margin: 10px 0 2px;
        font-size: 0.8em;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        opacity: 0.65;
    }
    .hint {
        font-size: 0.85em;
        opacity: 0.6;
        padding: 2px 4px 6px;
    }
    .hint.warn {
        color: #ffd60a;
        opacity: 0.9;
    }
    .reset {
        background: none;
        border: none;
        color: var(--text);
        opacity: 0.7;
        text-decoration: underline;
        cursor: pointer;
        font-size: 1em;
        text-transform: none;
        letter-spacing: 0;
    }
</style>
