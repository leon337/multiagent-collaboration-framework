# MCF Computer Bridge - missao #657 (Gemini/ChatGPT/Claude sem RDC)
# Janela visivel = kill switch: fechar esta janela para a bridge MCP.
$ErrorActionPreference = "Continue"
try { $Host.UI.RawUI.WindowTitle = "MCF Computer Bridge (MCP)" } catch { }
$d = Join-Path $env:USERPROFILE "AtlasBridgeWindows"
Write-Host "MCF Computer Bridge (MCP) - Gemini / ChatGPT / Claude"
Write-Host "Pasta: $d"
Write-Host "Kill switch: feche esta janela para parar a bridge MCP."
Write-Host ""
try {
    $h = Invoke-RestMethod -Uri "http://127.0.0.1:8842/mcf-bridge/health" -TimeoutSec 2 -ErrorAction Stop
    if ($h.ok -eq $true -and $h.service -eq "mcf-computer-bridge") {
        Write-Host "A bridge MCP ja esta rodando (health local OK). Nada a fazer."
        Start-Sleep -Seconds 3
        exit 0
    }
} catch { }
foreach ($base in @($env:ProgramFiles, ${env:ProgramFiles(x86)})) {
    if (-not $base) { continue }
    $ts = Join-Path $base "Tailscale\tailscale.exe"
    if (Test-Path $ts) {
        & $ts funnel --bg --https=443 --set-path=/mcf-bridge http://127.0.0.1:8842 | Out-Null
        break
    }
}
$s = Join-Path $d "mcp_server.py"
$p = Join-Path $d "python\python.exe"
if (Test-Path $p) { & $p $s }
elseif (Get-Command py -ErrorAction SilentlyContinue) { py -3 $s }
else { python $s }
Write-Host ""
Write-Host "Bridge MCP parada."
Read-Host "Aperte Enter para fechar"
