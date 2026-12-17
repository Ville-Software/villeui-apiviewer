import { defineConfig } from "vite";
import villeui from "@villeui/core/vite";

export default defineConfig({
  plugins: [
    villeui({
      theme: "ville",
      classRoots: ["source/class"],
      compatQx7Super: true
    })
  ],
  server: {
    port: 8090
  }
});
