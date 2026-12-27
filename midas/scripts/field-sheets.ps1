# Local review only. No extraction into public/ and no writes to asset packs.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Drawing
$root = (Get-Location).Path
function Read-Sheet($key, $path, $stream) {
  try {
    $ms = [IO.MemoryStream]::new()
    $stream.CopyTo($ms)
    $ms.Position = 0
    $img = [Drawing.Bitmap]::new($ms)
    [pscustomobject]@{key=$key; path=$path; w=$img.Width; h=$img.Height; png=[Convert]::ToBase64String($ms.ToArray())}
    $img.Dispose()
    $ms.Dispose()
  } finally { $stream.Dispose() }
}
$items = @(
  $sources = @(
    @('tf_monsters_assetpack.zip','tf','/1x/[^/]+\.png$'),
    @('tf_animals.zip','a1','/sheets/[^/]+\.png$'),
    @('TimeFantasyAnimals2.zip','a2','/1x/[^/]+\.png$'),
    @('wolfpack_9.27.21.zip','wolf','^tf_color/wolf_\w+_tf\.png$'),
    @('animals1_shadowless.zip','shadow','_shadowless\.png$')
  )
  foreach ($source in $sources) {
    $zip = [IO.Compression.ZipFile]::OpenRead((Join-Path $root $source[0]))
    try {
      foreach ($entry in $zip.Entries) {
        if ($entry.FullName -match $source[2]) {
          Read-Sheet ($source[1]+'/'+[IO.Path]::GetFileNameWithoutExtension($entry.Name)) ($source[0]+'!/'+$entry.FullName) $entry.Open()
        }
      }
    } finally { $zip.Dispose() }
  }
  foreach ($file in Get-ChildItem public/assets/minifantasy/creatures -Filter '*_walk.png') {
    Read-Sheet ('mini/'+($file.BaseName -replace '_walk$','')) $file.FullName.Substring($root.Length+1) $file.OpenRead()
  }
  foreach ($pack in Get-ChildItem mana-seed/packs -Directory | Where-Object Name -Match '^(Animated Livestock|Bashful Bat|Cranky Crab|Delicate Deer|Fiendish Flower|Friendly Foal|Greedy Gremlin|Hardy Horse|Harrowing Hawk|Malevolent Mimic|Moody Mushroom|Slippery Slime|Wayward Wasp)') {
    foreach ($file in Get-ChildItem $pack.FullName -Recurse -File -Filter '*v01.png') {
      if ($file.Name -match '^port|^livestock_(ckn|cow|pig)_base|^livestock_(ckn|cow)_|^livestock_pig_spot|^greedy gremlin \((body|horns 01|tail 01|head)') {continue}
      Read-Sheet ('mana/'+($file.BaseName -replace '[ _]v01$','')) $file.FullName.Substring($root.Length+1) $file.OpenRead()
    }
  }
)
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$items | ConvertTo-Json -Compress
