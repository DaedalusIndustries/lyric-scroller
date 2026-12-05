param([string]$GoogleClientId)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$output = Join-Path $root 'release'
New-Item -ItemType Directory -Force $output | Out-Null
$stage = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
New-Item -ItemType Directory $stage | Out-Null
try {
  $assets = 'index.html','style.css','config.js','store.js','player.js','app.js','word-reader.js','license.js','icon.svg','icon-192.png','icon-512.png','manifest.webmanifest'
  foreach ($asset in $assets) { Copy-Item -LiteralPath (Join-Path $root $asset) -Destination $stage }
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'launch.js') -Destination $stage
  $drive = Get-Content -Raw -LiteralPath (Join-Path $root 'drive.js')
  $start = $drive.IndexOf('  let token')
  $end = $drive.IndexOf('  async function api')
  if ($start -lt 0 -or $end -le $start) { throw 'Drive adapter boundaries changed' }
  $auth = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'drive-auth.js')
  $drive = $drive.Substring(0,$start) + $auth + [Environment]::NewLine + $drive.Substring($end)
  [IO.File]::WriteAllText((Join-Path $stage 'drive.js'),$drive)
  $manifest = @{
    manifest_version=3; minimum_chrome_version='116'; name='Lyric Scroller'; version='1.0.0'
    description='Perform with offline lyrics, adjustable scrolling and setlists.'
    background=@{service_worker='launch.js'}; action=@{default_title='Open Lyric Scroller'}
    icons=@{'128'='icon-192.png'}
  }
  if ($GoogleClientId) {
    if ($GoogleClientId -notmatch '^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$') { throw 'Invalid Chrome OAuth client ID' }
    $manifest.permissions=@('identity')
    $manifest.host_permissions=@('https://www.googleapis.com/*')
    $manifest.oauth2=@{client_id=$GoogleClientId; scopes=@('https://www.googleapis.com/auth/drive.readonly')}
  }
  [IO.File]::WriteAllText((Join-Path $stage 'manifest.json'),($manifest | ConvertTo-Json -Depth 6))
  $archive = Join-Path $output 'lyric-scroller-chrome.zip'
  Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $archive -Force
  Write-Output $archive
} finally {
  foreach ($file in Get-ChildItem -LiteralPath $stage -File) { Remove-Item -LiteralPath $file.FullName }
  Remove-Item -LiteralPath $stage
}
