Add-Type -AssemblyName System.IO.Compression.FileSystem

$docPath = 'D:\Downloads\HDD (NOVEMBER 9, 2026)\e-benTAU - MANUSCRIPT (CHAPTER 3 SYSTEM DESIGN DRAFT).docx'
$docs = 'D:\EBENTA (THESIS)\docs'

# Read all package entries into memory.
$zip = [IO.Compression.ZipFile]::OpenRead($docPath)
$entries = @{}
foreach ($e in $zip.Entries) {
  $ms = New-Object IO.MemoryStream
  $s = $e.Open(); $s.CopyTo($ms); $s.Close()
  $entries[$e.FullName] = $ms.ToArray()
}
$zip.Dispose()

$documentXml = [Text.Encoding]::UTF8.GetString($entries['word/document.xml'])
$relsXml = [Text.Encoding]::UTF8.GetString($entries['word/_rels/document.xml.rels'])

# Find next relationship id.
$maxRid = 0
foreach ($m in [regex]::Matches($relsXml, 'Id="rId(\d+)"')) {
  $n = [int]$m.Groups[1].Value
  if ($n -gt $maxRid) { $maxRid = $n }
}

$figures = @(
  @{ File = 'erd-thesis-conceptual-gv.png'; Media = 'erdthesis_conceptual.png'; WidthIn = 12.5; Caption = 'Conceptual entity-relationship diagram of e-benTAU.' },
  @{ File = 'erd-thesis-core-gv.png'; Media = 'erdthesis_core.png'; WidthIn = 15.54; Caption = 'Core marketplace and payment entity-relationship diagram of e-benTAU.' },
  @{ File = 'erd-thesis-community-gv.png'; Media = 'erdthesis_community.png'; WidthIn = 15.54; Caption = 'Community, tutoring, and moderation entity-relationship diagram of e-benTAU.' }
)

$portraitSect = '<w:sectPr><w:type w:val="nextPage" /><w:pgSz w:h="15840" w:w="12240" w:orient="portrait" /><w:pgMar w:bottom="1440" w:top="2160" w:left="2160" w:right="1440" w:header="720" w:footer="576" /></w:sectPr>'
$landscapeSect = '<w:sectPr><w:type w:val="nextPage" /><w:pgSz w:h="16834" w:w="23818" w:orient="landscape" /><w:pgMar w:bottom="720" w:top="720" w:left="720" w:right="720" w:header="360" w:footer="360" /></w:sectPr>'
$startBreak = '<w:p><w:pPr>' + $portraitSect + '</w:pPr></w:p>'
$endBreak = '<w:p><w:pPr>' + $landscapeSect + '</w:pPr></w:p>'

$emuPerInch = 914400
$drawingId = 9000
$figureNumber = 0
$figureBlocks = @()

foreach ($fig in $figures) {
  $imgPath = Join-Path $docs $fig.File
  Add-Type -AssemblyName System.Drawing
  $img = [System.Drawing.Image]::FromFile($imgPath)
  $hIn = $fig.WidthIn * $img.Height / $img.Width
  $img.Dispose()
  $cx = [int][Math]::Round($fig.WidthIn * $emuPerInch)
  $cy = [int][Math]::Round($hIn * $emuPerInch)

  $maxRid++
  $rid = 'rId' + $maxRid
  $drawingId++

  $mediaBytes = [IO.File]::ReadAllBytes($imgPath)
  $entries['word/media/' + $fig.Media] = $mediaBytes
  $rel = '<Relationship Id="' + $rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + $fig.Media + '"/>'
  $relsXml = $relsXml.Replace('</Relationships>', $rel + '</Relationships>')

  $figureNumber++
  $caption = 'Figure ' + $figureNumber + '. ' + $fig.Caption

  $imagePara = '<w:p><w:pPr><w:jc w:val="center" /><w:spacing w:before="120" w:after="60" /></w:pPr><w:r><w:rPr><w:rtl w:val="0" /></w:rPr><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + $cx + '" cy="' + $cy + '" /><wp:effectExtent l="0" t="0" r="0" b="0" /><wp:docPr id="' + $drawingId + '" name="ERD ' + $figureNumber + '" /><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1" /></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="' + $fig.Media + '" /><pic:cNvPicPr /></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + $rid + '" /><a:stretch><a:fillRect /></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0" /><a:ext cx="' + $cx + '" cy="' + $cy + '" /></a:xfrm><a:prstGeom prst="rect"><a:avLst /></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'

  $captionPara = '<w:p><w:pPr><w:pStyle w:val="Caption" /><w:jc w:val="center" /><w:spacing w:before="0" w:after="160" /></w:pPr>' +
    '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" /></w:rPr><w:t xml:space="preserve">Figure </w:t></w:r>' +
    '<w:r><w:fldChar w:fldCharType="begin" /></w:r>' +
    '<w:r><w:instrText xml:space="preserve"> SEQ Figure \* ARABIC </w:instrText></w:r>' +
    '<w:r><w:fldChar w:fldCharType="separate" /></w:r>' +
    '<w:r><w:t>' + $figureNumber + '</w:t></w:r>' +
    '<w:r><w:fldChar w:fldCharType="end" /></w:r>' +
    '<w:r><w:t xml:space="preserve">. ' + $fig.Caption.Replace('&','&amp;').Replace('<','&lt;').Replace('>','&gt;') + '</w:t></w:r></w:p>'

  $pageBreak = '<w:p><w:r><w:br w:type="page" /></w:r></w:p>'
  $figureBlocks += $imagePara + $captionPara + $pageBreak
}

$replacement = $startBreak + ($figureBlocks -join '') + $endBreak

# Replace the single ERD placeholder paragraph.
$placeholderPattern = '<w:p\b[^>]*>(?:(?!</w:p>).)*\[Insert the entity-relationship diagram here.*?</w:p>'
$match = [regex]::Match($documentXml, $placeholderPattern, [Text.RegularExpressions.RegexOptions]::Singleline)
if (-not $match.Success) { throw 'ERD placeholder paragraph not found.' }
$documentXml = $documentXml.Substring(0, $match.Index) + $replacement + $documentXml.Substring($match.Index + $match.Length)

$entries['word/document.xml'] = [Text.Encoding]::UTF8.GetBytes($documentXml)
$entries['word/_rels/document.xml.rels'] = [Text.Encoding]::UTF8.GetBytes($relsXml)

# Write a new package, then replace the original draft copy.
$tmp = $docPath + '.tmp'
if (Test-Path $tmp) { Remove-Item $tmp -Force }
$outStream = [IO.File]::Open($tmp, [IO.FileMode]::CreateNew)
$outZip = New-Object IO.Compression.ZipArchive($outStream, [IO.Compression.ZipArchiveMode]::Create, $false)
foreach ($name in $entries.Keys) {
  $entry = $outZip.CreateEntry($name, [IO.Compression.CompressionLevel]::Optimal)
  $s = $entry.Open()
  $s.Write($entries[$name], 0, $entries[$name].Length)
  $s.Close()
}
$outZip.Dispose()
$outStream.Close()
Move-Item -Force $tmp $docPath
Write-Output ('Updated: ' + $docPath)
Write-Output ('Inserted ' + $figures.Count + ' ERD figures with A3 landscape sections.')
