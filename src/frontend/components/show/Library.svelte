<script lang="ts">
    import { activePopup, activeProfile, categories, sortedShowsList } from "../../stores"
    import { getAccess } from "../../utils/profile"
    import { translateText } from "../../utils/language"
    import ShowButton from "../inputs/ShowButton.svelte"
    import SelectElem from "../system/SelectElem.svelte"

    let search = ""

    $: profile = $activeProfile ? getAccess("shows") : {}
    $: query = normalize(search)
    $: list = $sortedShowsList
        .filter((a) => a && !$categories[a.category || ""]?.isArchive && profile[a.category || ""] !== "none")
        .filter((a) => !query || normalize(a.name).includes(query))

    // group by category (folders)
    $: groups = getGroups(list, $categories)
    function getGroups(shows: any[], cats: any) {
        const map: { [key: string]: { id: string; name: string; shows: any[] } } = {}
        shows.forEach((show) => {
            const id = show.category && cats[show.category] ? show.category : "unlabeled"
            if (!map[id]) map[id] = { id, name: id === "unlabeled" ? translateText("category.unlabeled") : translateText(cats[id]?.name || "") || cats[id]?.name || "—", shows: [] }
            map[id].shows.push(show)
        })
        return Object.values(map).sort((a, b) => a.name.localeCompare(b.name))
    }

    let closed: { [key: string]: boolean } = {}
    function toggle(id: string) {
        closed[id] = !closed[id]
    }

    function normalize(value: string | undefined) {
        return (value || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
    }
</script>

<div class="library">
    <div class="header">
        <span>Biblioteca</span>
        <span class="count">{list.length}</span>
        <button title="Novo show" on:click={() => activePopup.set("show")}>+</button>
    </div>

    <div class="search">
        <input type="search" placeholder="Buscar" bind:value={search} />
    </div>

    <div class="list">
        {#each groups as group (group.id)}
            {@const isOpen = !!query || !closed[group.id]}
            <button class="folder" class:open={isOpen} on:click={() => toggle(group.id)}>
                <span class="chev">▶</span>
                <svg viewBox="0 0 24 24"><path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" /></svg>
                <span class="name">{group.name}</span>
                <span class="count">{group.shows.length}</span>
            </button>
            {#if isOpen}
                <div class="items">
                    {#each group.shows as show (show.id)}
                        <SelectElem id="show_drawer" data={{ id: show.id }} shiftRange={list} draggable>
                            <ShowButton id={show.id} {show} class="#drawer_show_button" icon />
                        </SelectElem>
                    {/each}
                </div>
            {/if}
        {:else}
            <p class="empty">Nenhum show encontrado</p>
        {/each}
    </div>
</div>

<style>
    .library {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        border-top: 1px solid var(--primary-darkest);
        box-shadow: inset 0 1px 0 #333;
    }

    .header {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 9px 10px 5px;
        font-size: 0.75em;
        font-weight: 700;
        letter-spacing: 0.6px;
        text-transform: uppercase;
        opacity: 0.7;
    }
    .header .count {
        flex: 1;
        font-weight: 400;
        opacity: 0.7;
    }
    .header button {
        background: none;
        border: none;
        color: var(--text);
        font-size: 1.4em;
        line-height: 1;
        padding: 0 4px;
        cursor: pointer;
    }
    .header button:hover {
        color: var(--secondary);
    }

    .search {
        padding: 0 8px 6px;
    }
    .search input {
        width: 100%;
        background-color: var(--primary-darkest);
        border: 1px solid #3a3a3a;
        border-radius: 4px;
        padding: 4px 8px;
        color: var(--text);
        font-family: inherit;
        outline: none;
    }
    .search input:focus {
        border-color: var(--secondary);
    }

    .list {
        flex: 1;
        overflow-y: auto;
        overflow-x: hidden;
    }

    .folder {
        display: flex;
        align-items: center;
        gap: 7px;
        width: 100%;
        padding: 4px 10px;
        background: none;
        border: none;
        color: var(--text);
        font-family: inherit;
        font-size: 0.9em;
        cursor: pointer;
        text-align: start;
    }
    .folder:hover {
        background-color: rgb(255 255 255 / 0.03);
    }
    .folder .chev {
        width: 10px;
        font-size: 0.6em;
        opacity: 0.5;
        transition: transform 0.12s;
    }
    .folder.open .chev {
        transform: rotate(90deg);
    }
    .folder svg {
        width: 15px;
        height: 15px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.6;
        opacity: 0.7;
    }
    .folder .name {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .folder .count {
        opacity: 0.5;
        font-size: 0.9em;
    }
    .items {
        padding-inline-start: 16px;
    }
    .items :global(button) {
        min-height: 26px;
        padding-top: 2px !important;
        padding-bottom: 2px !important;
    }

    .empty {
        opacity: 0.5;
        text-align: center;
        padding: 10px;
        font-size: 0.9em;
    }
</style>
