<script lang="ts">
    import { Main } from "../../../../types/IPC/Main"
    import { sendMain } from "../../../IPC/main"
    import { activePopup, popupData } from "../../../stores"
    import T from "../../helpers/T.svelte"
    import MaterialButton from "../../inputs/MaterialButton.svelte"
    import { registerPopupSubmit } from "../../../utils/popup"

    // SoftView: the update is already downloaded (GitHub Releases of Alysson18/SoftView)

    registerPopupSubmit(restartNow)

    const rawNotes: string = $popupData.changelog || ""
    // GitHub sends the release text as HTML, a plain text body is converted to line breaks
    const changelog = /<[a-z][\s\S]*>/i.test(rawNotes) ? rawNotes : rawNotes.replaceAll("\r\n", "\n").replaceAll("\n", "<br>")
    const latestVersion: string = $popupData.latestVersion || ""

    function close() {
        activePopup.set(null)
        popupData.set({})
    }

    function restartNow() {
        sendMain(Main.INSTALL_UPDATE)
        close()
    }
</script>

<p class="info">
    A versão <b>{latestVersion}</b> já foi baixada.<br />
    Suas configurações, músicas e mídias são mantidas.
</p>

<div class="buttons">
    <MaterialButton variant="contained" icon="refresh" on:click={restartNow}>Reiniciar agora e atualizar</MaterialButton>
    <MaterialButton variant="outlined" on:click={close}>Depois (instala ao fechar o app)</MaterialButton>
</div>

{#if changelog}
    <div class="changelog">
        <h3 style="color: var(--text);text-decoration: underline solid var(--secondary);"><T id="about.changes" /></h3>
        {@html changelog}
    </div>
{/if}

<style>
    .info {
        max-width: 650px;
        margin-bottom: 14px;
        line-height: 1.5;
    }

    .buttons {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
    }

    .changelog {
        margin-top: 20px;
        max-height: 300px;
        overflow-y: auto;

        padding: 20px;
        background-color: var(--primary-darker);
        border-radius: 8px;
    }
</style>
