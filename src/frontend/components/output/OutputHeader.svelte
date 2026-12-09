<script lang="ts">
    import { outputs } from "../../stores"

    // something is on air in any enabled output
    $: isLive = Object.values($outputs).some((output) => output.enabled && !output.stageOutput && (output.out?.slide || output.out?.background || output.out?.overlays?.length))
</script>

<div class="outputHeader">
    <span>Saída · Público</span>
    {#if isLive}<span class="live">● Ao vivo</span>{/if}
</div>

<style>
    .outputHeader {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 10px 5px;
        font-size: 0.75em;
        font-weight: 700;
        letter-spacing: 0.6px;
        text-transform: uppercase;
        color: var(--text);
        opacity: 0.85;
    }
    .live {
        color: var(--secondary);
    }
</style>
