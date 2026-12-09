<script lang="ts">
    import { activeDrawerTab, activeEdit, activePage, activeProfile, activeProject, activeShow, cloudUsers, drawer, drawerTabsData, drawSettings, drawTool, editMode, os, outputs, outputState, paintCache, profiles, projects, saved, shows, showsCache, special } from "../../stores"
    import { getCloudUsers } from "../../utils/cloudSync"
    import { translateText } from "../../utils/language"
    import Icon from "../helpers/Icon.svelte"
    import T from "../helpers/T.svelte"
    import TopButton from "../inputs/TopButton.svelte"
    import MaterialButton from "../inputs/MaterialButton.svelte"
    import type { DrawerTabIds } from "../../../types/Tabs"
    import { DEFAULT_DRAWER_HEIGHT } from "../../utils/common"
    import { screensModalTab, softModal } from "./softModal"
    import { getScreenGroupIds, isScreenGroupOn, toggleScreenGroup } from "../output/screenGroups"
    import { applyLook } from "../output/looks"
    import { keysToID, sortByName } from "../helpers/array"
    import { DEFAULT_DISPLAY_NAME } from "../../utils/SocketHelper"

    export let isWindows = false

    // header title (current show)
    $: headerTitle = show?.name || $projects[$activeProject || ""]?.name || "SoftView"
    $: showMeta = $showsCache[$activeShow?.id || ""]?.meta || {}
    $: metaText = [showMeta.author || showMeta.artist, showMeta.key ? "Tom " + showMeta.key : ""].filter(Boolean).join(" · ")
    $: headerSub = show ? metaText || $projects[$activeProject || ""]?.name || "" : ""

    // MODES (Show / Bíblia / Editar)

    function openEditor() {
        if ($editMode === "text_edit") editMode.set("default")
    }

    // BINS (bottom drawer tabs)

    $: drawerOpen = $drawer.height > 40
    // Público / Palco on-off (ProPresenter style)
    $: publicCount = getScreenGroupIds("public", $outputs).length
    $: stageCount = getScreenGroupIds("stage", $outputs).length
    $: publicOn = isScreenGroupOn("public", $outputs, $outputState)
    $: stageOn = isScreenGroupOn("stage", $outputs, $outputState)

    // Aparências (looks)
    $: looks = sortByName(keysToID($special.looks || {}))
    function lookChange(value: string) {
        if (value === "__manage") {
            screensModalTab.set("appearance")
            softModal.set("screens")
            return
        }
        if (value) applyLook(value)
    }

    function toggleBin(tab: DrawerTabIds, subTab = "") {
        if (drawerOpen && $activeDrawerTab === tab && $activePage === "show") {
            drawer.set({ height: 40, stored: $drawer.height })
            return
        }

        if ($activePage !== "show" && $activePage !== "edit") activePage.set("show")
        if (subTab) {
            drawerTabsData.update((a) => {
                if (!a[tab]) a[tab] = { enabled: true, activeSubTab: null }
                a[tab].activeSubTab = subTab
                return a
            })
        }
        activeDrawerTab.set(tab)
        if (!drawerOpen) drawer.set({ height: $drawer.stored && $drawer.stored > 40 ? $drawer.stored : DEFAULT_DRAWER_HEIGHT, stored: null })
    }
    const isBin = (tab: string, open: boolean, active: string) => open && active === tab


    $: show = $shows[$activeShow?.id || ""]
    $: showProfile = profile?.access.shows || {}
    $: isLocked = show?.locked || showProfile.global === "read" || showProfile[show?.category || ""] === "read"

    // && !$editHistory.length
    $: editDisabled = $activeEdit.id && ($activeEdit.type || "show") !== "show" ? false : $activeShow && ($activeShow?.type || "show") === "show" ? isLocked : $activeShow?.type === "pdf" || !$activeShow?.id
    // disabled tabs

    let settingsDisabled = false
    $: profile = $profiles[$activeProfile || ""]
    $: settingsDisabled = Object.keys(profile?.access.settings || {}).length > 7

    $: users = getCloudUsers($cloudUsers)
    function goToUser(user: { [key: string]: any }) {
        if (user.activePage) activePage.set(user.activePage as any)
        if (user.activeProject) activeProject.set(user.activeProject)
        if (user.activeShow) {
            activeShow.set(user.activeShow)

            if (user.activeShow.type === "image" || user.activeShow.type === "video") activeEdit.set({ id: user.activeShow.id, type: "media", items: [] })
            else activeEdit.set({ type: "show", slide: 0, items: [], showId: user.activeShow.id })
        }
    }
