<script lang="ts">
    import { uid } from "uid"
    import { actionHistory, actions, obsData, activeDrawerTab, activePopup, activeProject, drawerTabsData, currentOutputSettings, outputDisplay, outputs, popupData, scriptureSettings, special, splitLines, stageShows, styles, templates, timers } from "../../stores"
    import { translateText } from "../../utils/language"
    import { actionData } from "../actions/actionData"
    import { describeMedia } from "../actions/mediaAction"
    import { runActionId } from "../actions/actions"
    import { customActionActivations } from "../actions/customActivation"
    import { openDrawer } from "../edit/scripts/edit"
    import { keysToID, sortByName } from "../helpers/array"
    import { toggleOutputs } from "../helpers/output"
    import PreviewOutput from "../output/preview/PreviewOutput.svelte"
    import Outputs from "../settings/tabs/Outputs.svelte"
    import OutputsTabs from "../settings/tabs/OutputsTabs.svelte"
    import { screensModalTab, softModal } from "./softModal"
    import { applyLook, createLook, deleteLook, renameLook, setLookObsScene, updateLook } from "../output/looks"
    import { obsGetScenes } from "../../utils/obsTalk"
    import Scripture from "../drawer/bible/Scripture.svelte"
    import WebScreens from "../output/WebScreens.svelte"
    import LibraryModal from "./LibraryModal.svelte"
    import PhoneUpload from "./PhoneUpload.svelte"
    import { createScriptureShow, playScripture } from "../drawer/bible/scripture"
    import Navigation from "../drawer/Navigation.svelte"
    import Info from "../drawer/info/Info.svelte"
    import { appearanceLayers, ensureOwnStyles, getOutputLayers, getScreenGroupIds, setOutputStyleValue, toggleOutputLayer } from "../output/screenGroups"

    function close() {
        softModal.set(null)
    }
    function keydown(e: KeyboardEvent) {
        if (e.key === "Escape" && $softModal && $activePopup === null) close()
    }

    // AUTOMATIONS (FreeShow actions: activation = "when", triggers = "then")

    $: actionList = sortByName(keysToID($actions))

    function whenText(action: any) {
        if (action.customActivation) {
            const activation = customActionActivations.find((a) => a.id === action.customActivation)
            const text = activation ? translateText(activation.name) : action.customActivation
            // specific video / timer / group
            const prefix = action.customActivation + "__"
            const specific = action.specificActivation?.startsWith(prefix) ? action.specificActivation.slice(prefix.length) : ""
            if (!specific) return text
            const specificName = $timers[specific]?.name || specific.split(/[\\/]/).pop()
            return `${text}: ${specificName}`
        }
        if (action.keypressActivate) return `tecla ${action.keypressActivate}`
        if (action.midiEnabled) return "sinal MIDI recebido"
        return "executada manualmente"
    }
    // each step with what was chosen in it (file, timer, show...)
    function thenList(action: any) {
        return (action.triggers || []).map((id: string) => {
            const baseId = id.split(":")[0] // repeated actions have a unique suffix
            const name = translateText(actionData[baseId]?.name || baseId)
            const value = action.actionValues?.[id] || {}
            let detail = ""
            if (baseId === "start_media") detail = describeMedia(value)
            else if (value.id && $timers[value.id]) detail = $timers[value.id].name
            else if (typeof value.name === "string") detail = value.name
            return { name, detail }
        })
    }
    let showHelp = false
    $: autoEnabled = (action: any) => !!action.customActivation && action.enabled !== false

    function toggleAction(id: string) {
        actions.update((a) => {
            if (a[id]) a[id].enabled = a[id].enabled === false
            return a
        })
    }
    function editAction(id: string) {
        popupData.set({ id })
        activePopup.set("action")
    }
    function newAction() {
        popupData.set({})
        activePopup.set("action")
    }
    function deleteAction(id: string) {
        actions.update((a) => {
            delete a[id]
            return a
        })
    }
    // ready-made automations
    function addSpotifyVideoTemplate() {
        actions.update((a) => {
            a[uid()] = {
                name: "Pausar Spotify quando um vídeo com som começar",
                triggers: ["spotify_fade_out"],
                actionValues: { spotify_fade_out: { seconds: 3 } },
                customActivation: "video_start_foreground",
                enabled: true
            }
            a[uid()] = {
                name: "Voltar o Spotify quando o vídeo acabar",
                triggers: ["spotify_fade_in"],
                actionValues: { spotify_fade_in: { seconds: 3 } },
                customActivation: "video_end",
                enabled: true
            }
            return a
        })
    }

    function openFunctions() {
        close()
        openDrawer("functions")
    }

    $: history = [...$actionHistory].sort((a, b) => b.time - a.time).slice(0, 30)
    const timeText = (time: number) => new Date(time).toLocaleTimeString("pt-BR")

    // SCREENS (outputs): same components as Settings > Outputs (create, enable, screen, stage, network...)

    $: if ($softModal === "screens" && (!$currentOutputSettings || !$outputs[$currentOutputSettings])) currentOutputSettings.set(sortByName(keysToID($outputs))[0]?.id || null)
    $: selected = $outputs[$currentOutputSettings || ""]

    $: screensTab = $screensModalTab
    $: publicScreens = getScreenGroupIds("public", $outputs).map((id) => ({ id, name: $outputs[id].name || "Tela" }))
    $: stageScreens = getScreenGroupIds("stage", $outputs).map((id) => ({ id, name: $outputs[id].name || "Palco", layout: $outputs[id].stageOutput || "" }))
    $: layersOf = (id: string) => getOutputLayers(id, $outputs, $styles)

    // LOOKS (Aparências)
    $: looks = sortByName(keysToID($special.looks || {}))
    $: activeLookId = $special.activeLook || ""
    let newLookName = ""
    let editingLookName: string | null = null
    function saveNewLook() {
        createLook(newLookName.trim() || `Aparência ${looks.length + 1}`)
        newLookName = ""
    }
    let confirmDeleteLook = ""

    // SoftView: OBS scene per look
    let obsScenes: string[] = []
    let obsLoading = false
    let obsAutoLoaded = false
    async function loadObsScenes() {
        if (obsLoading || !$obsData.enabled) return
        obsLoading = true
        const timeout = new Promise<string[]>((r) => setTimeout(() => r([]), 5000))
        obsScenes = await Promise.race([obsGetScenes(), timeout])
        obsLoading = false
    }
    $: if (screensTab === "appearance" && $obsData.enabled && $obsData.connected && !obsAutoLoaded) {
        obsAutoLoaded = true
        loadObsScenes()
    }
    $: currentScene = $special.looks?.[activeLookId]?.obsScene || ""
    function removeLook(id: string) {
        if (confirmDeleteLook !== id) {
            confirmDeleteLook = id
            setTimeout(() => (confirmDeleteLook = ""), 2500)
            return
        }
        deleteLook(id)
        confirmDeleteLook = ""
    }
    // each screen keeps its own style (theme, lines, background...)
    $: if ($softModal === "screens" && Object.keys($outputs).length) ensureOwnStyles()
    $: styleOf = (id: string) => $styles[$outputs[id]?.style || ""] || {}
    $: templateList = sortByName(keysToID($templates))
    const fitList = [
        { value: "", label: "Padrão" },
        { value: "contain", label: "Caber" },
        { value: "cover", label: "Preencher" },
        { value: "fill", label: "Esticar" },
        { value: "blur", label: "Caber + desfoque" }
    ]
    $: stageLayouts = sortByName(keysToID($stageShows))
    function setStageLayout(outputId: string, layoutId: string) {
        outputs.update((a) => {
            if (a[outputId] && layoutId) a[outputId].stageOutput = layoutId
            return a
        })
    }

    // BIBLE (same components as the drawer, in a modal)

    let bibleSearch = ""
    // only one Scripture view at a time
    $: if ($softModal === "bible" && $activeDrawerTab === "scripture") activeDrawerTab.set("shows")
    $: bibleActive = $drawerTabsData.scripture?.activeSubTab || null
    let addedText = ""
    async function addBibleToPlaylist() {
        if (!$activeProject) {
            addedText = "Abra ou crie uma playlist primeiro (painel à esquerda)."
            return
        }
        await createScriptureShow()
        addedText = "Adicionado à playlist ✓"
        setTimeout(() => (addedText = ""), 2500)
    }

    // FORMAT (slide content rules)

    const lineOptions = [
        { value: 0, label: "Automático (como no texto)" },
        { value: 1, label: "1 linha por slide" },
        { value: 2, label: "2 linhas por slide" },
        { value: 3, label: "3 linhas por slide" },
        { value: 4, label: "4 linhas por slide" }
    ]
    function setDelimiter(value: string) {
        special.update((a) => ({ ...a, slideDelimiter: value }))
    }
    function setScripture(key: string, value: any) {
        scriptureSettings.update((a) => ({ ...a, [key]: value }))
    }
