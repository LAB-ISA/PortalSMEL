# Monitoramento e alertas — plano

Spec: `docs/superpowers/specs/2026-12-09-monitoramento-design.md`.

- [x] `AlertaErroService` + `AlertasModule` (dedupe por hora, teto de 10/h, testes).
- [x] Filtro global `@Catch()` sem vazar detalhe, com callback para o alerta (testes de 500, de `HttpException` 4xx sem alerta e de callback que falha).
- [x] `/health` com ping no banco e 503 (testes).
- [x] `verificar-api.example.sh` com teste em Node (servidor falso 200/503, queda, volta, soluço, conexão recusada).
- [x] `testar-backup.example.sh` com teste em Node (sem dump, velho, pequeno, corrompido, documentos).
- [x] `ALERTA_EMAIL` nos `.env.example`; `deploy/README.md`, `docs/operacao.md`.
- [ ] Rodar uma vez à mão no servidor, com `RESTAURAR=sim` (a restauração real não roda nos testes).
