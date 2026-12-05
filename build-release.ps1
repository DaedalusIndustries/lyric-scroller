param([string]$GoogleClientId)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
  & ./extension/build.ps1 -GoogleClientId $GoogleClientId
  $files = 'index.html','style.css','config.js','store.js','player.js','app.js','drive.js','word-reader.js','license.js','icon.svg','icon-192.png','icon-512.png','manifest.webmanifest','sw.js'
  Compress-Archive -LiteralPath $files -DestinationPath 'release/lyric-scroller-web.zip' -Force
} finally {
  Pop-Location
}
