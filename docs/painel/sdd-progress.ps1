$ErrorActionPreference = 'Stop'
$sddNodeCommand = Get-Command node -ErrorAction SilentlyContinue
$sddNodeExecutable = if ($sddNodeCommand) { $sddNodeCommand.Source } else { $null }
if (-not $sddNodeExecutable) {
    $sddRuntimeRoot = Join-Path $env:LOCALAPPDATA 'OpenAI\Codex\runtimes\cua_node'
    if (Test-Path -LiteralPath $sddRuntimeRoot) {
        $sddNodeExecutable = Get-ChildItem -LiteralPath $sddRuntimeRoot -Directory | Sort-Object LastWriteTime -Descending | ForEach-Object { Join-Path $_.FullName 'bin\node.exe' } | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    }
}
if (-not $sddNodeExecutable) { throw 'Node.js 18+ não encontrado. Instale Node.js ou use o runtime local do Codex.' }
$sddCliScript = Join-Path $PSScriptRoot 'sdd-progress.mjs'
& $sddNodeExecutable $sddCliScript @args
exit $LASTEXITCODE
