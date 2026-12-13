@echo off
echo ===================================================
echo Stopping FixMate Backend...
echo ===================================================

echo Scanning for processes on port 8081 (Backend)...
FOR /F "tokens=5" %%T IN ('netstat -a -n -o ^| findstr "LISTENING" ^| findstr ":8081 "') DO (
    echo Killing process %%T
    taskkill /F /PID %%T
)

echo.
echo FixMate Backend stopped.
echo.
pause
