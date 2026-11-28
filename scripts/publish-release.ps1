# Publica uma Release no GitHub com os EXEs de release/ (portátil + instalador).
# Uso: .\scripts\publish-release.ps1 -Tag v0.1.0 -NotesFile caminho\notas.md
# Usa a credencial do GitHub já guardada pelo Git Credential Manager (não imprime o token).
param(
  [Parameter(Mandatory = $true)][string]$Tag,
  [Parameter(Mandatory = $true)][string]$NotesFile,
  [string]$Repo = 'zahduk/guia-do-exilado'
)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)

# Verificacao de privacidade no pacote antes de publicar.
# Os termos ficam em scripts\.privacy-patterns.txt (um por linha), que o git ignora: nunca vao para o repositorio.
$patternsFile = Join-Path $PSScriptRoot '.privacy-patterns.txt'
if (-not (Test-Path $patternsFile)) { throw 'Crie scripts\.privacy-patterns.txt com os termos a procurar (um por linha).' }
$patterns = @(Get-Content $patternsFile -Encoding UTF8 | Where-Object { $_.Trim() }) + @('C:\Users', 'C:/Users')
$asar = [IO.File]::ReadAllBytes('release\win-unpacked\resources\app.asar')
$txt = [Text.Encoding]::UTF8.GetString($asar)
foreach ($p in $patterns) {
  if ($txt.IndexOf($p.Trim(), [StringComparison]::OrdinalIgnoreCase) -ge 0) { throw 'Dado pessoal encontrado no pacote (ver .privacy-patterns.txt).' }
}

# git credential exige LF; o pipe do PowerShell manda CRLF, entao passa por arquivo.
$inFile = Join-Path $env:TEMP ('gde-cred-' + [guid]::NewGuid() + '.txt')
[IO.File]::WriteAllText($inFile, "protocol=https`nhost=github.com`n`n")
try { $cred = cmd /c "git credential fill < `"$inFile`"" } finally { Remove-Item $inFile -Force }
$token = ($cred | Where-Object { $_ -like 'password=*' }) -replace '^password=', ''
if (-not $token) { throw 'Sem credencial do GitHub. Faca um git push antes para logar.' }
$h = @{ Authorization = "Bearer $token"; 'User-Agent' = 'guia-do-exilado-release'; Accept = 'application/vnd.github+json' }

$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$notes = [IO.File]::ReadAllText((Resolve-Path $NotesFile))
$body = @{ tag_name = $Tag; target_commitish = 'main'; name = "Guia do Exilado $Tag"; body = $notes; draft = $false; prerelease = $false } | ConvertTo-Json
$rel = Invoke-RestMethod -Method Post -Uri "https://api.github.com/repos/$Repo/releases" -Headers $h -Body ([Text.Encoding]::UTF8.GetBytes($body)) -ContentType 'application/json; charset=utf-8'

$files = @(
  @{ Path = "release\Guia do Exilado-$version-portatil.exe"; Name = "Guia-do-Exilado-$version-portatil.exe" },
  @{ Path = "release\Guia do Exilado-$version-instalador.exe"; Name = "Guia-do-Exilado-$version-instalador.exe" }
)
foreach ($f in $files) {
  $uri = ($rel.upload_url -replace '\{.*\}', '') + '?name=' + [Uri]::EscapeDataString($f.Name)
  # Envia uma cópia: o EXE portátil pode estar aberto (em teste) e travado para leitura.
  $tmp = Join-Path $env:TEMP ('gde-up-' + $f.Name)
  Copy-Item -LiteralPath $f.Path -Destination $tmp -Force
  try { $null = Invoke-RestMethod -Method Post -Uri $uri -Headers $h -InFile $tmp -ContentType 'application/octet-stream' -TimeoutSec 1800 } finally { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }
  "enviado: $($f.Name)"
}
"release: $($rel.html_url)"
