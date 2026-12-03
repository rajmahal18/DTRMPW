$ErrorActionPreference = 'Stop'
$qaDirectory = Join-Path (Split-Path $PSScriptRoot -Parent) 'artifacts\qa\v1.2.0'
$qaWord = $null
try {
    $qaWord = New-Object -ComObject Word.Application
    $qaWord.Visible = $false
    $qaWord.DisplayAlerts = 0
    $qaWord.AutomationSecurity = 3
    $results = foreach ($fileName in @('DTR-QA-A-November-2026-transition.docx', 'DTR-QA-B-February-2028-leap-year.docx', 'DTR-QA-C-Mixed-exceptions.docx')) {
        $documentPath = Join-Path $qaDirectory $fileName
        $qaDocument = $null
        try {
            $qaDocument = $qaWord.Documents.Open($documentPath, $false, $true)
            $qaDocument.Repaginate()
            $pages = $qaDocument.ComputeStatistics(2)
            $pdfPath = [System.IO.Path]::ChangeExtension($documentPath, '.pdf')
            $qaDocument.ExportAsFixedFormat($pdfPath, 17)
            [pscustomobject]@{ file = $fileName; pages = $pages; pdf = $pdfPath }
        } finally {
            if ($null -ne $qaDocument) { $qaDocument.Close(0); [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($qaDocument) }
        }
    }
    $report = $results | ConvertTo-Json
    [System.IO.File]::WriteAllText((Join-Path $qaDirectory 'word-report.json'), $report)
    $report
} finally {
    if ($null -ne $qaWord) { $qaWord.Quit(0); [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($qaWord) }
}
