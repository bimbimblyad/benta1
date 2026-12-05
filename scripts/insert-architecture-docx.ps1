Add-Type -AssemblyName System.IO.Compression.FileSystem

$src = 'C:\Users\Kentlee\AppData\Local\Temp\opencode\manuscript-inspect\notfinal1.docx'
$dst = 'D:\Downloads\HDD (NOVEMBER 9, 2026)\e-benTAU - MANUSCRIPT (NOT FINAL) (2).docx'
$sectionXml = Get-Content -LiteralPath 'D:\EBENTA (THESIS)\scripts\architecture-section.xml' -Raw
$sectionXml = $sectionXml.Trim()
$pattern = '<w:p w14:paraId="532A3F17"[\s\S]*?</w:p>\s*<w:p w14:paraId="0BDF6D34"[\s\S]*?</w:p>'
$replacement = $sectionXml

$zip = [IO.Compression.ZipFile]::OpenRead($src)
$entries = @{}
$orderedNames = @()
foreach ($e in $zip.Entries) {
  $ms = New-Object IO.MemoryStream
  $s = $e.Open(); $s.CopyTo($ms); $s.Close()
  $entries[$e.FullName] = $ms.ToArray()
  $orderedNames += $e.FullName
}
$docEntry = $entries['word/document.xml']
$docXml = [Text.Encoding]::UTF8.GetString($docEntry)
if (-not [regex]::IsMatch($docXml, $pattern, [System.Text.RegularExpressions.RegexOptions]::Singleline)) { throw 'Architecture placeholder span not found.' }
$docXml = [regex]::Replace($docXml, $pattern, $replacement, [Text.RegularExpressions.RegexOptions]::Singleline)
$entries['word/document.xml'] = [Text.Encoding]::UTF8.GetBytes($docXml)

$mediaPath = 'D:\EBENTA (THESIS)\docs\architecture-thesis.png'
$mediaBytes = [IO.File]::ReadAllBytes($mediaPath)
$entries['word/media/architecture_thesis.png'] = $mediaBytes

$relsPath = 'word/_rels/document.xml.rels'
$relsEntry = $entries[$relsPath]
$relsXml = [Text.Encoding]::UTF8.GetString($relsEntry)
$rel = '<Relationship Id="rId17" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/architecture_thesis.png"/>'
$relsXml = $relsXml.Replace('</Relationships>', $rel + '</Relationships>')
$entries[$relsPath] = [Text.Encoding]::UTF8.GetBytes($relsXml)

$tmp = $dst + '.tmp'
if (Test-Path $tmp) { Remove-Item $tmp -Force }
$outStream = [IO.File]::Open($tmp, [IO.FileMode]::CreateNew)
$outZip = New-Object IO.Compression.ZipArchive($outStream, [IO.Compression.ZipArchiveMode]::Create, $false)
foreach ($name in $orderedNames) {
  if ($name -eq 'word/media/architecture_thesis.png') { continue }
  if ($name -eq 'word/_rels/document.xml.rels') { continue }
  $entryOut = $outZip.CreateEntry($name, [IO.Compression.CompressionLevel]::Optimal)
  $s = $entryOut.Open()
  $s.Write($entries[$name], 0, $entries[$name].Length)
  $s.Close()
}
$entryOut = $outZip.CreateEntry('word/media/architecture_thesis.png', [IO.Compression.CompressionLevel]::Optimal)
$s = $entryOut.Open(); $s.Write($mediaBytes, 0, $mediaBytes.Length); $s.Close()
$entryOut = $outZip.CreateEntry('word/_rels/document.xml.rels', [IO.Compression.CompressionLevel]::Optimal)
$s = $entryOut.Open(); $s.Write($entries[$relsPath], 0, $entries[$relsPath].Length); $s.Close()
$outZip.Dispose()
$outStream.Close()
Move-Item -Force $tmp $dst
Write-Output ('Updated: ' + $dst)
Write-Output ('Inserted architecture section paragraphs.')
$zip.Dispose()
