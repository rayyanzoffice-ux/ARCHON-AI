@echo off
if not exist "%~dp0ARCHON.html" (
 echo Extract the full portable folder first.
 pause
 exit /b 1
)
start "" "%~dp0ARCHON.html"
