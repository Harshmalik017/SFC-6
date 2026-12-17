param([Parameter(Mandatory = $true)][string]$Workbook)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Workbook).Path)

function Read-Part($Name) {
    $reader = [IO.StreamReader]::new($archive.GetEntry($Name).Open())
    try { $reader.ReadToEnd() } finally { $reader.Dispose() }
}

function Read-Rows($Sheet, $Headers) {
    $part = Read-Part $Sheet
    $first = $true
    foreach ($row in [regex]::Matches($part, '<row\b[^>]*>.*?</row>')) {
        $cells = [regex]::Matches($row.Value, '<c r="([A-Z]+)\d+"[^>]* t="s"><v>(\d+)</v></c>')
        if ($cells.Count -ne $Headers.Count) { throw "Unexpected row in $Sheet" }
        $values = for ($i = 0; $i -lt $cells.Count; $i++) {
            if ($cells[$i].Groups[1].Value -cne [string][char](65 + $i)) { throw "Unexpected column in $Sheet" }
            $strings[[int]$cells[$i].Groups[2].Value]
        }
        if ($first) {
            if (($values -join '|') -cne ($Headers -join '|')) { throw "Unexpected headers in $Sheet" }
            $first = $false
        } else {
            if ($values -contains '') { throw "Blank location value in $Sheet" }
            ,$values
        }
    }
}

try {
    $strings = @(([xml](Read-Part 'xl/sharedStrings.xml')).DocumentElement.ChildNodes | ForEach-Object { $_.InnerText.Trim() })
    $book = ([xml](Read-Part 'xl/workbook.xml')).DocumentElement
    $relationships = ([xml](Read-Part 'xl/_rels/workbook.xml.rels')).DocumentElement.ChildNodes
    function Sheet-Part($Name) {
        $sheet = $book.sheets.sheet | Where-Object { $_.name -ceq $Name }
        $id = $sheet.GetAttribute('id', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships')
        $target = ($relationships | Where-Object { $_.Id -ceq $id }).Target
        if (!$target) { throw "Missing worksheet: $Name" }
        "xl/$target"
    }
    $districts = [ordered]@{}
    $seen = @{}
    Read-Rows (Sheet-Part 'PanchayatiRaj') @(
        'DistrictId', 'DistrictName', 'DistrictCode', 'DistrictPanchayatId', 'DistrictPanchayatName', 'DistrictPanchayatCode',
        'BlockPanchayatId', 'BlockPanchayatName', 'BlockPanchayatCode', 'GramPanchayatId', 'GramPanchayatName', 'GramPanchayatCode'
    ) | ForEach-Object {
        $row = $_
        $district = $districts[$row[0]]
        if (!$district) {
            $district = [ordered]@{ district = $row[0..2]; zila = $row[3..5]; blocks = [ordered]@{}; urban = [Collections.Generic.List[object]]::new() }
            $districts[$row[0]] = $district
        }
        if ((($district.district + $district.zila) -join '|') -cne ($row[0..5] -join '|')) { throw "Conflicting district: $($row[1])" }
        $block = $district.blocks[$row[6]]
        if (!$block) {
            $block = [ordered]@{ location = $row[6..8]; villages = [Collections.Generic.List[object]]::new() }
            $district.blocks[$row[6]] = $block
        }
        if (($block.location -join '|') -cne ($row[6..8] -join '|')) { throw "Conflicting block: $($row[7])" }
        if ($seen.ContainsKey($row[11])) { throw "Repeated Gram Panchayat code: $($row[11])" }
        $seen[$row[11]] = $true
        $block.villages.Add($row[9..11])
    }
    $seen.Clear()
    Read-Rows (Sheet-Part 'NagarNikay') @('DistrictId', 'DistrictName', 'DistrictCode', 'UlbName', 'UlbCode') | ForEach-Object {
        $row = $_
        $district = $districts[$row[0]]
        if (!$district -or ($district.district -join '|') -cne ($row[0..2] -join '|')) { throw "Unknown urban district: $($row[1])" }
        if ($seen.ContainsKey($row[4])) { throw "Repeated urban local body code: $($row[4])" }
        $seen[$row[4]] = $true
        $district.urban.Add($row[3..4])
    }
    if ($districts.Count -ne 75 -or !$seen.Count) { throw 'Incomplete statewide directory' }
    $lines = foreach ($district in $districts.Values) {
        $district.blocks = @($district.blocks.Values)
        ConvertTo-Json -InputObject $district -Depth 10 -Compress
    }
    $path = Join-Path $PSScriptRoot '..\src\features\locations\master-directory.json'
    [IO.File]::WriteAllText($path, "[`n" + ($lines -join ",`n") + "`n]`n", [Text.UTF8Encoding]::new($false))
} finally {
    $archive.Dispose()
}
