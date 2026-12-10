@echo off
setlocal enabledelayedexpansion

title LabSync LIMS - Physical Workstation Auto-Enrollment Installer
color 0b

echo ==========================================================================
echo       LabSync LIMS - Physical Workstation Auto-Enrollment Installer        
echo ==========================================================================
echo.

:: 1. Verify / Request Administrator Elevation
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo [*] Requesting Administrator privileges to provision workstation shortcuts...
    powershell -NoProfile -Command "Start-Process cmd.exe -ArgumentList '/k \"\"%~f0\"\"' -Verb runAs"
    exit /b
)

:: 2. Pre-Configured Parameters (injected dynamically by /admin generator)
set "SERVER_URL="
set "EXPECTED_SCRIPT_SHA256="
if "%SERVER_URL%"=="" (
    echo [!] This installer has no configured LabSync server address.
    echo     Download a fresh installer from the LabSync Admin console.
    pause
    exit /b 1
)
if "%LAB_ID%"=="" set "LAB_ID=comp"
if "%PAIRING_TOKEN%"=="" set "PAIRING_TOKEN="

echo [*] Server URL       : %SERVER_URL%
echo [*] Laboratory Scope : %LAB_ID%
echo.

:: 3. Workstation Code Resolution
set "RESOLVED_CODE=%COMPUTERNAME%"

:: Check if computer name starts with PC or DESK followed by numbers
for /f "tokens=*" %%a in ('powershell -NoProfile -Command "if ($env:COMPUTERNAME -match '^(?:.*?(?:PC|DESK|NODE)[-_]?)(\d+)$') { 'PC-{0:D2}' -f [int]$matches[1] } else { '' }"') do set "DETECTED_CODE=%%a"

if not "!DETECTED_CODE!"=="" (
    set "RESOLVED_CODE=!DETECTED_CODE!"
    echo [+] Auto-detected Station Code : !RESOLVED_CODE!
    goto :code_resolved
)

echo [!] Computer name '%COMPUTERNAME%' does not match standard lab format (e.g. PC-01).
set /p "USER_INPUT=    Enter Workstation Code (e.g. PC-01 or 1): "
for /f "tokens=*" %%a in ('powershell -NoProfile -Command "$raw = [string]$env:USER_INPUT; $raw = $raw.Trim(); if ($raw -match '^\d+$') { 'PC-{0:D2}' -f [int]$raw } elseif ($raw -match '^[A-Za-z]+[-_]?\d+$') { $raw.ToUpper() } else { $raw -replace '[^A-Za-z0-9_-]', '' }"') do set "RESOLVED_CODE=%%a"

:code_resolved
if "!RESOLVED_CODE!"=="" set "RESOLVED_CODE=PC-01"

echo [*] Confirmed Station Identifier : !RESOLVED_CODE!
echo.

:: 4. Create %ProgramData%\LabSync Provisioning Directory
set "TARGET_DIR=%ProgramData%\LabSync"
if not exist "%TARGET_DIR%" (
    echo [+] Creating provisioning directory: %TARGET_DIR%
    mkdir "%TARGET_DIR%"
)

:: 5. Copy or Download & Verify labsync-agent.ps1
set "TARGET_SCRIPT=%TARGET_DIR%\labsync-agent.ps1"
set "DOWNLOAD_SCRIPT=%TARGET_SCRIPT%.download"
if exist "%~dp0labsync-agent.ps1" (
    echo [+] Deploying labsync-agent.ps1 from installer directory...
    copy /y "%~dp0labsync-agent.ps1" "%DOWNLOAD_SCRIPT%" >nul
    if errorlevel 1 goto :agent_script_failed
) else (
    echo [+] Downloading latest labsync-agent.ps1 from %SERVER_URL%...
    if exist "%DOWNLOAD_SCRIPT%" del /f /q "%DOWNLOAD_SCRIPT%"
    powershell -NoProfile -Command "$ErrorActionPreference = 'Stop'; try { Invoke-WebRequest -UseBasicParsing -Uri ($env:SERVER_URL + '/api/terminal/agent/script') -OutFile $env:DOWNLOAD_SCRIPT -TimeoutSec 15 -ErrorAction Stop; if ((Get-Item -LiteralPath $env:DOWNLOAD_SCRIPT).Length -le 0) { throw 'Downloaded agent script is empty.' } } catch { Write-Host '[!] Failed to download agent script: ' $_.Exception.Message -ForegroundColor Red; exit 1 }"
    if errorlevel 1 goto :agent_script_failed
)

