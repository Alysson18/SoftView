<script lang="ts">
    import { activePage, activePopup, activeProfile, activeProject, activeShow, categories, popupData, projects, sortedShowsList } from "../../stores"
    import { translateText } from "../../utils/language"
    import { getAccess } from "../../utils/profile"
    import { history } from "../helpers/history"
    import { softModal } from "./softModal"

    // SoftView: ProPresenter-like library to add songs/presentations to the service playlist

    let folder = "all"
    let search = ""
    let selectedIds: string[] = []

    $: profile = $activeProfile ? getAccess("shows") : {}
    $: allShows = $sortedShowsList.filter((a) => a && !$categories[a.category || ""]?.isArchive && profile[a.category || ""] !== "none")

    $: folders = getFolders(allShows, $categories)
    function getFolders(shows: any[], cats: any) {
        const counts: { [key: string]: number } = {}
        shows.forEach((a) => {
            const id = a.category && cats[a.category] ? a.category : "unlabeled"
            counts[id] = (counts[id] || 0) + 1
        })
        const list = Object.keys(counts)
            .map((id) => ({ id, name: id === "unlabeled" ? translateText("category.unlabeled") : translateText(cats[id]?.name || "") || cats[id]?.name || "—", count: counts[id] }))
            .sort((a, b) => a.name.localeCompare(b.name))
        return [{ id: "all", name: "Tudo", count: shows.length }, ...list]
    }

    $: query = normalize(search)
    $: list = allShows.filter((a) => {
        const id = a.category && $categories[a.category] ? a.category : "unlabeled"
        if (folder !== "all" && id !== folder) return false
        return !query || normalize(a.name).includes(query)
    })
    $: folderName = (id: string | null) => folders.find((a) => a.id === (id && $categories[id] ? id : "unlabeled"))?.name || ""

    function normalize(value: string | undefined) {
        return (value || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .trim()
    }
    const dateText = (time: number | null | undefined) => (time ? new Date(time).toLocaleDateString("pt-BR") : "")

    // SELECT

    function select(e: MouseEvent, id: string) {
        if (e.ctrlKey || e.metaKey) selectedIds = selectedIds.includes(id) ? selectedIds.filter((a) => a !== id) : [...selectedIds, id]
        else if (e.shiftKey && selectedIds.length) {
            const ids = list.map((a) => a.id)
            const from = ids.indexOf(selectedIds[selectedIds.length - 1])
            const to = ids.indexOf(id)
            selectedIds = ids.slice(Math.min(from, to), Math.max(from, to) + 1)
        } else selectedIds = [id]
    }

    // ACTIONS

    let message = ""
    function notify(text: string) {
        message = text
        setTimeout(() => {
            if (message === text) message = ""
        }, 2500)
    }

    function present(id: string) {
        activeShow.set({ id, type: "show" })
        activePage.set("show")
        softModal.set(null)
    }

    function addToPlaylist(ids: string[]) {
        if (!ids.length) return
        const projectId = $activeProject
        if (!projectId || !$projects[projectId]) {
            notify("Abra ou crie uma playlist (painel à esquerda) primeiro.")
            return
        }

        const current = $projects[projectId].shows || []
        const newItems = ids.map((id) => ({ id, type: "show" as const }))
        history({ id: "UPDATE", newData: { key: "shows", data: [...current, ...newItems] }, oldData: { id: projectId }, location: { page: "show", id: "project_ref" } })
        notify(ids.length > 1 ? `${ids.length} itens adicionados à playlist ✓` : "Adicionado à playlist ✓")
    }

    // context menu (right click)
    let menu: { x: number; y: number; ids: string[] } | null = null
    function openMenu(e: MouseEvent, id: string) {
        e.preventDefault()
        if (!selectedIds.includes(id)) selectedIds = [id]
        menu = { x: e.clientX, y: e.clientY, ids: [...selectedIds] }
    }
    function closeMenu() {
        menu = null
    }

    // create / import (popups open on top of the app, so the modal closes first)
    function openPopup(id: "show" | "import", data: any = {}) {
        softModal.set(null)
        popupData.set(data)
        activePopup.set(id)
    }

    function keydown(e: KeyboardEvent) {
        if (e.key === "Enter" && selectedIds.length && !(e.target as HTMLElement)?.closest?.("input")) addToPlaylist(selectedIds)
    }
</script>

<svelte:window on:click={closeMenu} on:keydown={keydown} />

<div class="library">
    <div class="folders">
        <div class="lt">Pastas</div>
        {#each folders as item (item.id)}
            <button class="folder" class:active={folder === item.id} on:click={() => (folder = item.id)}>
                <svg viewBox="0 0 24 24"><path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /></svg>
                <span class="name">{item.name}</span>
                <span class="count">{item.count}</span>
            </button>
        {/each}
    </div>

    <div class="main">
        <div class="top">
            <!-- svelte-ignore a11y-autofocus -->
            <input type="search" placeholder="Pesquisar músicas e apresentações cadastradas…" bind:value={search} autofocus />
        </div>

        <div class="head row">
            <span class="c-name">Nome</span>
            <span class="c-folder">Pasta</span>
            <span class="c-date">Modificado</span>
        </div>

        <div class="rows">
            {#each list as show (show.id)}
                <button class="row" class:selected={selectedIds.includes(show.id)} on:click={(e) => select(e, show.id)} on:dblclick={() => present(show.id)} on:contextmenu={(e) => openMenu(e, show.id)}>
                    <span class="c-name">{show.name || "Sem nome"}</span>
                    <span class="c-folder">{folderName(show.category)}</span>
                    <span class="c-date">{dateText(show.timestamps?.modified || show.timestamps?.created)}</span>
                </button>
            {:else}
                <p class="empty">{search ? "Nada encontrado para essa pesquisa." : "Nenhuma música nesta pasta."}</p>
            {/each}
        </div>

        <div class="foot">
            <span class="mu">Duplo clique: exibir · Botão direito: adicionar à playlist</span>
            <span style="flex: 1;"></span>
            {#if message}<span class="msg">{message}</span>{/if}
            <button on:click={() => openPopup("show")}>+ Nova música</button>
            <button on:click={() => openPopup("import", { mode: "project" })}>Importar arquivo</button>
            <button on:click={() => openPopup("import", { mode: "project", page: "powerpoint" })}>Importar PowerPoint</button>
            <button class="or" disabled={!selectedIds.length} on:click={() => addToPlaylist(selectedIds)}>+ Adicionar à playlist{selectedIds.length > 1 ? ` (${selectedIds.length})` : ""}</button>
        </div>
    </div>
</div>

{#if menu}
    <div class="menu" style="left: {menu.x}px; top: {menu.y}px;" role="menu">
        <button on:click={() => addToPlaylist(menu?.ids || [])}>+ Adicionar à playlist{(menu?.ids.length || 0) > 1 ? ` (${menu?.ids.length})` : ""}</button>
        <button on:click={() => present(menu?.ids[0] || "")}>▶ Exibir</button>
    </div>
{/if}

<style>
    .library {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: 220px 1fr;
    }
    .folders {
        border-inline-end: 1px solid #0c0c0c;
        background-color: var(--primary-darker);
        overflow: auto;
        padding: 8px;
        display: flex;
        flex-direction: column;
        gap: 2px;
    }
    .lt {
        font-size: 0.8em;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        opacity: 0.6;
        padding: 4px 6px 8px;
    }
    .folder {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 8px;
        border-radius: 4px;
        background: none;
        border: none;
        color: var(--text);
        text-align: start;
        cursor: pointer;
        font-family: inherit;
    }
    .folder:hover {
        background-color: var(--hover);
    }
    .folder.active {
        background-color: #0a5bd8;
    }
    .folder svg {
        width: 16px;
        height: 16px;
        fill: #e8b54a;
        flex-shrink: 0;
    }
    .folder .name {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .count {
        opacity: 0.55;
        font-size: 0.85em;
    }

    .main {
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
    }
    .top {
        padding: 10px 12px;
        border-bottom: 1px solid #0c0c0c;
    }
    .top input {
        width: 100%;
        font-size: 1.05em;
        padding: 8px 10px;
    }
    .row {
        display: grid;
        grid-template-columns: 1fr 180px 110px;
        gap: 10px;
        align-items: center;
        padding: 7px 12px;
        width: 100%;
        text-align: start;
        background: none;
        border: none;
        border-radius: 0;
        color: var(--text);
        font-family: inherit;
        cursor: default;
    }
    .head {
        font-size: 0.8em;
        font-weight: 700;
        opacity: 0.6;
        border-bottom: 1px solid #2a2a2a;
    }
    .rows {
        flex: 1;
        min-height: 0;
        overflow: auto;
    }
    .rows .row:nth-child(even) {
        background-color: rgb(255 255 255 / 0.025);
    }
    .rows .row:hover {
        background-color: var(--hover);
    }
    .rows .row.selected {
        background-color: #0a5bd8;
    }
    .c-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .c-folder,
    .c-date {
        opacity: 0.65;
        font-size: 0.9em;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .empty {
        opacity: 0.5;
        text-align: center;
        padding: 30px;
    }
    .foot {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        padding: 8px 12px;
        border-top: 1px solid #0c0c0c;
        background-color: var(--primary-darker);
    }
    .mu {
        opacity: 0.55;
        font-size: 0.85em;
    }
    .msg {
        color: #30d158;
        font-weight: 600;
    }
    .foot button {
        background-color: var(--primary-lighter);
        border: 1px solid #444;
        border-radius: 4px;
        color: var(--text);
        padding: 6px 12px;
        font-family: inherit;
        cursor: pointer;
        white-space: nowrap;
    }
    .foot button:hover:not(:disabled) {
        background-color: #3d3d3d;
    }
    .foot button.or {
        background-color: var(--secondary);
        border-color: var(--secondary);
        color: var(--secondary-text);
        font-weight: 600;
    }
    button:disabled {
        opacity: 0.4;
        cursor: default;
    }
    .menu button {
        color: var(--text);
        font-family: inherit;
        cursor: pointer;
    }
    input {
        background-color: var(--primary-darkest);
        color: var(--text);
        border: 1px solid #3a3a3a;
        border-radius: 4px;
        font-family: inherit;
        outline: none;
    }
    input:focus {
        border-color: var(--secondary);
    }

    .menu {
        position: fixed;
        z-index: 5000;
        min-width: 210px;
        background-color: var(--primary-darker);
        border: 1px solid #444;
        border-radius: 6px;
        box-shadow: 0 10px 30px rgb(0 0 0 / 0.6);
        padding: 4px;
        display: flex;
        flex-direction: column;
    }
    .menu button {
        background: none;
        border: none;
        text-align: start;
        padding: 7px 10px;
        border-radius: 4px;
    }
    .menu button:hover {
        background-color: var(--hover);
    }
</style>
