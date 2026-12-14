@echo off
REM ---------------------------------------------------------------
REM Rebuild noirbox_db from the four SQL files, in the right order.
REM Run it from any terminal:  ./database/load_db.bat
REM It asks for your MySQL root password once.
REM ---------------------------------------------------------------

cd /d "%~dp0.."

set "MYSQL=C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"
if not exist "%MYSQL%" set "MYSQL=mysql"

echo Loading the database from %CD%\database ...
echo.

"%MYSQL%" -u root -p < "%~dp0load_all.sql"
if errorlevel 1 goto failed

echo.
echo Done. 12 movies, 309 shows and 3 bookings are loaded.
pause
exit /b 0

:failed
echo.
echo One file failed. Read the error above.
pause
exit /b 1

