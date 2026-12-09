import { writable } from "svelte/store"

// SoftView modals opened from the top toolbar
export const softModal = writable<null | "automations" | "screens" | "format" | "bible" | "library" | "phone">(null)

export const screensModalTab = writable<"screens" | "appearance" | "web">("screens")