</script>

{#if users.length}
    <div class="users" style="{isWindows ? 'top: 25px;' : ''}width: calc(17px + ((22px - 5px) * {users.length}));" data-title={translateText("settings.connections")}>
        {#each users as user, i}
            {@const isSameArea = $activeShow && user.activeShow?.id === $activeShow?.id}
            {@const name = user.displayName || DEFAULT_DISPLAY_NAME}

            <div class="user" class:isSameArea data-title={name} style="background-color: {user.color};transform: translateX(-{5 * i}px);" role="none" on:click={() => goToUser(user)}>
                {#if name === DEFAULT_DISPLAY_NAME}
                    <Icon id="profiles" size={1.2} white />
                {:else}
                    {name.charAt(0)}
                {/if}
            </div>
        {/each}
    </div>
{/if}

<div class="top" class:drag={!isWindows}>
    <!-- {#if !isWindows}
    <div class="dragZone" />
    {/if} -->
    <span class="group">
        {#if !$saved && $os.platform !== "win32"}
            <div class="unsaved" />
        {/if}
        <TopButton id="show" />
        <MaterialButton title="tabs.scripture" isActive={$softModal === "bible"} on:click={() => softModal.set("bible")}>
            <Icon id="scripture" size={1.5} white />
            <span><T id="tabs.scripture" /></span>
        </MaterialButton>
        <span class="divider" />
        <span style="display: contents;" on:click={openEditor} role="none"><TopButton id="edit" disabled={editDisabled} /></span>
    </span>
    <div class="title">
        <b>{headerTitle}</b>
        {#if headerSub}<span>{headerSub}</span>{/if}
    </div>
    <span class="group">
        <MaterialButton title="tabs.media" isActive={isBin("media", drawerOpen, $activeDrawerTab)} on:click={() => toggleBin("media")}>
            <Icon id="media" size={1.5} white />
            <span><T id="tabs.media" /></span>
        </MaterialButton>
        <MaterialButton title="tabs.audio" isActive={isBin("audio", drawerOpen, $activeDrawerTab)} on:click={() => toggleBin("audio")}>
            <Icon id="audio" size={1.5} white />
            <span><T id="tabs.audio" /></span>
        </MaterialButton>
        <MaterialButton title="tabs.overlays" isActive={isBin("overlays", drawerOpen, $activeDrawerTab)} on:click={() => toggleBin("overlays")}>
            <Icon id="overlays" size={1.5} white />
            <span><T id="tabs.overlays" /></span>
        </MaterialButton>
    </span>
    <span class="group" style="justify-content: flex-end;">
        <MaterialButton title="Automações" isActive={$softModal === "automations"} on:click={() => softModal.set("automations")}>
            <Icon id="actions" size={1.5} white />
            <span>Automações</span>
        </MaterialButton>
        <TopButton id="stage" customLabel="Layout palco" />
    </span>
    <span class="group screensGroup">
        <div class="look" title="Aparência ativa (o que cada tela mostra)">
            <select value={$special.activeLook && $special.looks?.[$special.activeLook] ? $special.activeLook : ""} on:change={(e) => {
                lookChange(e.currentTarget.value)
                e.currentTarget.value = $special.activeLook || ""
            }}>
                <option value="">{looks.length ? "— Aparência —" : "Aparências…"}</option>
                {#each looks as look (look.id)}
                    <option value={look.id}>{look.name}</option>
                {/each}
                <option value="__manage">⚙ Gerenciar aparências</option>
            </select>
            <span>Aparência</span>
        </div>
        <MaterialButton title="Ligar/desligar as telas do público (projeção)" on:click={() => toggleScreenGroup("public")}>
            <i class="bigDot" class:on={publicOn} class:none={!publicCount} />
            <span>Público</span>
        </MaterialButton>
        <MaterialButton title="Ligar/desligar as telas de palco (retorno)" on:click={() => toggleScreenGroup("stage")}>
            <i class="bigDot" class:on={stageOn} class:none={!stageCount} />
            <span>Palco</span>
        </MaterialButton>
        <TopButton id="draw" red={$drawTool === "fill" || ($drawTool === "zoom" && $drawSettings.zoom?.size !== 100) || !!($drawTool === "paint" && $paintCache?.length)} hideLabel />
        {#if !settingsDisabled}
            <TopButton id="settings" hideLabel />
        {/if}

    </span>
</div>

<style>
    .top {
        position: relative;
        display: flex;
        justify-content: space-between;
        z-index: 30;
        min-height: 56px;
        height: 56px;
        padding: 0 6px;

        background: linear-gradient(#2c2c2c, #232323);
        border-bottom: 1px solid #0c0c0c;
        box-shadow: 0 0 4px rgb(0 0 0 / 0.4);

        /* disabled because it's causing unexpected behaviour in Windows 11 */
        /* -webkit-app-region: drag; */
    }
    .top span {
        display: flex;
    }
    .top .group {
        align-items: stretch;
        gap: 2px;
        padding: 0 6px;
    }
    .top .group + .group,
    .top .title + .group {
        border-inline-start: 1px solid #1a1a1a;
        box-shadow: -1px 0 0 #333;
    }
    .top .divider {
        width: 1px;
        margin: 10px 2px;
        background-color: #3a3a3a;
    }

    /* ProPresenter style buttons: icon above label */
    .top :global(button) {
        flex-direction: column;
        gap: 3px !important;
        min-width: 60px;
        padding: 0 10px !important;
        font-size: 0.78em;
        border-radius: 0 !important;
        border-bottom: none !important;
        background-color: transparent !important;
        color: #bdbdbd !important;
    }
    .top :global(button svg) {
        fill: currentColor !important;
    }
    .top :global(button:hover) {
        background-color: rgb(255 255 255 / 0.05) !important;
        color: #fff !important;
    }
    .top :global(button.isActive) {
        color: var(--secondary) !important;
    }
    .top :global(button.isActive svg) {
        fill: var(--secondary) !important;
        filter: drop-shadow(0 0 4px rgb(255 149 0 / 0.4));
    }

    .title {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        overflow: hidden;
    }
    .title b {
        font-size: 1.05em;
        max-width: 100%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .title span {
        font-size: 0.85em;
        opacity: 0.6;
    }

    .look {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        padding: 0 8px;
    }
    .look select {
        max-width: 140px;
        background-color: var(--primary-darkest);
        color: var(--text);
        border: 1px solid #3a3a3a;
        border-radius: 4px;
        padding: 3px 6px;
        font-family: inherit;
        font-size: 0.85em;
    }
    .look span {
        font-size: 0.75em;
        opacity: 0.7;
    }
    .screensGroup {
        border-inline: 1px solid rgb(255 255 255 / 0.08);
        padding: 0 4px;
    }
    .bigDot {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background-color: #4a4a4a;
        border: 2px solid #2a2a2a;
    }
    .bigDot.on {
        background-color: #30d158;
        border-color: #1f8f3a;
        box-shadow: 0 0 8px #30d158;
    }
    .bigDot.none {
        opacity: 0.35;
    }


    .top.drag {
        -webkit-app-region: drag;
    }

    .top.drag :global(button) {
        -webkit-app-region: no-drag;
    }

    /* .dragZone {
        position: absolute;

        display: flex;
        justify-content: space-between;
        background-color: var(--primary-darker);
        width: 100%;
        height: 3px;

        z-index: 2;
        -webkit-app-region: drag;
    } */

    div :global(button.display) {
        display: flex;
        justify-content: center;
        min-width: 60px;
    }

    .unsaved {
        position: absolute;
        left: 0;
        height: 100%;
        width: 5px;
        background-color: var(--red);
    }

    /* .logo {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0px 10px;
        width: 100%;
        gap: 10px;
    } */

    @media screen and (max-width: 580px) {
        .title {
            display: none;
        }
    }


    /* USERS */

    .users {
        position: absolute;
        top: 0;
        left: 0;
        height: calc(56px - 4px);

        display: flex;
        align-items: center;
        /* gap: 2px; */
        margin: 2px 0;
        padding: 0 5px;

        background-color: var(--primary-darker);
        border: 1px solid var(--primary-lighter);
        border-left: none;
        border-top-right-radius: 5px;
        border-bottom-right-radius: 5px;

        z-index: 31;
    }

    .user {
        width: 22px;
        min-width: 22px;
        height: 22px;

        background-color: var(--secondary);
        color: var(--textInvert);
        border: 1px solid var(--primary-lighter);
        border-radius: 50%;

        font-size: 0.8em;
        font-weight: bold;

        display: flex;
        align-items: center;
        justify-content: center;
    }
    .user:hover {
        filter: brightness(0.9);
    }
    .user.isSameArea {
        box-shadow: 0 0 0 2px var(--secondary);
    }
</style>
