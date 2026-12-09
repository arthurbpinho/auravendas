import { defineRailway, github, preserve, project, service, volume } from "railway/iac";

export default defineRailway(() => {
  const allosvendasVolume = volume("allosvendas-volume", { alerts: { usage: { "100": {}, "80": {}, "95": {} } }, allowOnlineResize: true, region: "us-east4-eqdc4a", sizeMB: 5000 });
  const allosvendas = service("allosvendas", {
    source: github("arthurbpinho/allosvendas"),
    // Antes em railway.json (Config as Code, descontinuado).
    build: { builder: "NIXPACKS", buildCommand: "npm install && npm run build" },
    // Reinício: ON_FAILURE é o padrão do Railway (fica null no serviço), por isso não é declarado.
    deploy: { startCommand: "npm start", restartPolicyMaxRetries: 5 },
    replicas: { "us-east4-eqdc4a": 1 },
    domains: ["aura.allos.org.br"],
    volumeMounts: { "/data": allosvendasVolume },
    env: { ADMIN_INITIAL_PASSWORD: preserve(), AVALIADOR_EFFORT: preserve(), DATA_DIR: preserve(), JWT_SECRET: preserve(), NODE_ENV: preserve(), OPENAI_API_KEY: preserve(), OPENAI_MODEL: preserve(), SIMULADOR_EFFORT: preserve(), SINTETIZADOR_EFFORT: preserve() },
  });

  return project("allosvendas", {
    resources: [allosvendas, allosvendasVolume],
  });
});
