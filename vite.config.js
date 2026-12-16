import { defineConfig } from 'vite'

// Cache the engine independently from new levels, balance changes and menu UI.
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\.core(\.min)?\.js$/ },
            { name: 'three-renderer', test: /three\.module(\.min)?\.js$/ },
          ],
        },
      },
    },
  },
})
