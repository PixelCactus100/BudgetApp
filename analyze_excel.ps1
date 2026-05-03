$excel = New-Object -ComObject Excel.Application
$excel.Visible = $false
$workbook = $excel.Workbooks.Open("C:\Users\Lauren Miller\Desktop\AntiGravity\Budget App\2024 Miller Budget.xlsx")

Write-Host "Workbook opened. Analyzing sheets..."

foreach ($sheet in $workbook.Sheets) {
    Write-Host "============================="
    Write-Host "Sheet Name: $($sheet.Name)"
    Write-Host "============================="
    
    $maxCols = 15
    $maxRows = 10
    
    for ($row = 1; $row -le $maxRows; $row++) {
        $rowValues = @()
        $emptyCount = 0
        for ($col = 1; $col -le $maxCols; $col++) {
            $cellValue = ""
            if ($sheet.Cells.Item($row, $col).Value2 -ne $null) {
                $cellValue = $sheet.Cells.Item($row, $col).Text
            }
            if ([string]::IsNullOrWhiteSpace($cellValue)) {
                $emptyCount++
            }
            $rowValues += "'$cellValue'"
        }
        if ($emptyCount -lt $maxCols) {
            Write-Host ($rowValues -join ", ")
        }
    }
    Write-Host ""
}

$workbook.Close($false)
$excel.Quit()
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($excel) | Out-Null
