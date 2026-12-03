$ErrorActionPreference = 'Stop'
$qaDirectory = Join-Path (Split-Path $PSScriptRoot -Parent) 'artifacts\qa'
$qaWord = $null
try {
    $qaWord = New-Object -ComObject Word.Application
    $qaWord.Visible = $false
    $qaWord.DisplayAlerts = 0
    $qaWord.AutomationSecurity = 3
    $results = foreach ($fileName in @('DTR-QA-2026-07.docx', 'DTR-QA-2028-02.docx')) {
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