</script>

<svelte:window on:keydown={keydown} />

{#if $softModal}
    <div class="backdrop" role="none" on:mousedown|self={close}>
        <div class="modal" class:wide={$softModal === "bible"} class:mid={$softModal === "library"}>
            <div class="head">
                {#if $softModal === "automations"}
                    <b>Automações</b>
                    <span class="mu">Quando algo acontecer → faça isto</span>
                {:else if $softModal === "phone"}
                    <b>Enviar do celular</b>
                    <span class="mu">Fotos e vídeos pelo Wi-Fi, sem instalar nada</span>
                {:else if $softModal === "library"}
                    <b>Adicionar ao culto</b>
                    <span class="mu">Biblioteca de músicas e apresentações</span>
                {:else if $softModal === "bible"}
                    <b>Bíblia</b>
                    <input class="bibleSearch" type="text" placeholder="Buscar referência ou texto (ex.: João 3:16)" bind:value={bibleSearch} />
                {:else if $softModal === "format"}
                    <b>Formato dos slides</b>
                    <span class="mu">O que cada slide vai conter ao importar</span>
                {:else}
                    <b>Configurar telas</b>
                    <div class="tabs">
                        <button class:active={screensTab === "screens"} on:click={() => screensModalTab.set("screens")}>Telas</button>
                        <button class:active={screensTab === "appearance"} on:click={() => screensModalTab.set("appearance")}>Aparência</button>
                        <button class:active={screensTab === "web"} on:click={() => screensModalTab.set("web")}>No navegador</button>
                    </div>
                {/if}
                <span style="flex: 1;"></span>
                <button on:click={close}>Concluir</button>
            </div>

            {#if $softModal === "automations"}
                <div class="body auto">
                    <div class="list">
                        <div class="help">
                            <div class="row" style="padding: 0;">
                                <b>Como funciona</b>
                                <span style="flex: 1;"></span>
                                <button class="link" on:click={() => (showHelp = !showHelp)}>{showHelp ? "Ocultar exemplo" : "Ver exemplo"}</button>
                            </div>
                            <p>Cada automação tem um <span class="k when">QUANDO</span> (o que dispara) e um ou mais passos <span class="k then">ENTÃO</span> (o que acontece), executados em ordem.</p>
                            {#if showHelp}
                                <ol>
                                    <li><b>Automação 1</b>: QUANDO <i>Vídeo terminando → Abertura.mp4</i> ENTÃO <i>Tocar mídia → Contagem.mp4</i> + <i>Iniciar cronômetro → Regressivo</i></li>
                                    <li><b>Automação 2</b>: QUANDO <i>Vídeo terminando → Contagem.mp4</i> ENTÃO <i>Tocar mídia → Logo.png</i></li>
                                </ol>
                                <p class="mu">Dica: para encadear vídeos, deixe "Repetir (loop)" desligado; um vídeo em loop nunca termina. Em "Tocar mídia" você escolhe primeiro ou segundo plano, volume, velocidade e as cores.</p>
                            {/if}
                        </div>

                        {#each actionList as action (action.id)}
                            {@const isAuto = !!action.customActivation}
                            <div class="card" class:off={isAuto && !autoEnabled(action)}>
                                <div class="row">
                                    {#if isAuto}
                                        <button class="sw" class:on={autoEnabled(action)} title="Ativar/desativar" on:click={() => toggleAction(action.id)} />
                                    {/if}
                                    <span class="name">{action.name || "Sem nome"}</span>
                                    {#if isAuto}<span class="state">{autoEnabled(action) ? "ativa" : "desligada"}</span>{/if}
                                    <span style="flex: 1;"></span>
                                    <button class="mini" title="Executar agora" on:click={() => runActionId(action.id)}>▶</button>
                                    <button class="mini" title="Editar" on:click={() => editAction(action.id)}>Editar</button>
                                    <button class="x" title="Excluir automação" on:click={() => deleteAction(action.id)}>🗑</button>
                                </div>
                                <div class="row">
                                    <span class="k when">QUANDO</span>
                                    <span class="val">{whenText(action)}</span>
                                </div>
                                <div class="row steps">
                                    <span class="k then">ENTÃO</span>
                                    <div class="stepList">
                                        {#each thenList(action) as step, i}
                                            <div class="step">
                                                <span class="num">{i + 1}</span>
                                                <span>{step.name}</span>
                                                {#if step.detail}<span class="detail">→ {step.detail}</span>{/if}
                                            </div>
                                        {:else}
                                            <span class="mu">Nenhum passo, clique em Editar para adicionar</span>
                                        {/each}
                                    </div>
                                </div>
                            </div>
                        {:else}
                            <p class="empty">Nenhuma automação criada ainda.</p>
                        {/each}

                        <div class="row" style="padding: 0;">
                            <button on:click={newAction}>+ Nova automação</button>
                            <button title="Cria duas automações: fade out no Spotify ao iniciar um vídeo e fade in quando o vídeo acabar" on:click={addSpotifyVideoTemplate}>♫ Modelo: Spotify + vídeo</button>
                            <span style="flex: 1;"></span>
                            <button class="link" on:click={openFunctions}>Abrir painel de funções</button>
                        </div>
                    </div>

                    <div class="log">
                        <div class="lt">Últimos disparos</div>
                        {#each history as item}
                            <div class="lg">
                                ⚡ {translateText(actionData[item.action]?.name || item.action)}
                                {#if item.count > 1}<span class="mu">×{item.count}</span>{/if}
                                <small>{timeText(item.time)}{item.source ? ` · ${item.source}` : ""}</small>
                            </div>
                        {:else}
                            <p class="mu">Nada disparado ainda.</p>
                        {/each}
                    </div>
                </div>
            {:else if $softModal === "phone"}
                <div class="body" style="display: flex;">
                    <PhoneUpload />
                </div>
            {:else if $softModal === "library"}
                <div class="body" style="display: flex;">
                    <LibraryModal />
                </div>
            {:else if $softModal === "bible"}
                <div class="body bible">
                    <div class="bnav"><Navigation id="scripture" /></div>
                    <div class="bmain">
                        <div class="bcontent">
                            <Scripture active={bibleActive} bind:searchValue={bibleSearch} />
                        </div>
                        <div class="bfoot">
                            <span class="mu">Selecione os versículos (Shift/Ctrl para vários) e escolha:</span>
                            <span style="flex: 1;"></span>
                            {#if addedText}<span class="added">{addedText}</span>{/if}
                            <button on:click={() => playScripture()}>▶ Projetar agora</button>
                            <button class="or" on:click={addBibleToPlaylist}>+ Adicionar à playlist</button>
                        </div>
                    </div>
                    <div class="binfo"><Info id="scripture" /></div>
                </div>
            {:else if $softModal === "format"}
                <div class="body format">
                    <section>
                        <h3>Músicas e textos</h3>
                        <p class="hint">Vale para músicas buscadas na web, textos colados e arquivos de texto importados.</p>

                        <div class="fgrid">
                            <label for="linesPerSlide">Linhas por slide</label>
                            <select id="linesPerSlide" value={Number($splitLines) || 0} on:change={(e) => splitLines.set(Number(e.currentTarget.value))}>
                                {#each lineOptions as option}
                                    <option value={option.value}>{option.label}</option>
                                {/each}
                            </select>

                            <label for="delimiter">Separador de slide</label>
                            <div class="col">
                                <input id="delimiter" type="text" placeholder="Linha em branco (padrão)" value={$special.slideDelimiter || ""} on:change={(e) => setDelimiter(e.currentTarget.value)} />
                                <div class="qb">
                                    <button class:or={!$special.slideDelimiter} on:click={() => setDelimiter("")}>Linha em branco</button>
                                    <button class:or={$special.slideDelimiter === "/"} on:click={() => setDelimiter("/")}>/</button>
                                    <button class:or={$special.slideDelimiter === "//"} on:click={() => setDelimiter("//")}>//</button>
                                    <button class:or={$special.slideDelimiter === "|"} on:click={() => setDelimiter("|")}>|</button>
                                </div>
                            </div>
                        </div>

                        <p class="hint">Ex.: com o separador <b>/</b> o texto "Linha 1 / Linha 2" vira dois slides. Uma linha em branco sempre separa os slides, e "Linhas por slide" divide os blocos maiores automaticamente.</p>
                    </section>

                    <section>
                        <h3>Bíblia</h3>
                        <div class="fgrid">
                            <label for="versesPerSlide">Versículos por slide</label>
                            <select id="versesPerSlide" value={Number($scriptureSettings.versesPerSlide) || 1} on:change={(e) => setScripture("versesPerSlide", Number(e.currentTarget.value))}>
                                {#each [1, 2, 3, 4, 5] as value}
                                    <option {value}>{value === 1 ? "1 versículo por slide" : `${value} versículos por slide`}</option>
                                {/each}
                            </select>

                            <span class="lbl">Número do versículo</span>
                            <button class="sw" class:on={$scriptureSettings.verseNumbers} on:click={() => setScripture("verseNumbers", !$scriptureSettings.verseNumbers)} />

                            <span class="lbl">Dividir versículos longos</span>
                            <div class="row" style="padding: 0;">
                                <button class="sw" class:on={$scriptureSettings.splitLongVerses} on:click={() => setScripture("splitLongVerses", !$scriptureSettings.splitLongVerses)} />
                                {#if $scriptureSettings.splitLongVerses}
                                    <span class="mu">a partir de</span>
                                    <input type="number" min="20" max="500" style="width: 80px;" value={$scriptureSettings.longVersesChars || 100} on:change={(e) => setScripture("longVersesChars", Number(e.currentTarget.value) || 100)} />
                                    <span class="mu">caracteres</span>
                                {/if}
                            </div>
                        </div>
                    </section>
                </div>
            {:else if screensTab === "web"}
                <div class="body format">
                    <div style="margin-top: 12px;"><WebScreens /></div>
                </div>
            {:else if screensTab === "appearance"}
                <div class="body format">
                    <section class="looks">
                        <h3>Aparências</h3>
                        <p class="hint">Cada aparência guarda o que cada tela mostra, o tema, linhas, fundo e o layout do palco. Clique numa para aplicar — ex.: <b>Louvor</b>, <b>Ofertas</b>, <b>Palavra</b>.</p>
                        <div class="lookChips">
                            {#each looks as look (look.id)}
                                <button class="chip" class:active={activeLookId === look.id} on:click={() => applyLook(look.id)}>
                                    {look.name}
                                    {#if $obsData.enabled}<i class="obsScene">{look.obsScene ? `🎥 ${look.obsScene}` : "sem cena"}</i>{/if}
                                </button>
                            {:else}
                                <span class="mu">Nenhuma aparência salva ainda.</span>
                            {/each}
                        </div>
                        {#if activeLookId && $special.looks?.[activeLookId]}
                            <div class="lookBar">
                                <span class="lookLabel">Ativa: <b>{$special.looks[activeLookId].name}</b></span>
                                {#if editingLookName !== null}
                                    <input type="text" bind:value={editingLookName} on:keydown={(e) => {
                                        if (e.key === "Enter") {
                                            renameLook(activeLookId, editingLookName || "")
                                            editingLookName = null
                                        }
                                    }} />
                                    <button class="or" on:click={() => {
                                        renameLook(activeLookId, editingLookName || "")
                                        editingLookName = null
                                    }}>Salvar nome</button>
                                    <button on:click={() => (editingLookName = null)}>Cancelar</button>
                                {:else}
                                    <button title="Grava nesta aparência as mudanças feitas nas telas abaixo" on:click={() => updateLook(activeLookId)}>💾 Atualizar com as telas atuais</button>
                                    <button on:click={() => (editingLookName = $special.looks[activeLookId].name)}>✎ Renomear</button>
                                    <button class:danger={confirmDeleteLook === activeLookId} on:click={() => removeLook(activeLookId)}>{confirmDeleteLook === activeLookId ? "Confirmar exclusão?" : "🗑 Excluir"}</button>
                                {/if}
                            </div>

                            {#if $obsData.enabled}
                                <div class="lookBar obs">
                                    <span class="lookLabel">🎥 Cena do OBS</span>
                                    <select value={currentScene} on:change={(e) => setLookObsScene(activeLookId, e.currentTarget.value)}>
                                        <option value="">— nenhuma —</option>
                                        {#if currentScene && !obsScenes.includes(currentScene)}
                                            <option value={currentScene}>{currentScene}{obsScenes.length ? " (não encontrada no OBS)" : ""}</option>
                                        {/if}
                                        {#each obsScenes as scene}
                                            <option value={scene}>{scene}</option>
                                        {/each}
                                    </select>
                                    <button title="Atualizar lista de cenas do OBS" disabled={obsLoading} on:click={loadObsScenes}>{obsLoading ? "…" : "↻"}</button>
                                    {#if !$obsData.connected && !obsLoading}<span class="mu">OBS desconectado. Clique em ↻ para conectar</span>{/if}
                                </div>
                            {/if}
                        {/if}

                        <div class="lookBar new">
                            <input type="text" placeholder="Nome da nova aparência (ex.: Louvor)" bind:value={newLookName} on:keydown={(e) => e.key === "Enter" && saveNewLook()} />
                            <button class="or" on:click={saveNewLook}>+ Salvar telas atuais como nova</button>
                        </div>
                    </section>

                    <section>
                        <h3>O que aparece em cada tela</h3>
                        <p class="hint">Marque o que cada tela de público mostra. Ex.: uma tela de transmissão só com o slide (sem fundo) ou um telão sem as mensagens.</p>

                        {#if publicScreens.length}
                            <div class="matrix" style="grid-template-columns: 260px repeat({publicScreens.length}, minmax(90px, 140px));">
                                <span></span>
                                {#each publicScreens as screen}
                                    <b class="colHead">{screen.name}</b>
                                {/each}
                                {#each appearanceLayers as layer}
                                    <span class="rowHead">{layer.label}</span>
                                    {#each publicScreens as screen}
                                        {@const on = layersOf(screen.id).includes(layer.id)}
                                        <button class="check" class:on title={on ? "Aparece nesta tela" : "Não aparece nesta tela"} on:click={() => toggleOutputLayer(screen.id, layer.id)}>{on ? "✓" : ""}</button>
                                    {/each}
                                {/each}

                                <span class="rowHead">Vídeos (inclusive com som / primeiro plano)</span>
                                {#each publicScreens as screen}
                                    {@const on = !styleOf(screen.id).hideVideos}
                                    <button class="check" class:on title={on ? "Vídeos aparecem nesta tela" : "Vídeos bloqueados nesta tela"} on:click={() => setOutputStyleValue(screen.id, "hideVideos", on ? true : "")}>{on ? "✓" : ""}</button>
                                {/each}

                                <span class="rowHead">Imagens</span>
                                {#each publicScreens as screen}
                                    {@const on = !styleOf(screen.id).hideImages}
                                    <button class="check" class:on title={on ? "Imagens aparecem nesta tela" : "Imagens bloqueadas nesta tela"} on:click={() => setOutputStyleValue(screen.id, "hideImages", on ? true : "")}>{on ? "✓" : ""}</button>
                                {/each}

                                <span class="rowHead sep">Tema das letras</span>
                                {#each publicScreens as screen}
                                    <select class="cell sep" title="Tema usado nesta tela (sobrepõe o tema do show)" value={styleOf(screen.id).template || ""} on:change={(e) => setOutputStyleValue(screen.id, "template", e.currentTarget.value)}>
                                        <option value="">Igual ao do show</option>
                                        {#each templateList as template}
                                            <option value={template.id}>{template.name || "Sem nome"}</option>
                                        {/each}
                                    </select>
                                {/each}

                                <span class="rowHead">Tema da Bíblia</span>
                                {#each publicScreens as screen}
                                    <select class="cell" value={styleOf(screen.id).templateScripture || ""} on:change={(e) => setOutputStyleValue(screen.id, "templateScripture", e.currentTarget.value)}>
                                        <option value="">Padrão</option>
                                        {#each templateList as template}
                                            <option value={template.id}>{template.name || "Sem nome"}</option>
                                        {/each}
                                    </select>
                                {/each}

                                <span class="rowHead">Máximo de linhas</span>
                                {#each publicScreens as screen}
                                    <select class="cell" value={String(styleOf(screen.id).lines || 0)} on:change={(e) => setOutputStyleValue(screen.id, "lines", Number(e.currentTarget.value) || "")}>
                                        <option value="0">Todas</option>
                                        {#each [1, 2, 3, 4, 5, 6] as n}
                                            <option value={String(n)}>{n}</option>
                                        {/each}
                                    </select>
                                {/each}

                                <span class="rowHead">Cor de fundo</span>
                                {#each publicScreens as screen}
                                    <input class="cell color" type="color" value={styleOf(screen.id).background || "#000000"} on:change={(e) => setOutputStyleValue(screen.id, "background", e.currentTarget.value)} />
                                {/each}

                                <span class="rowHead">Encaixe da mídia</span>
                                {#each publicScreens as screen}
                                    <select class="cell" value={styleOf(screen.id).fit || ""} on:change={(e) => setOutputStyleValue(screen.id, "fit", e.currentTarget.value)}>
                                        {#each fitList as fit}
                                            <option value={fit.value}>{fit.label}</option>
                                        {/each}
                                    </select>
                                {/each}
                            </div>
                            <p class="hint">"Tema das letras" vale só para aquela tela. Ex.: Público com letra grande e NDI/transmissão com tema de legenda (terço inferior). "Igual ao do show" segue o tema escolhido em Temas.</p>
                        {:else}
                            <p class="mu">Nenhuma tela de público ativa. Crie uma na aba Telas.</p>
                        {/if}
                    </section>

                    <section>
                        <h3>Telas de palco</h3>
                        <p class="hint">O palco mostra um layout próprio (letra atual, próxima, relógio, cronômetros, mensagens). Escolha qual layout cada tela de palco usa; para mudar o conteúdo do layout use <b>Layout palco</b> na barra superior.</p>
                        {#each stageScreens as screen}
                            <div class="fgrid">
                                <label for="stage_{screen.id}">{screen.name}</label>
                                <select id="stage_{screen.id}" value={screen.layout} on:change={(e) => setStageLayout(screen.id, e.currentTarget.value)}>
                                    {#each stageLayouts as layout}
                                        <option value={layout.id}>{layout.name || "Sem nome"}</option>
                                    {/each}
                                </select>
                            </div>
                        {:else}
                            <p class="mu">Nenhuma tela de palco. Na aba Telas use o <b>+</b> e escolha Palco.</p>
                        {/each}
                    </section>
                </div>
            {:else}
                <div class="body screens">
                    <div class="side">
                        <div class="big">
                            {#if selected?.enabled}
                                {#key $currentOutputSettings}
                                    <PreviewOutput outputId={$currentOutputSettings || ""} />
                                {/key}
                            {:else}
                                <div class="emptyPreview">{selected ? "Tela desativada" : "Nenhuma tela"}</div>
                            {/if}
                        </div>
                        <button class="or" on:click={() => toggleOutputs()}>{$outputDisplay ? "Fechar janelas de saída" : "Abrir janelas de saída ↗"}</button>
                        <p class="hint">Use o <b>+</b> nas abas abaixo para criar uma nova tela (janela, palco, NDI...). Clique duas vezes no nome da aba para renomear.</p>
                    </div>

                    <div class="settings">
                        <div class="outputsScroll">
                            <Outputs />
                        </div>
                        <div class="outputsTabs">
                            <OutputsTabs />
                        </div>
                    </div>
                </div>
            {/if}
        </div>
    </div>
{/if}

<style>
    .backdrop {
        position: fixed;
        inset: 0;
        z-index: 4000;
        background-color: rgb(0 0 0 / 0.65);
        display: grid;
        place-items: center;
    }
    .modal {
        width: min(980px, 94vw);
        height: min(620px, 90vh);
        background-color: var(--primary);
        border: 1px solid #444;
        border-radius: 8px;
        box-shadow: 0 30px 80px rgb(0 0 0 / 0.8);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-size: 0.9em;
    }
    .modal.mid {
        width: min(1150px, 94vw);
        height: min(720px, 90vh);
    }
    .modal.wide {
        width: 96vw;
        height: 92vh;
    }
    .body.bible {
        grid-template-columns: 200px 1fr 260px;
    }
    .bnav,
    .binfo {
        min-height: 0;
        overflow: auto;
        background-color: var(--primary-darker);
        display: flex;
        flex-direction: column;
    }
    .bnav {
        border-inline-end: 1px solid #0c0c0c;
    }
    .binfo {
        border-inline-start: 1px solid #0c0c0c;
    }
    .bmain {
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
    }
    .bcontent {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
    }
    .bfoot {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 12px;
        border-top: 1px solid #0c0c0c;
        background-color: var(--primary-darker);
    }
    .bfoot button {
        padding: 7px 14px;
    }
    .added {
        color: #30d158;
        font-weight: 600;
    }
    .bibleSearch {
        flex: 1;
        max-width: 420px;
        margin-inline-start: 12px;
    }
    .head {
        height: 42px;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 14px;
        background: linear-gradient(#303030, #282828);
        border-bottom: 1px solid #0c0c0c;
        font-size: 1.05em;
    }
    .mu {
        opacity: 0.55;
        font-weight: 400;
        font-size: 0.9em;
    }

    button {
        background-color: var(--primary-lighter);
        border: 1px solid #444;
        border-radius: 4px;
        color: var(--text);
        padding: 4px 10px;
        font-family: inherit;
        font-size: 0.95em;
        cursor: pointer;
        white-space: nowrap;
    }
    button:hover {
        background-color: #3d3d3d;
    }
    button.or {
        background-color: var(--secondary);
        border-color: var(--secondary);
        color: var(--secondary-text);
        font-weight: 600;
    }
    button.link {
        background: none;
        border: none;
        text-decoration: underline;
        opacity: 0.7;
    }
    button.mini {
        padding: 1px 8px;
        font-size: 0.85em;
    }
    button.x {
        background: none;
        border: none;
        opacity: 0.6;
        padding: 0 4px;
    }
    button.x:hover {
        opacity: 1;
    }

    .sw {
        width: 30px;
        min-width: 30px;
        height: 17px;
        padding: 0;
        border: none;
        border-radius: 9px;
        background-color: #555;
        position: relative;
    }
    .sw::after {
        content: "";
        position: absolute;
        top: 2px;
        left: 2px;
        width: 13px;
        height: 13px;
        border-radius: 50%;
        background-color: #ddd;
        transition: 0.15s;
    }
    .sw.on {
        background-color: #30d158;
    }
    .sw.on::after {
        left: 15px;
        background-color: #fff;
    }
    .sw:disabled {
        opacity: 0.4;
    }

    .body {
        flex: 1;
        min-height: 0;
        display: grid;
    }
    .row {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 7px 10px;
    }

    /* automations */
    .body.auto {
        grid-template-columns: 1fr 260px;
    }
    .list {
        padding: 14px;
        overflow: auto;
        display: flex;
        flex-direction: column;
        gap: 10px;
    }
    .card {
        flex-shrink: 0;
        background-color: var(--primary-darker);
        border: 1px solid #333;
        border-radius: 6px;
    }
    .card.off {
        opacity: 0.5;
    }
    .card .row + .row {
        border-top: 1px solid #2a2a2a;
    }
    .k {
        font-size: 0.75em;
        font-weight: 800;
        letter-spacing: 0.6px;
        min-width: 52px;
    }
    .k.when {
        color: #ffd60a;
    }
    .k.then {
        color: #0a84ff;
    }
    .card .name {
        font-weight: 600;
        max-width: 360px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .state {
        font-size: 0.75em;
        opacity: 0.55;
    }
    .row.steps {
        align-items: flex-start;
    }
    .stepList {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
    }
    .step {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
    }
    .num {
        width: 17px;
        height: 17px;
        border-radius: 50%;
        background-color: #0a84ff;
        color: #fff;
        font-size: 0.75em;
        font-weight: 700;
        display: grid;
        place-items: center;
    }
    .detail {
        opacity: 0.7;
        font-size: 0.92em;
    }
    .help {
        flex-shrink: 0;
        background-color: var(--primary-darker);
        border: 1px dashed #444;
        border-radius: 6px;
        padding: 10px 12px;
        font-size: 0.95em;
    }
    .help p {
        margin-top: 6px;
        opacity: 0.85;
    }
    .help ol {
        margin: 8px 0 0 18px;
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
    .log {
        border-inline-start: 1px solid #0c0c0c;
        background-color: var(--primary-darker);
        overflow: auto;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .lt {
        font-size: 0.8em;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        opacity: 0.6;
    }
    .lg {
        font-size: 0.9em;
        padding: 6px 8px;
        background-color: var(--primary);
        border-radius: 4px;
        border-inline-start: 2px solid #ffd60a;
    }
    .lg small {
        display: block;
        opacity: 0.5;
    }
    .empty {
        opacity: 0.5;
        text-align: center;
        padding: 20px;
    }

    /* screens */
    .body.screens {
        grid-template-columns: 320px 1fr;
    }
    .side {
        border-inline-end: 1px solid #0c0c0c;
        background-color: var(--primary-darker);
        overflow: auto;
        padding: 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
    }
    .big {
        position: relative;
        aspect-ratio: 16 / 9;
        border: 1px solid #3a3a3a;
        background-color: #000;
        display: flex;
    }
    .emptyPreview {
        margin: auto;
        opacity: 0.5;
    }
    .settings {
        display: flex;
        flex-direction: column;
        min-height: 0;
    }
    .outputsScroll {
        flex: 1;
        overflow: auto;
        padding: 10px 16px;
    }
    .outputsTabs {
        display: flex;
        border-top: 1px solid #0c0c0c;
        background-color: var(--primary-darker);
    }

    /* format */
    .body.format {
        grid-template-columns: minmax(0, 1fr);
        overflow: auto;
        padding: 6px 20px 20px;
        align-content: start;
        gap: 6px;
    }
    .format section {
        background-color: var(--primary-darker);
        border: 1px solid #333;
        border-radius: 6px;
        padding: 12px 16px 14px;
        margin-top: 12px;
    }
    .format h3 {
        font-size: 1em;
        margin-bottom: 4px;
    }
    .hint {
        opacity: 0.55;
        font-size: 0.9em;
        margin: 6px 0;
    }
    .col {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }
    .fgrid {
        display: grid;
        grid-template-columns: 170px 1fr;
        gap: 10px 14px;
        align-items: center;
        margin-top: 8px;
    }
    .fgrid label,
    .fgrid .lbl {
        opacity: 0.65;
        text-align: end;
    }
    .fgrid .sw {
        justify-self: start;
    }
    input,
    select {
        background-color: var(--primary-darkest);
        color: var(--text);
        border: 1px solid #3a3a3a;
        border-radius: 4px;
        padding: 5px 8px;
        font-family: inherit;
        outline: none;
    }
    input:focus,
    select:focus {
        border-color: var(--secondary);
    }
    .tabs {
        display: flex;
        gap: 2px;
        margin-inline-start: 10px;
    }
    .tabs button {
        border-radius: 4px;
        background: none;
        border: 1px solid transparent;
    }
    .tabs button.active {
        background-color: var(--secondary);
        color: var(--secondary-text);
        font-weight: 600;
    }
    .matrix {
        overflow-x: auto;
        display: grid;
        gap: 6px 10px;
        align-items: center;
        margin-top: 12px;
    }
    .colHead {
        text-align: center;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .rowHead {
        text-align: end;
        opacity: 0.8;
    }
    .lookBar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin-top: 12px;
        padding: 8px 10px;
        border-radius: 6px;
        background-color: var(--primary);
    }
    .lookBar.new {
        background: none;
        padding: 0;
    }
    .lookBar input {
        flex: 1 1 200px;
        min-width: 0;
        max-width: 320px;
    }
    .lookBar button {
        padding: 6px 12px;
    }
    .lookLabel {
        margin-inline-end: 6px;
        opacity: 0.85;
    }
    .lookChips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 8px;
    }
    .chip {
        padding: 8px 16px;
        border-radius: 18px;
        font-weight: 600;
    }
    .chip .obsScene {
        display: block;
        font-style: normal;
        font-weight: 400;
        font-size: 0.75em;
        opacity: 0.6;
    }
    .lookBar.obs {
        background-color: #172119;
        border: 1px solid rgb(46 204 64 / 0.35);
    }
    .lookBar.obs select {
        flex: 1 1 180px;
        max-width: 280px;
    }
    .chip.active {
        background-color: var(--secondary);
        border-color: var(--secondary);
        color: var(--secondary-text);
    }
    button.danger {
        background-color: #8b1e1e;
        border-color: #b02a2a;
    }
    .cell {
        width: 100%;
        min-width: 0;
    }
    .cell.color {
        padding: 0;
        height: 28px;
        cursor: pointer;
    }
    .sep {
        margin-top: 10px;
    }
    .check {
        justify-self: center;
        width: 30px;
        height: 30px;
        padding: 0;
        font-size: 1.2em;
        font-weight: 700;
        background-color: var(--primary-darkest);
        border: 2px solid #555;
    }
    .check.on {
        background-color: var(--secondary);
        border-color: var(--secondary);
        color: var(--secondary-text);
    }
    .qb {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
    }
</style>
