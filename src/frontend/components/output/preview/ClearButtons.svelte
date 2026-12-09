<script lang="ts">
    import { createEventDispatcher } from "svelte"
    import { clearAudio } from "../../../audio/audioFading"
    import { activeTimers, dictionary, isFadingOut, isTimelinePlaying, labelsDisabled, media, outLocked, outputCache, outputs, overlayTimers, playingAudio, playingMetronome, styles, timelineRecordingAction } from "../../../stores"
    import { translateText } from "../../../utils/language"
    import { presentationControllersKeysDisabled } from "../../../utils/shortcuts"
    import Icon from "../../helpers/Icon.svelte"
    import { getMediaLayerType } from "../../helpers/media"
    import { getActiveOutputs, getOutputContent, isOutCleared } from "../../helpers/output"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import { clearAll, clearBackground, clearOverlays, clearScene, clearSlide, clearTimers, restoreOutput } from "../clear"

    export let autoChange: any
    export let activeClear: any
    // SoftView: column at the right of the preview (like ProPresenter)
    export let vertical = false

    $: audioCleared = !Object.keys($playingAudio).length && !$playingMetronome
    $: audioClearedWithoutMics = !Object.values($playingAudio).filter((a) => !a.isMic).length && !$playingMetronome
    $: allCleared = isOutCleared(null, $outputs) && audioClearedWithoutMics
    $: if (allCleared) autoChange = true

    let enableRestore = false
    let restoreTimeout: NodeJS.Timeout | null = null
    $: if ($outputCache) {
        enableRestore = false
        if (restoreTimeout) clearTimeout(restoreTimeout)
        restoreTimeout = setTimeout(() => (enableRestore = true), 1000)
    }
    $: if (!allCleared) {
        enableRestore = false
        outputCache.set(null)
    }

    // ACTIONS

    const clearActions = {
        background: () => clearBackground(),
        slide: () => clearSlide(),
        overlays: () => clearOverlays(),
        audio: () => clearAudio("", { clearPlaylist: true, clearMicrophones: true, commonClear: true }),
        nextTimer: () => clearTimers(),
        scene: () => clearScene()
    }

    function clear(key: string) {
        if ($outLocked || !clearActions[key]) return
        autoChange = true

        clearActions[key]()

        if (key === "nextTimer") key = "next_timer"
        timelineRecordingAction.set({ id: "clear_" + key })
    }

    let dispatch = createEventDispatcher()
    function openPreview(key: string) {
        if (activeClear === key) {
            autoChange = true
            return
        }

        autoChange = false
        dispatch("update", key)
    }

    $: outputContent = getOutputContent("", $outputs)

    $: backgroundCleared = isOutCleared("background", $outputs)
    $: outputId = getActiveOutputs($outputs, true, true, true)[0] || ""
    $: output = $outputs[outputId] || {}
    $: outputStyle = $styles[output.style || ""] || {}
    $: canDisplayStyleBG = !outputStyle.clearStyleBackgroundOnText || (!output.out?.slide && !output.out?.background)
    $: styleBackground = backgroundCleared && !$outLocked && outputStyle.backgroundImage && canDisplayStyleBG
    $: outBackground = output.out?.background || {}
    $: backgroundData = $media[outBackground.path || ""] || {}

    $: isScripture = outputContent?.id === "temp"
    $: isMetronome = $playingMetronome && !Object.keys($playingAudio).length
    $: isTimer = !output.out?.transition && !Object.values($overlayTimers).find((a) => a.outputId === outputId) && Object.keys($activeTimers).length

    $: slideCleared = isOutCleared("slide", $outputs)

    $: effectsCleared = isOutCleared("effects", $outputs, true)
    $: overlayCleared = isOutCleared("overlays", $outputs, true)
    $: lockedOverlay = !overlayCleared && isOutCleared("overlays", $outputs, false)

    $: slideTimerCleared = [isOutCleared("transition", $outputs), !!$overlayTimers, !!$activeTimers][0]

    $: sceneCleared = isOutCleared("scene", $outputs)

    // audio fade out
    let audioIcon = "audio"
    $: if ($isFadingOut) startAudioIcon()
    else audioIcon = isMetronome ? "metronome" : "audio"
    function startAudioIcon() {
        audioIcon = "volume"
        setTimeout(() => {
            if (!$isFadingOut) return
            audioIcon = "volume_down"

            setTimeout(() => {
                if (!$isFadingOut) return
                audioIcon = "volume_off"

                setTimeout(() => {
                    if (!$isFadingOut) return
                    startAudioIcon()
                }, 1000)
            }, 400)
        }, 400)
    }
