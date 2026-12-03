$ErrorActionPreference = "Stop"

$BackendDir = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $BackendDir "logs"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$UvicornExe = Join-Path $BackendDir ".venv\Scripts\uvicorn.exe"
$PythonExe = Join-Path $BackendDir ".venv\Scripts\python.exe"
$BridgeScript = Join-Path $BackendDir "serial_bridge\bridge.py"

$UvicornPidFile = Join-Path $LogDir "uvicorn.pid"
$BridgePidFile = Join-Path $LogDir "serial-bridge.pid"
$AiCheckLog = Join-Path $LogDir "ai-status-check.log"

function Test-ProcessRunningByCommand {
    param([string]$Pattern)
    $procs = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
        $_.CommandLine -and $_.CommandLine -like "*$Pattern*"
    }
    return ($null -ne $procs -and @($procs).Count -gt 0)
}

# 1. Start FastAPI + YOLO AI Backend (prevent duplicates)
if (Test-ProcessRunningByCommand "uvicorn.exe*main:app*8000") {
    "[$(Get-Date -Format o)] FastAPI AI backend already running on port 8000." | Add-Content $AiCheckLog
} else {
    $uvicornOut = Join-Path $LogDir "backend-uvicorn.out.log"
    $uvicornErr = Join-Path $LogDir "backend-uvicorn.err.log"
    $uvProc = Start-Process -FilePath $UvicornExe `
        -ArgumentList "main:app", "--host", "0.0.0.0", "--port", "8000" `
        -WorkingDirectory $BackendDir `
        -RedirectStandardOutput $uvicornOut `
        -RedirectStandardError $uvicornErr `
        -WindowStyle Hidden `
        -PassThru
    Set-Content -Path $UvicornPidFile -Value $uvProc.Id
    "[$(Get-Date -Format o)] Started FastAPI AI backend (PID $($uvProc.Id))." | Add-Content $AiCheckLog
}

# 2. Verify /api/ai/status
$aiReady = $false
for ($i = 0; $i -lt 30; $i++) {
    try {
        $resp = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/ai/status" -TimeoutSec 2
        if ($resp.enabled -eq $true) {
            "[$(Get-Date -Format o)] /api/ai/status OK: model=$($resp.model)" | Add-Content $AiCheckLog
            $aiReady = $true
            break
        } else {
            "[$(Get-Date -Format o)] /api/ai/status returned enabled=false: $($resp.error)" | Add-Content $AiCheckLog
            break
        }
    } catch {
        Start-Sleep -Seconds 1
    }
}
if (-not $aiReady) {
    "[$(Get-Date -Format o)] WARNING: /api/ai/status did not report enabled=true within 30s." | Add-Content $AiCheckLog
}

# 3. Start USB Serial Bridge (COM11 @ 115200 -> Render; handles COM11 unavailable safely)
if (Test-ProcessRunningByCommand "serial_bridge\bridge.py") {
    "[$(Get-Date -Format o)] Serial bridge already running." | Add-Content (Join-Path $LogDir "serial-bridge.out.log")
} else {
    $env:SERIAL_PORT = "COM11"
    $env:SERIAL_BAUDRATE = "115200"
    $env:BACKEND_URL = "https://railway-obstacle-detection.onrender.com"

    $bridgeOut = Join-Path $LogDir "serial-bridge.out.log"
    $bridgeErr = Join-Path $LogDir "serial-bridge.err.log"
    $brProc = Start-Process -FilePath $PythonExe `
        -ArgumentList "-u", $BridgeScript `
        -WorkingDirectory $BackendDir `
        -RedirectStandardOutput $bridgeOut `
        -RedirectStandardError $bridgeErr `
        -WindowStyle Hidden `
        -PassThru
    Set-Content -Path $BridgePidFile -Value $brProc.Id
}
