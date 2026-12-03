@echo off
:: Batch file to register Aarogyam Medical Billing auto-backup with Windows Task Scheduler
title Aarogyam Auto-Backup Scheduler Registration
echo ======================================================================
echo    AAROGYAM MEDICAL BILLING SYSTEM - AUTO-BACKUP SCHEDULER SETUP
echo ======================================================================
echo.

:: Check for administrative rights
net session >nul 2>&1
if %errorLevel% == 0 (
    echo [OK] Running with Administrative privileges.
) else (
    echo [INFO] Requesting Administrative privileges (UAC Prompt)...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process cmd -ArgumentList '/c \"\"%~dp0register_auto_backup.bat\" %*\"' -Verb RunAs"
    exit /b
)

cd /d "%~dp0"

set TASK_TIME=%~1
if "%TASK_TIME%"=="" set TASK_TIME=00:00

set PYTHON_EXE=%~2
if "%PYTHON_EXE%"=="" (
    where python >nul 2>&1
    if %errorLevel% == 0 (
        set PYTHON_EXE=python
    ) else (
        echo [ERROR] Python not found in system PATH.
        pause
        exit /b 1
    )
)

set SCRIPT_PATH=%~dp0backend\scheduled_backup.py
if not exist "%SCRIPT_PATH%" (
    echo [ERROR] Backup script not found: %SCRIPT_PATH%
    pause
    exit /b 1
)

echo Registering daily backup task at %TASK_TIME%...
schtasks /Create /TN "AarogyamMedicalBillingBackup" /TR "\"%PYTHON_EXE%\" \"%SCRIPT_PATH%\"" /SC DAILY /ST %TASK_TIME% /F

if %errorLevel% == 0 (
    echo.
    echo ======================================================================
    echo [SUCCESS] Daily backup registered successfully in Windows Task Scheduler!
    echo Task will run automatically every day at %TASK_TIME% (even when app is closed).
    echo ======================================================================
) else (
    echo.
    echo [ERROR] Failed to register task in Windows Task Scheduler.
)

echo.
echo You can now close this window.
timeout /t 5
