import type { Bible } from "../../types/Bible"

// Converts the most common JSON Bible formats found online into the FreeShow Bible format:
// - FreeShow: { name, books: [{ number, name, chapters: [{ number, verses: [{ number, text }] }] }] } (or [id, bible])
// - Book list (e.g. thiagobodruk/biblia): [{ abbrev, name?, chapters: [["verse 1", "verse 2"], ...] }]
// - Object with books: { name?, books: [...same as above...] }
// - Nested object: { "Gênesis": { "1": { "1": "text" } } } or { "Gênesis": [["v1", "v2"]] }
// - Flat verse list: [{ book|book_name|livro, chapter|capitulo, verse|versiculo, text|texto }] or { metadata, verses: [...] }

const PT_BOOK_NAMES = ["Gênesis", "Êxodo", "Levítico", "Números", "Deuteronômio", "Josué", "Juízes", "Rute", "1 Samuel", "2 Samuel", "1 Reis", "2 Reis", "1 Crônicas", "2 Crônicas", "Esdras", "Neemias", "Ester", "Jó", "Salmos", "Provérbios", "Eclesiastes", "Cânticos", "Isaías", "Jeremias", "Lamentações", "Ezequiel", "Daniel", "Oséias", "Joel", "Amós", "Obadias", "Jonas", "Miquéias", "Naum", "Habacuque", "Sofonias", "Ageu", "Zacarias", "Malaquias", "Mateus", "Marcos", "Lucas", "João", "Atos", "Romanos", "1 Coríntios", "2 Coríntios", "Gálatas", "Efésios", "Filipenses", "Colossenses", "1 Tessalonicenses", "2 Tessalonicenses", "1 Timóteo", "2 Timóteo", "Tito", "Filemom", "Hebreus", "Tiago", "1 Pedro", "2 Pedro", "1 João", "2 João", "3 João", "Judas", "Apocalipse"]

type BibleBook = Bible["books"][number]
type BibleChapter = BibleBook["chapters"][number]

export function parseJsonBible(content: string, fileName: string): { id: string | null; bible: Bible } | null {
    let data: any
    try {
        // remove UTF-8 BOM (common in downloaded files, makes JSON.parse fail)
        data = JSON.parse(content.replace(/^﻿/, ""))
    } catch (err) {
        console.error(err)
        return null
    }

    // FreeShow [id, bible]
    let id: string | null = null
    if (Array.isArray(data) && data.length === 2 && typeof data[0] === "string" && data[1]?.books) {
        id = data[0]
        data = data[1]
    }

    const name = (typeof data?.name === "string" && data.name) || data?.metadata?.name || data?.metadata?.title || fileName

    let books: BibleBook[] = []
    if (Array.isArray(data?.books)) books = convertBookList(data.books)
    else if (Array.isArray(data?.verses)) books = convertVerseList(data.verses)
    else if (Array.isArray(data) && data.length && isVerseRecord(data[0])) books = convertVerseList(data)
    else if (Array.isArray(data)) books = convertBookList(data)
    else if (data && typeof data === "object") books = convertNestedObject(data)

    books = books.filter((book) => book.chapters.length)
    if (!books.length) return null

    const bible: Bible = { name, books }
    if (data?.metadata && typeof data.metadata === "object") bible.metadata = data.metadata
    if (data?.copyright) bible.copyright = data.copyright
    return { id, bible }
}

function bookName(name: any, index: number) {
    if (typeof name === "string" && name.trim().length > 3) return name.trim()
    return PT_BOOK_NAMES[index] || (typeof name === "string" && name.trim()) || String(index + 1)
}

function convertBookList(list: any[]): BibleBook[] {
    return list
        .filter((book) => book && typeof book === "object")
        .map((book, i) => {
            const number = Number(book.number ?? book.book ?? book.id) || i + 1
            const abbreviation = book.abbrev || book.abbreviation || book.abreviacao
            const result: BibleBook = {
                number,
                name: bookName(book.name || book.book_name || book.nome || abbreviation, number - 1),
                chapters: convertChapters(book.chapters || book.capitulos || [])
            }
            if (typeof abbreviation === "string") (result as any).abbreviation = abbreviation
            return result
        })
}

function convertChapters(chapters: any): BibleChapter[] {
    const entries: [number, any][] = Array.isArray(chapters) ? chapters.map((c, i) => [i + 1, c]) : Object.entries(chapters || {}).map(([k, c]) => [Number(k), c])

    return entries
        .map(([index, chapter]) => {
            // FreeShow chapter object
            if (chapter && !Array.isArray(chapter) && Array.isArray(chapter.verses)) {
                return { number: Number(chapter.number) || index, verses: convertVerses(chapter.verses) }
            }
            return { number: index, verses: convertVerses(chapter) }
        })
        .filter((chapter) => chapter.verses.length)
}

function convertVerses(verses: any): BibleChapter["verses"] {
    const entries: [number, any][] = Array.isArray(verses) ? verses.map((v, i) => [i + 1, v]) : Object.entries(verses || {}).map(([k, v]) => [Number(k), v])

    return entries
        .map(([index, verse]) => {
            if (typeof verse === "string") return { number: index, text: verse.trim() }
            if (verse && typeof verse === "object") return { number: Number(verse.number ?? verse.verse ?? verse.versiculo) || index, text: String(verse.text ?? verse.texto ?? verse.value ?? "").trim() }
            return { number: index, text: "" }
        })
        .filter((verse) => verse.text)
}

function isVerseRecord(a: any) {
    return a && typeof a === "object" && (a.chapter ?? a.capitulo) !== undefined && (a.verse ?? a.versiculo) !== undefined
}

function convertVerseList(verses: any[]): BibleBook[] {
    const books: { [key: string]: { number: number; name: string; chapters: { [key: number]: { number: number; text: string }[] } } } = {}
    let order = 0

    verses.forEach((v) => {
        if (!isVerseRecord(v)) return
        const bookKey = String(v.book_name ?? v.book ?? v.livro ?? v.book_id ?? "")
        if (!books[bookKey]) {
            const number = Number(v.book ?? v.book_id) || order + 1
            books[bookKey] = { number, name: bookName(v.book_name ?? v.livro ?? v.book, number - 1), chapters: {} }
            order++
        }

        const chapter = Number(v.chapter ?? v.capitulo)
        if (!books[bookKey].chapters[chapter]) books[bookKey].chapters[chapter] = []
        books[bookKey].chapters[chapter].push({ number: Number(v.verse ?? v.versiculo), text: String(v.text ?? v.texto ?? "").trim() })
    })

    return Object.values(books)
        .sort((a, b) => a.number - b.number)
        .map((book) => ({
            number: book.number,
            name: book.name,
            chapters: Object.entries(book.chapters)
                .map(([number, list]) => ({ number: Number(number), verses: list.filter((a) => a.text).sort((a, b) => a.number - b.number) }))
                .sort((a, b) => a.number - b.number)
        }))
}

function convertNestedObject(data: any): BibleBook[] {
    const ignore = ["name", "metadata", "copyright", "id", "abbreviation", "language"]
    return Object.entries(data)
        .filter(([key, value]) => !ignore.includes(key) && value && typeof value === "object")
        .map(([key, chapters], i) => ({ number: i + 1, name: bookName(key, i), chapters: convertChapters(chapters) }))
}
