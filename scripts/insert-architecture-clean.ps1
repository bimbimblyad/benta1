Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Drawing

$src = 'C:\Users\Kentlee\AppData\Local\Temp\opencode\manuscript-inspect\notfinal1.docx'
$dst = 'D:\Downloads\HDD (NOVEMBER 9, 2026)\e-benTAU - MANUSCRIPT (NOT FINAL) (2).docx'
$imgPath = 'D:\EBENTA (THESIS)\docs\architecture-thesis.png'

# Read source package
$zip = [IO.Compression.ZipFile]::OpenRead($src)
$entries = @{}
$ordered = @()
foreach ($e in $zip.Entries) {
  $ordered += $e.FullName
  $ms = New-Object IO.MemoryStream
  $s = $e.Open(); $s.CopyTo($ms); $s.Close()
  $entries[$e.FullName] = $ms.ToArray()
}
$zip.Dispose()

$documentXml = [Text.Encoding]::UTF8.GetString($entries['word/document.xml'])
$relsXml = [Text.Encoding]::UTF8.GetString($entries['word/_rels/document.xml.rels'])

# Next relationship id
$maxRid = 0
foreach ($m in [regex]::Matches($relsXml, 'Id="rId(\d+)"')) {
  $n = [int]$m.Groups[1].Value
  if ($n -gt $maxRid) { $maxRid = $n }
}
$maxRid++
$rid = 'rId' + $maxRid

# Image dimensions - fit within A3 landscape usable area (15.54in x 10.69in)
$img = [System.Drawing.Image]::FromFile($imgPath)
$imgW = $img.Width; $imgH = $img.Height
$img.Dispose()
$emuPerInch = 914400
$maxW = 14.6
$maxH = 10.3
$scale = [Math]::Min($maxW / ($imgW / 96.0), $maxH / ($imgH / 96.0))
# Use pixel aspect directly
$widthIn = 14.6
$heightIn = $widthIn * $imgH / $imgW
if ($heightIn -gt 10.3) { $heightIn = 10.3; $widthIn = $heightIn * $imgW / $imgH }
$cx = [long][Math]::Round($widthIn * $emuPerInch)
$cy = [long][Math]::Round($heightIn * $emuPerInch)

# Add image to package and rels
$mediaName = 'architecture_thesis.png'
$entries['word/media/' + $mediaName] = [IO.File]::ReadAllBytes($imgPath)
$rel = '<Relationship Id="' + $rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + $mediaName + '"/>'
$relsXml = $relsXml.Replace('</Relationships>', $rel + '</Relationships>')
$entries['word/_rels/document.xml.rels'] = [Text.Encoding]::UTF8.GetBytes($relsXml)

# Section breaks: A3 landscape for figure
$portraitSect = '<w:sectPr><w:type w:val="nextPage" /><w:pgSz w:h="15840" w:w="12240" w:orient="portrait" /><w:pgMar w:bottom="1440" w:top="2160" w:left="2160" w:right="1440" w:header="720" w:footer="576" /></w:sectPr>'
$landscapeSect = '<w:sectPr><w:type w:val="nextPage" /><w:pgSz w:h="16834" w:w="23818" w:orient="landscape" /><w:pgMar w:bottom="720" w:top="720" w:left="720" w:right="720" w:header="360" w:footer="360" /></w:sectPr>'

function P([string]$text, [string]$pPr = '<w:pPr><w:ind w:firstLine="720" /><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:lang w:val="en-PH" /></w:rPr></w:pPr>') {
  $escaped = [System.Security.SecurityElement]::Escape($text)
  return '<w:p>' + $pPr + '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /><w:lang w:val="en-PH" /></w:rPr><w:t xml:space="preserve">' + $escaped + '</w:t></w:r></w:p>'
}

$intro = 'The e-benTAU system follows a four-tier architectural design composed of the presentation tier, the application tier, the data tier, and the external-service tier. The design is a modular monolith: the modules are deployed as one Next.js application, but each module owns a bounded set of routes, validation rules, and database operations. This style was selected over a distributed microservice architecture because the system is operated by a single campus unit, the transaction volume is modest, and escrow, trust scores, and audit records require one authoritative database. The layers communicate through explicit interfaces, so a module can be tested or replaced without rewriting the entire system.'

