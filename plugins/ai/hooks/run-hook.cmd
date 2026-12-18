: <<'CMDBLOCK'
@echo off
setlocal
set "HOOK=%~1"
if "%HOOK%"=="" set "HOOK=session-start"
node "%~dp0%HOOK%.mjs"
exit /b %ERRORLEVEL%
CMDBLOCK
#!/bin/sh
set -eu
DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
HOOK=${1:-session-start}
exec node "$DIR/$HOOK.mjs"
