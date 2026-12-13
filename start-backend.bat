@echo off
echo ===================================================
echo Starting FixMate (Spring Boot modular monolith)...
echo ===================================================

echo Starting FixMate Backend on port 8081 (local H2 profile)...
start "FixMate Backend (Port 8081)" cmd /c "cd /d %~dp0fixmate-backend && title FixMate Backend && mvn spring-boot:run -Dspring-boot.run.profiles=local -Dspring-boot.run.arguments=--server.port=8081"

echo.
echo Backend launched in a separate window.
echo API:        http://localhost:8081/api/v1
echo Swagger UI: http://localhost:8081/swagger-ui/index.html
echo Health:     http://localhost:8081/actuator/health
echo.
echo Start the frontend separately: cd fixmate-frontend ^&^& npm run dev
echo.
pause
