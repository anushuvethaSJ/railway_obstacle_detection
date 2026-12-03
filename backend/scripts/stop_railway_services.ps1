$BackendDir = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $BackendDir "logs"

foreach ($pidName in @("uvicorn.pid", "serial-bridge.pid")) {
    $pidFile = Join-Path $LogDir $pidName
    if (Test-Path $pidFile) {
        $procId = Get-Content $pidFile -ErrorAction SilentlyContinue
        if ($procId) {
            Stop-Process -Id ([int]$procId) -Force -ErrorAction SilentlyContinue
        }
        Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
    }
}

Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -and (
        $_.CommandLine -like "*uvicorn.exe*main:app*8000*" -or
        $_.CommandLine -like "*serial_bridge\bridge.py*"
    )
} | ForEach-Object {
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
}

Write-Output "Railway Monitor local services stopped."
