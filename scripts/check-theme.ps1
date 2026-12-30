$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$pages = Join-Path $root 'paginas'
$fail = 0

Get-ChildItem -Path $pages -Filter *.html | Sort-Object Name | ForEach-Object {
  $c = [System.IO.File]::ReadAllText($_.FullName)
  $problems = @()
  if ($c -notmatch 'theme-init\.js') { $problems += 'falta theme-init.js' }
  if ($c -notmatch 'assets/js/theme\.js') { $problems += 'falta theme.js' }
  if ($c -notmatch 'id="theme-toggle"') { $problems += 'falta botao' }
  if ($c -notmatch 'theme\.css') { $problems += 'falta theme.css' }
  if ($c -match 'color-modes\.js') { $problems += 'color-modes.js ainda presente' }
  if ($c -match 'data-bs-theme-value|<div[^>]*bd-mode-toggle') { $problems += 'seletor antigo presente' }
  if ($problems.Count -gt 0) {
    $fail++
    Write-Output ("FALHA {0}: {1}" -f $_.Name, ($problems -join ', '))
  }
}

# Checagem de tokens e CSS global
foreach ($f in @('styles.css', 'header.css')) {
  $c = [System.IO.File]::ReadAllText((Join-Path $root $f))
  if ($c -match 'color:\s*white|background(-color)?:\s*black') {
    $fail++
    Write-Output ("FALHA {0}: cor fixa ainda presente" -f $f)
  }
}

if ($fail -eq 0) {
  Write-Output 'OK: 21 paginas com tema configurado; CSS globais sem cores fixas.'
} else {
  Write-Output "Total de falhas: $fail"
}
exit $fail
