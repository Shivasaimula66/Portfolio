import { defineConfig } from 'vite'
import { resolve } from 'node:path'
export default defineConfig({ base: './', build: { rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html'), about: resolve(import.meta.dirname, 'about.html'), works: resolve(import.meta.dirname, 'works.html'), process: resolve(import.meta.dirname, 'process.html'), contact: resolve(import.meta.dirname, 'contact.html') } } } })
