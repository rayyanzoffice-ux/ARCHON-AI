@echo off
cd /d "%~dp0.."
for /f "delims=" %%i in ('python -c "import ziglang,os;print(os.path.join(os.path.dirname(ziglang.__file__),'lib/libc/include/any-windows-any'))"') do set "ZIGPATH=%%i"
python -m ziglang cc -target x86_64-windows-gnu -Os -nostdlib -Wl,--subsystem,windows -isystem "%ZIGPATH%" -fno-stack-protector packaging/launcher.c -lkernel32 -lshell32 -luser32 -o portable/ARCHON.exe
if errorlevel 1 pause
