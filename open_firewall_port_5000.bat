@echo off
echo ============================================
echo  HemaScope - Opening Firewall Port 5000
echo ============================================
echo.

netsh advfirewall firewall show rule name="HemaScope Port 5000" >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Firewall rule already exists for port 5000
) else (
    netsh advfirewall firewall add rule name="HemaScope Port 5000" dir=in action=allow protocol=TCP localport=5000
    if %errorlevel% equ 0 (
        echo [OK] Firewall rule added successfully!
    ) else (
        echo [ERROR] Failed to add rule. Make sure you ran as Administrator.
    )
)

echo.
echo Port 5000 is now open. You can close this window.
echo Restart the backend (npm start) and try signup again.
pause