# Figure paragraph
$imagePara = '<w:p><w:pPr><w:jc w:val="center" /><w:spacing w:before="120" w:after="60" /></w:pPr><w:r><w:rPr><w:rtl w:val="0" /></w:rPr><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + $cx + '" cy="' + $cy + '" /><wp:effectExtent l="0" t="0" r="0" b="0" /><wp:docPr id="9017" name="Architecture 1" /><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1" /></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="' + $mediaName + '" /><pic:cNvPicPr /></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + $rid + '" /><a:stretch><a:fillRect /></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0" /><a:ext cx="' + $cx + '" cy="' + $cy + '" /></a:xfrm><a:prstGeom prst="rect"><a:avLst /></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'

$captionPara = '<w:p><w:pPr><w:pStyle w:val="Caption" /><w:jc w:val="center" /><w:spacing w:before="0" w:after="160" /></w:pPr>' +
  '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /></w:rPr><w:t xml:space="preserve">Figure </w:t></w:r>' +
  '<w:r><w:fldChar w:fldCharType="begin" /></w:r>' +
  '<w:r><w:instrText xml:space="preserve"> SEQ Figure \* ARABIC </w:instrText></w:r>' +
  '<w:r><w:fldChar w:fldCharType="separate" /></w:r>' +
  '<w:r><w:t>6</w:t></w:r>' +
  '<w:r><w:fldChar w:fldCharType="end" /></w:r>' +
  '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" /></w:rPr><w:t xml:space="preserve">. System Architectural Design of e-benTAU.</w:t></w:r></w:p>'

$p1 = P $intro
$p2 = P 'Presentation tier. The presentation tier runs in the web browser and is built with React 18.3 components under the Next.js 14.2 App Router. Server Components render the initial page and read data through Prisma, while Client Components handle interactive forms, the cart, the assistant chat, and the real-time message stream. Tailwind CSS provides the responsive layout, and native FormData is used for file uploads so that the browser and the route handler share one multipart contract. The tier contains two interfaces: the student and employee portal, which exposes the marketplace, needs board, tutoring, events, messaging, orders, wallet, and assistant; and the administrator and moderator console, which exposes account verification, content review, reports, trust synchronization, audit logs, and CSV export. A single EventSource connection per signed-in user receives server-sent events for new messages and notifications.'
$p3 = P 'Application tier. The application tier is the Next.js server runtime. Edge middleware performs the first access check: it allows public paths, requires a session for protected pages, redirects accounts that are not yet verified, and blocks non-administrators from the admin area. Each route handler then repeats the authorization check against the database, validates the payload with a Zod schema, applies role, status, and ownership rules, and executes the business rule. The modules are Identity and Access, Marketplace and Orders, Payments and Escrow, Community and Campus, Messaging and Notifications, Moderation and Admin, and the AI Assistant. Cross-cutting services provide file-signature validation, the storage abstraction, audit logging, notification delivery, and trust-score computation. The assistant is isolated in a bounded four-round tool loop and can call only ten read-only tools; private tools use the authenticated session ID and ignore any user identifier supplied in the conversation.'
$p4 = P 'Data tier. The data tier is a PostgreSQL 16 database accessed through Prisma ORM 5.22. The schema defines 41 models and 19 enumerations; Figure 5 highlights the six core entities, while the complete schema also covers seller profiles, wallets, ledger entries, needs, tutoring, events, conversations, reports, sanctions, notifications, and assistant chats. Prisma provides the typed client, migrations, and interactive transactions used for stock reservation, order creation, and wallet updates. Uploaded files are handled by a storage abstraction: local disk in development and Vercel Blob in production. Public listing media are served directly, while school ID photos are written with private access and streamed only through an authorized endpoint for the owner, an administrator, or a moderator. A process-local SSE registry holds open connections for real-time delivery.'
$p5 = P 'External services tier. The external-service tier contains the integrations that are deliberately kept outside the application: PayMongo for checkout sessions and signed webhooks, SMTP through Nodemailer for verification and notification email, Groq for the optional chat-completions provider, Vercel Cron for the daily trust-score refresh, and Vercel Blob for production object storage. PayMongo is used only on the server; the secret key never reaches the browser. The webhook handler verifies the HMAC-SHA256 signature within a five-minute tolerance, compares the paid amount with the order, and records the provider event ID before processing so that a repeated delivery cannot credit an order twice. The assistant provider is optional: when no key is configured or the provider fails, the route handler falls back to a local rule-based responder. The Next.js server is hosted on Vercel, and credentials are supplied through environment variables.'
$p6 = P 'Request and data flow. Figure 6 summarizes the architecture and the main request paths. A browser action first passes through edge middleware and then reaches a route handler over HTTPS with the session cookie. The handler validates the request, applies the authorization rule, and uses Prisma to read or write PostgreSQL. A state-changing action writes an audit log and, when required, creates a notification or sends an email. Checkout reserves stock inside a transaction and creates a PayMongo checkout session; the payment confirmation returns asynchronously through the signed webhook. File uploads are inspected by magic bytes before they are written through the storage abstraction. The assistant follows the same request path but adds a tool loop: the model requests a read-only tool, the handler executes it against the database with the session user ID, and the result is returned to the model for the final answer. The design keeps every privileged operation on the server, uses one database as the source of truth, and separates synchronous user requests from asynchronous payment, email, and scheduled work.'