if not "%EXPECTED_SCRIPT_SHA256%"=="" (
    echo [+] Verifying SHA-256 script integrity...
    powershell -NoProfile -Command "$ErrorActionPreference = 'Stop'; $actual = (Get-FileHash -LiteralPath $env:DOWNLOAD_SCRIPT -Algorithm SHA256).Hash.ToLowerInvariant(); $expected = $env:EXPECTED_SCRIPT_SHA256.Trim().ToLowerInvariant(); if ($actual -ne $expected) { Write-Host ('[!] SHA-256 mismatch! Expected ' + $expected + ' but got ' + $actual) -ForegroundColor Red; exit 1 }"
    if errorlevel 1 (
        if exist "%DOWNLOAD_SCRIPT%" del /f /q "%DOWNLOAD_SCRIPT%"
        goto :agent_script_failed
    )
)

move /y "%DOWNLOAD_SCRIPT%" "%TARGET_SCRIPT%" >nul
if errorlevel 1 goto :agent_script_failed
if not exist "%TARGET_SCRIPT%" goto :agent_script_failed

:: 6. Write C:\ProgramData\LabSync\config.json
echo [+] Writing persistent station configuration...
(
    echo {
    echo   "server_url": "%SERVER_URL%",
    echo   "lab_id": "%LAB_ID%",
    echo   "station_code": "!RESOLVED_CODE!",
    echo   "pairing_token": "%PAIRING_TOKEN%",
    echo   "installed_at": "%DATE% %TIME%"
    echo }
) > "%TARGET_DIR%\config.json"

:: 7. Create All-Users (Public) Desktop & Startup Shortcuts
echo [+] Creating Public Desktop and Windows Startup shortcuts...

powershell -NoProfile -Command ^
    "$wsh = New-Object -ComObject WScript.Shell; " ^
    "$targetScript = 'C:\ProgramData\LabSync\labsync-agent.ps1'; " ^
    "$psExe = (Get-Command powershell.exe).Source; " ^
    "$publicDesktop = [System.Environment]::GetFolderPath('CommonDesktopDirectory'); " ^
    "$userDesktop = [System.Environment]::GetFolderPath('Desktop'); " ^
    "$startupFolder = [System.Environment]::GetFolderPath('CommonStartup'); " ^
    "foreach ($d in @($publicDesktop, $userDesktop)) { " ^
    "  if ($d -and (Test-Path $d)) { " ^
    "    $sc = $wsh.CreateShortcut(\"$d\LabSync Student Portal.lnk\"); " ^
    "    $sc.TargetPath = $psExe; " ^
    "    $sc.Arguments = \"-ExecutionPolicy Bypass -WindowStyle Hidden -File `\"$targetScript`\"\"; " ^
    "    $sc.Description = 'LabSync Student Assistance & Terminal Portal'; " ^
    "    $sc.WorkingDirectory = 'C:\ProgramData\LabSync'; " ^
    "    $sc.IconLocation = \"$env:SystemRoot\System32\imageres.dll,99\"; " ^
    "    $sc.Save(); " ^
    "  } " ^
    "}; " ^
    "$shortcutStartup = $wsh.CreateShortcut(\"$startupFolder\LabSync Terminal.lnk\"); " ^
    "$shortcutStartup.TargetPath = $psExe; " ^
    "$shortcutStartup.Arguments = \"-ExecutionPolicy Bypass -WindowStyle Hidden -File `\"$targetScript`\"\"; " ^
    "$shortcutStartup.Description = 'LabSync Terminal Boot Synchronizer'; " ^
    "$shortcutStartup.WorkingDirectory = 'C:\ProgramData\LabSync'; " ^
    "$shortcutStartup.IconLocation = \"$env:SystemRoot\System32\imageres.dll,99\"; " ^
    "$shortcutStartup.Save(); "

echo.
echo ==========================================================================
echo [SUCCESS] Workstation provisioned successfully!
echo   - Configuration: %TARGET_DIR%\config.json
echo   - Desktop Icon : Public Desktop (All Users)
echo   - Auto-Boot    : Windows Startup (All Users)
echo.
echo Launching workstation terminal portal now...
echo ==========================================================================
echo.

:: 8. Execute Agent Immediately
powershell -NoProfile -ExecutionPolicy Bypass -File "%TARGET_DIR%\labsync-agent.ps1"

echo.
echo ==========================================================================
echo [COMPLETE] Workstation setup finished.
echo Press any key to close this installer window...
echo ==========================================================================
pause >nul
exit /b 0

:agent_script_failed
echo.
echo [!] Agent script is missing, tampered with, or could not be downloaded.
echo     Setup stopped; no new workstation configuration was written.
pause
exit /b 1