</script>

<div class="clear" class:vertical data-title={translateText("guide_description.output_clear", $dictionary)}>
    {#if !sceneCleared}
        <span class="group" style="border-bottom: 1px solid var(--primary-darker);">
            <div class="combinedButton">
                <MaterialButton style="padding: 0.3em 0.8em;" disabled={$outLocked} title={$outLocked ? "" : "clear.scene"} on:click={() => clear("scene")} red>
                    <Icon id="scene" size={1.1} white />
                    <T id="clear.scene" />
                </MaterialButton>
            </div>
        </span>
    {/if}

    <span>
        {#if allCleared && $outputCache && $outputCache?.slide?.type !== "ppt"}
            <MaterialButton style="padding: 0.42em 0.8em;" class="clearAll" disabled={$outLocked || !enableRestore} title="preview.restore_output" on:click={restoreOutput}>
                <Icon id="reset" size={1.2} white />
                {#if !$labelsDisabled && !vertical}<T id="preview.restore_output" />{/if}
            </MaterialButton>
        {:else}
            <MaterialButton style="padding: 0.42em 0.8em;" class="clearAll" disabled={$outLocked || allCleared} title={vertical ? "Limpar tudo [esc]" : "clear.all [esc]"} on:click={() => clearAll(true)} red>
                {#if $isTimelinePlaying}<span class="faded" data-title={translateText("popup.timeline")}><Icon id="timeline" white /></span>{/if}
                <Icon id="clear" size={1.2} white />
                {#if !$labelsDisabled && !vertical}<span>Limpar</span>{/if}
            </MaterialButton>
        {/if}
    </span>

    <span class="group">
        {#if outputContent?.type !== "pdf" && outputContent?.type !== "ppt"}
            <div class="combinedButton">
                <MaterialButton style="padding: 0.3em 0.6em;{styleBackground ? 'opacity: 0.5;cursor: default;' : ''}" disabled={($outLocked || backgroundCleared) && !styleBackground} title={$outLocked || backgroundCleared ? "" : "clear.background [F1]"} on:click={() => clear("background")} red>
                    <Icon id="image" size={1.2} white />
                </MaterialButton>
                {#if !allCleared}
                    <MaterialButton style="padding: {activeClear === 'background' ? 0 : 2}px !important;min-height: 15px;border-left: 0 !important;" isActive={activeClear === "background"} disabled={backgroundCleared} on:click={() => openPreview("background")} title="preview.background">
                        {#if activeClear === "background"}
                            <Icon style="opacity: 0.8;" id="expand" size={0.7} white />
                        {/if}
                    </MaterialButton>
                {/if}
            </div>
        {/if}

        {#if getMediaLayerType(outBackground.path || "", backgroundData) !== "foreground" || !slideCleared}
            <div class="combinedButton">
                <MaterialButton style="padding: 0.3em 0.6em;" disabled={$outLocked || slideCleared} title="clear.slide  [F2]" on:click={() => clear("slide")} red>
                    <!-- PDFs are visually the background layer as it is toggled by the style "Background" layer, but it behaves as a slide in the code -->
                    <!-- display recording icon here if a slide recoring is playing -->
                    <Icon id={isScripture ? "scripture" : outputContent?.type === "pdf" ? "image" : "slide"} size={1.2} white />
                </MaterialButton>
                {#if !allCleared}
                    <MaterialButton style="padding: {activeClear === 'slide' ? 0 : 2}px !important;min-height: 15px;" isActive={activeClear === "slide"} disabled={slideCleared} on:click={() => openPreview("slide")} title="preview.slide">
                        {#if activeClear === "slide"}
                            <Icon style="opacity: 0.8;" id="expand" size={0.7} white />
                        {/if}
                    </MaterialButton>
                {/if}
            </div>
        {/if}

        <div class="combinedButton">
            <MaterialButton style="padding: 0.3em 0.6em;{lockedOverlay ? 'opacity: 0.5;cursor: default;' : ''}" disabled={$outLocked || (overlayCleared && effectsCleared)} title={lockedOverlay ? "" : "clear.overlays [F3]"} on:click={() => clear("overlays")} red>
                <Icon id="overlays" size={1.2} white />
            </MaterialButton>
            {#if !allCleared}
                <MaterialButton style="padding: {activeClear === 'overlays' ? 0 : 2}px !important;min-height: 15px;" isActive={activeClear === "overlays"} disabled={overlayCleared} on:click={() => openPreview("overlays")} title="preview.overlays">
                    {#if activeClear === "overlays"}
                        <Icon style="opacity: 0.8;" id="expand" size={0.7} white />
                    {/if}
                </MaterialButton>
            {/if}
        </div>

        <div class="combinedButton">
            <MaterialButton style="padding: 0.3em 0.6em;" disabled={$outLocked || audioCleared} title="clear.audio [F4]" on:click={() => clear("audio")} red>
                <Icon id={audioIcon} size={1.2} white />
            </MaterialButton>
            {#if !allCleared}
                <MaterialButton style="padding: {activeClear === 'audio' ? 0 : 2}px !important;min-height: 15px;" isActive={activeClear === "audio"} disabled={audioCleared} on:click={() => openPreview("audio")} title="preview.audio">
                    {#if activeClear === "audio"}
                        <Icon style="opacity: 0.8;" id="expand" size={0.7} white />
                    {/if}
                </MaterialButton>
            {/if}
        </div>

        {#if outputContent?.type !== "pdf" && !vertical}
            <div class="combinedButton">
                <MaterialButton style="padding: 0.3em 0.6em;{isTimer ? 'opacity: 0.9;' : ''}" disabled={$outLocked || (slideTimerCleared && activeClear !== "nextTimer")} title="{isTimer ? 'actions.stop_timers' : `clear.${Object.keys($overlayTimers).length ? 'timer' : 'nextTimer'}`}{presentationControllersKeysDisabled() ? ' [F5]' : ''}" on:click={() => (isTimer ? activeTimers.set([]) : clear("nextTimer"))} red>
                    <Icon id={isTimer ? "timer" : "clock"} size={1.2} white />
                </MaterialButton>
                {#if !allCleared}
                    <MaterialButton style="padding: 2px !important;min-height: 15px;border-right: 0 !important;" isActive={activeClear === "nextTimer"} disabled={slideTimerCleared && activeClear !== "nextTimer"} on:click={() => openPreview("nextTimer")} title="preview.nextTimer">
                        {#if activeClear === "nextTimer"}
                            <Icon style="opacity: 0.8;" id="expand" size={0.7} white />
                        {/if}
                    </MaterialButton>
                {/if}
            </div>
        {/if}
    </span>
</div>

<style>
    .clear {
        display: flex;
        flex-direction: column;
    }

    :global(.clearAll) {
        width: 100%;
    }

    .faded {
        position: absolute;
        left: 10px;
        opacity: 0.4;
        display: flex;
        align-items: center;
    }

    .group {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
    }
    .group :global(button) {
        flex-grow: 1;
        /* height: 40px; */

        border-radius: 0;
    }
    .clear :global(button:disabled) {
        background-color: var(--primary) !important;
    }
    .group :global(button.isActive) {
        border: none !important;
        border-right: 1px solid var(--primary-lighter) !important;
        border-left: 1px solid var(--primary-lighter) !important;
    }

    .combinedButton {
        display: flex;
        flex-direction: column;
        flex-grow: 1;
    }
    .combinedButton :global(button:last-child) {
        padding: 5px !important;
    }

    /* SoftView: one row "Limpar" + layer buttons (orange = layer on air) */
    .clear {
        flex-direction: row;
        align-items: flex-start;
        gap: 3px;
        padding: 8px 10px 4px;
    }
    .clear > span {
        border: none !important;
    }
    .clear > span:not(.group) {
        flex-shrink: 0;
    }
    .clear :global(button.clearAll) {
        width: auto;
        height: 28px;
        min-height: 28px;
        padding: 0 8px !important;
        gap: 4px;
        border-radius: 4px !important;
        background-color: #2e2e2e !important;
        border: 1px solid #444 !important;
        font-size: 0.8em;
        font-weight: 600;
    }
    .clear :global(button.clearAll:not(:disabled):hover) {
        background-color: #4a2020 !important;
        border-color: #7a3030 !important;
        color: #ff8a80 !important;
    }
    .clear .group {
        flex: 1;
        flex-wrap: nowrap;
        align-items: flex-start;
        gap: 3px;
    }
    .clear .combinedButton {
        flex: 1 1 0;
        min-width: 0;
    }
    .combinedButton :global(button:first-child) {
        width: 100%;
        min-width: 0;
        padding: 0 !important;
        height: 28px;
        min-height: 28px;
        border-radius: 4px !important;
        border: 1px solid #2e2e2e !important;
        background-color: var(--primary-darker) !important;
    }
    .combinedButton :global(button:first-child:not(:disabled)) {
        background-color: var(--secondary) !important;
        border-color: var(--secondary) !important;
        color: var(--secondary-text) !important;
    }
    .combinedButton :global(button:last-child:not(:first-child)) {
        min-height: 6px !important;
        height: 8px;
        padding: 0 !important;
        border-radius: 0 0 4px 4px !important;
    }

    /* vertical column next to the preview */
    .clear.vertical {
        flex-direction: column;
        align-items: stretch;
        gap: 5px;
        width: 42px;
        padding: 0 0 0 6px;
    }
    .clear.vertical .group {
        flex: 0 0 auto;
        flex-direction: column;
        align-items: stretch;
        gap: 5px;
    }
    .clear.vertical .combinedButton {
        flex: 0 0 auto;
        flex-direction: row;
    }
    .clear.vertical .combinedButton :global(button:first-child) {
        flex: 1;
        width: auto;
        height: 34px;
        min-height: 34px;
    }
    .clear.vertical .combinedButton :global(button:last-child:not(:first-child)) {
        width: 9px;
        min-width: 9px;
        height: 44px;
        min-height: 44px !important;
        border-radius: 0 4px 4px 0 !important;
    }
    .clear.vertical .combinedButton :global(button:first-child:not(:last-child)) {
        border-radius: 4px 0 0 4px !important;
    }
    .clear.vertical :global(button.clearAll) {
        width: 100%;
        height: 34px;
        min-height: 34px;
        padding: 0 !important;
        justify-content: center;
    }
    .clear.vertical .combinedButton :global(button:last-child:not(:first-child)) {
        display: none;
    }
    .clear.vertical .combinedButton :global(button:first-child) {
        border-radius: 4px !important;
    }
    .clear.vertical :global(button.clearAll:not(:disabled)) {
        background-color: #8b1e1e !important;
        border-color: #b02a2a !important;
        color: #fff !important;
    }
</style>