$startBreak = '<w:p><w:pPr>' + $portraitSect + '</w:pPr></w:p>'
$endBreak = '<w:p><w:pPr>' + $landscapeSect + '</w:pPr></w:p>'

$replacement = $p1 + $startBreak + $imagePara + $captionPara + $endBreak + $p2 + $p3 + $p4 + $p5 + $p6

# Replace the two empty placeholder paragraphs after "System Architectural Design" heading
$pattern = '<w:p w14:paraId="532A3F17"[\s\S]*?</w:p>\s*<w:p w14:paraId="0BDF6D34"[\s\S]*?</w:p>'
if (-not [regex]::IsMatch($documentXml, $pattern, [System.Text.RegularExpressions.RegexOptions]::Singleline)) {
  throw 'Architecture placeholder span not found'
}
$documentXml = [regex]::Replace($documentXml, $pattern, $replacement, [System.Text.RegularExpressions.RegexOptions]::Singleline)
$entries['word/document.xml'] = [Text.Encoding]::UTF8.GetBytes($documentXml)

# Write output package
if (Test-Path $dst) { Remove-Item $dst -Force }
$tmp = $dst + '.tmp'
if (Test-Path $tmp) { Remove-Item $tmp -Force }
$outStream = [IO.File]::Open($tmp, [IO.FileMode]::CreateNew)
$outZip = New-Object IO.Compression.ZipArchive($outStream, [IO.Compression.ZipArchiveMode]::Create, $false)

# Write original entries in order, but replace updated ones; include new media
$written = @{}
foreach ($name in $ordered) {
  $data = $entries[$name]
  $entry = $outZip.CreateEntry($name, [IO.Compression.CompressionLevel]::Optimal)
  $s = $entry.Open(); $s.Write($data, 0, $data.Length); $s.Close()
  $written[$name] = $true
}
# Add new media if not already present
if (-not $written['word/media/' + $mediaName]) {
  $name = 'word/media/' + $mediaName
  $data = $entries[$name]
  $entry = $outZip.CreateEntry($name, [IO.Compression.CompressionLevel]::Optimal)
  $s = $entry.Open(); $s.Write($data, 0, $data.Length); $s.Close()
}
$outZip.Dispose(); $outStream.Close()
Move-Item -Force $tmp $dst
Write-Output "Wrote $dst"
Write-Output "Image ${widthIn}in x ${heightIn}in ($cx x $cy EMU), rid=$rid"
