# MCF Forge — produção dos vídeos

Cada episódio mantém roteiro, OPML, metadados públicos não sensíveis e QA versionados.

O stream_token do Explainer é transitório e nunca deve ser persistido nem commitado.
Links e identificadores só entram em production.json após verificação de reprodução.
localMediaPath permanece null enquanto não houver um arquivo exportável real e verificado.
