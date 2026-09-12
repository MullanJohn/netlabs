// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";

// https://astro.build/config
export default defineConfig({
    integrations: [react()],
    trailingSlash: "always",
    markdown: {
        shikiConfig: {
            themes: { light: "github-light", dark: "github-dark" },
            defaultColor: false,
        },
    },
});
