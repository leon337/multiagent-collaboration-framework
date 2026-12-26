# Relay MCF Computer Bridge (Gemini)

Ponte fina vercel.app -> Funnel `/mcf-bridge` no Windows (#657).
Motivo: Gemini recusa app MCP personalizado novo no domínio ts.net
(lição do Gemini Multichat Connector, 2026-12-17). URL no Gemini:
`https://mcf-computer-bridge-predix-ai-br.vercel.app/mcp` com
Configurações avançadas: ID do cliente `mcf-gemini` + chave secreta
(nunca vazios). Servidor reconhece `X-MCF-Public-Host` (allowlist
`mcf-computer-bridge*.vercel.app`) para issuer/endpoints.
