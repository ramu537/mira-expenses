import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { localDictation } from "./local-dictation.js";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [react(), localDictation(env)],
    server: {
      port: 5174,
      strictPort: true,
      watch: {
        usePolling: true,
        interval: 250,
      },
      hmr: { overlay: true },
      proxy: {
        "/api": {
          target: env.MIRA_API_PROXY_TARGET || "https://129-159-232-38.sslip.io",
          changeOrigin: true,
          secure: false,
          configure(proxy) {
            proxy.on("proxyReq", (upstream, request) => {
              const { host, origin } = request.headers;
              // The browser is calling its own local origin. Forward it as a
              // server-to-server request and keep the Firebase bearer token.
              if (/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host || "") &&
                  origin === `http://${host}`) {
                upstream.removeHeader("origin");
              }
            });
          },
        },
      },
    },
  };
});

