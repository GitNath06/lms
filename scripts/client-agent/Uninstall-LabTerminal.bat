@echo off
setlocal enabledelayedexpansion

title LabSync LIMS - Physical Workstation Uninstaller
color 0e

echo ==========================================================================
echo         LabSync LIMS - Physical Workstation Agent Uninstaller
echo ==========================================================================
echo.

:: 1. Verify / Request Administrator Elevation
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo [*] Requesting Administrator privileges to remove workstation agent...
    powershell -NoProfile -Command "Start-Process cmd.exe -ArgumentList '/k \"\"%~f0\"\"' -Verb runAs"
    exit /b
)

:: 2. Stop Any Running LabSync Agent PowerShell Processes
echo [+] Stopping running LabSync background agent processes...
powershell -NoProfile -Command ^
    "$procs = Get-CimInstance Win32_Process -Filter \"Name = 'powershell.exe'\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like '*labsync-agent.ps1*' }; " ^
    "foreach ($p in $procs) { " ^
    "  Write-Host ('    Stopping PID ' + $p.ProcessId + '...'); " ^
    "  Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue; " ^
    "}"

:: 3. Remove Scheduled Task (Legacy & Current)
echo [+] Removing Windows scheduled task (if present)...
schtasks /delete /tn "LabSyncClientAgent" /f >nul 2>&1
if %errorLevel% equ 0 (
    echo     [OK] Scheduled task removed.
) else (
    echo     [*] No scheduled task found.
)

:: 4. Remove Desktop & Startup Shortcuts (All Users & Current User)
echo [+] Removing Desktop and Startup shortcuts...
powershell -NoProfile -Command ^
    "$publicDesktop = [System.Environment]::GetFolderPath('CommonDesktopDirectory'); " ^
    "$userDesktop = [System.Environment]::GetFolderPath('Desktop'); " ^
    "$startupFolder = [System.Environment]::GetFolderPath('CommonStartup'); " ^
    "$userStartup = [System.Environment]::GetFolderPath('Startup'); " ^
    "$targets = @( " ^
    "  (Join-Path $publicDesktop 'LabSync Student Portal.lnk'), " ^
    "  (Join-Path $userDesktop 'LabSync Student Portal.lnk'), " ^
    "  (Join-Path $startupFolder 'LabSync Terminal.lnk'), " ^
    "  (Join-Path $userStartup 'LabSync Terminal.lnk') " ^
    "); " ^
    "foreach ($t in $targets) { " ^
    "  if ($t -and (Test-Path -LiteralPath $t)) { " ^
    "    Remove-Item -LiteralPath $t -Force -ErrorAction SilentlyContinue; " ^
    "    Write-Host ('    Removed ' + $t); " ^
    "  } " ^
    "}"

:: 5. Remove Provisioning Directories (Current & Legacy)
for %%D in ("%ProgramData%\LabSync" "C:\LabSync") do (
    if exist %%D (
        echo [+] Removing directory %%~D...
        rmdir /s /q %%D >nul 2>&1
        if exist %%D (
            echo     [!] Warning: Some files in %%~D were locked. Reboot to finish cleanup.
        ) else (
            echo     [OK] Removed %%~D.
        )
    )
)

echo.
echo ==========================================================================
echo [SUCCESS] LabSync workstation agent has been uninstalled cleanly!
echo Note: Remember to clear the hardware lock in Admin Floor Architect if you
echo       plan to re-enroll this desk on another computer.
echo ==========================================================================
echo.
pause
exit /b 0