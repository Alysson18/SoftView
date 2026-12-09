<script lang="ts">
    import type { ClickEvent } from "../../../../types/Main"
    import type { Output } from "../../../../types/Output"
    import { dictionary, ndiData, outputs, outputState } from "../../../stores"
    import { newToast } from "../../../utils/common"
    import { translateText } from "../../../utils/language"
    import { keysToID, sortByName, sortObject } from "../../helpers/array"
    import Icon from "../../helpers/Icon.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import { previewOutputId } from "./previewSelect"

    // onMount(() => {
    //     currentOutputId = getActiveOutputs({}, true, true)[0]
    // })

    $: outs = sortObject(sortByName(keysToID($outputs).filter((a) => a.enabled)), "stageOutput")

    function toggleOutput(e: ClickEvent, id: string) {
        if (outs.length <= 1) return

        outputs.update((a) => {
            if (e.detail.ctrl) {
                let newState = false
                let getAllActive = Object.values(a).filter((a) => !a.stageOutput && a.active)
                if ((getAllActive.length === 1 && a[id].active) || a[id].stageOutput) newState = true

                Object.keys(a).forEach((id) => {
                    a[id].active = a[id].stageOutput ? true : newState
                })
                a[id].active = true
            } else {
                a[id].active = a[id].stageOutput ? true : !a[id].active

                let activeList = Object.values(a).filter((a) => !a.stageOutput && a.enabled && a.active === true)
                if (!activeList.length) {
                    a[id].active = true
                    newToast("toast.one_output")
                }
            }

            return a
        })
    }

    // let allSameState = true
    // // wait for all windows to update first
    // $: if ($outputState) setTimeout(updateState, 100)
    // function updateState() {
    //     allSameState = new Set($outputState.map((a) => a.active)).size < 2
    // }

    function getOutputStateTitle(output: Output, _updater: any) {
        if (!output.active) return "output.state_locked"
        if ($outputState.find((a) => a.id === output.id)?.active) return "settings.enabled"
        if ($ndiData[output?.id || ""]?.connections > 0) return "NDI"
        if (output.invisible) return "settings.network_output"
        return "output.state_inactive"
    }
</script>

{#if outs.length > 1}
    {@const selected = outs.find((a) => a.id === $previewOutputId) || outs[0]}
    <div class="outputSelect">
        <div class="indicator" class:locked={!selected.active} class:invisible={selected.invisible} class:ndi={$ndiData[selected?.id || ""]?.connections > 0} class:active={$outputState.find((a) => a.id === selected.id)?.active === true} data-title={translateText(getOutputStateTitle(selected, { $outputState, $ndiData }), $dictionary)}></div>
        <select value={selected.id} on:change={(e) => previewOutputId.set(e.currentTarget.value)}>
            {#each outs as output (output.id)}
                <option value={output.id}>{output.name}{output.stageOutput ? " (palco)" : ""}{output.active ? "" : " – travada"}</option>
            {/each}
        </select>
        {#if !selected.stageOutput}
            <MaterialButton title="actions.toggle_output_lock" style="padding: 0.2em 0.5em;min-height: 26px;" on:click={(e) => toggleOutput(e, selected.id)}>
                <Icon id={selected.active ? "unlocked" : "locked"} size={0.9} white />
            </MaterialButton>
        {/if}
    </div>
{/if}

<style>
    .outputSelect {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 4px 6px;
    }
    .outputSelect select {
        flex: 1;
        min-width: 0;
        background-color: var(--primary-darkest);
        color: var(--text);
        border: 1px solid #3a3a3a;
        border-radius: 4px;
        padding: 3px 6px;
        font-family: inherit;
        font-size: 0.85em;
        outline: none;
    }
    .outputSelect select:focus {
        border-color: var(--secondary);
    }
    .outputSelect .indicator {
        position: static !important;
        transform: none !important;
        flex-shrink: 0;
    }


    .indicator {
        padding: 0;
        width: 8px;
        height: 8px;
        border-radius: 50%;

        transition: 0.3s background-color ease;
        background-color: #ce3535;
    }
    .indicator.invisible {
        background-color: #897f7f;
    }
    .indicator.ndi {
        background-color: #48cbe9;
    }
    .indicator.active {
        background-color: #6dff85;
    }
    .indicator.locked {
        background-color: #c98b55;
    }
    .indicator.locked.active,
    .indicator.locked.ndi {
        background-color: #ffb16d;
    }
</style>
